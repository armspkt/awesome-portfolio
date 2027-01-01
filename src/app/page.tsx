import WinterScene from './WinterScene'
import type { Viewport } from 'next'
import { pageMetadata, siteOrigin } from './site'
import styles from './home.module.css'

export const metadata = pageMetadata('/')
export const viewport: Viewport = { themeColor: '#85bcdc', viewportFit: 'cover' }

export default function Home() {
  return (
    <WinterScene>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify({
          '@context': 'https://schema.org',
          '@type': 'Person',
          name: 'Supakorn Thongtra',
          jobTitle: 'AI Engineer',
          url: siteOrigin,
          sameAs: ['https://github.com/armspkt'],
        }) }}
      />
      <main className={styles.hero}>
        <h1 className={styles.name}>Supakorn Thongtra</h1>
        <p className="mt-3 text-base opacity-85 sm:text-lg">
          <span className="type-message">I'm an AI Engineer.</span>
        </p>
      </main>
    </WinterScene>
  )
}
