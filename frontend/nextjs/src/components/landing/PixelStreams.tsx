'use client'

import { useEffect, useRef } from 'react'

/**
 * Money as pixels: dithered streams of small squares that flow left to right
 * through a card, like a Sankey drawn in pixels. A few squares travel as
 * flagged transactions and glow. The flow parts around the cursor and keeps
 * clear of anything marked [data-pixel-avoid]. Reduced motion draws one still
 * frame; the loop pauses when the card is off screen or the tab is hidden.
 */

type Layout = 'hero' | 'closing'

interface PixelStreamsProps {
  layout?: Layout
}

const BAYER_4X4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]
const SHADES = ['rgb(199 210 254 / 0.2)', 'rgb(199 210 254 / 0.42)', 'rgb(226 232 255 / 0.78)']
const FLAG_COLOURS = ['251 113 133', '251 191 36'] // rose, amber (WB palette)
const FLOW_CELLS_PER_SECOND = 2.2
const FLAG_RATE = 0.006
const POINTER_REACH = 90
const POINTER_LIFT = 12
const AVOID_PADDING = 28
const AVOID_FEATHER = 36

interface Stream {
  centre: number // 0..1 of height
  amplitude: number
  frequency: number
  phase: number
  thickness: number // px
  speed: number
}

const STREAMS: Record<Layout, Stream[]> = {
  hero: [
    { centre: 0.12, amplitude: 0.04, frequency: 1.4, phase: 0.2, thickness: 46, speed: 1 },
    { centre: 0.24, amplitude: 0.06, frequency: 1.1, phase: 2.1, thickness: 70, speed: 1.3 },
    { centre: 0.36, amplitude: 0.05, frequency: 1.7, phase: 4.0, thickness: 52, speed: 0.8 },
    { centre: 0.47, amplitude: 0.06, frequency: 0.9, phase: 1.2, thickness: 80, speed: 1.1 },
    { centre: 0.62, amplitude: 0.05, frequency: 1.3, phase: 3.3, thickness: 70, speed: 0.9 },
  ],
  closing: [
    { centre: 0.5, amplitude: 0.07, frequency: 1.2, phase: 0.6, thickness: 36, speed: 1 },
    { centre: 0.66, amplitude: 0.06, frequency: 1.6, phase: 2.7, thickness: 50, speed: 1.2 },
    { centre: 0.78, amplitude: 0.05, frequency: 0.9, phase: 4.1, thickness: 64, speed: 0.85 },
    { centre: 0.9, amplitude: 0.04, frequency: 1.4, phase: 1.5, thickness: 56, speed: 1.1 },
  ],
}

