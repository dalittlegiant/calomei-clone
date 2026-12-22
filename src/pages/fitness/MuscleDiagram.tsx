// 肌肉部位 SVG 圖（由 calomei-fitness-prototype 移植，純向量＋feGaussianBlur，無 feDisplacementMap）。
import { useId } from 'react'
import { BODY_PART_MAP, type BodyPartId } from '../../data/fitnessData'

interface Props {
  highlightParts: Array<BodyPartId | 'rest'> | BodyPartId | 'rest'
  forcedView?: 'front' | 'back'
  size?: 'card' | 'hero'
}

export default function MuscleDiagram({
  highlightParts,
  forcedView,
  size = 'card',
}: Props) {
  const uid = useId().replace(/:/g, '')
  const list = Array.isArray(highlightParts) ? highlightParts : [highlightParts]
  const isRest = list.length === 1 && list[0] === 'rest'
  const firstId = list[0]
  const first = firstId && firstId !== 'rest' ? BODY_PART_MAP[firstId] : undefined
  const view = forcedView ?? (first ? first.view : 'front')
  const isBack = view === 'back'

  const hotId = `mg-hot-${uid}`
  const bodyId = `mg-body-${uid}`
  const glowId = `mg-glow-${uid}`
  const hotUrl = `url(#${hotId})`
  const bodyUrl = `url(#${bodyId})`
  const hotFilter = isRest ? undefined : `url(#${glowId})`

  const width = size === 'hero' ? 80 : 82
  const height = size === 'hero' ? 96 : 88

  const defs = (
    <defs>
      <linearGradient id={hotId} x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#FFB340" />
        <stop offset="55%" stopColor="#FF6B35" />
        <stop offset="100%" stopColor="#D9481E" />
      </linearGradient>
      <linearGradient id={bodyId} x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor="rgba(220,224,232,0.22)" />
        <stop offset="100%" stopColor="rgba(120,126,136,0.16)" />
      </linearGradient>
      <filter id={glowId} x="-30%" y="-30%" width="160%" height="160%">
        <feGaussianBlur stdDeviation="2.2" result="blur" />
        <feMerge>
          <feMergeNode in="blur" />
          <feMergeNode in="SourceGraphic" />
        </feMerge>
      </filter>
    </defs>
  )

  if (isBack) {
    const backOn = list.includes('back')
    const glutesOn = list.includes('glutes')
    const shouldersOn = list.includes('shoulders')
    const armsOn = list.includes('arms')
    const legsOn = list.includes('legs')
    return (
      <svg width={width} height={height} viewBox="0 0 100 120" fill="none" aria-hidden>
        {defs}
        <circle cx="50" cy="11" r="7.2" fill={bodyUrl} />
        <rect x="45.5" y="17" width="9" height="7" rx="3" fill={bodyUrl} />
        <path d="M31 27 Q50 20 69 27 L72 44 L64 68 L36 68 L28 44 Z" fill={bodyUrl} />
        <path
          d="M29 27 Q20 31 18 45 L16 66 Q16 70 21 69 L25 49 L31 35 Z"
          fill={armsOn ? hotUrl : bodyUrl}
          filter={armsOn ? hotFilter : undefined}
        />
        <path
          d="M71 27 Q80 31 82 45 L84 66 Q84 70 79 69 L75 49 L69 35 Z"
          fill={armsOn ? hotUrl : bodyUrl}
          filter={armsOn ? hotFilter : undefined}
        />
        <path
          d="M36 74 L48 74 L47 109 Q46 115 41 115 Q36 114 35 106 L34 86 Z"
          fill={legsOn ? hotUrl : bodyUrl}
          filter={legsOn ? hotFilter : undefined}
        />
        <path
          d="M52 74 L64 74 L66 86 L65 106 Q64 114 59 115 Q54 115 53 109 Z"
          fill={legsOn ? hotUrl : bodyUrl}
          filter={legsOn ? hotFilter : undefined}
        />
        <path
          d="M41 24 L50 20 L59 24 L56 38 L50 42 L44 38 Z"
          fill={backOn ? hotUrl : 'rgba(210,214,222,0.22)'}
          filter={backOn ? hotFilter : undefined}
        />
        <path
          d="M34 33 L46 39 L47 62 L37 59 L31 44 Z"
          fill={backOn ? hotUrl : 'rgba(210,214,222,0.22)'}
          filter={backOn ? hotFilter : undefined}
        />
        <path
          d="M66 33 L54 39 L53 62 L63 59 L69 44 Z"
          fill={backOn ? hotUrl : 'rgba(210,214,222,0.22)'}
          filter={backOn ? hotFilter : undefined}
        />
        <ellipse
          cx="29"
          cy="31"
          rx="6.5"
          ry="5.5"
          transform="rotate(-18 29 31)"
          fill={shouldersOn ? hotUrl : 'rgba(210,214,222,0.22)'}
          filter={shouldersOn ? hotFilter : undefined}
        />
        <ellipse
          cx="71"
          cy="31"
          rx="6.5"
          ry="5.5"
          transform="rotate(18 71 31)"
          fill={shouldersOn ? hotUrl : 'rgba(210,214,222,0.22)'}
          filter={shouldersOn ? hotFilter : undefined}
        />
        <ellipse
          cx="42.5"
          cy="70"
          rx="8.8"
          ry="8.2"
          fill={glutesOn ? hotUrl : 'rgba(210,214,222,0.24)'}
          filter={glutesOn ? hotFilter : undefined}
        />
        <ellipse
          cx="57.5"
          cy="70"
          rx="8.8"
          ry="8.2"
          fill={glutesOn ? hotUrl : 'rgba(210,214,222,0.24)'}
          filter={glutesOn ? hotFilter : undefined}
        />
      </svg>
    )
  }

  const chestOn = list.includes('chest')
  const shouldersOn = list.includes('shoulders')
  const armsOn = list.includes('arms')
  const coreOn = list.includes('core')
  const legsOn = list.includes('legs')
  const glutesOn = list.includes('glutes')
  const restColor = 'rgba(20, 184, 166, 0.45)'

  return (
    <svg width={width} height={height} viewBox="0 0 100 120" fill="none" aria-hidden>
      {defs}
      <circle cx="50" cy="11" r="7.2" fill={isRest ? restColor : bodyUrl} />
      <rect x="45.5" y="17" width="9" height="7" rx="3" fill={isRest ? restColor : bodyUrl} />
      <path d="M31 27 Q50 21 69 27 L71 45 L63 69 L37 69 L29 45 Z" fill={bodyUrl} />
      <path
        d="M29 27 Q20 31 18 45 L16 66 Q16 70 21 69 L25 49 L31 35 Z"
        fill={armsOn ? hotUrl : isRest ? restColor : bodyUrl}
        filter={armsOn ? hotFilter : undefined}
      />
      <path
        d="M71 27 Q80 31 82 45 L84 66 Q84 70 79 69 L75 49 L69 35 Z"
        fill={armsOn ? hotUrl : isRest ? restColor : bodyUrl}
        filter={armsOn ? hotFilter : undefined}
      />
      <path
        d="M37 70 L49 70 L48 92 Q47.5 114 42 115 Q37 114 35.5 104 L34.5 84 Z"
        fill={legsOn ? hotUrl : isRest ? restColor : bodyUrl}
        filter={legsOn ? hotFilter : undefined}
      />
      <path
        d="M51 70 L63 70 L65.5 84 L64.5 104 Q63 114 58 115 Q52.5 114 52 92 Z"
        fill={legsOn ? hotUrl : isRest ? restColor : bodyUrl}
        filter={legsOn ? hotFilter : undefined}
      />
      <ellipse
        cx="29"
        cy="31"
        rx="7"
        ry="6"
        transform="rotate(-18 29 31)"
        fill={shouldersOn ? hotUrl : isRest ? restColor : 'rgba(210,214,222,0.22)'}
        filter={shouldersOn ? hotFilter : undefined}
      />
      <ellipse
        cx="71"
        cy="31"
        rx="7"
        ry="6"
        transform="rotate(18 71 31)"
        fill={shouldersOn ? hotUrl : isRest ? restColor : 'rgba(210,214,222,0.22)'}
        filter={shouldersOn ? hotFilter : undefined}
      />
      <path
        d="M34 30 Q42 27 49 30 L49 42 Q41 44 33 40 Z"
        fill={chestOn ? hotUrl : isRest ? restColor : 'rgba(210,214,222,0.24)'}
        filter={chestOn ? hotFilter : undefined}
      />
      <path
        d="M66 30 Q58 27 51 30 L51 42 Q59 44 67 40 Z"
        fill={chestOn ? hotUrl : isRest ? restColor : 'rgba(210,214,222,0.24)'}
        filter={chestOn ? hotFilter : undefined}
      />
      <g
        fill={coreOn ? hotUrl : isRest ? 'rgba(20,184,166,0.72)' : 'rgba(210,214,222,0.2)'}
        filter={coreOn ? hotFilter : undefined}
      >
        <rect x="42.5" y="45" width="6.5" height="6" rx="2" />
        <rect x="51" y="45" width="6.5" height="6" rx="2" />
        <rect x="42.5" y="52.5" width="6.5" height="6" rx="2" />
        <rect x="51" y="52.5" width="6.5" height="6" rx="2" />
        <rect x="43" y="60" width="6" height="6.5" rx="2.5" />
        <rect x="51" y="60" width="6" height="6.5" rx="2.5" />
      </g>
      {glutesOn && (
        <path
          d="M36 69 L49 71 L49 75 L35 74 Z M64 69 L51 71 L51 75 L65 74 Z"
          fill={hotUrl}
          filter={hotFilter}
        />
      )}
    </svg>
  )
}
