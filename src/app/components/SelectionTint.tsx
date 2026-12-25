'use client'

import { usePathname } from 'next/navigation'
import { useEffect, useRef } from 'react'
import { palette } from '../data/palette'

type Band = {
  top: number
  bottom: number
  left: number
  right: number
  mid: number
}

type CharRef = {
  key: string
  node: Text
  offset: number
  len: number
}

type CharAnim = {
  key: string
  node: Text
  offset: number
  range: AbstractRange
  start: number
  c0: number
  c1: number
  c2: number
  rect: { left: number; top: number; width: number; height: number } | null
  block: HTMLDivElement | null
}

const COLORS = palette.map((c) => c.base)
const DURATION_MS = 190
const MAX_STEP_MS = 12
const MAX_SWEEP_MS = 320
const MAX_ANIM_CHARS = 240
const LINE_GAP_PX = 16
const BAND_PAD_X = 1.5
const BAND_PAD_Y = 1.5

const HIGHLIGHT_NAMES = ['sel-hide', 'sel-c0', 'sel-c1', 'sel-c2', 'sel-c3', 'sel-c4'] as const

function isHiddenOrSkipped(el: Element | null): boolean {
  if (!el) return true
  if (el.closest('[data-egg], .sr-only, script, style, noscript, svg, input, textarea, [contenteditable="true"], [contenteditable=""]')) {
    return true
  }
  return false
}

function isEditableSelection(sel: Selection): boolean {
  const active = document.activeElement
  if (active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA' || (active as HTMLElement).isContentEditable)) {
    return true
  }
  const anchorEl = sel.anchorNode?.nodeType === Node.ELEMENT_NODE
    ? (sel.anchorNode as Element)
    : sel.anchorNode?.parentElement
  if (anchorEl?.closest('input, textarea, [contenteditable="true"], [contenteditable=""]')) {
    return true
  }
  return false
}

function isSelectionBackwards(sel: Selection): boolean {
  if (!sel.anchorNode || !sel.focusNode) return false
  if (sel.anchorNode === sel.focusNode) return sel.anchorOffset > sel.focusOffset
  const pos = sel.anchorNode.compareDocumentPosition(sel.focusNode)
  return Boolean(pos & Node.DOCUMENT_POSITION_PRECEDING)
}

function hasStickyOrFixedAncestor(node: Node | null): boolean {
  let el = node?.nodeType === Node.ELEMENT_NODE ? (node as Element) : node?.parentElement ?? null
  while (el && el !== document.body && el !== document.documentElement) {
    const pos = getComputedStyle(el).position
    if (pos === 'sticky' || pos === 'fixed') return true
    el = el.parentElement
  }
  return false
}

function createCharRange(node: Text, offset: number, len: number): AbstractRange {
  if (typeof StaticRange !== 'undefined') {
    return new StaticRange({
      startContainer: node,
      startOffset: offset,
      endContainer: node,
      endOffset: offset + len,
    })
  }
  const r = document.createRange()
  r.setStart(node, offset)
  r.setEnd(node, offset + len)
  return r
}

