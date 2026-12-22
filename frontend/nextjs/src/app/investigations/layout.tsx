import type { Metadata } from 'next'
import type { ReactNode } from 'react'

/** Demo screen: shareable, but kept out of search results so visitors land on the overview. */
export const metadata: Metadata = {
  title: 'Investigations',
  robots: { index: false, follow: true },
}

export default function InvestigationsLayout({ children }: { children: ReactNode }) {
  return children
}
