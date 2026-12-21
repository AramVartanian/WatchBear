import type { CSSProperties } from 'react'
import { ArrowRightIcon, GitHubLogoIcon } from '@radix-ui/react-icons'

import { DATASET, IS_REPO_PUBLIC, LINKS } from './content'
import { HeroVisual } from './HeroVisual'
import { PixelStreams } from './PixelStreams'

const delay = (seconds: number): CSSProperties => ({ '--arrive-delay': `${seconds}s` }) as CSSProperties

export function Hero() {
  return (
    <header id="top" className="px-2 pt-16 sm:px-3">
      <div className="satin-card text-white">
        <PixelStreams layout="hero" />

        <div className="relative mx-auto max-w-4xl px-6 pt-20 text-center sm:pt-28 lg:pt-32">
          <h1
            data-pixel-avoid
            className="arrive text-[clamp(2.9rem,7.2vw,5.5rem)] font-normal leading-[1.02] tracking-[-0.035em] text-white"
          >
            Visualizing the invisible.
          </h1>
          <p
            data-pixel-avoid
            style={delay(0.08)}
            className="arrive mx-auto mt-6 max-w-[54ch] text-xl leading-relaxed text-white/90"
          >
            Novel visualizations for anti-money laundering work. WatchBear turns
            rule-based alerts into pictures of where the money went, so a case can
            be judged at a glance.
          </p>

          <div
            data-pixel-avoid
            style={delay(0.16)}
            className="arrive mt-9 inline-flex flex-wrap justify-center gap-3"
          >
            <a href={LINKS.demo} className="pill pill-light">
              <span>Open the demo</span>
              <ArrowRightIcon />
            </a>
            <a
              href={IS_REPO_PUBLIC ? LINKS.repo : LINKS.githubProfile}
              target="_blank"
              rel="noopener noreferrer"
              className="pill pill-glass"
            >
              <GitHubLogoIcon />
              <span>{IS_REPO_PUBLIC ? 'Code on GitHub' : 'Aram on GitHub'}</span>
            </a>
          </div>
        </div>

        <div
          style={delay(0.3)}
          className="arrive relative mx-auto mt-16 w-[min(100%-2rem,72rem)] pb-6 sm:mt-20 sm:pb-10"
        >
          <div className="rounded-[1.4rem] p-1.5 shadow-[0_0_0_1px_rgb(255_255_255/0.16),0_40px_80px_-40px_rgb(0_0_0/0.7)]">
            <HeroVisual />
          </div>
        </div>
      </div>

      <div className="shell mt-12">
        <p className="text-lg text-muted">The demo runs on an example dataset with</p>
        <dl className="mt-4 grid gap-6 sm:grid-cols-3">
          {DATASET.map((item) => (
            <div key={item.label} className="row-card p-6">
              <dt className="sr-only">{item.label}</dt>
              <dd className="num text-4xl tracking-tight">{item.value}</dd>
              <dd className="mt-1 text-muted">{item.label}</dd>
            </div>
          ))}
        </dl>
      </div>
    </header>
  )
}