function hash(a: number, b: number): number {
  let h = Math.imul((a * 73856093) ^ (b * 19349663) ^ 0x9e3779b9, 0x85ebca6b)
  h ^= h >>> 13
  h = Math.imul(h, 0xc2b2ae35)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

function valueNoise(x: number, y: number): number {
  const x0 = Math.floor(x)
  const fx = x - x0
  const sx = fx * fx * (3 - 2 * fx)
  const a = hash(x0, y)
  return a + (hash(x0 + 1, y) - a) * sx
}

interface Rect {
  left: number
  top: number
  right: number
  bottom: number
}

function avoidFactor(x: number, y: number, rects: Rect[]): number {
  let factor = 1
  for (const r of rects) {
    const dx = Math.max(r.left - AVOID_PADDING - x, 0, x - r.right - AVOID_PADDING)
    const dy = Math.max(r.top - AVOID_PADDING - y, 0, y - r.bottom - AVOID_PADDING)
    const distance = Math.hypot(dx, dy)
    factor = Math.min(factor, Math.min(1, distance / AVOID_FEATHER))
  }
  return factor
}

export function PixelStreams({ layout = 'hero' }: PixelStreamsProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    const card = canvas?.parentElement
    const context = canvas?.getContext('2d')
    if (!canvas || !card || !context) return

    const streams = STREAMS[layout]
    const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches
    let width = 0
    let height = 0
    let pitch = 9
    let size = 5
    let avoid: Rect[] = []
    let frame = 0
    let isVisible = true
    const pointer = { x: -999, y: -999, easedX: -999, easedY: -999, strength: 0, inside: false }

    function measure() {
      const rect = card!.getBoundingClientRect()
      const ratio = Math.min(window.devicePixelRatio || 1, 2)
      width = rect.width
      height = rect.height
      canvas!.width = Math.round(width * ratio)
      canvas!.height = Math.round(height * ratio)
      context!.setTransform(ratio, 0, 0, ratio, 0, 0)
      pitch = width < 640 ? 7 : 9
      size = width < 640 ? 4 : 5
      avoid = Array.from(card!.querySelectorAll('[data-pixel-avoid]')).map((element) => {
        const r = element.getBoundingClientRect()
        return { left: r.left - rect.left, top: r.top - rect.top, right: r.right - rect.left, bottom: r.bottom - rect.top }
      })
    }

    function draw(seconds: number) {
      context!.clearRect(0, 0, width, height)
      pointer.easedX += (pointer.x - pointer.easedX) * 0.12
      pointer.easedY += (pointer.y - pointer.easedY) * 0.12
      pointer.strength += ((pointer.inside ? 1 : 0) - pointer.strength) * 0.06

      const columns = Math.ceil(width / pitch)
      const rows = Math.ceil(height / pitch)
      for (let column = 0; column < columns; column++) {
        const x = column * pitch
        const u = x / width
        for (let row = 0; row < rows; row++) {
          const y = row * pitch
          let density = 0
          let travel = 0
          let streamIndex = 0
          for (let s = 0; s < streams.length; s++) {
            const stream = streams[s]
            const centreY = (stream.centre + stream.amplitude * Math.sin(u * Math.PI * 2 * stream.frequency + stream.phase)) * height
            const edge = 1 - Math.abs(y - centreY) / stream.thickness
            if (edge <= density) continue
            const flow = column - seconds * FLOW_CELLS_PER_SECOND * stream.speed
            const texture = 0.75 + 0.7 * (valueNoise(flow * 0.09, s * 31 + row) - 0.5)
            density = edge * texture
            travel = flow
            streamIndex = s
          }
          if (density <= 0) continue
          density *= avoidFactor(x, y, avoid)
          const threshold = (BAYER_4X4[(column % 4) + (row % 4) * 4] + 0.5) / 16
          if (density < threshold) continue

          let offsetY = 0
          if (pointer.strength > 0.01) {
            const dx = x - pointer.easedX
            const dy = y - pointer.easedY
            const distance = Math.hypot(dx, dy)
            if (distance < POINTER_REACH) {
              const fall = 1 - distance / POINTER_REACH
              offsetY = Math.sign(dy || 1) * fall * fall * POINTER_LIFT * pointer.strength
            }
          }

          const flagged = hash(Math.floor(travel), row * 7 + streamIndex) < FLAG_RATE && density > 0.35
          if (flagged) {
            const colour = FLAG_COLOURS[Math.floor(hash(Math.floor(travel), row) * 2)]
            const pulse = 0.7 + 0.3 * Math.sin(seconds * 3 + travel)
            context!.fillStyle = `rgb(${colour} / ${pulse})`
          } else {
            context!.fillStyle = SHADES[density > 0.75 ? 2 : density > 0.45 ? 1 : 0]
          }
          context!.fillRect(x, y + offsetY, size, size)
        }
      }
    }

    function loop(time: number) {
      draw(time / 1000)
      frame = isVisible ? requestAnimationFrame(loop) : 0
    }

    function start() {
      if (reduceMotion) {
        draw(8)
        return
      }
      if (!frame && isVisible) frame = requestAnimationFrame(loop)
    }

    function onPointerMove(event: PointerEvent) {
      const rect = card!.getBoundingClientRect()
      pointer.x = event.clientX - rect.left
      pointer.y = event.clientY - rect.top
      if (!pointer.inside) {
        pointer.easedX = pointer.x
        pointer.easedY = pointer.y
      }
      pointer.inside = true
    }
    function onPointerLeave() {
      pointer.inside = false
    }

    const resizeObserver = new ResizeObserver(() => {
      measure()
      if (reduceMotion) draw(8)
    })
    resizeObserver.observe(card)
    const visibilityObserver = new IntersectionObserver(([entry]) => {
      isVisible = entry.isIntersecting && document.visibilityState === 'visible'
      if (isVisible) start()
    })
    visibilityObserver.observe(card)
    const onVisibilityChange = () => {
      isVisible = document.visibilityState === 'visible'
      if (isVisible) start()
    }
    document.addEventListener('visibilitychange', onVisibilityChange)
    card.addEventListener('pointermove', onPointerMove)
    card.addEventListener('pointerleave', onPointerLeave)
    document.fonts?.ready.then(measure).catch(() => undefined)

    measure()
    start()

    return () => {
      cancelAnimationFrame(frame)
      resizeObserver.disconnect()
      visibilityObserver.disconnect()
      document.removeEventListener('visibilitychange', onVisibilityChange)
      card.removeEventListener('pointermove', onPointerMove)
      card.removeEventListener('pointerleave', onPointerLeave)
    }
  }, [layout])

  return <canvas ref={canvasRef} aria-hidden="true" className="pointer-events-none absolute inset-0 size-full" />
}
