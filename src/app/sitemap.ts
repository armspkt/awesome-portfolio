import type { MetadataRoute } from 'next'
import { pageTitles, siteOrigin } from './site'

export const dynamic = 'force-static'

export default function sitemap(): MetadataRoute.Sitemap {
  return Object.keys(pageTitles).map((path) => ({
    url: `${siteOrigin}${path}`,
  }))
}
