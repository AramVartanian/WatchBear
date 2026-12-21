import { ArrowRightIcon, ArrowTopRightIcon, GitHubLogoIcon, LinkedInLogoIcon } from '@radix-ui/react-icons'

import { IS_REPO_PUBLIC, LINKS, TEAM } from './content'
import { PixelStreams } from './PixelStreams'

export function AboutSection() {
  return (
    <section id="about" aria-labelledby="about-title" className="scroll-mt-24 px-2 pb-3 sm:px-3">
      <div className="satin-card text-white">
        <PixelStreams layout="closing" />
        <div className="relative px-6 pt-20 pb-56 sm:px-12 sm:pt-24 sm:pb-64 lg:px-20 lg:pt-28 lg:pb-72">
          <div data-pixel-avoid className="max-w-3xl">
            <h2
              id="about-title"
              className="text-[clamp(2rem,4.2vw,3.25rem)] font-normal leading-[1.08] tracking-[-0.03em]"
            >
              Built at ETH Zürich, pitched to Julius Bär.
            </h2>
            <div className="mt-6 max-w-[58ch] space-y-4 text-lg leading-relaxed text-white/80">
              <p>
                WatchBear was our group project in Fundamentals of Web Engineering
                at ETH Zürich in autumn 2025, with the Interactive Visualization and
                Intelligence Augmentation Lab. At the end we pitched it to Julius
                Bär.
              </p>
              <p>
                Designed and mostly built by{' '}
                <a
                  href={LINKS.personalSite}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-white underline decoration-white/30 underline-offset-4 transition-colors hover:decoration-white"
                >
                  {TEAM.lead}
                </a>,
                together with {TEAM.others.slice(0, -1).join(', ')} and{' '}
                {TEAM.others.at(-1)}. All data in the demo is synthetic.
              </p>
            </div>
            <div className="mt-9 flex flex-wrap gap-3">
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
              <a
                href={LINKS.personalSite}
                target="_blank"
                rel="noopener noreferrer"
                className="pill pill-glass"
              >
                <span>{TEAM.lead}</span>
                <ArrowTopRightIcon />
              </a>
              <a
                href={LINKS.linkedin}
                target="_blank"
                rel="noopener noreferrer"
                className="pill pill-glass"
              >
                <LinkedInLogoIcon />
                <span>LinkedIn</span>
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
