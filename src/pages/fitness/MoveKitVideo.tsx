// MoveKit 3D 動作示範動畫。
// 唔再用 <video>：iOS Safari/PWA 對同時存在嘅 video element 有數量同
// autoplay 限制，列表一多（部位圖鑑 35 個縮圖同時 mount）就會有啲停喺
// poster 唔郁，PWA 入面更嚴重。改用本地 animated WebP（由 MoveKit
// preview mp4 轉出，public/fitness-thumbs + public/fitness-stage），
// <img> 動畫唔受 autoplay policy 管，所有位置入去都一定郁，
// 亦唔使再 hotlink 外部 CDN。
import { useEffect, useState } from 'react'

interface Props {
  slug: string
  alt: string
  variant?: 'thumb' | 'stage'
  className?: string
}

export default function MoveKitVideo({
  slug,
  alt,
  variant = 'thumb',
  className = '',
}: Props) {
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState(false)

  const src =
    variant === 'stage'
      ? `${import.meta.env.BASE_URL}fitness-stage/${slug}.webp`
      : `${import.meta.env.BASE_URL}fitness-thumbs/${slug}.webp`

  useEffect(() => {
    setLoading(true)
    setFailed(false)
  }, [slug, variant])

  return (
    <div
      className={`fitness-media-frame grid place-items-center ${
        loading ? 'is-loading' : ''
      } ${className}`}
    >
      {failed ? (
        <div className="grid h-full w-full place-items-center bg-[#e6e4de] px-2 text-center text-xs font-bold text-[#5b5752]">
          暫無預覽
        </div>
      ) : (
        <img
          key={src}
          src={src}
          alt={alt}
          loading={variant === 'stage' ? 'eager' : 'lazy'}
          decoding="async"
          draggable={false}
          onLoad={() => setLoading(false)}
          onError={() => {
            setLoading(false)
            setFailed(true)
          }}
          className="block h-full w-full object-cover"
        />
      )}
    </div>
  )
}
