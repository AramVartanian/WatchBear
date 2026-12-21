import Image from 'next/image'
import { ArrowRightIcon, GitHubLogoIcon } from '@radix-ui/react-icons'

import { LINKS } from './content'
import { ScrollLink } from './ScrollLink'

const SECTIONS = [
  { label: 'Why WatchBear', target: 'why' },
  { label: 'Architecture', target: 'architecture' },
  { label: 'About', target: 'about' },
] as const

export function LandingNav() {
  return (
    <nav
      aria-label="WatchBear"
      className="fixed inset-x-0 top-0 z-50 border-b border-white/[0.06] bg-[#0C0E21]/80 backdrop-blur-md"
    >
      <div className="shell grid h-16 grid-cols-[1fr_auto_1fr] items-center gap-4">
        <ScrollLink target="top" className="flex items-center gap-2.5 justify-self-start text-xl">
          <Image src="/images/logo.png" alt="" width={28} height={28} className="size-7 rounded-md" />
          <span className="wordmark">WatchBear</span>
        </ScrollLink>

        <div className="flex items-center gap-6">
          {SECTIONS.map((section) => (
            <ScrollLink
              key={section.target}
              target={section.target}
              className="hidden min-h-11 items-center text-[15px] font-medium text-white/80 transition-colors hover:text-white md:flex"
            >
              {section.label}
            </ScrollLink>
          ))}
          <a
            href={LINKS.repo}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="WatchBear on GitHub"
            className="hidden size-11 items-center justify-center rounded-full text-muted transition-colors hover:text-fg sm:flex"
          >
            <GitHubLogoIcon className="size-5" />
          </a>
        </div>

        <a href={LINKS.demo} className="pill pill-sm pill-primary justify-self-end">
          <span>Open the demo</span>
          <ArrowRightIcon />
        </a>
      </div>
    </nav>
  )
}
