import { existsSync } from 'node:fs'
import path from 'node:path'
import Image from 'next/image'

type Device = 'phone' | 'laptop'

// `sizes` lets next/image serve a right-sized file instead of the full-width source.
const frame: Record<Device, { box: string; width: number; height: number; sizes: string }> = {
  phone: {
    box: 'aspect-[9/19.5] w-full max-w-[260px] rounded-[2rem] border-[6px]',
    width: 390,
    height: 844,
    sizes: '260px',
  },
  laptop: {
    box: 'aspect-[16/9] w-full rounded-xl border-[6px]',
    width: 1600,
    height: 900,
    sizes: '(min-width: 1280px) 680px, (min-width: 1024px) 55vw, 100vw',
  },
}

// Real product screenshots live in public/screens/, or at a hosted URL passed as `src`.
// Until one is supplied, a labelled frame marks what belongs there so the layout can be reviewed.
export default function Screenshot({
  file,
  src: remoteSrc,
  alt,
  device,
  className = '',
  preload = false,
}: {
  file: string
  src?: string
  alt: string
  device: Device
  className?: string
  /** Preload above-the-fold screenshots (the page's LCP image). */
  preload?: boolean
}) {
  const src = remoteSrc ?? `/screens/${file}`
  const { box, width, height, sizes } = frame[device]
  const present = Boolean(remoteSrc) || existsSync(path.join(process.cwd(), 'public', 'screens', file))

  return (
    <div className={`${box} overflow-hidden border-neutral-800 bg-panel shadow-2xl ${className}`}>
      {present ? (
        <Image src={src} alt={alt} width={width} height={height} sizes={sizes} preload={preload} className="h-full w-full object-cover object-left-top" />
      ) : (
        <div className="flex h-full w-full flex-col items-center justify-center gap-2 border border-dashed border-white/20 p-4 text-center">
          <span className="text-[10px] font-black uppercase tracking-[0.2em] text-rslRed">Screenshot</span>
          <span className="text-xs text-neutral-400">{alt}</span>
          <span className="font-mono text-[10px] text-neutral-600">{src}</span>
        </div>
      )}
    </div>
  )
}
