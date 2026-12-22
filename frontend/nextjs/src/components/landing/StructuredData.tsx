import { SITE_DESCRIPTION, SITE_URL } from '@/lib/site'

import { LINKS, TEAM } from './content'

const author = {
  '@type': 'Person',
  name: TEAM.lead,
  url: LINKS.personalSite,
  sameAs: [LINKS.linkedin, LINKS.githubProfile],
}

/**
 * schema.org description of the site for search engines and AI assistants.
 * Every fact here is also stated on the visible page.
 */
const GRAPH = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'WebSite',
      '@id': `${SITE_URL}/#website`,
      url: SITE_URL,
      name: 'WatchBear',
      description: SITE_DESCRIPTION,
      inLanguage: 'en',
      creator: author,
    },
    {
      '@type': 'WebApplication',
      '@id': `${SITE_URL}/#app`,
      name: 'WatchBear',
      url: `${SITE_URL}${LINKS.demo}`,
      applicationCategory: 'FinanceApplication',
      applicationSubCategory: 'Anti-money-laundering transaction monitoring',
      operatingSystem: 'Web browser',
      isAccessibleForFree: true,
      description: SITE_DESCRIPTION,
      featureList: [
        'Five detection rules: large value transactions, high-risk jurisdictions, smurfing, pass-through and unusual patterns',
        'One visualization per rule that shows the pattern behind each alert',
        'Alert queue with filters, sorting, statuses, escalation and comments',
        'Demo dataset of 10,000 synthetic clients and 2.4 million transactions',
      ],
      author,
      contributor: TEAM.others.map((name) => ({ '@type': 'Person', name })),
      sourceOrganization: { '@type': 'CollegeOrUniversity', name: 'ETH Zürich' },
    },
    {
      '@type': 'SoftwareSourceCode',
      '@id': `${SITE_URL}/#code`,
      name: 'WatchBear source code',
      codeRepository: LINKS.repo,
      programmingLanguage: ['TypeScript', 'Python', 'SQL'],
      runtimePlatform: ['Next.js', 'FastAPI', 'PostgreSQL'],
      author,
      targetProduct: { '@id': `${SITE_URL}/#app` },
    },
  ],
}

/** JSON-LD is serialized with "<" escaped so no string can close the script tag. */
const JSON_LD = JSON.stringify(GRAPH).replace(/</g, '\\u003c')

export function StructuredData() {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON_LD }} />
}
