'use client'

import { useEffect, useRef, useState } from 'react'

import { RULES } from './content'
import { RuleGlyph } from './RuleGlyph'
import { SectionIntro } from './SectionIntro'

interface KindTagProps {
  kind: string
  className?: string
}

/** Whether a rule looks at one payment or a pattern, shown with the picture instead of above the heading. */
function KindTag({ kind, className = '' }: KindTagProps) {
  const isPattern = kind === 'Pattern over time'
  return (
    <span className={`inline-flex w-fit items-center gap-2 text-sm text-white/70 ${className}`}>
      <span aria-hidden="true" className="flex items-end gap-[3px]">
        {isPattern ? (
          [5, 8, 6, 10].map((height, index) => (
            <span key={index} className="w-[3px] rounded-[1px] bg-[#9E7AFF]" style={{ height }} />
          ))
        ) : (
          <span className="h-[10px] w-[3px] rounded-[1px] bg-[#FB7185]" />
        )}
      </span>
      {kind}
    </span>
  )
}

/** A step becomes active while it crosses this band in the middle of the viewport. */
const ACTIVE_BAND = '-45% 0px -45% 0px'

/**
 * How it works: the five rules as a scroll walkthrough. On wide screens the
 * list scrolls on the left while a large picture on the right stays put and
 * switches to the rule in focus, with a progress line that follows the scroll.
 * On narrow screens every rule shows its own picture inline.
 */
export function RulesSection() {
  const [active, setActive] = useState(0)
  const stepsRef = useRef<HTMLOListElement>(null)
  const progressRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const list = stepsRef.current
    if (!list) return
    const steps = Array.from(list.querySelectorAll<HTMLElement>('[data-rule-step]'))

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) setActive(Number(entry.target.getAttribute('data-rule-step')))
        }
      },
      { rootMargin: ACTIVE_BAND },
    )
    steps.forEach((step) => observer.observe(step))

    let frame = 0
    const updateProgress = () => {
      frame = 0
      const bar = progressRef.current
      if (!bar) return
      const rect = list.getBoundingClientRect()
      const middle = window.innerHeight / 2
      const progress = Math.min(1, Math.max(0, (middle - rect.top) / rect.height))
      bar.style.transform = `scaleY(${progress})`
    }
    const schedule = () => {
      if (frame === 0) frame = window.requestAnimationFrame(updateProgress)
    }
    updateProgress()
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', schedule)

    return () => {
      observer.disconnect()
      window.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule)
      if (frame !== 0) window.cancelAnimationFrame(frame)
    }
  }, [])

  const current = RULES[active]

  return (
    <section id="rules" aria-labelledby="rules-title" className="shell scroll-mt-24 pb-32">
      <SectionIntro id="rules-title" title="Five rules, each with its own picture.">
        Detection stays deliberately simple: five fixed rules with clear
        thresholds. The work went into what an analyst sees when one of them fires.
      </SectionIntro>

      <div className="mt-14 grid gap-10 lg:grid-cols-[1fr_1.1fr] lg:gap-16">
        <ol ref={stepsRef} className="relative space-y-4 lg:space-y-0">
          {RULES.map((rule, index) => (
            <li
              key={rule.name}
              data-rule-step={index}
              data-active={index === active ? 'true' : 'false'}
              className="rule-step rounded-2xl border border-line bg-[rgb(10_12_31/0.7)] p-6 sm:p-8 lg:flex lg:min-h-[62vh] lg:flex-col lg:justify-center lg:rounded-none lg:border-0 lg:bg-transparent lg:p-0 lg:pr-6"
            >
              <div className="relative mb-6 rounded-xl border border-white/[0.08] bg-white/[0.03] p-4 lg:hidden">
                <RuleGlyph kind={rule.glyph} className="mx-auto h-auto w-48" />
                <KindTag kind={rule.kind} className="mt-3" />
              </div>
              <h3 className=" text-[clamp(1.5rem,2.4vw,2rem)] font-normal leading-tight tracking-[-0.02em]">
                {rule.name}
              </h3>
              <p className="mt-4 max-w-[46ch] text-lg leading-relaxed text-fg/90">{rule.catches}</p>
              <p className="mt-3 max-w-[46ch] leading-relaxed text-muted">{rule.shows}</p>
            </li>
          ))}
        </ol>

        <div className="hidden lg:block">
          <div className="sticky top-[calc(50vh-13rem)] flex gap-6">
            <div className="relative w-px self-stretch bg-white/10" aria-hidden="true">
              <div ref={progressRef} className="rule-progress absolute inset-0 origin-top bg-[#635BFF]" />
            </div>
            <figure className="satin-card relative flex h-[26rem] flex-1 flex-col justify-between p-8 text-white">
              <div className="relative grid flex-1 place-items-center">
                {RULES.map((rule, index) => (
                  <div
                    key={rule.name}
                    data-active={index === active ? 'true' : 'false'}
                    className="rule-picture col-start-1 row-start-1 w-full max-w-[22rem]"
                    aria-hidden={index !== active}
                  >
                    <RuleGlyph kind={rule.glyph} className="h-auto w-full" />
                  </div>
                ))}
              </div>
              <figcaption className="relative flex items-end justify-between gap-6">
                <span className="flex flex-col gap-2">
                  <KindTag kind={current.kind} />
                  <span className="text-lg">{current.name}</span>
                </span>
                <span className="flex gap-1.5" aria-hidden="true">
                  {RULES.map((rule, index) => (
                    <span
                      key={rule.name}
                      className={`h-1.5 rounded-full transition-all duration-300 ${index === active ? 'w-6 bg-white' : 'w-1.5 bg-white/30'}`}
                    />
                  ))}
                </span>
              </figcaption>
            </figure>
          </div>
        </div>
      </div>
    </section>
  )
}
