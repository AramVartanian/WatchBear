'use client'

import type { MouseEvent, ReactNode } from 'react'

interface ScrollLinkProps {
  /** id of the element to scroll to, without the # */
  target: string
  className?: string
  title?: string
  children: ReactNode
}

/**
 * In-page link that scrolls smoothly to a section without writing a #hash
 * into the address bar. Falls back to a normal anchor without JavaScript.
 */
export function ScrollLink({ target, className, title, children }: ScrollLinkProps) {
  const handleClick = (event: MouseEvent<HTMLAnchorElement>) => {
    const element = document.getElementById(target)
    if (!element) return
    event.preventDefault()
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    element.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' })
  }

  return (
    <a href={`#${target}`} onClick={handleClick} className={className} title={title}>
      {children}
    </a>
  )
}
