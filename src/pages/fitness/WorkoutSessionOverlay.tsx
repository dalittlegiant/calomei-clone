// 全螢幕引導式訓練流程（計時器、組數進度、休息倒數、點較部機、完成總結）。
import { useCallback, useEffect, useRef, useState } from 'react'
import { motion } from 'motion/react'
import { springPill } from '../../motion/presets'
import { GlassButton, GlassCard, GlassModal } from '../../components/ui'
import {
  CheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  FlameIcon,
  MinusIcon,
  PauseIcon,
  PlayIcon,
  PlusIcon,
  RotateCcwIcon,
  TrophyIcon,
  VolumeIcon,
  VolumeOffIcon,
  WrenchIcon,
  XIcon,
} from '../../components/icons'
import {
  BODY_PART_MAP,
  estimateFitnessKcal,
  formatClock,
  type BodyPartId,
  type FitnessExercise,
  type SplitId,
  type WorkoutRecord,
} from '../../data/fitnessData'
import { allowanceKcalFor } from '../../data/exercises'
import MoveKitVideo from './MoveKitVideo'

export interface SessionPlan {
  title: string
  splitId: SplitId
  dayKey: string
  bodyParts: Array<BodyPartId | 'rest'>
  isRest: boolean
  exercises: FitnessExercise[]
}

interface SessionExercise extends FitnessExercise {
  curWeight: number
  curReps: number
  doneSets: number
}

type SessionMode = 'exercise' | 'rest' | 'summary'
type PanelTab = 'timer' | 'setup' | 'steps'

interface Props {
  plan: SessionPlan | null
  weightKg: number
  countsTowardAllowance: boolean
  soundOn: boolean
  onToggleSound: () => void
  onComplete: (record: WorkoutRecord, allowance: number) => Promise<void> | void
  onClose: () => void
}

const RING_RADIUS = 78
const RING_CIRCUM = 2 * Math.PI * RING_RADIUS

