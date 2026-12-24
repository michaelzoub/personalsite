'use client'

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import dynamic from 'next/dynamic'
import Image from 'next/image'
import Link from 'next/link'
import gsap from 'gsap'
import { FaGithub } from 'react-icons/fa'
import { FaXTwitter } from 'react-icons/fa6'
import { DotmCircular3 } from '@/components/ui/dotm-circular-3'
import { BrandMark } from './components/BrandMark'
import FarmInstrument from './components/FarmInstrument'
import MapBenchPreview from './components/MapBenchPreview'
import { PixelFill, PixelLabel, pxHost } from './components/PixelFill'
import { ProjectGlyph } from './components/ProjectGlyph'
// import { ProjectPreview } from './components/ProjectPreview'
import { useMagneticHighlight } from './components/useMagneticHighlight'
import { assignTints, palette } from './data/palette'
import { projects } from './data/projects'
import { formatDate } from './utils/formatDate'

function MusicStageLoading() {
  return (
    <div className="music-stage-loading" role="status" aria-label="Loading music map">
      <DotmCircular3 color="var(--accent-strong)" size={30} dotSize={4} ariaLabel="Loading music map" />
    </div>
  )
}

const loadMusicGraph = () => import('./components/musicVisual/graph')

const MusicGraph = dynamic(loadMusicGraph, {
  ssr: false,
  loading: MusicStageLoading,
})

const filters = ['All', 'Engineering', 'Writing', 'Music', 'Future'] as const
const workFilters = ['All', 'Engineering', 'Writing'] as const
const personalFilters = ['Music', 'Future'] as const
type Filter = (typeof filters)[number]

const socials = [
  // `fill` is the brand color the icon's pixel highlight flashes in.
  { label: 'X', href: 'https://x.com/wenkafka', icon: FaXTwitter, fill: '#000000' },
  { label: 'GitHub', href: 'https://github.com/michaelzoub', icon: FaGithub, fill: '#000000' },
]

const writing = [{
  id: 'biggest-hurdle-agi',
  name: 'The biggest hurdle to achieving AGI',
  category: 'Writing' as const,
  year: '2026-06-02',
  description: 'Why open-ended exploration and uncertainty over objectives matter more than optimizing harder against fixed targets.',
  url: '/writing/the-biggest-hurdle-to-achieving-agi',
  screenshotUrl: '/writing/agi/cover.jpg' as string | undefined,
  excerpt: 'Most people would be quick to jump in and claim that energy production, compute, or even algorithmic optimization is the bottleneck to truly intelligent systems. I believe it\'s something much more abstract, yet foundational. Current systems often treat the user prompt as a complete target, then optimize towards an inferred interpretation. But real human tasks are underspecified.',
}, {
  id: 'decentralizing-ai',
  name: 'The war against frontier labs: decentralizing AI',
  category: 'Writing' as const,
  year: '2026-06-14',
  description: 'Why access to intelligence should remain contestable, and why decentralized training and open weights matter.',
  url: '/writing/decentralizing-ai',
  screenshotUrl: '/writing/decentralizing-ai/cover.jpg',
  excerpt: 'If you follow frontier AI, the Fable 5 episode should bother you. Anthropic released one of the most capable models available to the public. Within days, access was restricted after the U.S. government intervened over national-security and export-control concerns. Access to intelligence is becoming dependent on a few labs, a few clouds, a few distribution platforms, and a few governments.',
}].sort((a, b) => b.year.localeCompare(a.year))

// Lead with the current work, then keep the remaining artifacts on the same baseline.
const selectedWork = [
  ...projects.filter((p) => p.id === 'mapbench'),
  ...projects.filter((p) => p.id === 'minereconstruct'),
  ...projects.filter((p) => p.id !== 'mapbench' && p.id !== 'minereconstruct'),
]

const labelPixels: Record<string, { at: number; seed: number; cols: number; colors: readonly string[] }> = {
  mapbench: {
    at: 560,
    seed: 21,
    cols: 20,
    colors: [
      '#09090b', '#09090b', '#09090b', '#09090b', '#09090b', '#09090b',
      '#141417', '#141417', '#141417', '#141417', '#141417',
      '#1e1e22', '#1e1e22', '#1e1e22',
      '#ffffff', '#ffffff', '#e4e4e7',
    ],
  },
  minereconstruct: {
    at: 820,
    seed: 37,
    cols: 22,
    colors: [
      '#050506', '#050506', '#050506', '#050506', '#050506', '#050506', '#050506', '#050506',
      '#0e0e11', '#0e0e11', '#0e0e11', '#0e0e11', '#0e0e11', '#0e0e11', '#0e0e11',
      '#18181d', '#18181d', '#18181d', '#18181d', '#18181d',
      '#3b82f6', '#60a5fa', '#7dd3fc', '#c9b458', '#ffffff',
    ],
  },
}

