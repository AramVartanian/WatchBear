/**
 * Everything the landing page says, in one place. Numbers are the real
 * counts of the example dataset that ships with the app (backend/CSVs).
 */

export const LINKS = {
  demo: '/dashboard',
  githubProfile: 'https://github.com/AramVartanian',
  repo: 'https://github.com/AramVartanian/WatchBear',
  personalSite: 'https://aram-site.vercel.app',
  linkedin: 'https://www.linkedin.com/in/aramvartanian1',
} as const

/** All GitHub buttons point at the project repo. Set to false to fall back to the profile. */
export const IS_REPO_PUBLIC = true

export const DATASET = [
  { value: '10,000', label: 'synthetic clients' },
  { value: '2.4M', label: 'transactions' },
  { value: '55,530', label: 'alerts from five rules' },
] as const

export interface FocusPoint {
  title: string
  icon: 'triage' | 'workflow' | 'explain'
  text: string
}

export const FOCUS_POINTS: readonly FocusPoint[] = [
  {
    title: 'Rapid triage',
    icon: 'triage',
    text: 'Filter and sort the alert queue by rule, status, amount and date, and see on the dashboard where alerts pile up over time.',
  },
  {
    title: 'One place to work a case',
    icon: 'workflow',
    text: 'Set a status, escalate a case and leave comments for the next analyst, right next to the evidence.',
  },
  {
    title: 'Explainable alerts',
    icon: 'explain',
    text: 'Every alert names the rule it broke and opens on the transactions behind it, drawn as a chart. The reason is never a guess.',
  },
] as const

export interface Rule {
  name: string
  glyph: 'large' | 'jurisdiction' | 'smurfing' | 'passthrough' | 'unusual'
  kind: 'Single transaction' | 'Pattern over time'
  /** What the rule catches, in plain words. */
  catches: string
  /** What the analyst sees when the alert opens. */
  shows: string
}

export const RULES: readonly Rule[] = [
  {
    name: 'Large value transactions',
    glyph: 'large',
    kind: 'Single transaction',
    catches: 'One payment of CHF 100,000 or more is enough to raise this alert.',
    shows: 'The case opens on all of the client’s payments sorted by size, so the one that matters stands out at once.',
  },
  {
    name: 'High-risk jurisdictions',
    glyph: 'jurisdiction',
    kind: 'Single transaction',
    catches: 'Money moving to or from a country on the high-risk list, from CHF 10,000 up.',
    shows: 'A map of everyone the client deals with, with the flagged country outlined in red.',
  },
  {
    name: 'Smurfing',
    glyph: 'smurfing',
    kind: 'Pattern over time',
    catches: 'Ten or more payments in a week, each kept just under the CHF 10,000 reporting limit.',
    shows: 'Daily bars against the limit and a running total that climbs past it, next to a flow of who paid whom.',
  },
  {
    name: 'Pass-through',
    glyph: 'passthrough',
    kind: 'Pattern over time',
    catches: 'Over CHF 50,000 that arrives and leaves again within a week, in and out within 10% of each other.',
    shows: 'Money in and money out side by side, so you can watch it run straight through the account.',
  },
  {
    name: 'Unusual patterns',
    glyph: 'unusual',
    kind: 'Pattern over time',
    catches: 'A month where turnover jumps far above the client’s own average of the months before.',
    shows: 'Where the extra money came from and went: a map of countries and a breakdown by counterparty.',
  },
] as const

export const TEAM = {
  lead: 'Aram Vartanian',
  others: ['Brian Rüegg', 'Jane Jehmlich', 'Kai Schmidli'],
} as const

export interface ArchitectureStep {
  name: string
  tech: string
  does: string
}

export const ARCHITECTURE: readonly ArchitectureStep[] = [
  {
    name: 'Example data',
    tech: 'CSV',
    does: 'Clients and their transactions, generated to look like a private bank’s book.',
  },
  {
    name: 'Rule engine',
    tech: 'Python microservice',
    does: 'Checks transactions in bulk against the five fixed rules and returns the hits.',
  },
  {
    name: 'Database',
    tech: 'PostgreSQL',
    does: 'Stores clients, transactions, alerts, rule parameters, statuses and comments.',
  },
  {
    name: 'Backend',
    tech: 'FastAPI',
    does: 'The only thing that talks to the database. Filters, pages and shapes data per alert type.',
  },
  {
    name: 'Frontend',
    tech: 'Next.js',
    does: 'The alert queue, the client view and one visualization per rule.',
  },
] as const
