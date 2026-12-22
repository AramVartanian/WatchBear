import type { Metadata } from 'next'
import type { ReactNode } from 'react'

/** Demo screen: shareable, but kept out of search results so visitors land on the overview. */
export const metadata: Metadata = {
  title: 'Rules',
  robots: { index: false, follow: true },
}

export default function RulesLayout({ children }: { children: ReactNode }) {
  return children
}