// One pass over both lists in reading order, so neighbors across the section break differ too.
// Screenshots that lift out above the hovered project row. Writing never previews.
// MapBench plays its live pipeline; MineReconstruct plays its showcase video; the rest are stills.
const previews: Record<string, string> = {
  rubicon: '/rubicon-hover.png',
  magic: '/magic-hover.png',
}

const videoPreviews: Record<string, string> = {
  minereconstruct: 'https://github.com/michaelzoub/personalsite/releases/download/media/minereconstruct-preview.mp4',
}

// A random lean, kept off near-level so it always reads as tilted.
const randomTilt = () => (Math.random() < .5 ? -1 : 1) * (3 + Math.random() * 6)
// Each card keeps the lean it first opened with until the page reloads.
const tilts: Record<string, number> = {}
// Slightly underdamped: the card catches up with a small overshoot, then the swing wobbles out.
const FOLLOW = { stiffness: 420, damping: 32 }
const SWING = { gain: .012, max: 4, stiffness: 260, damping: 11 }

function HoverShot({ id, active }: { id: string; active: boolean }) {
  const anchorRef = useRef<HTMLSpanElement>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const [tilt, setTilt] = useState(0)
  const [videoLoaded, setVideoLoaded] = useState(false)
  const videoSrc = videoPreviews[id]

  useLayoutEffect(() => {
    if (active) {
      setTilt((tilts[id] ??= randomTilt()))
      if (videoSrc) setVideoLoaded(true)
    }
  }, [active, id, videoSrc])

  useEffect(() => {
    const video = videoRef.current
    if (!video || !videoSrc || !videoLoaded) return
    if (active) {
      video.play().catch(() => {})
      return
    }
    const timer = window.setTimeout(() => {
      video.pause()
    }, 150)
    return () => window.clearTimeout(timer)
  }, [active, videoSrc, videoLoaded])

  // Follow the cursor while it is inside this row, like a stiff card with mass:
  // a spring drags it after the pointer with a little overshoot, and its own
  // inertia swings it about the grab point (the cursor) before it settles.
  useLayoutEffect(() => {
    const anchor = anchorRef.current
    const row = anchor?.parentElement
    if (!anchor || !row) return
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const target = { x: 0, y: 0 }
    const pos = { x: 0, y: 0 }
    const vel = { x: 0, y: 0 }
    let angle = 0
    let spin = 0
    let resting = true

    const step = (_time: number, deltaMs: number) => {
      if (resting) return
      const dt = Math.min(deltaMs, 32) / 1000
      for (const axis of ['x', 'y'] as const) {
        vel[axis] += (FOLLOW.stiffness * (target[axis] - pos[axis]) - FOLLOW.damping * vel[axis]) * dt
        pos[axis] += vel[axis] * dt
      }
      // Moving right leaves the card's weight behind, so it leans left, and vice versa.
      const lean = Math.max(-SWING.max, Math.min(SWING.max, -vel.x * SWING.gain))
      spin += (SWING.stiffness * (lean - angle) - SWING.damping * spin) * dt
      angle += spin * dt
      gsap.set(anchor, { x: pos.x, y: pos.y, rotation: angle })
      resting = Math.abs(target.x - pos.x) + Math.abs(target.y - pos.y) < .1
        && Math.abs(vel.x) + Math.abs(vel.y) < 1 && Math.abs(angle) + Math.abs(spin) < .05
    }

    const place = (event: PointerEvent, instant: boolean) => {
      const box = row.getBoundingClientRect()
      target.x = event.clientX - box.left
      target.y = event.clientY - box.top
      if (instant || reduced) {
        Object.assign(pos, target)
        vel.x = vel.y = angle = spin = 0
        gsap.set(anchor, { x: pos.x, y: pos.y, rotation: 0 })
        return
      }
      resting = false
    }
    const onEnter = (event: PointerEvent) => place(event, true)
    const onMove = (event: PointerEvent) => place(event, false)
    row.addEventListener('pointerenter', onEnter)
    row.addEventListener('pointermove', onMove)
    gsap.ticker.add(step)
    return () => {
      row.removeEventListener('pointerenter', onEnter)
      row.removeEventListener('pointermove', onMove)
      gsap.ticker.remove(step)
    }
  }, [])

  const src = previews[id]
  if (!src && !videoSrc && id !== 'mapbench') return null
  const blueprintDims =
    id === 'mapbench' ? '270×168.75'
    : id === 'minereconstruct' ? '270×151.875'
    : '220×137.5'
  return (
    // data-egg keeps the inspector from measuring the card at rest; in the egg
    // state it carries its own blueprint box instead, so the outline follows it.
    <span ref={anchorRef} className="hover-shot-anchor" data-egg aria-hidden="true" style={{ '--tilt': `${tilt.toFixed(1)}deg` } as CSSProperties}>
      <span className="hover-shot" data-kind={id} data-active={active}>
        <span className="hover-shot-photo">
          {videoSrc ? (
            videoLoaded ? (
              <video
                ref={videoRef}
                muted
                loop
                playsInline
                preload="auto"
              >
                <source src={videoSrc} type="video/mp4" />
              </video>
            ) : null
          ) : src ? (
            <Image src={src} alt="" fill sizes="270px" />
          ) : (
            <MapBenchPreview playing={active} />
          )}
        </span>
      </span>
      <span className="hover-shot-bp" data-kind={id} data-active={active}>
        <span>figure.hover-shot {blueprintDims}</span>
      </span>
    </span>
  )
}

