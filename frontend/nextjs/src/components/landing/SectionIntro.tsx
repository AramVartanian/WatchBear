import type { ReactNode } from 'react'

interface SectionIntroProps {
  id: string
  title: string
  children: ReactNode
}

/** Section opener: a large, light heading with one short paragraph under it. */
export function SectionIntro({ id, title, children }: SectionIntroProps) {
  return (
    <div data-reveal className="max-w-3xl">
      <h2
        id={id}
        className="text-[clamp(2rem,4.2vw,3.25rem)] font-normal leading-[1.08] tracking-[-0.03em]"
      >
        {title}
      </h2>
      <p className="mt-5 max-w-[58ch] text-lg leading-relaxed text-muted">{children}</p>
    </div>
  )
}
