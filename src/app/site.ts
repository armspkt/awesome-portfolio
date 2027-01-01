import type { Metadata } from 'next'

export const siteOrigin = 'https://www.armm.dev'

export const pageTitles = {
  '/': 'Arm Supakorn',
  '/about': 'About',
  '/experience': 'Experience',
  '/skill': 'Skill',
}

export function pageMetadata(path: keyof typeof pageTitles): Metadata {
  const title = pageTitles[path]
  const description = 'Portfolio of Supakorn Thongtra, an AI Engineer.'
  const image = {
    url: '/static/arm-hokkaido.jpg?v=ai',
    width: 1200,
    height: 630,
    alt: 'Supakorn Thongtra, AI Engineer, against a snowy Hokkaido landscape',
  }

  return {
    title,
    description,
    robots: path === '/' ? undefined : { index: false, follow: true },
    alternates: { canonical: path },
    openGraph: {
      title,
      description,
      url: path,
      siteName: pageTitles['/'],
      type: 'website',
      locale: 'en_US',
      images: [image],
    },
    twitter: { card: 'summary_large_image', site: '@armspkt', title, description, images: [image] },
  }
}
