import type { MetadataRoute } from 'next'

import { SITE_URL } from '@/lib/site'

/** Only the landing page is meant for search. The demo screens are noindex. */
export default function sitemap(): MetadataRoute.Sitemap {
  return [{ url: SITE_URL, changeFrequency: 'monthly', priority: 1 }]
}
