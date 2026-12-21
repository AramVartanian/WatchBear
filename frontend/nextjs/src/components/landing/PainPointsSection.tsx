'use client'

import Image from 'next/image'
import { useState } from 'react'
import type { PointerEvent } from 'react'

import { PainGlyph, PixelField } from './PainGlyph'
import { PAIN_POINTS } from './painPoints'
import { SectionIntro } from './SectionIntro'

/**
 * Pain points as cards. Each shows the problem as it is without WatchBear;
 * hovering or focusing a card turns it into what WatchBear does about it.
 * On touch screens a tap toggles the card, since there is no hover.
 */
export function PainPointsSection() {
  const [tapped, setTapped] = useState<ReadonlySet<string>>(new Set())

  const toggleOnTouch = (event: PointerEvent<HTMLLIElement>, key: string) => {
    if (event.pointerType === 'mouse') return
    setTapped((current) => {
      const next = new Set(current)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  return (
    <section id="why" aria-labelledby="pain-title" className="shell scroll-mt-20 pt-32 pb-24">
      <SectionIntro id="pain-title" title="Why an alert takes so long to judge.">
        Compliance officers work through long queues of alerts, and most of the
        time goes into reconstructing what happened. Here is what that looks like
        without WatchBear. Point at a card to see what changes.
      </SectionIntro>

      <ol className="mt-12 space-y-3">
        {PAIN_POINTS.map((point, index) => {
          return (
            <li
              key={point.topic}
              tabIndex={0}
              data-solved={tapped.has(point.topic) ? 'true' : 'false'}
              onPointerUp={(event) => toggleOnTouch(event, point.topic)}
              aria-label={`Without WatchBear: ${point.title} ${point.problem} With WatchBear: ${point.solvedTitle} ${point.solution}`}
              className="pain-card row-card grid cursor-default items-center gap-6 p-6 outline-none focus-visible:ring-2 focus-visible:ring-[#635BFF] sm:p-8 md:grid-cols-[minmax(10rem,15rem)_1fr_1.25fr] md:gap-12"
            >
              <div className="relative mx-auto w-full max-w-[15rem]" aria-hidden="true">
                <div className="relative">
                  <div className="pain-problem">
                    <PainGlyph kind={point.glyph} state="problem" />
                  </div>
                  <div className="pain-solution absolute inset-0">
                    <PainGlyph kind={point.glyph} state="solution" />
                  </div>
                </div>
                <div className="-mt-3">
                  <PixelField variant={index} />
                </div>
              </div>

              <div className="grid" aria-hidden="true">
                <div className="pain-problem col-start-1 row-start-1">
                  <p className="text-sm text-muted">Without WatchBear</p>
                  <h3 className="mt-2 text-xl font-medium leading-snug tracking-tight text-balance">{point.title}</h3>
                </div>
                <div className="pain-solution col-start-1 row-start-1">
                  <p className="flex items-center gap-1.5 text-sm text-[#C7D2FE]">
                    <Image src="/images/logo.png" alt="" width={16} height={16} className="size-4 rounded-[4px]" />
                    With WatchBear
                  </p>
                  <h3 className="mt-2 text-xl font-medium leading-snug tracking-tight text-balance">{point.solvedTitle}</h3>
                </div>
              </div>

              <div className="grid leading-relaxed" aria-hidden="true">
                <p className="pain-problem col-start-1 row-start-1 text-muted">{point.problem}</p>
                <p className="pain-solution col-start-1 row-start-1 text-fg">{point.solution}</p>
              </div>
            </li>
          )
        })}
      </ol>
    </section>
  )
}
