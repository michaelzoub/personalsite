import type { CSSProperties, ReactNode } from 'react'

// A grid of square pixels behind a word or an icon. On cue, every pixel snaps
// on after its own small random delay (0-140ms), stays 250ms, then snaps off
// after the same delay, so the fill builds and breaks up in chunks. Meanwhile
// the content flips to a color that reads on the fill. All CSS: it's in the
// server render and plays from the first paint. The parent sets the colors and
// the cue (see `.px-host` in globals.css).

const SPREAD = 140

// mulberry32: integer math, so server and client get the same delays.
function seeded(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function PixelFill({ cols, rows = 3, seed = 1 }: { cols: number; rows?: number; seed?: number }) {
  const rand = seeded(seed)
  return (
    <span className="px-fill" aria-hidden style={{ '--cols': cols, '--rows': rows } as CSSProperties}>
      {Array.from({ length: cols * rows }, (_, i) => (
        <span key={i} className="px" style={{ '--d': `${Math.round(rand() * SPREAD)}ms` } as CSSProperties} />
      ))}
    </span>
  )
}

type Colors = { bg: string; on: string; at: number }

// Host styles: fill color, the content's color while lit, and when the intro
// lights it (ms after first paint).
export const pxHost = ({ bg, on, at }: Colors) =>
  ({ '--px-bg': bg, '--px-on': on, '--px-at': `${at}ms` }) as CSSProperties

// A highlighted phrase: three rows of pixels sized to roughly square cells
// (about half an em per character over a 16px band).
export function PixelMark({ children, seed, ...colors }: Colors & { children: string; seed?: number }) {
  return (
    <span className="px-host px-mark" style={pxHost(colors)}>
      <PixelFill cols={Math.round((children.length * 7.4) / (16 / 3))} seed={seed} />
      {children as ReactNode}
    </span>
  )
}
