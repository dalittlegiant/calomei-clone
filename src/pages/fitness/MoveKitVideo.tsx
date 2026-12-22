// MoveKit 3D 動作示範短片（hotlink previews.movekit.com + poster + IntersectionObserver 離屏暫停）。
import { useEffect, useRef, useState } from 'react'
import { MEDIA_CDN_BASE } from '../../data/fitnessData'

interface Props {
  slug: string
  alt: string
  variant?: 'thumb' | 'stage'
  className?: string
}

let sharedObserver: IntersectionObserver | null = null

function ensurePlay(video: HTMLVideoElement): void {
  video.muted = true
  video.defaultMuted = true
  video.playsInline = true
  const p = video.play()
  if (p && typeof p.catch === 'function') p.catch(() => {})
}

function getThumbObserver(): IntersectionObserver | null {
  if (typeof window === 'undefined' || !('IntersectionObserver' in window)) {
    return null
  }
  if (!sharedObserver) {
    sharedObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const video = entry.target as HTMLVideoElement
          if (entry.isIntersecting) ensurePlay(video)
          else if (!video.paused) video.pause()
        }
      },
      { rootMargin: '120px 0px' },
    )
  }
  return sharedObserver
}

export default function MoveKitVideo({
  slug,
  alt,
  variant = 'thumb',
  className = '',
}: Props) {
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const [loading, setLoading] = useState(true)
  const [mode, setMode] = useState<'video' | 'poster' | 'fallback'>('video')

  const videoUrl = `${MEDIA_CDN_BASE}${slug}/video.mp4`
  const posterUrl = `${MEDIA_CDN_BASE}${slug}/poster-thumb.webp`

  // Reset state whenever the slug changes.
  useEffect(() => {
    setLoading(true)
    setMode('video')
  }, [slug])

  // Timeout fallback so shimmer never sticks indefinitely on slow networks.
  useEffect(() => {
    if (!loading) return
    const timer = window.setTimeout(() => setLoading(false), 2500)
    return () => window.clearTimeout(timer)
  }, [loading, slug])

  // Attach playback & IntersectionObserver lifecycle.
  useEffect(() => {
    if (mode !== 'video') return
    const video = videoRef.current
    if (!video) return

    video.muted = true
    video.defaultMuted = true
    video.playsInline = true

    if (video.readyState >= 2) {
      setLoading(false)
    }

    if (variant === 'thumb') {
      const obs = getThumbObserver()
      if (obs) {
        obs.observe(video)
        return () => {
          obs.unobserve(video)
          if (!video.paused) video.pause()
        }
      }
    }

    ensurePlay(video)
    return () => {
      if (!video.paused) video.pause()
    }
  }, [slug, variant, mode])

  return (
    <div
      className={`fitness-media-frame grid place-items-center ${
        loading ? 'is-loading' : ''
      } ${className}`}
    >
      {mode === 'video' ? (
        <video
          ref={videoRef}
          src={videoUrl}
          poster={posterUrl}
          autoPlay
          loop
          muted
          playsInline
          disablePictureInPicture
          preload={variant === 'stage' ? 'auto' : 'metadata'}
          aria-label={alt}
          onLoadedData={() => setLoading(false)}
          onCanPlay={() => setLoading(false)}
          onPlaying={() => setLoading(false)}
          onError={() => {
            setLoading(false)
            setMode('poster')
          }}
          className="block h-full w-full object-cover"
        />
      ) : mode === 'poster' ? (
        <img
          src={posterUrl}
          alt={alt}
          onLoad={() => setLoading(false)}
          onError={() => {
            setLoading(false)
            setMode('fallback')
          }}
          className="block h-full w-full object-cover"
        />
      ) : (
        <div className="grid h-full w-full place-items-center bg-[#e6e4de] px-2 text-center text-xs font-bold text-[#5b5752]">
          暫無預覽
        </div>
      )}
    </div>
  )
}
