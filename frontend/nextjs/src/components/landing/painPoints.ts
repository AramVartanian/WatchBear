/** The analyst's pain points, each with what WatchBear does about it. */

export type PainGlyphKind = 'text' | 'systems' | 'pattern' | 'geography' | 'decisions'

export interface PainPoint {
  glyph: PainGlyphKind
  topic: string
  /** The problem, as a heading. */
  title: string
  /** The same point once WatchBear is in place. */
  solvedTitle: string
  problem: string
  solution: string
}

export const PAIN_POINTS: readonly PainPoint[] = [
  {
    glyph: 'text',
    topic: 'Reading',
    title: 'Every alert starts as a wall of text.',
    solvedTitle: 'Every alert opens as a picture.',
    problem:
      'A rule fires and the analyst gets a row: client number, amount, rule name. What actually happened has to be rebuilt from transaction lists before anyone can judge it.',
    solution:
      'Each alert opens with a picture of what happened: who sent money to whom, how much, and which part crossed the threshold.',
  },
  {
    glyph: 'systems',
    topic: 'Evidence',
    title: 'The context sits in different places.',
    solvedTitle: 'All the context sits on one page.',
    problem:
      'Client profile, transaction history and earlier alerts live on separate screens. Every case means opening several and keeping the links in your head.',
    solution:
      'One case page holds the client profile, every transaction around the alert and all earlier alerts for that client.',
  },
  {
    glyph: 'pattern',
    topic: 'Patterns',
    title: 'Patterns over time hide in tables.',
    solvedTitle: 'A week of transfers reads as one shape.',
    problem:
      'Ten transfers just under CHF 10,000 within a week look harmless one row at a time. The pattern only shows once you line them up.',
    solution:
      'Daily amounts are drawn against the reporting threshold, so a run of near misses reads as one shape.',
  },
  {
    glyph: 'geography',
    topic: 'Geography',
    title: 'Borders disappear in a column of country codes.',
    solvedTitle: 'Risky countries stand out on a map.',
    problem:
      'Counterparty countries arrive as two letters in a list. Finding the one high-risk jurisdiction among forty rows takes time and attention.',
    solution:
      'A map shades every counterparty country and outlines the high-risk ones, with the largest flows ranked beside it.',
  },
  {
    glyph: 'decisions',
    topic: 'Decisions',
    title: 'Decisions get lost between analysts.',
    solvedTitle: 'Every decision stays with its case.',
    problem:
      'Why a case was escalated or closed often ends up in an email or a side note. The next reviewer starts from scratch.',
    solution:
      'Status and comments live on the alert itself, and every escalated case sits in one list with its latest note.',
  },
] as const