export default function WorkoutSessionOverlay({
  plan,
  weightKg,
  countsTowardAllowance,
  soundOn,
  onToggleSound,
  onComplete,
  onClose,
}: Props) {
  const [exercises, setExercises] = useState<SessionExercise[]>([])
  const [exIdx, setExIdx] = useState(0)
  const [panelTab, setPanelTab] = useState<PanelTab>('timer')
  const [mode, setMode] = useState<SessionMode>('exercise')
  const [elapsedSec, setElapsedSec] = useState(0)
  const [totalSetsDone, setTotalSetsDone] = useState(0)
  const [restLeft, setRestLeft] = useState(0)
  const [restTotal, setRestTotal] = useState(60)
  const [workLeft, setWorkLeft] = useState(0)
  const [workTotal, setWorkTotal] = useState(0)
  const [workRunning, setWorkRunning] = useState(false)
  const [confirmQuit, setConfirmQuit] = useState(false)
  // 未撳開始之前唔計時，令 calorie 跟時間計得準啲。
  const [started, setStarted] = useState(false)
  const [summaryRecord, setSummaryRecord] = useState<
    (WorkoutRecord & { allowance: number }) | null
  >(null)

  const soundRef = useRef(soundOn)
  const audioCtxRef = useRef<AudioContext | null>(null)
  const finishingRef = useRef(false)

  useEffect(() => {
    soundRef.current = soundOn
  }, [soundOn])

  const playBeep = useCallback((freq = 880, duration = 0.09, vol = 0.14) => {
    if (!soundRef.current) return
    try {
      const Ctx =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext
      if (!Ctx) return
      if (!audioCtxRef.current) audioCtxRef.current = new Ctx()
      const ctx = audioCtxRef.current
      if (ctx.state === 'suspended') void ctx.resume()
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.value = freq
      gain.gain.value = vol
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start()
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration)
      osc.stop(ctx.currentTime + duration + 0.02)
    } catch {
      // Ignore audio errors on locked contexts
    }
  }, [])

  const playFinishChord = useCallback(() => {
    playBeep(523.25, 0.14, 0.12)
    window.setTimeout(() => playBeep(659.25, 0.16, 0.12), 110)
    window.setTimeout(() => playBeep(783.99, 0.28, 0.14), 230)
  }, [playBeep])

  // Initialize session when plan opens.
  useEffect(() => {
    if (!plan) return
    finishingRef.current = false
    const mapped: SessionExercise[] = plan.exercises.map((ex) => ({
      ...ex,
      // Kong 通常 4 組起：session 預設最少 4 組，入面可再加減。
      sets: Math.max(4, ex.sets),
      curWeight: ex.weightKg,
      curReps: ex.reps,
      doneSets: 0,
    }))
    setExercises(mapped)
    setExIdx(0)
    setPanelTab('timer')
    setMode('exercise')
    setElapsedSec(0)
    setTotalSetsDone(0)
    setRestLeft(0)
    setRestTotal(60)
    const firstTimed = mapped[0]?.timedSec ?? 0
    setWorkLeft(firstTimed)
    setWorkTotal(firstTimed)
    setWorkRunning(false)
    setConfirmQuit(false)
    setStarted(false)
    setSummaryRecord(null)
  }, [plan])

  // Lock body scroll while overlay is active.
  useEffect(() => {
    if (!plan) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = prev
    }
  }, [plan])

  // Cleanup AudioContext on unmount.
  useEffect(() => {
    return () => {
      const ctx = audioCtxRef.current
      if (ctx) {
        audioCtxRef.current = null
        void ctx.close().catch(() => {})
      }
    }
  }, [])

  // Elapsed timer.
  useEffect(() => {
    if (!plan || !started || mode === 'summary') return
    const id = window.setInterval(() => {
      setElapsedSec((prev) => prev + 1)
    }, 1000)
    return () => window.clearInterval(id)
  }, [plan, started, mode])

  const finishSession = useCallback(
    (setsOverride?: number) => {
      if (!plan || finishingRef.current) return
      finishingRef.current = true
      setWorkRunning(false)
      playFinishChord()
      const durationMin = Math.max(1, Math.round(elapsedSec / 60))
      const kcal = estimateFitnessKcal(durationMin, weightKg, plan.isRest)
      const allowance = allowanceKcalFor(kcal, countsTowardAllowance)
      const cleanParts: BodyPartId[] = plan.bodyParts.includes('rest')
        ? ['core']
        : (plan.bodyParts as BodyPartId[])
      const record: WorkoutRecord = {
        id: `w-${Date.now()}`,
        date: (() => {
          const d = new Date()
          return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
        })(),
        title: plan.title,
        splitId: plan.splitId,
        dayKey: plan.dayKey,
        bodyParts: cleanParts,
        durationMin,
        setsDone: setsOverride ?? totalSetsDone,
        kcal,
        exerciseNames: exercises.map((e) => e.name),
      }
      setSummaryRecord({ ...record, allowance })
      setMode('summary')
      void onComplete(record, allowance)
    },
    [
      plan,
      elapsedSec,
      weightKg,
      countsTowardAllowance,
      totalSetsDone,
      exercises,
      onComplete,
      playFinishChord,
    ],
  )

  const advanceFromRest = useCallback(() => {
    const cur = exercises[exIdx]
    if (cur && cur.doneSets >= cur.sets) {
      if (exIdx + 1 < exercises.length) {
        const nextIdx = exIdx + 1
        const nextEx = exercises[nextIdx]
        setExIdx(nextIdx)
        setWorkTotal(nextEx.timedSec ?? 0)
        setWorkLeft(nextEx.timedSec ?? 0)
        setWorkRunning(false)
        setPanelTab('timer')
      } else {
        finishSession()
        return
      }
    }
    setMode('exercise')
  }, [exercises, exIdx, finishSession])

  const completeCurrentSet = useCallback(() => {
    const cur = exercises[exIdx]
    if (!cur) return
    setWorkRunning(false)
    const nextDone = Math.min(cur.sets, cur.doneSets + 1)
    const nextTotalSets = totalSetsDone + 1
    setExercises((prev) =>
      prev.map((item, i) =>
        i === exIdx ? { ...item, doneSets: nextDone } : item,
      ),
    )
    setTotalSetsDone(nextTotalSets)
    playBeep(880, 0.1, 0.1)

    const isLastEx = exIdx === exercises.length - 1
    const isLastSet = nextDone >= cur.sets
    if (isLastEx && isLastSet) {
      finishSession(nextTotalSets)
    } else {
      setRestTotal(Math.max(15, cur.restSec))
      setRestLeft(cur.restSec)
      setMode('rest')
    }
  }, [exercises, exIdx, totalSetsDone, playBeep, finishSession])

  // Rest countdown timer.
  useEffect(() => {
    if (!plan || mode !== 'rest') return
    const id = window.setInterval(() => {
      setRestLeft((prev) => {
        const next = prev - 1
        if (next <= 3 && next > 0) playBeep(660, 0.08, 0.12)
        return next
      })
    }, 1000)
    return () => window.clearInterval(id)
  }, [plan, mode, playBeep])

  useEffect(() => {
    if (mode === 'rest' && restLeft <= 0 && exercises.length > 0) {
      playBeep(988, 0.2, 0.15)
      advanceFromRest()
    }
  }, [mode, restLeft, exercises.length, advanceFromRest, playBeep])

  // Timed exercise work countdown timer.
  useEffect(() => {
    if (!plan || mode !== 'exercise' || !workRunning) return
    const id = window.setInterval(() => {
      setWorkLeft((prev) => {
        const next = prev - 1
        if (next <= 3 && next > 0) playBeep(740, 0.08, 0.12)
        return next
      })
    }, 1000)
    return () => window.clearInterval(id)
  }, [plan, mode, workRunning, playBeep])

  useEffect(() => {
    if (mode === 'exercise' && workRunning && workLeft <= 0) {
      playBeep(1046, 0.22, 0.16)
      completeCurrentSet()
    }
  }, [mode, workRunning, workLeft, playBeep, completeCurrentSet])

  if (!plan || exercises.length === 0) return null

  const cur = exercises[exIdx]
  if (!cur) return null

  const progressFrac = Math.max(
    0.05,
    (exIdx + cur.doneSets / Math.max(1, cur.sets)) / exercises.length,
  )

  const nextInfo = (() => {
    if (cur.doneSets < cur.sets) {
      return {
        label: `下一個：${cur.name} 第 ${cur.doneSets + 1} 組`,
        tip: cur.setupShort,
      }
    }
    const nx = exercises[exIdx + 1]
    if (nx) {
      return {
        label: `下一個動作：${nx.name}`,
        tip: `較機提醒：${nx.setupShort}`,
      }
    }
    return { label: '準備完成訓練', tip: '最後一組搞掂！' }
  })()

  function adjustWeight(delta: number) {
    setExercises((prev) =>
      prev.map((item, i) =>
        i === exIdx
          ? { ...item, curWeight: Math.max(0, item.curWeight + delta) }
          : item,
      ),
    )
  }

  function adjustSets(delta: number) {
    setExercises((prev) =>
      prev.map((item, i) => {
        if (i !== exIdx) return item
        // 唔可以減到少過已完成組數；上限 10 組。
        const min = Math.max(1, item.doneSets)
        return { ...item, sets: Math.min(10, Math.max(min, item.sets + delta)) }
      }),
    )
  }

  function adjustReps(delta: number) {
    setExercises((prev) =>
      prev.map((item, i) =>
        i === exIdx
          ? { ...item, curReps: Math.max(1, item.curReps + delta) }
          : item,
      ),
    )
  }

  function goPrevExercise() {
    if (exIdx <= 0) return
    setWorkRunning(false)
    const prevIdx = exIdx - 1
    const px = exercises[prevIdx]
    setExIdx(prevIdx)
    setMode('exercise')
    setPanelTab('timer')
    setWorkTotal(px.timedSec ?? 0)
    setWorkLeft(px.timedSec ?? 0)
  }

  function goNextExercise() {
    setWorkRunning(false)
    if (exIdx + 1 < exercises.length) {
      const nextIdx = exIdx + 1
      const nx = exercises[nextIdx]
      setExIdx(nextIdx)
      setMode('exercise')
      setPanelTab('timer')
      setWorkTotal(nx.timedSec ?? 0)
      setWorkLeft(nx.timedSec ?? 0)
    } else {
      finishSession()
    }
  }

  // 部機有人用：同下一個動作調位，之後返嚟做返呢個。
  function swapWithNext() {
    if (exIdx + 1 >= exercises.length) return
    setWorkRunning(false)
    setExercises((prev) => {
      const next = [...prev]
      ;[next[exIdx], next[exIdx + 1]] = [next[exIdx + 1], next[exIdx]]
      return next
    })
    const nx = exercises[exIdx + 1]
    setWorkTotal(nx.timedSec ?? 0)
    setWorkLeft(nx.timedSec ?? 0)
    setPanelTab('timer')
  }

  // 部機有人用：將目前動作排到隊尾，最後先做。
  function moveCurrentToEnd() {
    if (exIdx + 1 >= exercises.length) return
    setWorkRunning(false)
    setExercises((prev) => {
      const next = [...prev]
      const [curEx] = next.splice(exIdx, 1)
      next.push(curEx)
      return next
    })
    const nx = exercises[exIdx + 1]
    setWorkTotal(nx.timedSec ?? 0)
    setWorkLeft(nx.timedSec ?? 0)
    setPanelTab('timer')
  }

  function handleCloseClick() {
    if (!started || (totalSetsDone === 0 && elapsedSec < 15)) {
      onClose()
    } else {
      setConfirmQuit(true)
    }
  }

  if (mode === 'summary' && summaryRecord) {
    const partsLabel = summaryRecord.bodyParts
      .map((id) => BODY_PART_MAP[id]?.name)
      .filter(Boolean)
      .join('、')

    return (
      <div
        className="fixed inset-0 z-50 overflow-y-auto px-4 pb-8 pt-[max(16px,env(safe-area-inset-top))]"
        role="dialog"
        aria-modal="true"
        aria-label="訓練完成總結"
        style={{
          background:
            'radial-gradient(66% 44% at 90% 4%, rgba(255,159,10,0.12), transparent 72%), radial-gradient(58% 42% at 6% 92%, rgba(20,184,166,0.10), transparent 72%), linear-gradient(180deg, #0A0A0C 0%, #100E0C 52%, #141210 100%)',
        }}
      >
        <div className="mx-auto flex min-h-[calc(100dvh-48px)] max-w-[480px] flex-col justify-center gap-4 md:max-w-[540px]">
          <GlassCard className="flex flex-col items-center gap-3.5 px-5 py-7 text-center">
            <div className="grid h-[68px] w-[68px] place-items-center rounded-[22px] border border-[#14B8A6]/45 bg-[#14B8A6]/20 text-[#2DD4BF] shadow-[inset_0_1px_0_rgba(255,255,255,0.16),0_12px_28px_-8px_rgba(20,184,166,0.35)]">
              <TrophyIcon size={30} />
            </div>
            <h1 className="text-[1.75rem] font-extrabold leading-tight tracking-tight text-white">
              搞掂！今日操得靚
            </h1>
            <p className="text-sm text-white/60">
              你已完成「{summaryRecord.title}」· {partsLabel}
            </p>

            <div className="grid w-full grid-cols-3 gap-2">
              <div className="glass-inset flex flex-col gap-0.5 px-2 py-2.5 text-center">
                <span className="text-xs text-white/60">訓練時間</span>
                <strong className="text-sm font-bold text-white tabular-nums">
                  {summaryRecord.durationMin} 分鐘
                </strong>
              </div>
              <div className="glass-inset flex flex-col gap-0.5 px-2 py-2.5 text-center">
                <span className="text-xs text-white/60">完成組數</span>
                <strong className="text-sm font-bold text-white tabular-nums">
                  {summaryRecord.setsDone} 組
                </strong>
              </div>
              <div className="glass-inset flex flex-col gap-0.5 px-2 py-2.5 text-center">
                <span className="text-xs text-white/60">預計消耗</span>
                <strong className="inline-flex items-center justify-center gap-1 text-sm font-bold text-[#FFB340] tabular-nums">
                  <FlameIcon size={14} className="text-[#FF9F0A]" />
                  <span>{summaryRecord.kcal}</span>
                </strong>
              </div>
            </div>

            <div className="glass-inset-teal w-full px-3.5 py-3 text-left">
              <div className="text-xs font-bold text-[#2DD4BF]">
                CaLoMei 運動記錄同步
              </div>
              <div className="mt-1 text-sm leading-relaxed text-white">
                {countsTowardAllowance ? (
                  <>
                    已自動寫入 CaLoMei 運動記錄，今日額度已加{' '}
                    <strong>+{summaryRecord.allowance} kcal</strong>（按 72% 保守折算）。
                  </>
                ) : (
                  <>
                    已自動寫入 CaLoMei 運動記錄（{summaryRecord.kcal} kcal）。你而家喺設定關閉咗「運動計入額度」，所以今日額度唔變。
                  </>
                )}
              </div>
            </div>

            <GlassButton
              variant="amber"
              onClick={onClose}
              className="pressable mt-1 min-h-[54px] w-full rounded-2xl text-base"
            >
              返回健身主頁
            </GlassButton>
          </GlassCard>
        </div>
      </div>
    )
  }

  const isLastEx = exIdx === exercises.length - 1
  const isLastSet = cur.doneSets + 1 >= cur.sets
  const workOffset =
    RING_CIRCUM *
    (1 - Math.max(0, Math.min(1, workLeft / Math.max(1, workTotal))))

  const setsStepper = (
    <div className="glass-inset flex items-center justify-between gap-2 px-3 py-2">
      <span className="text-xs font-semibold text-white/60">總組數</span>
      <div className="flex items-center gap-2">
        <button
          type="button"
          aria-label="減組數"
          onClick={() => adjustSets(-1)}
          className="pressable flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/15 bg-white/[0.09] text-white"
        >
          <MinusIcon size={16} />
        </button>
        <span className="min-w-12 text-center text-lg font-extrabold tracking-tight text-white tabular-nums">
          {cur.doneSets}/{cur.sets} 組
        </span>
        <button
          type="button"
          aria-label="加組數"
          onClick={() => adjustSets(1)}
          className="pressable flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/15 bg-white/[0.09] text-white"
        >
          <PlusIcon size={16} />
        </button>
      </div>
    </div>
  )

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto px-4 pb-[max(28px,env(safe-area-inset-bottom))] pt-[max(16px,env(safe-area-inset-top))]"
      role="dialog"
      aria-modal="true"
      aria-label="進行訓練"
      style={{
        background:
          'radial-gradient(66% 44% at 90% 4%, rgba(255,159,10,0.12), transparent 72%), radial-gradient(58% 42% at 6% 92%, rgba(20,184,166,0.10), transparent 72%), linear-gradient(180deg, #0A0A0C 0%, #100E0C 52%, #141210 100%)',
      }}
    >
      <div className="mx-auto flex min-h-[calc(100dvh-48px)] max-w-[480px] flex-col gap-4 md:max-w-[540px]">
        {/* Top bar */}
        <div className="flex items-center justify-between gap-2.5">
          <button
            type="button"
            onClick={handleCloseClick}
            aria-label="退出訓練"
            className="pressable flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/15 bg-white/[0.09] text-white"
          >
            <XIcon size={18} />
          </button>
          <div className="flex flex-col items-center gap-0.5">
            <strong className="text-sm font-bold text-white tabular-nums">
              動作 {exIdx + 1} / {exercises.length}
            </strong>
            <span className="text-xs font-bold text-[#FFB340] tabular-nums">
              {formatClock(elapsedSec)}
            </span>
          </div>
          <button
            type="button"
            onClick={onToggleSound}
            aria-label="切換提示音"
            className="pressable flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/15 bg-white/[0.09] text-white"
          >
            {soundOn ? <VolumeIcon size={18} /> : <VolumeOffIcon size={18} />}
          </button>
        </div>

        {/* Overall progress bar (GPU scaleX only) */}
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full w-full origin-left rounded-full bg-[linear-gradient(90deg,#FF9F0A,#FFB340)] transition-transform duration-300"
            style={{ transform: `scaleX(${progressFrac.toFixed(3)})` }}
          />
        </div>

        <GlassCard className="flex flex-col items-center gap-3 px-4 py-4">
            <MoveKitVideo
              slug={cur.slug}
              alt={cur.name}
              variant="stage"
              className="aspect-video w-full max-w-[360px] rounded-2xl shadow-[inset_0_0_0_1px_rgba(0,0,0,0.08),0_12px_30px_rgba(0,0,0,0.4)]"
            />
            <div className="text-center text-xs text-white/40">
              3D 示範動畫 © MoveKit（評估預覽）
            </div>
            <h1 className="text-center text-2xl font-extrabold leading-tight tracking-tight text-white">
              {cur.name}
            </h1>
            <div className="-mt-1 text-center text-xs text-white/60">
              {cur.en} · {cur.equipmentLabel}
            </div>

            {/* 3-tab panel switcher */}
            <div
              className="grid w-full grid-cols-3 gap-1 rounded-2xl border border-white/10 bg-black/30 p-1"
              role="tablist"
              aria-label="動作資訊"
            >
              {(
                [
                  { id: 'timer', label: '組數計時' },
                  { id: 'setup', label: '點較部機' },
                  { id: 'steps', label: '動作步驟' },
                ] as const
              ).map((item) => {
                const active = panelTab === item.id
                const isTeal = item.id === 'setup'
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setPanelTab(item.id)}
                    className={`pressable relative min-h-10 rounded-xl px-2 text-xs font-bold whitespace-nowrap transition-colors ${
                      active
                        ? isTeal
                          ? 'text-[#2DD4BF]'
                          : 'text-[#FFB340]'
                        : 'text-white/60'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="fitness-session-panel-pill"
                        transition={springPill}
                        className={`absolute inset-0 rounded-xl border ${
                          isTeal
                            ? 'border-[#14B8A6]/45 bg-[#14B8A6]/20'
                            : 'border-[#FF9F0A]/45 bg-[#FF9F0A]/20'
                        }`}
                      />
                    )}
                    <span className="relative">{item.label}</span>
                  </button>
                )
              })}
            </div>

            {panelTab === 'setup' ? (
              <div className="glass-inset-teal flex w-full flex-col gap-2 p-3.5">
                <div className="flex items-center gap-1.5 text-sm font-bold text-[#2DD4BF]">
                  <WrenchIcon size={15} />
                  <span>點較部機？</span>
                </div>
                <ul className="flex flex-col gap-2 text-sm leading-relaxed text-white/90">
                  {cur.setup.map((line, i) => (
                    <li key={i} className="relative pl-4">
                      <span
                        aria-hidden
                        className="absolute left-0 top-[0.55em] h-1.5 w-1.5 rounded-[2px] bg-[#2DD4BF]"
                      />
                      {line}
                    </li>
                  ))}
                </ul>
                <div className="text-sm font-bold text-[#2DD4BF]">
                  {cur.weightHint}
                </div>
              </div>
            ) : panelTab === 'steps' ? (
              <div className="glass-inset flex w-full flex-col gap-2.5 p-3.5">
                <div className="text-xs font-bold text-[#FF9F0A]">
                  {cur.breath}
                </div>
                <ol className="flex flex-col gap-2.5">
                  {cur.steps.map((step, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-2.5 text-sm leading-relaxed text-white/90"
                    >
                      <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full border border-[#FF9F0A]/30 bg-[#FF9F0A]/15 text-xs font-extrabold text-[#FFB340]">
                        {idx + 1}
                      </span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ol>
              </div>
            ) : cur.timedSec ? (
              <div className="flex flex-col items-center gap-3.5 py-2">
                <div className="flex flex-wrap items-center justify-center gap-2">
                  {Array.from({ length: cur.sets }, (_, i) => {
                    const done = i < cur.doneSets
                    const current = i === cur.doneSets
                    return (
                      <div
                        key={i}
                        className={`inline-flex min-h-[34px] min-w-[60px] items-center justify-center rounded-full border px-3 text-xs font-bold ${
                          done
                            ? 'border-[#14B8A6]/50 bg-[#14B8A6]/20 text-[#2DD4BF]'
                            : current
                              ? 'border-[#FF9F0A] bg-[#FF9F0A]/20 text-[#FFB340]'
                              : 'border-white/10 bg-white/[0.06] text-white/60'
                        }`}
                      >
                        組 {i + 1}
                      </div>
                    )
                  })}
                </div>

                <div className="w-full">{setsStepper}</div>

                <div className="relative grid h-[184px] w-[184px] place-items-center">
                  <svg
                    width="184"
                    height="184"
                    viewBox="0 0 184 184"
                    className="-rotate-90"
                    aria-hidden
                  >
                    <circle
                      cx="92"
                      cy="92"
                      r={RING_RADIUS}
                      fill="none"
                      stroke="rgba(255,255,255,0.1)"
                      strokeWidth="11"
                    />
                    <circle
                      className={`fitness-ring-progress ${
                        workRunning ? 'is-running' : ''
                      }`}
                      cx="92"
                      cy="92"
                      r={RING_RADIUS}
                      fill="none"
                      stroke="#FF9F0A"
                      strokeWidth="11"
                      strokeLinecap="round"
                      strokeDasharray={RING_CIRCUM}
                      strokeDashoffset={workOffset}
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-0.5">
                    <div className="text-[2.5rem] font-extrabold leading-none tracking-tight text-white tabular-nums">
                      {formatClock(workLeft)}
                    </div>
                    <div className="text-xs font-semibold text-white/60">
                      {workRunning ? '進行中' : '準備開始'}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-center gap-2.5">
                  <GlassButton
                    variant="amber"
                    onClick={() => {
                      if (!workRunning && workLeft <= 0) {
                        setWorkLeft(cur.timedSec ?? 0)
                      }
                      setWorkRunning((v) => !v)
                    }}
                    className="pressable inline-flex min-h-12 items-center gap-2 rounded-full px-6 text-sm"
                  >
                    {workRunning ? (
                      <PauseIcon size={16} />
                    ) : (
                      <PlayIcon size={16} />
                    )}
                    <span>{workRunning ? '暫停' : '開始計時'}</span>
                  </GlassButton>
                  <button
                    type="button"
                    aria-label="重設計時"
                    onClick={() => {
                      setWorkRunning(false)
                      setWorkLeft(cur.timedSec ?? 0)
                    }}
                    className="pressable flex h-12 w-12 items-center justify-center rounded-full border border-white/15 bg-white/[0.08] text-white"
                  >
                    <RotateCcwIcon size={16} />
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex w-full flex-col gap-3">
                <div className="flex flex-wrap items-center justify-center gap-2">
                  {Array.from({ length: cur.sets }, (_, i) => {
                    const done = i < cur.doneSets
                    const current = i === cur.doneSets
                    return (
                      <div
                        key={i}
                        className={`inline-flex min-h-[34px] min-w-[60px] items-center justify-center rounded-full border px-3 text-xs font-bold ${
                          done
                            ? 'border-[#14B8A6]/50 bg-[#14B8A6]/20 text-[#2DD4BF]'
                            : current
                              ? 'border-[#FF9F0A] bg-[#FF9F0A]/20 text-[#FFB340]'
                              : 'border-white/10 bg-white/[0.06] text-white/60'
                        }`}
                      >
                        組 {i + 1}
                      </div>
                    )
                  })}
                </div>

                {setsStepper}

                <div className="grid grid-cols-2 gap-2.5">
                  <div className="glass-inset flex min-w-0 flex-col items-center gap-2 px-2 py-3">
                    <span className="text-xs font-semibold text-white/60 whitespace-nowrap">
                      {cur.weightKg === 0 && cur.equipment === 'bodyweight'
                        ? '額外負重 (kg)'
                        : '重量 (kg)'}
                    </span>
                    <div className="flex w-full items-center justify-center gap-2">
                      <button
                        type="button"
                        aria-label="減重量"
                        onClick={() => adjustWeight(-2.5)}
                        className="pressable flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/15 bg-white/[0.09] text-white"
                      >
                        <MinusIcon size={18} />
                      </button>
                      <span className="min-w-10 text-center text-2xl font-extrabold tracking-tight text-white tabular-nums">
                        {cur.curWeight}
                      </span>
                      <button
                        type="button"
                        aria-label="加重量"
                        onClick={() => adjustWeight(2.5)}
                        className="pressable flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/15 bg-white/[0.09] text-white"
                      >
                        <PlusIcon size={18} />
                      </button>
                    </div>
                  </div>
                  <div className="glass-inset flex min-w-0 flex-col items-center gap-2 px-2 py-3">
                    <span className="text-xs font-semibold text-white/60 whitespace-nowrap">
                      次數 (下)
                    </span>
                    <div className="flex w-full items-center justify-center gap-2">
                      <button
                        type="button"
                        aria-label="減次數"
                        onClick={() => adjustReps(-1)}
                        className="pressable flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/15 bg-white/[0.09] text-white"
                      >
                        <MinusIcon size={18} />
                      </button>
                      <span className="min-w-10 text-center text-2xl font-extrabold tracking-tight text-white tabular-nums">
                        {cur.curReps}
                      </span>
                      <button
                        type="button"
                        aria-label="加次數"
                        onClick={() => adjustReps(1)}
                        className="pressable flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/15 bg-white/[0.09] text-white"
                      >
                        <PlusIcon size={18} />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {mode === 'rest' && (
              <div className="glass-inset-teal flex w-full flex-col items-center gap-2 px-3.5 py-3">
                <div className="flex items-center gap-3">
                  <span className="text-sm font-bold text-[#2DD4BF]">休息中</span>
                  <span className="text-3xl font-extrabold leading-none tracking-tight text-white tabular-nums">
                    {formatClock(restLeft)}
                  </span>
                  <button
                    type="button"
                    onClick={() => setRestLeft((prev) => Math.max(5, prev - 15))}
                    className="pressable inline-flex min-h-9 items-center rounded-full border border-white/15 bg-white/[0.08] px-3 text-xs font-bold text-white"
                  >
                    -15 秒
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setRestLeft((prev) => {
                        const next = prev + 15
                        setRestTotal((t) => Math.max(t, next))
                        return next
                      })
                    }
                    className="pressable inline-flex min-h-9 items-center rounded-full border border-white/15 bg-white/[0.08] px-3 text-xs font-bold text-white"
                  >
                    +15 秒
                  </button>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full w-full origin-left rounded-full bg-[#14B8A6] transition-transform duration-300"
                    style={{
                      transform: `scaleX(${Math.max(0, Math.min(1, restLeft / Math.max(1, restTotal))).toFixed(3)})`,
                    }}
                  />
                </div>
                <div className="text-center text-xs leading-relaxed text-white/60">
                  <strong className="text-white">{nextInfo.label}</strong>
                  {' · '}
                  {nextInfo.tip}
                </div>
              </div>
            )}

            {!started ? (
              <GlassButton
                variant="amber"
                onClick={() => setStarted(true)}
                className="pressable inline-flex min-h-[54px] w-full items-center justify-center gap-2 rounded-2xl text-base"
              >
                <PlayIcon size={18} />
                <span>開始訓練（開始計時）</span>
              </GlassButton>
            ) : mode === 'rest' ? (
              <GlassButton
                variant="teal"
                onClick={advanceFromRest}
                className="pressable inline-flex min-h-[54px] w-full items-center justify-center gap-2 rounded-2xl text-base"
              >
                <span>
                  休息中 {formatClock(restLeft)} · 跳過，開始第{' '}
                  {Math.min(cur.doneSets + 1, cur.sets)} 組
                </span>
              </GlassButton>
            ) : (
              <GlassButton
                variant="amber"
                onClick={completeCurrentSet}
                className="pressable inline-flex min-h-[54px] w-full items-center justify-center gap-2 rounded-2xl text-base"
              >
                <CheckIcon size={18} />
                <span>
                  {isLastEx && isLastSet
                    ? '完成最後一組 · 結束訓練'
                    : `完成第 ${cur.doneSets + 1} 組 · 休息 ${cur.restSec} 秒`}
                </span>
              </GlassButton>
            )}
        </GlassCard>

        {/* Queue + reorder (machine occupied) */}
        {exercises.length > 1 && (
          <div className="glass-inset flex flex-col gap-2 px-3.5 py-3">
            <div className="text-xs leading-relaxed text-white/60">
              <span className="font-bold text-white/80">排隊次序：</span>
              {exercises
                .map((e, i) =>
                  i === exIdx ? `【${e.name}】` : e.name,
                )
                .join(' → ')}
            </div>
            {exIdx + 1 < exercises.length && (
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={swapWithNext}
                  className="pressable inline-flex min-h-10 items-center rounded-full border border-[#14B8A6]/45 bg-[#14B8A6]/15 px-3.5 text-xs font-bold text-[#2DD4BF]"
                >
                  部機有人用 · 同下一個調位
                </button>
                <button
                  type="button"
                  onClick={moveCurrentToEnd}
                  className="pressable inline-flex min-h-10 items-center rounded-full border border-white/15 bg-white/[0.08] px-3.5 text-xs font-bold text-white"
                >
                  排到隊尾，最後先做
                </button>
              </div>
            )}
          </div>
        )}

        {/* Footer nav */}
        <div className="mt-auto flex items-center justify-between gap-2.5 pt-1">
          <button
            type="button"
            onClick={goPrevExercise}
            disabled={exIdx === 0}
            className="pressable inline-flex min-h-11 items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.08] px-4 text-sm font-bold text-white disabled:opacity-35"
          >
            <ChevronLeftIcon size={16} />
            <span>上一個</span>
          </button>
          <button
            type="button"
            onClick={goNextExercise}
            className="pressable inline-flex min-h-11 items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.08] px-4 text-sm font-bold text-white"
          >
            <span>{exIdx + 1 < exercises.length ? '下一個' : '完成訓練'}</span>
            <ChevronRightIcon size={16} />
          </button>
        </div>
      </div>

      {/* Quit confirmation modal */}
      <GlassModal
        open={confirmQuit}
        onClose={() => setConfirmQuit(false)}
        variant="dialog"
      >
        <div className="flex flex-col gap-3.5 text-center">
          <h2 className="text-lg font-extrabold text-white">離開今次訓練？</h2>
          <p className="text-sm text-white/60">
            已完成 {totalSetsDone} 組。你可以直接結算儲存，或者放棄今次記錄。
          </p>
          <div className="grid grid-cols-2 gap-2.5">
            <GlassButton
              variant="glass"
              onClick={() => {
                setConfirmQuit(false)
                onClose()
              }}
              className="pressable min-h-11 rounded-2xl text-sm"
            >
              放棄離開
            </GlassButton>
            <GlassButton
              variant="teal"
              onClick={() => {
                setConfirmQuit(false)
                if (totalSetsDone > 0) finishSession()
              }}
              className="pressable min-h-11 rounded-2xl text-sm"
            >
              {totalSetsDone > 0 ? '結算並儲存' : '繼續操練'}
            </GlassButton>
          </div>
          <button
            type="button"
            onClick={() => setConfirmQuit(false)}
            className="pressable min-h-10 text-sm font-semibold text-white/60"
          >
            取消，繼續訓練
          </button>
        </div>
      </GlassModal>
    </div>
  )
}
