// MoveKit 3D 動作示範短片（hotlink previews.movekit.com + poster + IntersectionObserver 離屏暫停）。
// iOS Safari/PWA autoplay 注意：React 嘅 muted prop 唔保證落到 DOM attribute，
// 瀏覽器會當有聲片拒絕 autoplay（停喺 poster）。所以用 callback ref 喺 element
// 一掛載就 set muted/defaultMuted/playsInline attribute，canplay 再 retry play，
// 仲俾用戶撳一下手動播（user gesture 一定播到）做最後保險。
import { useCallback, useEffect, useRef, useState } from 'react'
import { MEDIA_CDN_BASE } from '../../data/fitnessData'

interface Props {
  slug: string
  alt: string
  variant?: 'thumb' | 'stage'
  className?: string
}

function primeVideo(video: HTMLVideoElement): void {
  video.muted = true
  video.defaultMuted = true
  video.playsInline = true
  video.setAttribute('muted', '')
  video.setAttribute('playsinline', '')
  video.setAttribute('webkit-playsinline', '')
}

function ensurePlay(video: HTMLVideoElement): void {
  primeVideo(video)
  const p = video.play()
  if (p && typeof p.catch === 'function') p.catch(() => {})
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
  const [playing, setPlaying] = useState(false)
  // stage 永遠想播；thumb 想播與否由 IntersectionObserver 決定，
  // 呢個 ref 記住而家應唔應該播，俾 retry / 撳掣邏輯用。
  const wantPlayRef = useRef(variant === 'stage')

  const videoUrl = `${MEDIA_CDN_BASE}${slug}/video.mp4`
  const posterUrl = `${MEDIA_CDN_BASE}${slug}/poster-thumb.webp`

  const attachVideo = useCallback((video: HTMLVideoElement | null) => {
    videoRef.current = video
    if (video) primeVideo(video)
  }, [])

  // Reset state whenever the slug changes.
  useEffect(() => {
    setLoading(true)
    setMode('video')
    setPlaying(false)
    wantPlayRef.current = variant === 'stage'
  }, [slug, variant])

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

    primeVideo(video)

    if (video.readyState >= 2) {
      setLoading(false)
    }

    if (variant === 'thumb' && 'IntersectionObserver' in window) {
      const wrapped = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            wantPlayRef.current = entry.isIntersecting
            if (entry.isIntersecting) ensurePlay(video)
            else if (!video.paused) video.pause()
          }
        },
        { rootMargin: '120px 0px' },
      )
      wrapped.observe(video)
      return () => {
        wrapped.disconnect()
        if (!video.paused) video.pause()
      }
    }

    wantPlayRef.current = true
    ensurePlay(video)
    // iOS 有時第一下 play() 俾人拒（未 load 好／autoplay policy），
    // 頭幾秒每 800ms retry 一次，播到就停。
    let tries = 0
    const retry = window.setInterval(() => {
      tries += 1
      if (!video.paused || tries > 6) {
        window.clearInterval(retry)
        return
      }
      ensurePlay(video)
    }, 800)
    return () => {
      window.clearInterval(retry)
      if (!video.paused) video.pause()
    }
  }, [slug, variant, mode])

  const handleTap = () => {
    const video = videoRef.current
    if (!video || mode !== 'video') return
    if (video.paused) {
      wantPlayRef.current = true
      ensurePlay(video)
    } else if (variant === 'stage') {
      video.pause()
    }
  }

  return (
    <div
      className={`fitness-media-frame relative grid place-items-center ${
        loading ? 'is-loading' : ''
      } ${className}`}
      onClick={handleTap}
      role={mode === 'video' ? 'button' : undefined}
      aria-label={mode === 'video' ? `${alt}（撳一下播放／暫停）` : undefined}
    >
      {mode === 'video' ? (
        <video
          key={slug}
          ref={attachVideo}
          src={videoUrl}
          poster={posterUrl}
          autoPlay
          loop
          muted
          playsInline
          disablePictureInPicture
          preload={variant === 'stage' ? 'auto' : 'metadata'}
          aria-label={alt}
          onLoadedData={() => {
            setLoading(false)
            const video = videoRef.current
            if (video && wantPlayRef.current && video.paused) ensurePlay(video)
          }}
          onCanPlay={() => {
            setLoading(false)
            const video = videoRef.current
            if (video && wantPlayRef.current && video.paused) ensurePlay(video)
          }}
          onPlaying={() => {
            setLoading(false)
            setPlaying(true)
          }}
          onPause={() => setPlaying(false)}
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
      {mode === 'video' && !playing && !loading && (
        <div className="pointer-events-none absolute inset-0 grid place-items-center">
          <div className="grid h-12 w-12 place-items-center rounded-full bg-black/45 text-white backdrop-blur-sm">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M8 5.5v13l11-6.5z" />
            </svg>
          </div>
        </div>
      )}
    </div>
  )
}