// Apple-like light-blue text selection (bands + lollipop handles) paired with a
// five-color logo glitch sweep across newly highlighted characters, without
// mutating any page DOM.
export function SelectionTint() {
  const pathname = usePathname()
  const resetRef = useRef<(() => void) | null>(null)

  useEffect(() => {
    resetRef.current?.()
  }, [pathname])

  useEffect(() => {
    if (!window.matchMedia('(pointer: fine)').matches) return

    const root = document.documentElement
    root.dataset.selection = ''

    const makeLayer = (className: string) => {
      const el = document.createElement('div')
      el.className = className
      el.setAttribute('aria-hidden', 'true')
      el.setAttribute('data-egg', '')
      document.body.append(el)
      return el
    }

    const bandsLayer = makeLayer('sel-bands')
    const blocksLayer = makeLayer('sel-blocks')
    const handlesLayer = makeLayer('sel-handles')

    const startHandle = document.createElement('div')
    startHandle.className = 'sel-handle sel-start'
    startHandle.hidden = true

    const endHandle = document.createElement('div')
    endHandle.className = 'sel-handle sel-end'
    endHandle.hidden = true

    handlesLayer.append(startHandle, endHandle)

    const bandPool: HTMLDivElement[] = []
    const blockPool: HTMLDivElement[] = []
    const nodeIds = new WeakMap<Text, number>()
    let nextNodeId = 1
    let colorCursor = 0

    const getNodeId = (node: Text) => {
      let id = nodeIds.get(node)
      if (!id) {
        id = nextNodeId++
        nodeIds.set(node, id)
      }
      return id
    }

    const acquireBlock = () => {
      const reused = blockPool.pop()
      if (reused) {
        reused.hidden = false
        return reused
      }
      const el = document.createElement('div')
      el.className = 'sel-block'
      blocksLayer.append(el)
      return el
    }

    const releaseBlock = (el: HTMLDivElement | null) => {
      if (!el) return
      el.hidden = true
      blockPool.push(el)
    }

    const supportsHighlights = typeof CSS !== 'undefined' && 'highlights' in CSS && typeof Highlight !== 'undefined'
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')

    let selectedKeys = new Set<string>()
    const activeAnims = new Map<string, CharAnim>()
    let animFrame = 0
    let updateFrame = 0
    let stickyActive = false
    const measureRange = document.createRange()

    const clearHighlights = () => {
      if (!supportsHighlights) return
      for (const name of HIGHLIGHT_NAMES) CSS.highlights.delete(name)
    }

    const clearAllAnims = () => {
      if (animFrame) {
        cancelAnimationFrame(animFrame)
        animFrame = 0
      }
      for (const anim of activeAnims.values()) {
        releaseBlock(anim.block)
        anim.block = null
      }
      activeAnims.clear()
      clearHighlights()
    }

    const hideOverlay = () => {
      for (let i = 0; i < bandPool.length; i++) bandPool[i].hidden = true
      startHandle.hidden = true
      endHandle.hidden = true
      stickyActive = false
    }

    const tickAnims = (now: number) => {
      animFrame = 0
      if (!activeAnims.size) {
        clearHighlights()
        return
      }

      const hideRanges: AbstractRange[] = []
      const colorRanges: AbstractRange[][] = [[], [], [], [], []]

      for (const [key, anim] of activeAnims) {
        if (!anim.node.isConnected) {
          releaseBlock(anim.block)
          anim.block = null
          activeAnims.delete(key)
          continue
        }
        const elapsed = now - anim.start
        if (elapsed < 0) continue

        const t = elapsed / DURATION_MS
        if (t >= 1) {
          releaseBlock(anim.block)
          anim.block = null
          activeAnims.delete(key)
          continue
        }

        if (t < 0.4) {
          hideRanges.push(anim.range)
          if (anim.rect) {
            const block = anim.block ?? (anim.block = acquireBlock())
            const { left, top, width, height } = anim.rect
            // Match javii.es stepped block glitch geometry using only the 5 logo colors,
            // inset slightly horizontally so neighboring character blocks stay distinct.
            const bTop = top + height * 0.22
            const bH = Math.max(2, height * 0.66)
            const insetX = Math.min(0.6, width * 0.08)
            const bLeft = left + insetX
            const bW = Math.max(2, width - insetX * 2)

            let colorIndex = anim.c0
            let tx = 0
            let sx = 1
            let sy = 1
            if (t >= 0.29) {
              colorIndex = anim.c2
              tx = -0.12 * bW
              sx = 1
              sy = 0.3
            } else if (t >= 0.15) {
              colorIndex = anim.c1
              tx = 0.28 * bW
              sx = 0.5
              sy = 1
            }

            block.style.backgroundColor = COLORS[colorIndex]
            block.style.width = `${bW}px`
            block.style.height = `${bH}px`
            block.style.transform = `translate3d(${(bLeft + tx).toFixed(1)}px, ${bTop.toFixed(1)}px, 0) scale(${sx}, ${sy})`
          }
        } else {
          if (anim.block) {
            releaseBlock(anim.block)
            anim.block = null
          }
          const colorIndex = t < 0.7 ? anim.c0 : anim.c1
          colorRanges[colorIndex].push(anim.range)
        }
      }

      if (supportsHighlights) {
        if (hideRanges.length) CSS.highlights.set('sel-hide', new Highlight(...hideRanges))
        else CSS.highlights.delete('sel-hide')

        for (let i = 0; i < 5; i++) {
          const name = HIGHLIGHT_NAMES[i + 1]
          if (colorRanges[i].length) CSS.highlights.set(name, new Highlight(...colorRanges[i]))
          else CSS.highlights.delete(name)
        }
      }

      if (activeAnims.size) {
        animFrame = requestAnimationFrame(tickAnims)
      }
    }

    const collectSelection = (range: Range) => {
      const common = range.commonAncestorContainer
      const sx = window.scrollX
      const sy = window.scrollY
      const bands: Band[] = []
      const chars: CharRef[] = []

      const processTextNode = (node: Text) => {
        const value = node.nodeValue
        if (!value || !value.length) return
        if (isHiddenOrSkipped(node.parentElement)) return

        const start = node === range.startContainer ? range.startOffset : 0
        const end = node === range.endContainer ? range.endOffset : value.length
        if (end <= start) return

        measureRange.setStart(node, start)
        measureRange.setEnd(node, end)
        const rects = measureRange.getClientRects()
        let hasVisibleRect = false

        for (let i = 0; i < rects.length; i++) {
          const r = rects[i]
          if (r.width < 0.5 || r.height < 0.5) continue
          if (r.width <= 1.5 && r.height <= 1.5) continue
          hasVisibleRect = true

          const top = r.top + sy
          const bottom = r.bottom + sy
          const left = r.left + sx
          const right = r.right + sx
          const mid = (top + bottom) / 2
          const prev = bands[bands.length - 1]
          const lineH = Math.min(bottom - top, prev ? prev.bottom - prev.top : bottom - top)

          if (prev && Math.abs(mid - prev.mid) < lineH * 0.55 && left - prev.right < LINE_GAP_PX && left >= prev.left - 4) {
            prev.right = Math.max(prev.right, right)
            prev.top = Math.min(prev.top, top)
            prev.bottom = Math.max(prev.bottom, bottom)
            prev.mid = (prev.top + prev.bottom) / 2
          } else {
            bands.push({ top, bottom, left, right, mid })
          }
        }

        if (!hasVisibleRect) return

        const id = getNodeId(node)
        for (let i = start; i < end; ) {
          const cp = value.codePointAt(i) ?? 0
          const len = cp > 0xffff && i + 1 < end ? 2 : 1
          if (!/\s/.test(value.slice(i, i + len))) {
            chars.push({ key: `${id}:${i}`, node, offset: i, len })
          }
          i += len
        }
      }

      if (common.nodeType === Node.TEXT_NODE) {
        processTextNode(common as Text)
      } else {
        const walker = document.createTreeWalker(common, NodeFilter.SHOW_TEXT)
        let cur = walker.nextNode()
        while (cur) {
          if (range.intersectsNode(cur)) {
            processTextNode(cur as Text)
          }
          cur = walker.nextNode()
        }
      }

      return { bands, chars }
    }

    const renderBands = (bands: Band[]) => {
      for (let i = 0; i < bands.length; i++) {
        const b = bands[i]
        let el = bandPool[i]
        if (!el) {
          el = document.createElement('div')
          el.className = 'sel-band'
          el.hidden = true
          bandsLayer.append(el)
          bandPool[i] = el
        }
        el.style.translate = `${b.left - BAND_PAD_X}px ${b.top - BAND_PAD_Y}px`
        el.style.width = `${b.right - b.left + BAND_PAD_X * 2}px`
        el.style.height = `${b.bottom - b.top + BAND_PAD_Y * 2}px`
        el.hidden = false
      }
      for (let i = bands.length; i < bandPool.length; i++) {
        bandPool[i].hidden = true
      }

      const first = bands[0]
      const last = bands[bands.length - 1]
      if (!first || !last) {
        startHandle.hidden = true
        endHandle.hidden = true
        return
      }

      startHandle.style.translate = `${first.left - BAND_PAD_X}px ${first.top - BAND_PAD_Y}px`
      startHandle.style.height = `${first.bottom - first.top + BAND_PAD_Y * 2}px`
      startHandle.hidden = false

      endHandle.style.translate = `${last.right + BAND_PAD_X}px ${last.top - BAND_PAD_Y}px`
      endHandle.style.height = `${last.bottom - last.top + BAND_PAD_Y * 2}px`
      endHandle.hidden = false
    }

    const sync = (animateLetters: boolean) => {
      updateFrame = 0
      const sel = window.getSelection()
      if (!sel || !sel.rangeCount || sel.isCollapsed || isEditableSelection(sel)) {
        hideOverlay()
        selectedKeys.clear()
        clearAllAnims()
        return
      }

      const range = sel.getRangeAt(0)
      const { bands, chars } = collectSelection(range)

      if (!bands.length) {
        hideOverlay()
        selectedKeys.clear()
        clearAllAnims()
        return
      }

      stickyActive = hasStickyOrFixedAncestor(range.commonAncestorContainer)
      renderBands(bands)

      if (!animateLetters) return

      const nextKeys = new Set<string>()
      const newlySelected: CharRef[] = []

      for (let i = 0; i < chars.length; i++) {
        const ch = chars[i]
        nextKeys.add(ch.key)
        if (!selectedKeys.has(ch.key)) newlySelected.push(ch)
      }

      // Cancel animations for characters that left the selection.
      for (const [key, anim] of activeAnims) {
        if (!nextKeys.has(key)) {
          releaseBlock(anim.block)
          anim.block = null
          activeAnims.delete(key)
        }
      }
      selectedKeys = nextKeys

      if (newlySelected.length && !reducedMotion.matches && supportsHighlights) {
        if (isSelectionBackwards(sel)) newlySelected.reverse()

        const now = performance.now()
        const sx = window.scrollX
        const sy = window.scrollY
        const vh = window.innerHeight
        const vw = window.innerWidth

        // Only animate characters near the viewport and cap burst size for smooth 60fps Cmd+A.
        const visibleNew: { ch: CharRef; rect: { left: number; top: number; width: number; height: number } }[] = []
        for (let i = 0; i < newlySelected.length && visibleNew.length < MAX_ANIM_CHARS; i++) {
          const ch = newlySelected[i]
          measureRange.setStart(ch.node, ch.offset)
          measureRange.setEnd(ch.node, ch.offset + ch.len)
          const r = measureRange.getBoundingClientRect()
          if (r.width < 0.5 || r.height < 0.5) continue
          if (r.bottom < -40 || r.top > vh + 40 || r.right < -40 || r.left > vw + 40) continue
          visibleNew.push({
            ch,
            rect: { left: r.left + sx, top: r.top + sy, width: r.width, height: r.height },
          })
        }

        const step = visibleNew.length ? Math.min(MAX_STEP_MS, MAX_SWEEP_MS / visibleNew.length) : 0
        for (let i = 0; i < visibleNew.length; i++) {
          const { ch, rect } = visibleNew[i]
          const c0 = colorCursor % COLORS.length
          colorCursor = (colorCursor + 1) % COLORS.length
          const c1 = (c0 + 2) % COLORS.length
          const c2 = (c0 + 4) % COLORS.length

          activeAnims.set(ch.key, {
            key: ch.key,
            node: ch.node,
            offset: ch.offset,
            range: createCharRange(ch.node, ch.offset, ch.len),
            start: now + Math.round(i * step),
            c0,
            c1,
            c2,
            rect,
            block: null,
          })
        }

        if (activeAnims.size) {
          if (animFrame) {
            cancelAnimationFrame(animFrame)
            animFrame = 0
          }
          tickAnims(now)
        }
      }
    }

    const scheduleSync = () => {
      if (!updateFrame) {
        updateFrame = requestAnimationFrame(() => sync(true))
      }
    }

    const onResize = () => {
      if (!updateFrame) {
        updateFrame = requestAnimationFrame(() => sync(false))
      }
    }

    const onScroll = () => {
      if (stickyActive && selectedKeys.size) {
        sync(false)
      }
    }

    resetRef.current = () => {
      hideOverlay()
      selectedKeys.clear()
      clearAllAnims()
    }

    document.addEventListener('selectionchange', scheduleSync)
    window.addEventListener('resize', onResize)
    window.addEventListener('scroll', onScroll, { passive: true })

    return () => {
      resetRef.current = null
      document.removeEventListener('selectionchange', scheduleSync)
      window.removeEventListener('resize', onResize)
      window.removeEventListener('scroll', onScroll)
      if (updateFrame) cancelAnimationFrame(updateFrame)
      clearAllAnims()
      delete root.dataset.selection
      bandsLayer.remove()
      blocksLayer.remove()
      handlesLayer.remove()
    }
  }, [])

  return null
}
