// 健身分頁 — 今日推薦、部位圖鑑（7 部位 × 35 動作）、訓練記錄與引導式訓練。
// 持久化：Dexie settings key 'calomei_fitness_v1'（無需改動 src/lib/，自動包入 JSON 備份）。
// 運動聯動：完成訓練會直接寫入 db.exercise_entries，同主頁／進度頁／赤字頁即時同步。
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { motion } from 'motion/react'
import { DUR, easeOutExpo, springPill } from '../motion/presets'
import {
  db,
  getSetting,
  setSetting,
  type UserProfile,
} from '../lib/db'
import { FALLBACK_WEIGHT_KG } from '../data/exercises'
import {
  BODY_PARTS,
  BODY_PART_MAP,
  FITNESS_EXERCISES,
  FITNESS_STORAGE_KEY,
  SPLITS,
  addDays,
  defaultFitnessState,
  estimateFitnessKcal,
  estimateMinutes,
  formatShortDate,
  getLastTrainedDaysAgo,
  getRecommendation,
  getRecoveryPercent,
  getSortedHistory,
  getStreakCount,
  toDayStr,
  type BodyPartId,
  type EquipmentType,
  type FitnessExercise,
  type FitnessState,
  type SplitId,
  type WorkoutRecord,
} from '../data/fitnessData'
import { GlassButton, GlassCard } from '../components/ui'
import {
  CalendarIcon,
  CheckIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  DumbbellIcon,
  FlameIcon,
  PlayIcon,
  SearchIcon,
  SparklesIcon,
  WindIcon,
  XIcon,
} from '../components/icons'
import MuscleDiagram from './fitness/MuscleDiagram'
import MoveKitVideo from './fitness/MoveKitVideo'
import ExerciseDetailSheet from './fitness/ExerciseDetailSheet'
import WorkoutSessionOverlay, {
  type SessionPlan,
} from './fitness/WorkoutSessionOverlay'

type SubTab = 'today' | 'custom' | 'browse' | 'log'
type EquipFilter = 'all' | EquipmentType

interface Props {
  profile: UserProfile
  onToast: (msg: string) => void
}

function parseCounts(row: { value: string } | undefined): boolean {
  if (!row) return true
  try {
    return JSON.parse(row.value) as boolean
  } catch {
    return true
  }
}

const EQUIP_FILTERS: Array<{ id: EquipFilter; label: string }> = [
  { id: 'all', label: '全部' },
  { id: 'machine', label: '健身室器械' },
  { id: 'cable', label: '繩索' },
  { id: 'dumbbell', label: '啞鈴' },
  { id: 'bodyweight', label: '徒手' },
]

