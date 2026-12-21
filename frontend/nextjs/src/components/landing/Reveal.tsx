'use client'

import { useEffect } from 'react'

const STAGGER_SECONDS = 0.08
const SETTLE_MS = 1600

/**
 * Lets parts marked [data-reveal] rise in once as they reach the screen.
 * Parts that arrive together come in one after another. Nothing is hidden
 * without JavaScript or when the visitor asked for less motion.
 */
export function Reveal() {
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const root = document.documentElement
    root.classList.add('has-motion')

    const observer = new IntersectionObserver(
      (entries) => {
        const arriving = entries.filter((entry) => entry.isIntersecting).map((entry) => entry.target as HTMLElement)
        arriving.forEach((element, order) => {
          element.style.setProperty('--reveal-delay', `${order * STAGGER_SECONDS}s`)
          element.classList.add('is-in')
          observer.unobserve(element)
          window.setTimeout(() => element.style.removeProperty('--reveal-delay'), SETTLE_MS)
        })
      },
      { rootMargin: '0px 0px -10% 0px' },
    )
    const watch = (scope: ParentNode) =>
      scope.querySelectorAll('[data-reveal]:not(.is-in)').forEach((element) => observer.observe(element))
    watch(document)

    // Parts rendered after the first paint (late data, hot reload) get watched too.
    const mutations = new MutationObserver(() => watch(document))
    mutations.observe(document.body, { childList: true, subtree: true })

    return () => {
      mutations.disconnect()
      observer.disconnect()
      root.classList.remove('has-motion')
    }
  }, [])

  return null
}
