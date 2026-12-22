// 動作詳情底部彈窗 — 使用共用 GlassModal（AnimatePresence 內置）。
import { GlassButton, GlassModal } from '../../components/ui'
import {
  InfoIcon,
  PlayIcon,
  WrenchIcon,
  XIcon,
} from '../../components/icons'
import {
  BODY_PART_MAP,
  type BodyPartId,
  type FitnessExercise,
} from '../../data/fitnessData'
import MoveKitVideo from './MoveKitVideo'

interface Props {
  exercise: FitnessExercise | null
  onClose: () => void
  onStartSingle: (ex: FitnessExercise) => void
  onStartPart: (partId: BodyPartId) => void
}

export default function ExerciseDetailSheet({
  exercise,
  onClose,
  onStartSingle,
  onStartPart,
}: Props) {
  const part = exercise ? BODY_PART_MAP[exercise.bodyPart] : null
  const targetText = exercise
    ? exercise.timedSec
      ? `${exercise.timedSec} 秒 / 組`
      : `${exercise.reps} 下 / 組`
    : ''

  return (
    <GlassModal open={!!exercise} onClose={onClose} variant="sheet">
      {exercise && (
        <div className="flex flex-col gap-4">
          <div className="mx-auto mb-0.5 h-1 w-10 rounded-full bg-white/25" />

          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="text-xl font-extrabold leading-tight tracking-tight text-white">
                {exercise.name}
              </h2>
              <p className="mt-0.5 text-sm text-white/60">
                {exercise.en} · {exercise.equipmentLabel}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="關閉"
              className="pressable flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/15 bg-white/[0.09] text-white"
            >
              <XIcon size={18} />
            </button>
          </div>

          <div className="flex w-full flex-col items-center gap-2 rounded-2xl border border-white/[0.06] bg-black/30 px-3 pt-3.5 pb-2.5">
            <MoveKitVideo
              slug={exercise.slug}
              alt={exercise.name}
              variant="stage"
              className="aspect-video w-full max-w-[360px] rounded-2xl shadow-[inset_0_0_0_1px_rgba(0,0,0,0.08),0_12px_30px_rgba(0,0,0,0.4)]"
            />
            <div className="text-center text-xs text-white/40">
              3D 示範動畫 © MoveKit（評估預覽） · {exercise.muscles}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div className="glass-inset flex flex-col gap-0.5 px-2 py-2.5 text-center">
              <span className="text-xs text-white/60">建議組數</span>
              <strong className="text-sm font-bold text-white tabular-nums">
                {exercise.sets} 組
              </strong>
            </div>
            <div className="glass-inset flex flex-col gap-0.5 px-2 py-2.5 text-center">
              <span className="text-xs text-white/60">每組目標</span>
              <strong className="text-sm font-bold text-white tabular-nums">
                {targetText}
              </strong>
            </div>
            <div className="glass-inset flex flex-col gap-0.5 px-2 py-2.5 text-center">
              <span className="text-xs text-white/60">組間休息</span>
              <strong className="text-sm font-bold text-white tabular-nums">
                {exercise.restSec} 秒
              </strong>
            </div>
          </div>

          <div className="glass-inset-teal flex flex-col gap-2 p-3.5">
            <div className="flex items-center gap-1.5 text-sm font-bold text-[#2DD4BF]">
              <WrenchIcon size={15} />
              <span>點較部機？新手上機設定</span>
            </div>
            <ul className="flex flex-col gap-2 text-sm leading-relaxed text-white/90">
              {exercise.setup.map((line, i) => (
                <li key={i} className="relative pl-4">
                  <span
                    aria-hidden
                    className="absolute left-0 top-[0.55em] h-1.5 w-1.5 rounded-[2px] bg-[#2DD4BF]"
                  />
                  {line}
                </li>
              ))}
            </ul>
            <div className="pt-0.5 text-sm font-bold text-[#2DD4BF]">
              {exercise.weightHint}
            </div>
          </div>

          <div className="flex flex-col gap-2.5">
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="text-base font-extrabold text-white">動作步驟</h3>
              <span className="text-xs font-bold text-[#FF9F0A]">
                {exercise.breath}
              </span>
            </div>
            <ol className="flex flex-col gap-2.5">
              {exercise.steps.map((step, idx) => (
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

          <div className="glass-inset-amber flex items-start gap-2 px-3.5 py-3">
            <span className="mt-0.5 shrink-0 text-[#FF9F0A]">
              <InfoIcon size={15} />
            </span>
            <div className="text-sm leading-relaxed text-white/90">
              <strong className="text-[#FF9F0A]">新手避坑提醒：</strong>
              {exercise.pitfall}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <GlassButton
              variant="glass"
              onClick={() => onStartSingle(exercise)}
              className="pressable min-h-12 rounded-2xl px-3 text-sm"
            >
              只練呢個動作
            </GlassButton>
            <GlassButton
              variant="amber"
              onClick={() => onStartPart(exercise.bodyPart)}
              className="pressable inline-flex min-h-12 items-center justify-center gap-1.5 rounded-2xl px-3 text-sm"
            >
              <PlayIcon size={16} />
              <span>練成組{part?.name ?? ''}</span>
            </GlassButton>
          </div>
        </div>
      )}
    </GlassModal>
  )
}
