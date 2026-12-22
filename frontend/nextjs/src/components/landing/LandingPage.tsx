import type { CSSProperties } from 'react'

import { WB_THEME } from '@/components/watchbear/palette'

import { AboutSection } from './AboutSection'
import { ArchitectureSection } from './ArchitectureSection'
import { FocusSection } from './FocusSection'
import { Hero } from './Hero'
import { LandingNav } from './LandingNav'
import { Reveal } from './Reveal'
import { PainPointsSection } from './PainPointsSection'
import { PixelGround } from './PixelGround'
import { RulesSection } from './RulesSection'
import { WorldMapDefs } from './WorldMap'

const LANDING_BG = '#0C0E21'

/** The landing page sits on a deep navy instead of near-black, so dark cards and edges read as shapes. */
const LANDING_THEME = { ...WB_THEME, '--bg': LANDING_BG, '--background': LANDING_BG } as CSSProperties

export function LandingPage() {
  return (
    <div style={LANDING_THEME} className="landing relative min-h-dvh overflow-x-clip bg-bg font-sans text-fg">
      <Reveal />
      <WorldMapDefs />
      <PixelGround />
      <LandingNav />
      <main id="main" className="relative z-[1]">
        <Hero />
        <PainPointsSection />
        <FocusSection />
        <RulesSection />
        <ArchitectureSection />
        <AboutSection />
      </main>
    </div>
  )
}