const tints = assignTints([...selectedWork, ...writing].map((item) => item.id))

export default function Home() {
  const [filter, setFilter] = useState<Filter>('All')
  const [hovered, setHovered] = useState<string | null>(null)
  const [mobilePreview, setMobilePreview] = useState<{ name: string; src: string } | null>(null)
  const filterRef = useRef<HTMLDivElement>(null)
  const pillRef = useRef<HTMLSpanElement>(null)
  const portfolioRef = useRef<HTMLDivElement>(null)
  const musicRef = useRef<HTMLDivElement>(null)
  const futureRef = useRef<HTMLDivElement>(null)
  const previousPane = useRef<'portfolio' | 'music' | 'future'>('portfolio')
  const panelTimeline = useRef<gsap.core.Timeline | null>(null)
  const hasSwitched = useRef(false)
  const isMusic = filter === 'Music'
  const isFuture = filter === 'Future'
  const showProjects = filter === 'All' || filter === 'Engineering'
  const showWriting = filter === 'All' || filter === 'Writing'

  const activePane: 'portfolio' | 'music' | 'future' = isMusic ? 'music' : isFuture ? 'future' : 'portfolio'
  const panes = { portfolio: portfolioRef, music: musicRef, future: futureRef }

  useMagneticHighlight(portfolioRef)

  useEffect(() => {
    if (!mobilePreview) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMobilePreview(null)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [mobilePreview])

  // One physical pill moves between every segment. Updating it in a layout
  // effect prevents the old button from flashing selected for a frame.
  useLayoutEffect(() => {
    const control = filterRef.current
    const pill = pillRef.current
    if (!control || !pill) return

    const positionPill = (animate: boolean) => {
      const button = control.querySelector<HTMLButtonElement>(`button[data-filter="${filter}"]`)
      if (!button) return
      const controlBox = control.getBoundingClientRect()
      const buttonBox = button.getBoundingClientRect()
      const vars = {
        x: buttonBox.left - controlBox.left,
        y: buttonBox.top - controlBox.top,
        width: buttonBox.width,
        height: buttonBox.height,
        duration: animate ? .2 : 0,
        ease: 'power2.out',
      }
      gsap.killTweensOf(pill)
      gsap.to(pill, vars)
    }

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    positionPill(hasSwitched.current && !reduced)
    const observer = new ResizeObserver(() => positionPill(false))
    observer.observe(control)
    return () => observer.disconnect()
  }, [filter])

  // Crossfade the already-mounted panels. The outgoing panel is held in place
  // briefly while the incoming panel establishes the new document height.
  useLayoutEffect(() => {
    const current = panes[activePane].current
    const oldPane = previousPane.current
    const outgoing = panes[oldPane].current
    const allPanels = [portfolioRef.current, musicRef.current, futureRef.current].filter((panel): panel is HTMLDivElement => Boolean(panel))
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    if (!current) return
    panelTimeline.current?.kill()
    gsap.killTweensOf(allPanels)
    allPanels.forEach((panel) => gsap.set(panel, { clearProps: 'all' }))

    if (!hasSwitched.current || reduced) {
      previousPane.current = activePane
      return
    }

    if (outgoing === current) {
      gsap.fromTo(current, { autoAlpha: .72, y: 4 }, { autoAlpha: 1, y: 0, duration: .16, ease: 'power2.out', clearProps: 'opacity,visibility,transform' })
    } else if (outgoing) {
      gsap.killTweensOf([outgoing, current])
      gsap.set(outgoing, { position: 'absolute', inset: 0, visibility: 'visible', opacity: 1, y: 0, pointerEvents: 'none' })
      gsap.set(current, { visibility: 'visible', opacity: 0, y: 6 })
      panelTimeline.current = gsap.timeline()
        .to(outgoing, { autoAlpha: 0, y: -3, duration: .1, ease: 'power1.in' })
        .to(current, { autoAlpha: 1, y: 0, duration: .18, ease: 'power2.out' }, '-=.05')
        .set(outgoing, { clearProps: 'all' })
        .set(current, { clearProps: 'all' })
    }
    previousPane.current = activePane

    return () => {
      panelTimeline.current?.kill()
    }
  }, [activePane, filter])

  const selectFilter = (item: Filter) => {
    if (item === filter) return
    hasSwitched.current = true
    setFilter(item)
  }

  return (
    <main className="editorial">
      <header className="lede">
        <BrandMark />
        <div className="lede-head">
          <h1>Michael Zoubkoff</h1>
          <nav className="lede-links" aria-label="Social links">
            {socials.map((item, i) => {
              const Icon = item.icon
              return (
                <a key={item.href} href={item.href} target="_blank" rel="noreferrer" aria-label={item.label} className="px-host" style={pxHost({ bg: item.fill, on: '#ffffff', at: 380 + i * 100 })}>
                  <PixelFill cols={3} seed={11 + i} />
                  <Icon aria-hidden />
                </a>
              )
            })}
          </nav>
        </div>
        <p>
          <span className="lede-line">I conduct independent research and experiment with new ways of building software.</span>
        </p>
      </header>

      {/* Segmented control hidden for the index layout — uncomment to bring back Music / Future.
      <div className="editorial-filter-row">
        <div ref={filterRef} className="reference-filter unified-filter" role="group" aria-label="Browse work and personal interests">
          <span ref={pillRef} className="reference-pill filter-pill-gsap" aria-hidden="true" />
          <div className="filter-segment-group" aria-label="Work">
            {workFilters.map((item) => (
              <button
                key={item}
                data-filter={item}
                onPointerDown={() => selectFilter(item)}
                onMouseDown={() => selectFilter(item)}
                onClick={() => selectFilter(item)}
                aria-pressed={filter === item}
              >
                <span>{item}</span>
              </button>
            ))}
          </div>
          <div className="filter-segment-group personal" aria-label="Personal">
            {personalFilters.map((item) => (
              <button
                key={item}
                data-filter={item}
                onPointerDown={() => selectFilter(item)}
                onMouseDown={() => selectFilter(item)}
                onClick={() => selectFilter(item)}
                aria-pressed={filter === item}
              >
                <span>{item}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
      */}

      <div className="editorial-surface">
        <div className="segmented-panels">
          <div ref={portfolioRef} className="editorial-view segmented-panel" data-active={activePane === 'portfolio'} aria-hidden={activePane !== 'portfolio'}>
            <div className="index">
              <section hidden={!showProjects} className="index-section" aria-labelledby="index-work">
                <h2 id="index-work" className="index-label">Work</h2>
                <div className="index-track" data-magnetic-track>
                  <span className="magnetic-frame" aria-hidden="true"><span className="magnetic-fill" /></span>
                  <ul className="index-list">
                    {selectedWork.map((item, index) => {
                      const external = item.url.startsWith('http')
                      return (
                        <li
                          key={item.id}
                          className="index-entry"
                          onPointerEnter={(event) => event.pointerType === 'mouse' && setHovered(item.id)}
                          onPointerLeave={() => setHovered((current) => (current === item.id ? null : current))}
                        >
                          <a
                            href={item.url}
                            target={external ? '_blank' : undefined}
                            rel={external ? 'noopener noreferrer' : undefined}
                            data-tint={tints[item.id]}
                            className="index-row"
                          >
                            <div>
                              <h3>{item.name}</h3>
                              <p>{item.description}</p>
                            </div>
                            <ProjectGlyph id={item.id} />
                            {item.label &&
                              (labelPixels[item.id] ? (
                                <PixelLabel
                                  className="project-label"
                                  style={{ fontFamily: item.label.fontFamily }}
                                  cols={labelPixels[item.id].cols}
                                  rows={3}
                                  seed={labelPixels[item.id].seed}
                                  at={labelPixels[item.id].at}
                                  colors={labelPixels[item.id].colors}
                                >
                                  <span>{item.label.text}</span>
                                  {item.label.image && (
                                    <span className="project-label-image">
                                      {item.label.collaboration && (
                                        <>
                                          <span aria-hidden="true">×</span>
                                          <span className="sr-only">in collaboration with</span>
                                        </>
                                      )}
                                      <Image {...item.label.image} alt={item.label.image.alt} />
                                    </span>
                                  )}
                                </PixelLabel>
                              ) : (
                                <span className="project-label" style={{ fontFamily: item.label.fontFamily }}>
                                  <span>{item.label.text}</span>
                                  {item.label.image && (
                                    <span className="project-label-image">
                                      {item.label.collaboration && (
                                        <>
                                          <span aria-hidden="true">×</span>
                                          <span className="sr-only">in collaboration with</span>
                                        </>
                                      )}
                                      <Image {...item.label.image} alt={item.label.image.alt} />
                                    </span>
                                  )}
                                </span>
                              ))}
                          </a>
                          {videoPreviews[item.id] && (
                            <button
                              type="button"
                              className="mobile-preview-trigger"
                              onClick={() => setMobilePreview({ name: item.name, src: videoPreviews[item.id] })}
                              aria-label={`Preview ${item.name} showcase video`}
                            >
                              <svg width="10" height="10" viewBox="0 0 10 10" fill="currentColor" aria-hidden="true">
                                <path d="M2.5 1.8L8.5 5L2.5 8.2V1.8Z" />
                              </svg>
                              <span>Preview</span>
                            </button>
                          )}
                          <HoverShot id={item.id} active={hovered === item.id} />
                        </li>
                      )
                    })}
                  </ul>
                </div>
              </section>
              <section hidden={!showWriting} className="index-section" aria-labelledby="index-writing">
                <h2 id="index-writing" className="index-label">Writing</h2>
                <div className="index-track" data-magnetic-track>
                  <span className="magnetic-frame" aria-hidden="true"><span className="magnetic-fill" /></span>
                  <ul className="index-list">
                    {writing.map((item, index) => (
                      <li
                        key={item.id}
                        className="index-entry"
                        onPointerEnter={(event) => event.pointerType === 'mouse' && setHovered(item.id)}
                        onPointerLeave={() => setHovered((current) => (current === item.id ? null : current))}
                      >
                        <Link href={item.url} className="index-row" data-tint={tints[item.id]}>
                          <div>
                            <h3>{item.name}</h3>
                            <p><time dateTime={item.year}>{formatDate(item.year)}</time></p>
                          </div>
                          <ProjectGlyph id={item.id} />
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              </section>
            </div>
          </div>
          <div ref={musicRef} className="editorial-view segmented-panel" data-active={activePane === 'music'} aria-hidden={activePane !== 'music'}>
            <div className="editorial-music"><MusicGraph /></div>
          </div>
          <div ref={futureRef} className="editorial-view segmented-panel" data-active={activePane === 'future'} aria-hidden={activePane !== 'future'}>
            <FarmInstrument />
          </div>
        </div>
      </div>

      {mobilePreview && (
        <div
          className="mobile-video-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={`${mobilePreview.name} preview`}
          onClick={() => setMobilePreview(null)}
        >
          <div className="mobile-video-sheet" onClick={(event) => event.stopPropagation()}>
            <div className="mobile-video-head">
              <span>{mobilePreview.name}</span>
              <button
                type="button"
                className="mobile-video-close"
                onClick={() => setMobilePreview(null)}
                aria-label="Close preview"
              >
                ×
              </button>
            </div>
            <div className="mobile-video-frame">
              <video src={mobilePreview.src} autoPlay muted loop playsInline />
            </div>
          </div>
        </div>
      )}

    </main>
  )
}
