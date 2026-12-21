'use client'

import { useEffect, useRef } from 'react'

/** Grid pitch and square size in CSS pixels. */
const CELL = 18
const SQUARE = 4
/** Width of the calm middle column the grid fades out of, matched to the page shell. */
const CONTENT_WIDTH = 1180
const POINTER_RADIUS = 140
/** How quickly a square lit by the pointer fades back, per frame. */
const DECAY = 0.94
const FRAME_MS = 1000 / 40

const BASE = [199, 210, 254] as const
const LIT = [99, 91, 255] as const

/** 0 at the edge of the content column, rising to 1 towards the screen edge. */
function sideStrength(x: number, width: number): number {
  const half = Math.min(CONTENT_WIDTH, width * 0.82) / 2
  const fromCenter = Math.abs(x - width / 2)
  const t = Math.min(1, Math.max(0, (fromCenter - half + 120) / 260))
  return t * t * (3 - 2 * t)
}

/**
 * A quiet field of squares along the left and right edges of the landing page.
 * Squares drift in a slow wave and light up indigo around the pointer, leaving
 * a short trail. Pauses when the tab is hidden; reduced motion draws one still frame.
 */
export function PixelGround() {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    const context = canvas?.getContext('2d')
    if (!canvas || !context) return

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let columns = 0
    let rows = 0
    let energy = new Float32Array(0)
    let strength = new Float32Array(0)
    let pointer: { x: number; y: number } | null = null
    let frame = 0
    let lastDraw = 0

    const resize = () => {
      const ratio = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.round(window.innerWidth * ratio)
      canvas.height = Math.round(window.innerHeight * ratio)
      context.setTransform(ratio, 0, 0, ratio, 0, 0)
      columns = Math.ceil(window.innerWidth / CELL)
      rows = Math.ceil(window.innerHeight / CELL)
      energy = new Float32Array(columns * rows)
      strength = new Float32Array(columns)
      for (let column = 0; column < columns; column += 1) {
        strength[column] = sideStrength(column * CELL + CELL / 2, window.innerWidth)
      }
    }

    const draw = (time: number) => {
      context.clearRect(0, 0, window.innerWidth, window.innerHeight)
      const t = time / 1000
      for (let column = 0; column < columns; column += 1) {
        const side = strength[column]
        if (side < 0.02) continue
        const x = column * CELL + (CELL - SQUARE) / 2
        for (let row = 0; row < rows; row += 1) {
          const index = row * columns + column
          const y = row * CELL + (CELL - SQUARE) / 2
          if (pointer) {
            const distance = Math.hypot(x - pointer.x, y - pointer.y)
            if (distance < POINTER_RADIUS) energy[index] = Math.max(energy[index], 1 - distance / POINTER_RADIUS)
          }
          energy[index] *= DECAY
          const wave = 0.5 + 0.5 * Math.sin(column * 0.45 + row * 0.22 - t * 0.6) * Math.sin(row * 0.31 + t * 0.35)
          const ambient = wave > 0.72 ? (wave - 0.72) * 1.6 : 0
          const base = side * (0.07 + ambient * 0.35)
          const lit = energy[index] * side
          if (base + lit < 0.02) continue
          const mix = Math.min(1, lit * 1.4)
          const red = Math.round(BASE[0] + (LIT[0] - BASE[0]) * mix)
          const green = Math.round(BASE[1] + (LIT[1] - BASE[1]) * mix)
          const blue = Math.round(BASE[2] + (LIT[2] - BASE[2]) * mix)
          context.fillStyle = `rgb(${red} ${green} ${blue} / ${Math.min(0.85, base + lit * 0.8)})`
          context.fillRect(x, y, SQUARE, SQUARE)
        }
      }
    }

    const loop = (time: number) => {
      frame = window.requestAnimationFrame(loop)
      if (time - lastDraw < FRAME_MS) return
      lastDraw = time
      draw(time)
    }

    const onPointerMove = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return
      pointer = { x: event.clientX, y: event.clientY }
    }
    const onPointerLeave = () => {
      pointer = null
    }
    const onVisibility = () => {
      window.cancelAnimationFrame(frame)
      if (!document.hidden) frame = window.requestAnimationFrame(loop)
    }

    resize()
    window.addEventListener('resize', resize)
    if (reduceMotion) {
      draw(0)
      return () => window.removeEventListener('resize', resize)
    }

    window.addEventListener('pointermove', onPointerMove, { passive: true })
    document.documentElement.addEventListener('pointerleave', onPointerLeave)
    document.addEventListener('visibilitychange', onVisibility)
    frame = window.requestAnimationFrame(loop)

    return () => {
      window.cancelAnimationFrame(frame)
      window.removeEventListener('resize', resize)
      window.removeEventListener('pointermove', onPointerMove)
      document.documentElement.removeEventListener('pointerleave', onPointerLeave)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [])

  return <canvas ref={canvasRef} aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 h-dvh w-full" />
}