export default function FitnessPage({ profile, onToast }: Props) {
  const [state, setState] = useState<FitnessState>(defaultFitnessState)
  const [subtab, setSubtab] = useState<SubTab>('today')
  const [selectedBodyPart, setSelectedBodyPart] = useState<BodyPartId | null>(
    null,
  )
  const [search, setSearch] = useState('')
  const [equipFilter, setEquipFilter] = useState<EquipFilter>('all')
  const [overridePlan, setOverridePlan] = useState(false)
  const [splitMenuOpen, setSplitMenuOpen] = useState(false)
  const [selectedCalDay, setSelectedCalDay] = useState(() => toDayStr())
  const [detailExercise, setDetailExercise] = useState<FitnessExercise | null>(
    null,
  )
  const [activeSession, setActiveSession] = useState<SessionPlan | null>(null)
  // 自由組合：動作 id 排隊清單，唔限數量，可重複加同一個動作。
  const [customQueue, setCustomQueue] = useState<string[]>([])

  const countsRow = useLiveQuery(() => db.settings.get('exercise_counts'), [])
  const countsTowardAllowance = parseCounts(countsRow)
  const weightKg = profile.weightKG || FALLBACK_WEIGHT_KG

  // Load persisted state from Dexie settings.
  useEffect(() => {
    let alive = true
    getSetting<Partial<FitnessState>>(
      FITNESS_STORAGE_KEY,
      defaultFitnessState(),
    ).then((stored) => {
      if (!alive || !stored) return
      const base = defaultFitnessState()
      setState({
        ...base,
        ...stored,
        history: Array.isArray(stored.history) ? stored.history : [],
      })
    })
    return () => {
      alive = false
    }
  }, [])

  const updateState = useCallback(
    (updater: (prev: FitnessState) => FitnessState) => {
      setState((prev) => {
        const next = updater(prev)
        void setSetting(FITNESS_STORAGE_KEY, next)
        return next
      })
    },
    [],
  )

  const streak = useMemo(() => getStreakCount(state.history), [state.history])
  const split = SPLITS[state.splitId] ?? SPLITS.ppl
  const rec = useMemo(
    () =>
      getRecommendation(state, weightKg, countsTowardAllowance, overridePlan),
    [state, weightKg, countsTowardAllowance, overridePlan],
  )

  const handleSessionComplete = useCallback(
    async (record: WorkoutRecord, allowance: number) => {
      updateState((prev) => ({
        ...prev,
        history: [...prev.history, record],
      }))
      setOverridePlan(false)

      const now = Date.now()
      await db.exercise_entries.add({
        id: crypto.randomUUID(),
        name: `健身：${record.title}`,
        exerciseType: '健身房',
        durationMinutes: record.durationMin,
        caloriesBurned: record.kcal,
        date: now,
        createdAt: now,
      })

      onToast(
        countsTowardAllowance
          ? `已完成「${record.title}」· 燒咗 ${record.kcal} kcal（+${allowance} 額度）`
          : `已完成「${record.title}」· 燒咗 ${record.kcal} kcal，已記入運動記錄`,
      )
    },
    [updateState, countsTowardAllowance, onToast],
  )

  function startBodyPartWorkout(partId: BodyPartId) {
    const part = BODY_PART_MAP[partId]
    if (!part) return
    const list = FITNESS_EXERCISES.filter((e) => e.bodyPart === partId)
    setActiveSession({
      title: `${part.name}訓練`,
      splitId: state.splitId,
      dayKey: partId,
      bodyParts: [partId],
      isRest: false,
      exercises: list,
    })
  }

  function startSingleExercise(ex: FitnessExercise) {
    setDetailExercise(null)
    setActiveSession({
      title: ex.name,
      splitId: state.splitId,
      dayKey: `single-${ex.id}`,
      bodyParts: [ex.bodyPart],
      isRest: false,
      exercises: [ex],
    })
  }

  function startCustomWorkout() {
    const list = customQueue
      .map((id) => FITNESS_EXERCISES.find((e) => e.id === id))
      .filter((x): x is FitnessExercise => !!x)
    if (list.length === 0) return
    const parts = [...new Set(list.map((e) => e.bodyPart))]
    setActiveSession({
      title: '自由組合訓練',
      splitId: state.splitId,
      dayKey: 'custom',
      bodyParts: parts,
      isRest: false,
      exercises: list,
    })
  }

  function renderCustomView() {
    const queueExercises = customQueue
      .map((id) => FITNESS_EXERCISES.find((e) => e.id === id))
      .filter((x): x is FitnessExercise => !!x)
    return (
      <div className="flex flex-col gap-4">
        <GlassCard className="flex flex-col gap-3 p-4">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="text-lg font-extrabold text-white">自由組合</h2>
            <span className="text-xs font-bold text-[#FFB340] tabular-nums">
              已揀 {queueExercises.length} 個動作
            </span>
          </div>
          <p className="text-sm leading-relaxed text-white/60">
            任揀動作排隊，唔限數量；同一個動作可以加幾次。操嘅時候部機有人用，可以喺入面調位。
          </p>
          {queueExercises.length === 0 ? (
            <div className="glass-inset px-3.5 py-3 text-sm text-white/60">
              未揀動作，喺下面撳「＋加入」開始排隊。
            </div>
          ) : (
            <div className="flex flex-col gap-1.5">
              {queueExercises.map((ex, i) => (
                <div
                  key={`${ex.id}-${i}`}
                  className="glass-inset flex items-center gap-2 px-3 py-2"
                >
                  <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-[#FF9F0A]/20 text-xs font-extrabold text-[#FFB340] tabular-nums">
                    {i + 1}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-sm font-bold text-white">
                    {ex.name}
                    <span className="ml-1.5 text-xs font-semibold text-white/50">
                      {BODY_PART_MAP[ex.bodyPart]?.name}
                    </span>
                  </span>
                  <button
                    type="button"
                    aria-label="上移"
                    disabled={i === 0}
                    onClick={() =>
                      setCustomQueue((prev) => {
                        const next = [...prev]
                        ;[next[i - 1], next[i]] = [next[i], next[i - 1]]
                        return next
                      })
                    }
                    className="pressable flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/15 bg-white/[0.08] text-white disabled:opacity-30"
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    aria-label="下移"
                    disabled={i === queueExercises.length - 1}
                    onClick={() =>
                      setCustomQueue((prev) => {
                        const next = [...prev]
                        ;[next[i], next[i + 1]] = [next[i + 1], next[i]]
                        return next
                      })
                    }
                    className="pressable flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/15 bg-white/[0.08] text-white disabled:opacity-30"
                  >
                    ↓
                  </button>
                  <button
                    type="button"
                    aria-label="移除"
                    onClick={() =>
                      setCustomQueue((prev) =>
                        prev.filter((_, j) => j !== i),
                      )
                    }
                    className="pressable flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/15 bg-white/[0.08] text-white"
                  >
                    <XIcon size={14} />
                  </button>
                </div>
              ))}
            </div>
          )}
          <div className="flex gap-2">
            <GlassButton
              variant="amber"
              onClick={startCustomWorkout}
              className="pressable inline-flex min-h-[50px] flex-1 items-center justify-center gap-2 rounded-2xl text-base"
            >
              <PlayIcon size={16} />
              <span>
                {queueExercises.length > 0
                  ? `開始自由組合（${queueExercises.length} 個動作）`
                  : '開始自由組合'}
              </span>
            </GlassButton>
            {queueExercises.length > 0 && (
              <button
                type="button"
                onClick={() => setCustomQueue([])}
                className="pressable inline-flex min-h-[50px] items-center rounded-2xl border border-white/15 bg-white/[0.08] px-4 text-sm font-bold text-white"
              >
                清空
              </button>
            )}
          </div>
        </GlassCard>

        {BODY_PARTS.map((part) => (
          <GlassCard key={part.id} className="flex flex-col gap-1 p-4">
            <h3 className="text-base font-extrabold text-white">{part.name}</h3>
            {FITNESS_EXERCISES.filter((e) => e.bodyPart === part.id).map(
              (ex) => {
                const count = customQueue.filter((id) => id === ex.id).length
                return (
                  <div
                    key={ex.id}
                    className="flex items-center gap-3 py-2"
                  >
                    <MoveKitVideo
                      slug={ex.slug}
                      alt={ex.name}
                      variant="thumb"
                      className="h-[46px] w-[76px] shrink-0 rounded-xl"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-bold text-white">
                        {ex.name}
                      </div>
                      <div className="mt-0.5 truncate text-xs text-white/60">
                        {ex.equipmentLabel}
                        {count > 0 ? ` · 已加入 ×${count}` : ''}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setCustomQueue((prev) => [...prev, ex.id])
                      }
                      className="pressable inline-flex min-h-10 shrink-0 items-center rounded-full border border-[#FF9F0A]/45 bg-[#FF9F0A]/15 px-3.5 text-xs font-bold text-[#FFB340]"
                    >
                      ＋加入
                    </button>
                  </div>
                )
              },
            )}
          </GlassCard>
        ))}
      </div>
    )
  }

  function pickSplit(nextSplitId: SplitId) {
    updateState((prev) => ({ ...prev, splitId: nextSplitId }))
    setOverridePlan(false)
    setSplitMenuOpen(false)
    onToast(`已切換做${SPLITS[nextSplitId].name}`)
  }

  function renderWeekStrip() {
    const now = new Date()
    const dayOfWeek = (now.getDay() + 6) % 7
    const labels = ['一', '二', '三', '四', '五', '六', '日']
    const todayStr = toDayStr()
    const mondayStr = addDays(todayStr, -dayOfWeek)
    const trainedDays = new Set(state.history.map((h) => h.date))
    const monthPrefix = todayStr.slice(0, 7)
    const monthDone = state.history.filter((h) =>
      h.date.startsWith(monthPrefix),
    ).length
    const pct = Math.min(1, monthDone / state.monthlyGoal)

    return (
      <GlassCard className="flex flex-col gap-3.5 p-4">
        <div className="grid grid-cols-7 gap-1">
          {labels.map((lbl, i) => {
            const dStr = addDays(mondayStr, i)
            const isToday = dStr === todayStr
            const done = trainedDays.has(dStr)
            return (
              <div
                key={dStr}
                className="flex flex-col items-center gap-1.5 text-center"
              >
                <span
                  className={`text-[11px] font-bold ${
                    isToday ? 'text-[#FFB340]' : 'text-white/50'
                  }`}
                >
                  {lbl}
                </span>
                <span
                  className={`grid h-8 w-8 place-items-center rounded-full text-xs font-bold tabular-nums ${
                    done
                      ? 'bg-[#14B8A6]/25 text-[#2DD4BF] ring-1 ring-[#14B8A6]/50'
                      : isToday
                        ? 'bg-[#FF9F0A]/20 text-[#FFB340] ring-1 ring-[#FF9F0A]'
                        : 'bg-white/[0.05] text-white/60'
                  }`}
                >
                  {done ? <CheckIcon size={14} /> : Number(dStr.slice(8))}
                </span>
              </div>
            )
          })}
        </div>

        <div>
          <div className="flex items-baseline justify-between text-xs">
            <span className="font-semibold text-white/60">本月挑戰進度</span>
            <strong className="font-bold text-white tabular-nums">
              {monthDone} / {state.monthlyGoal} 次
            </strong>
          </div>
          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full w-full origin-left rounded-full bg-[linear-gradient(90deg,#FF9F0A,#FFB340)] transition-transform duration-300"
              style={{ transform: `scaleX(${pct.toFixed(3)})` }}
            />
          </div>
        </div>
      </GlassCard>
    )
  }

  function renderExerciseRow(ex: FitnessExercise, subtitle: string) {
    return (
      <button
        key={ex.id}
        type="button"
        onClick={() => setDetailExercise(ex)}
        className="pressable flex w-full items-center gap-3 py-2.5 text-left"
      >
        <MoveKitVideo
          slug={ex.slug}
          alt={ex.name}
          variant="thumb"
          className="h-[54px] w-[88px] shrink-0 rounded-xl shadow-[inset_0_0_0_1px_rgba(0,0,0,0.08),0_6px_18px_rgba(0,0,0,0.34)]"
        />
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-bold text-white">{ex.name}</div>
          <div className="mt-0.5 truncate text-xs text-white/60">
            {subtitle}
          </div>
        </div>
        <span className="shrink-0 text-white/40">
          <ChevronRightIcon size={16} />
        </span>
      </button>
    )
  }

  function renderTodayView() {
    const isRest = !!rec.day.isRest
    return (
      <div className="flex flex-col gap-4">
        {renderWeekStrip()}

        <GlassCard
          className={`flex flex-col gap-4 p-5 ${
            isRest ? 'border-[#14B8A6]/30' : ''
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <h2 className="text-2xl font-extrabold leading-tight tracking-tight text-white">
                {rec.day.title}
              </h2>
              <p className="mt-1 text-sm text-white/60">{rec.day.label}</p>
            </div>
            <div
              className={`grid h-[104px] w-[88px] shrink-0 place-items-center rounded-2xl ${
                isRest
                  ? 'bg-[radial-gradient(circle_at_50%_45%,rgba(20,184,166,0.16),transparent_72%)]'
                  : 'bg-[radial-gradient(circle_at_50%_45%,rgba(255,159,10,0.16),transparent_72%)]'
              }`}
            >
              <MuscleDiagram highlightParts={rec.day.parts} size="hero" />
            </div>
          </div>

          <div className="grid grid-cols-3 divide-x divide-white/10 border-y border-white/10 py-3">
            <div className="pr-2 text-left">
              <div className="text-sm font-extrabold text-white tabular-nums">
                {rec.estMin} 分鐘
              </div>
              <div className="mt-0.5 text-xs text-white/60">
                {rec.exercises.length} 個動作
              </div>
            </div>
            <div className="px-2 text-center">
              <div className="text-sm font-extrabold text-[#FFB340] tabular-nums">
                {rec.estKcal} kcal
              </div>
              <div className="mt-0.5 text-xs text-white/60">預計消耗</div>
            </div>
            <div className="pl-2 text-right">
              <div className="text-sm font-extrabold text-[#2DD4BF] tabular-nums">
                {countsTowardAllowance ? `+${rec.allowanceKcal}` : '已關閉'}
              </div>
              <div className="mt-0.5 text-xs text-white/60">CaLoMei 額度</div>
            </div>
          </div>

          <div
            className={`rounded-2xl border-l-2 px-3.5 py-3 ${
              isRest
                ? 'border-[#14B8A6] bg-[#14B8A6]/10'
                : 'border-[#FF9F0A] bg-[#FF9F0A]/10'
            }`}
          >
            <div
              className={`flex items-center gap-1.5 text-xs font-bold ${
                isRest ? 'text-[#2DD4BF]' : 'text-[#FFB340]'
              }`}
            >
              {isRest ? <WindIcon size={15} /> : <SparklesIcon size={15} />}
              <span>
                {isRest ? '點解今日建議休息？' : '點解今日練呢度？'}
              </span>
            </div>
            <ul className="mt-2 flex flex-col gap-1.5 text-xs leading-relaxed text-white/85">
              {rec.reasons.map((r, i) => (
                <li key={i} className="relative pl-3.5">
                  <span
                    aria-hidden
                    className={`absolute left-0 top-[0.55em] h-1.5 w-1.5 rounded-full ${
                      isRest ? 'bg-[#2DD4BF]' : 'bg-[#FF9F0A]'
                    }`}
                  />
                  {r}
                </li>
              ))}
            </ul>
          </div>

          {!isRest && (
            <div
              className="grid grid-cols-2 gap-1 rounded-2xl border border-white/10 bg-black/30 p-1"
              role="group"
              aria-label="器材偏好"
            >
              {(
                [
                  { id: 'machine', label: '健身室器械優先' },
                  { id: 'free', label: '啞鈴＋徒手' },
                ] as const
              ).map((m) => {
                const active = state.mode === m.id
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => updateState((prev) => ({ ...prev, mode: m.id }))}
                    className={`pressable relative min-h-10 rounded-xl px-2 text-xs font-bold whitespace-nowrap transition-colors ${
                      active ? 'text-[#FFB340]' : 'text-white/60'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="fitness-mode-pill"
                        transition={springPill}
                        className="absolute inset-0 rounded-xl border border-[#FF9F0A]/45 bg-[#FF9F0A]/20"
                      />
                    )}
                    <span className="relative">{m.label}</span>
                  </button>
                )
              })}
            </div>
          )}

          <div className="divide-y divide-white/[0.08]">
            {rec.exercises.map((ex) => {
              const targetText = ex.timedSec
                ? `${ex.sets} 組 × ${ex.timedSec} 秒`
                : `${ex.sets} 組 × ${ex.reps} 下`
              return renderExerciseRow(
                ex,
                `${ex.equipmentLabel} · ${targetText}`,
              )
            })}
          </div>

          <div className="flex flex-col gap-1">
            <GlassButton
              variant={isRest ? 'teal' : 'amber'}
              onClick={() =>
                setActiveSession({
                  title: rec.day.title,
                  splitId: rec.split.id,
                  dayKey: rec.day.key,
                  bodyParts: rec.day.parts,
                  isRest,
                  exercises: rec.exercises,
                })
              }
              className="pressable inline-flex min-h-[54px] w-full items-center justify-center gap-2 rounded-2xl text-base"
            >
              <PlayIcon size={18} />
              <span>
                {isRest ? '開始 10 分鐘恢復伸展' : '開始今日訓練'}
              </span>
            </GlassButton>
            {isRest ? (
              <button
                type="button"
                onClick={() => {
                  setOverridePlan(true)
                  onToast('已跳過休息日，改為顯示下一個已恢復部位')
                }}
                className="pressable inline-flex min-h-11 w-full items-center justify-center gap-1 rounded-xl text-xs font-semibold text-white/60"
              >
                <span>精力夠？跳過休息日改練部位</span>
                <ChevronRightIcon size={14} />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setSubtab('browse')
                  setSelectedBodyPart(null)
                }}
                className="pressable inline-flex min-h-11 w-full items-center justify-center gap-1 rounded-xl text-xs font-semibold text-white/60"
              >
                <span>想練其他部位？自己揀</span>
                <ChevronRightIcon size={14} />
              </button>
            )}
          </div>
        </GlassCard>
      </div>
    )
  }

  function renderBrowseView() {
    if (selectedBodyPart) {
      const part = BODY_PART_MAP[selectedBodyPart]
      const list = FITNESS_EXERCISES.filter(
        (e) => e.bodyPart === selectedBodyPart,
      )
      const estMin = estimateMinutes(list, false)
      const estKcal = estimateFitnessKcal(estMin, weightKg, false)
      const recPct = getRecoveryPercent(state.history, selectedBodyPart)

      return (
        <div className="flex flex-col gap-4">
          <GlassCard className="flex flex-col gap-3.5 p-5">
            <button
              type="button"
              onClick={() => setSelectedBodyPart(null)}
              className="pressable inline-flex min-h-10 items-center gap-1 self-start rounded-xl px-1 text-xs font-bold text-white/60"
            >
              <ChevronLeftIcon size={16} />
              <span>返回部位圖鑑</span>
            </button>

            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <h2 className="text-2xl font-extrabold leading-tight tracking-tight text-white">
                  {part.name}動作圖鑑
                </h2>
                <p className="mt-1 text-sm text-white/60">
                  {part.en} · {list.length} 個新手友善動作
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs font-bold tabular-nums">
                  <span className="text-white/80">約 {estMin} 分鐘</span>
                  <span className="text-white/30">·</span>
                  <span className="text-[#FFB340]">約 {estKcal} kcal</span>
                  <span className="text-white/30">·</span>
                  <span
                    className={
                      recPct >= 90 ? 'text-[#2DD4BF]' : 'text-[#FFB340]'
                    }
                  >
                    恢復 {recPct}%
                  </span>
                </div>
              </div>
              <div className="grid h-[104px] w-[88px] shrink-0 place-items-center rounded-2xl bg-[radial-gradient(circle_at_50%_45%,rgba(255,159,10,0.16),transparent_72%)]">
                <MuscleDiagram
                  highlightParts={part.id}
                  forcedView={part.view}
                  size="hero"
                />
              </div>
            </div>

            <GlassButton
              variant="amber"
              onClick={() => startBodyPartWorkout(part.id)}
              className="pressable inline-flex min-h-[54px] w-full items-center justify-center gap-2 rounded-2xl text-base"
            >
              <PlayIcon size={18} />
              <span>開始{part.name}訓練</span>
            </GlassButton>
          </GlassCard>

          <GlassCard className="flex flex-col gap-2 p-5">
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="text-base font-extrabold text-white">
                揀動作睇示範動畫同機設定
              </h3>
              <span className="shrink-0 text-xs text-white/60">撳入去睇教學</span>
            </div>
            <div className="divide-y divide-white/[0.08]">
              {list.map((ex) => {
                const targetText = ex.timedSec
                  ? `${ex.sets} 組 × ${ex.timedSec} 秒`
                  : `${ex.sets} 組 × ${ex.reps} 下`
                return renderExerciseRow(
                  ex,
                  `${ex.equipmentLabel} · ${targetText}`,
                )
              })}
            </div>
          </GlassCard>
        </div>
      )
    }

    const q = search.trim().toLowerCase()
    const isFiltering = q.length > 0 || equipFilter !== 'all'
    const matches = isFiltering
      ? FITNESS_EXERCISES.filter((ex) => {
          if (equipFilter !== 'all' && ex.equipment !== equipFilter) return false
          if (!q) return true
          return (
            ex.name.toLowerCase().includes(q) ||
            ex.en.toLowerCase().includes(q) ||
            ex.equipmentLabel.toLowerCase().includes(q) ||
            ex.muscles.toLowerCase().includes(q) ||
            (BODY_PART_MAP[ex.bodyPart]?.name ?? '').toLowerCase().includes(q)
          )
        })
      : []

    return (
      <div className="flex flex-col gap-3.5">
        <div className="relative flex items-center">
          <span className="pointer-events-none absolute left-3.5 text-white/40">
            <SearchIcon size={17} />
          </span>
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="搜尋動作、器械（推胸 / Leg Press）"
            aria-label="搜尋動作或器械"
            className="glass-input min-h-11 rounded-2xl pl-10 pr-11"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="清除搜尋"
              className="pressable absolute right-1.5 grid h-8 w-8 place-items-center rounded-full bg-white/10 text-white/70"
            >
              <XIcon size={15} />
            </button>
          )}
        </div>

        <div
          className="no-scrollbar flex items-center gap-1.5 overflow-x-auto rounded-2xl border border-white/10 bg-black/30 p-1"
          role="group"
          aria-label="篩選器材"
        >
          {EQUIP_FILTERS.map((f) => {
            const active = equipFilter === f.id
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => setEquipFilter(f.id)}
                className={`pressable relative min-h-9 shrink-0 rounded-xl px-3 text-xs font-bold whitespace-nowrap transition-colors ${
                  active ? 'text-[#FFB340]' : 'text-white/60'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="fitness-equip-pill"
                    transition={springPill}
                    className="absolute inset-0 rounded-xl border border-[#FF9F0A]/45 bg-[#FF9F0A]/20"
                  />
                )}
                <span className="relative">{f.label}</span>
              </button>
            )
          })}
        </div>

        {isFiltering ? (
          matches.length === 0 ? (
            <GlassCard className="flex flex-col items-center gap-2.5 px-5 py-8 text-center">
              <div className="grid h-12 w-12 place-items-center rounded-full border border-white/15 bg-white/[0.06] text-white/60">
                <SearchIcon size={20} />
              </div>
              <strong className="text-base font-extrabold text-white">
                搵唔到符合條件嘅動作
              </strong>
              <span className="max-w-[26ch] text-sm text-white/60">
                試下轉用「全部」器材或換個關鍵字，例如「推胸」、「划船」、「腿」。
              </span>
              <button
                type="button"
                onClick={() => {
                  setSearch('')
                  setEquipFilter('all')
                }}
                className="pressable mt-1 min-h-10 rounded-full border border-white/15 bg-white/[0.08] px-4 text-xs font-bold text-white"
              >
                重設搜尋條件
              </button>
            </GlassCard>
          ) : (
            <GlassCard className="flex flex-col gap-2 p-5">
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="text-base font-extrabold text-white">搜尋結果</h3>
                <span className="text-xs text-white/60 tabular-nums">
                  {matches.length} 個動作
                </span>
              </div>
              <div className="divide-y divide-white/[0.08]">
                {matches.map((ex) =>
                  renderExerciseRow(
                    ex,
                    `${BODY_PART_MAP[ex.bodyPart]?.name ?? ''} · ${ex.equipmentLabel}`,
                  ),
                )}
              </div>
            </GlassCard>
          )
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {BODY_PARTS.map((part, idx) => {
              const count = FITNESS_EXERCISES.filter(
                (e) => e.bodyPart === part.id,
              ).length
              const ago = getLastTrainedDaysAgo(state.history, part.id)
              let statusText = '未練過 · 隨時可操'
              let isAmber = false
              if (ago === 0) {
                statusText = '今日已練 · 記得伸展'
                isAmber = true
              } else if (ago === 1) {
                statusText = '尋日練過 · 恢復中'
                isAmber = true
              } else if (ago !== null) {
                statusText = `${ago} 日前練過 · 已恢復`
              }
              return (
                <button
                  key={part.id}
                  type="button"
                  onClick={() => {
                    setSelectedBodyPart(part.id)
                    window.scrollTo({ top: 0, behavior: 'smooth' })
                  }}
                  className={`pressable glass-card flex min-h-[112px] w-full items-center justify-between gap-3 rounded-[1.35rem] px-4 py-3.5 text-left ${
                    idx === BODY_PARTS.length - 1 ? 'md:col-span-2' : ''
                  }`}
                  style={{
                    background:
                      'linear-gradient(118deg, rgba(255,255,255,0.075) 0%, rgba(20,17,14,0.88) 70%, rgba(255,159,10,0.07) 100%)',
                  }}
                >
                  <div className="min-w-0 flex-1">
                    <div className="text-base font-extrabold text-white">
                      {part.name}
                    </div>
                    <div className="mt-0.5 text-xs font-semibold text-white/60">
                      {part.en} · {count} 個動作
                    </div>
                    <div
                      className={`mt-2 text-xs font-bold ${
                        isAmber ? 'text-[#FFB340]' : 'text-[#2DD4BF]'
                      }`}
                    >
                      {statusText}
                    </div>
                  </div>
                  <div className="grid h-[92px] w-[96px] shrink-0 place-items-center rounded-2xl bg-[radial-gradient(circle_at_50%_48%,rgba(255,159,10,0.14),transparent_72%)]">
                    <MuscleDiagram
                      highlightParts={part.id}
                      forcedView={part.view}
                      size="card"
                    />
                  </div>
                </button>
              )
            })}
          </div>
        )}
      </div>
    )
  }

  function renderLogView() {
    const now = new Date()
    const year = now.getFullYear()
    const month = now.getMonth()
    const firstDay = new Date(year, month, 1)
    const startOffset = (firstDay.getDay() + 6) % 7
    const daysInMonth = new Date(year, month + 1, 0).getDate()
    const todayStr = toDayStr()
    const monthPrefix = todayStr.slice(0, 7)

    const byDate: Record<string, WorkoutRecord[]> = {}
    for (const h of state.history) {
      if (!byDate[h.date]) byDate[h.date] = []
      byDate[h.date].push(h)
    }

    const monthHistory = state.history.filter((h) =>
      h.date.startsWith(monthPrefix),
    )
    const monthTotalKcal = monthHistory.reduce(
      (acc, h) => acc + (h.kcal || 0),
      0,
    )
    const monthTotalMin = monthHistory.reduce(
      (acc, h) => acc + (h.durationMin || 0),
      0,
    )
    const selLogs = byDate[selectedCalDay] ?? []
    const recent = getSortedHistory(state.history).slice(0, 8)
    const weekdays = ['一', '二', '三', '四', '五', '六', '日']

    return (
      <div className="flex flex-col gap-4">
        <GlassCard className="flex flex-col gap-3.5 p-5">
          <div>
            <h2 className="text-base font-extrabold text-white">
              {year} 年 {month + 1} 月訓練日曆
            </h2>
            <p className="mt-0.5 text-xs text-white/60 tabular-nums">
              本月已完成 {monthHistory.length} 次 · {monthTotalMin} 分鐘 ·{' '}
              {monthTotalKcal} kcal
            </p>
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {weekdays.map((w) => (
              <div
                key={w}
                className="pb-1 text-center text-xs font-semibold text-white/40"
              >
                {w}
              </div>
            ))}
            {Array.from({ length: startOffset }, (_, i) => (
              <div key={`pad-${i}`} />
            ))}
            {Array.from({ length: daysInMonth }, (_, i) => {
              const d = i + 1
              const dStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`
              const trained = !!byDate[dStr]
              const isToday = dStr === todayStr
              const isSel = dStr === selectedCalDay
              return (
                <button
                  key={dStr}
                  type="button"
                  onClick={() => setSelectedCalDay(dStr)}
                  className={`pressable grid aspect-square min-h-10 place-items-center rounded-xl text-xs font-bold tabular-nums md:aspect-auto md:h-11 ${
                    isSel
                      ? 'border border-[#FF9F0A] bg-[#FF9F0A]/25 text-white'
                      : trained
                        ? 'border border-[#14B8A6]/45 bg-[#14B8A6]/20 text-[#2DD4BF]'
                        : isToday
                          ? 'bg-white/[0.04] text-[#FFB340] ring-1 ring-inset ring-[#FF9F0A]'
                          : 'bg-white/[0.04] text-white/60'
                  }`}
                >
                  {d}
                </button>
              )
            })}
          </div>

          {selLogs.length > 0 ? (
            <div className="flex flex-col gap-2">
              {selLogs.map((h) => (
                <div key={h.id} className="glass-inset px-3.5 py-3">
                  <div className="flex items-baseline justify-between gap-2">
                    <strong className="text-sm font-bold text-white">
                      {formatShortDate(h.date)} · {h.title}
                    </strong>
                    <span className="inline-flex shrink-0 items-center gap-1 text-xs font-bold text-[#FFB340] tabular-nums">
                      <FlameIcon size={13} className="text-[#FF9F0A]" />
                      {h.kcal} kcal
                    </span>
                  </div>
                  <div className="mt-1 text-xs text-white/60">
                    {h.durationMin} 分鐘 · {h.setsDone} 組 ·{' '}
                    {h.bodyParts
                      .map((id) => BODY_PART_MAP[id]?.name || '恢復')
                      .join('、')}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="glass-inset flex items-center gap-2 px-3.5 py-3 text-xs text-white/60">
              <CalendarIcon size={15} className="shrink-0" />
              <span>{formatShortDate(selectedCalDay)}未有訓練記錄。</span>
            </div>
          )}
        </GlassCard>

        <GlassCard className="flex flex-col gap-3 p-5">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="text-base font-extrabold text-white">肌肉恢復狀態</h2>
            <span className="text-xs text-white/60">避免連續操同一部位</span>
          </div>
          <div className="flex flex-col gap-3">
            {BODY_PARTS.map((part) => {
              const pct = getRecoveryPercent(state.history, part.id)
              const ago = getLastTrainedDaysAgo(state.history, part.id)
              const label =
                ago === null
                  ? '隨時可練'
                  : ago === 0
                    ? '今日已練'
                    : `${ago} 日前`
              const ready = pct >= 90
              return (
                <div key={part.id} className="flex flex-col gap-1.5">
                  <div className="flex items-baseline justify-between text-xs">
                    <strong className="text-sm font-bold text-white">
                      {part.name}
                    </strong>
                    <span
                      className={`font-bold tabular-nums ${
                        ready ? 'text-[#2DD4BF]' : 'text-[#FFB340]'
                      }`}
                    >
                      {label} · {pct}%
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                    <div
                      className={`h-full w-full origin-left rounded-full transition-transform duration-300 ${
                        ready
                          ? 'bg-[linear-gradient(90deg,#14B8A6,#2DD4BF)]'
                          : 'bg-[linear-gradient(90deg,#FF9F0A,#FFB340)]'
                      }`}
                      style={{ transform: `scaleX(${(pct / 100).toFixed(2)})` }}
                    />
                  </div>
                </div>
              )
            })}
          </div>
        </GlassCard>

        <GlassCard className="flex flex-col gap-2 p-5">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="text-base font-extrabold text-white">最近訓練記錄</h2>
            <span className="text-xs text-white/60 tabular-nums">
              共 {state.history.length} 次
            </span>
          </div>
          {recent.length > 0 ? (
            <div className="divide-y divide-white/[0.08]">
              {recent.map((h) => (
                <div
                  key={h.id}
                  className="flex items-center justify-between gap-3 py-3"
                >
                  <div className="min-w-0">
                    <div className="truncate text-sm font-bold text-white">
                      {h.title}
                    </div>
                    <div className="mt-0.5 text-xs text-white/60 tabular-nums">
                      {formatShortDate(h.date)} · {h.durationMin} 分鐘 ·{' '}
                      {h.setsDone} 組
                    </div>
                  </div>
                  <span className="inline-flex shrink-0 items-center gap-1 text-xs font-bold text-[#FFB340] tabular-nums">
                    <FlameIcon size={13} className="text-[#FF9F0A]" />
                    {h.kcal} kcal
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2.5 px-3 py-6 text-center">
              <div className="grid h-12 w-12 place-items-center rounded-full border border-white/15 bg-white/[0.06] text-white/60">
                <DumbbellIcon size={20} />
              </div>
              <strong className="text-base font-extrabold text-white">
                未有訓練記錄
              </strong>
              <span className="max-w-[26ch] text-sm text-white/60">
                去「今日推薦」開始第一次訓練啦。
              </span>
              <button
                type="button"
                onClick={() => setSubtab('today')}
                className="pressable mt-1 min-h-10 rounded-full border border-white/15 bg-white/[0.08] px-4 text-xs font-bold text-white"
              >
                前往今日推薦
              </button>
            </div>
          )}
        </GlassCard>
      </div>
    )
  }

  return (
    <div className="mx-auto flex max-w-lg flex-col gap-4 px-4 pb-28 pt-2 md:max-w-2xl md:px-6 md:pb-12">
      {/* Page header controls */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h1 className="text-xl font-extrabold tracking-tight text-white">
            健身
          </h1>
          <button
            type="button"
            onClick={() => setSubtab('log')}
            aria-label="連續訓練日數"
            className="pressable glass-pill inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold text-[#FFB340] whitespace-nowrap"
          >
            <FlameIcon size={13} className="text-[#FF9F0A]" />
            <span className="tabular-nums">{streak}</span>
          </button>
        </div>

        <div className="relative">
          <button
            type="button"
            onClick={() => setSplitMenuOpen((v) => !v)}
            aria-expanded={splitMenuOpen}
            aria-haspopup="menu"
            className="pressable glass-pill inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold text-white whitespace-nowrap"
          >
            <span>{split.short}</span>
            <ChevronDownIcon size={13} className="text-white/60" />
          </button>
          {splitMenuOpen && (
            <>
              <button
                type="button"
                aria-label="關閉課表選單"
                className="fixed inset-0 z-40 cursor-default"
                onClick={() => setSplitMenuOpen(false)}
              />
              <div
                role="menu"
                className="glass-card absolute right-0 z-50 mt-2 w-64 p-1.5"
              >
                {Object.values(SPLITS).map((s) => {
                  const active = s.id === state.splitId
                  return (
                    <button
                      key={s.id}
                      type="button"
                      role="menuitem"
                      onClick={() => pickSplit(s.id)}
                      className={`pressable flex w-full flex-col gap-0.5 rounded-2xl px-3 py-2.5 text-left ${
                        active ? 'bg-[#FF9F0A]/20 text-white' : 'text-white/80'
                      }`}
                    >
                      <strong className="flex items-center justify-between text-sm font-bold">
                        <span>{s.name}</span>
                        {active && (
                          <span className="text-[#FF9F0A]">
                            <CheckIcon size={15} />
                          </span>
                        )}
                      </strong>
                      <span className="text-xs text-white/60">{s.desc}</span>
                    </button>
                  )
                })}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Sub-view segmented tabs */}
      <div
        className="grid grid-cols-4 gap-1 rounded-2xl border border-white/10 bg-black/30 p-1"
        role="tablist"
        aria-label="健身分頁"
      >
        {(
          [
            { id: 'today', label: '今日推薦' },
            { id: 'custom', label: '自由組合' },
            { id: 'browse', label: '部位圖鑑' },
            { id: 'log', label: '訓練記錄' },
          ] as const
        ).map((item) => {
          const active = subtab === item.id
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                setSubtab(item.id)
                if (item.id === 'browse') setSelectedBodyPart(null)
              }}
              className={`pressable relative min-h-10 rounded-xl px-2 text-xs font-bold whitespace-nowrap transition-colors ${
                active ? 'text-[#FFB340]' : 'text-white/60'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="fitness-subtab-pill"
                  transition={springPill}
                  className="absolute inset-0 rounded-xl border border-[#FF9F0A]/45 bg-[#FF9F0A]/20"
                />
              )}
              <span className="relative">{item.label}</span>
            </button>
          )
        })}
      </div>

      {/* Sub-view content */}
      <motion.div
        key={`${subtab}-${selectedBodyPart ?? 'root'}`}
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: DUR.quick, ease: easeOutExpo }}
      >
        {subtab === 'today'
          ? renderTodayView()
          : subtab === 'custom'
            ? renderCustomView()
            : subtab === 'browse'
              ? renderBrowseView()
              : renderLogView()}
      </motion.div>

      <ExerciseDetailSheet
        exercise={detailExercise}
        onClose={() => setDetailExercise(null)}
        onStartSingle={startSingleExercise}
        onStartPart={(partId) => {
          setDetailExercise(null)
          startBodyPartWorkout(partId)
        }}
      />

      <WorkoutSessionOverlay
        plan={activeSession}
        weightKg={weightKg}
        countsTowardAllowance={countsTowardAllowance}
        soundOn={state.soundOn}
        onToggleSound={() =>
          updateState((prev) => {
            const nextSound = !prev.soundOn
            onToast(nextSound ? '已開啟計時提示音' : '已靜音')
            return { ...prev, soundOn: nextSound }
          })
        }
        onComplete={handleSessionComplete}
        onClose={() => setActiveSession(null)}
      />
    </div>
  )
}
