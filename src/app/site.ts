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
  const description = 'Portfolio of Supakorn Thongtra, a software developer.'
  const image = '/static/armmm.png'

  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: {
      title,
      description,
      url: path,
      siteName: pageTitles['/'],
      type: 'website',
      locale: 'en_US',
      images: [{ url: image, width: 1334, height: 1333, alt: 'Supakorn Thongtra' }],
    },
    twitter: { card: 'summary_large_image', site: '@armspkt', title, description, images: [image] },
  }
}
