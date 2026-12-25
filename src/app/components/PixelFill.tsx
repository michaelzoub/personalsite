'use client'

import { useEffect, useMemo, useRef, type CSSProperties, type ReactNode } from 'react'
import gsap from 'gsap'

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

// GSAP-driven GPU-composited left-to-right pixel ribbon for project labels.
export function PixelLabel({
  cols,
  rows = 3,
  seed = 1,
  at,
  baseColor = '#000000',
  accents = [],
  accentChance = 0.18,
  on = '#ffffff',
  className,
  style,
  children,
}: {
  cols: number
  rows?: number
  seed?: number
  at: number
  baseColor?: string
  accents?: readonly string[]
  accentChance?: number
  on?: string
  className?: string
  style?: CSSProperties
  children: ReactNode
}) {
  const hostRef = useRef<HTMLSpanElement | null>(null)

  const cells = useMemo(() => {
    const rand = seeded(seed)
    return Array.from({ length: cols * rows }, (_, i) => {
      const jitter = rand()
      const willFlash = accents.length > 0 && rand() < accentChance
      const accent = willFlash ? accents[Math.floor(rand() * accents.length)] : null
      const flashOffset = rand()
      return {
        col: i % cols,
        jitter,
        accent,
        flashOffset,
      }
    })
  }, [cols, rows, seed, accents, accentChance])

  useEffect(() => {
    const host = hostRef.current
    if (!host) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    const ctx = gsap.context(() => {
      const pxEls = host.querySelectorAll<HTMLElement>('.px-gsap')
      const imgs = host.querySelectorAll<HTMLElement>('img')
      const denom = Math.max(cols - 1, 1)
      const sweepDelay = (i: number) => (cells[i].col / denom) * 0.24 + cells[i].jitter * 0.032

      gsap.set(pxEls, { opacity: 0, backgroundColor: baseColor, force3D: true, willChange: 'opacity' })

      const tl = gsap.timeline({
        delay: at / 1000,
        onComplete: () => {
          gsap.set(pxEls, { clearProps: 'willChange' })
          gsap.set(host, { clearProps: 'color' })
          if (imgs.length) gsap.set(imgs, { clearProps: 'opacity,filter' })
        },
      })

      tl.to(
        pxEls,
        {
          opacity: 1,
          duration: 0.14,
          ease: 'power2.out',
          stagger: sweepDelay,
        },
        0,
      )
        .to(host, { color: on, duration: 0.14, ease: 'power2.out' }, 0.05)
        .to(
          imgs,
          { opacity: 1, filter: 'brightness(0) invert(1)', duration: 0.14, ease: 'power2.out' },
          0.05,
        )
        .to(
          pxEls,
          {
            opacity: 0,
            duration: 0.18,
            ease: 'power2.in',
            stagger: sweepDelay,
          },
          0.26,
        )
        .to(host, { color: 'var(--muted)', duration: 0.22, ease: 'power2.inOut' }, 0.34)
        .to(
          imgs,
          { opacity: 0.62, filter: 'brightness(1) invert(0)', duration: 0.22, ease: 'power2.inOut' },
          0.34,
        )

      cells.forEach((cell, i) => {
        if (!cell.accent) return
        const el = pxEls[i]
        if (!el) return
        const flashAt = sweepDelay(i) + 0.04 + cell.flashOffset * 0.12
        tl.to(el, { backgroundColor: cell.accent, duration: 0.03, ease: 'none' }, flashAt)
          .to(el, { backgroundColor: baseColor, duration: 0.09, ease: 'power2.out' }, flashAt + 0.065)
      })
    }, host)

    return () => ctx.revert()
  }, [at, baseColor, cells, cols, on])

  return (
    <span ref={hostRef} className={className} style={style}>
      <span className="px-fill" aria-hidden style={{ '--cols': cols, '--rows': rows } as CSSProperties}>
        {cells.map((_, i) => (
          <span key={i} className="px-gsap" style={{ backgroundColor: baseColor }} />
        ))}
      </span>
      {children}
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
