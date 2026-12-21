import type { CSSProperties } from 'react'

/**
 * WatchBear brand palette, deep-navy fintech base with a blue→purple
 * gradient family (Stripe/Revolut mood), distinct from the ink/bone site.
 */
export const WB = {
  bg: '#05060F',
  panel: '#0A0C1F',
  fg: '#EDF0FF',
  indigo: '#635BFF',
  violet: '#9E7AFF',
  cyan: '#4CC9F0',
  ice: '#C7D2FE',
  rose: '#FB7185',
  amber: '#FBBF24',
} as const

/**
 * Scoped overrides of the site's semantic tokens (and their shadcn aliases)
 * so every existing UI component re-skins itself inside the WatchBear tree.
 * Both halves of each alias pair must be set, custom properties substitute
 * var() at computed-value time, so overriding --bg alone would not reach
 * --background inherited from :root.
 */
export const WB_THEME: CSSProperties = {
  '--bg': WB.bg,
  '--background': WB.bg,
  '--fg': WB.fg,
  '--foreground': WB.fg,
  '--muted': 'rgba(199, 210, 254, 0.58)',
  '--line': 'rgba(148, 140, 255, 0.16)',
  '--border': 'rgba(148, 140, 255, 0.16)',
  '--accent': WB.indigo,
} as CSSProperties
