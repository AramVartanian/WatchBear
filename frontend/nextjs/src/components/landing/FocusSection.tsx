import type { ReactNode } from 'react'

import { FOCUS_POINTS } from './content'
import type { FocusPoint } from './content'
import { SectionIntro } from './SectionIntro'

const ICON_PROPS = {
  width: 20,
  height: 20,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.6,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true,
} as const

const ICONS: Record<FocusPoint['icon'], ReactNode> = {
  triage: (
    <svg {...ICON_PROPS}>
      <path d="M13 2 4 14h7l-1 8 9-12h-7l1-8Z" />
    </svg>
  ),
  workflow: (
    <svg {...ICON_PROPS}>
      <path d="M4 7h10M18 7h2M4 17h2M10 17h10" />
      <circle cx="16" cy="7" r="2" />
      <circle cx="8" cy="17" r="2" />
    </svg>
  ),
  explain: (
    <svg {...ICON_PROPS}>
      <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  ),
}

/** What WatchBear focuses on, as three short cards between the problem and the rules. */
export function FocusSection() {
  return (
    <section aria-labelledby="focus-title" className="shell pb-24">
      <SectionIntro id="focus-title" title="Three things, done properly.">
        WatchBear stays narrow on purpose: getting from an alert to a decision,
        faster and with the reason in plain sight.
      </SectionIntro>

      <ul className="mt-12 grid gap-3 md:grid-cols-3">
        {FOCUS_POINTS.map((point) => (
          <li key={point.title} data-reveal className="row-card p-6 sm:p-8">
            <span className="grid size-10 place-items-center rounded-[10px] bg-[#635BFF]/15 text-[#C7D2FE]">
              {ICONS[point.icon]}
            </span>
            <h3 className="mt-6 text-xl font-medium leading-snug tracking-tight text-balance">{point.title}</h3>
            <p className="mt-3 leading-relaxed text-muted text-pretty">{point.text}</p>
          </li>
        ))}
      </ul>
    </section>
  )
}
