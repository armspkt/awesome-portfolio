import type { Metadata, Viewport } from 'next'
import Script from 'next/script'
import type { ReactNode } from 'react'
import { Analytics } from '@vercel/analytics/next'
import { siteOrigin } from './site'
import './globals.css'

export const metadata: Metadata = {
  metadataBase: new URL(siteOrigin),
  authors: [{ name: 'Supakorn Thongtra' }],
  icons: {
    icon: [
      { url: '/favicon.ico?v=2', sizes: '16x16 32x32 48x48' },
      { url: '/favicon.svg', type: 'image/svg+xml', sizes: 'any' },
    ],
    apple: '/apple-touch-icon.png',
  },
  manifest: '/manifest.json',
  verification: { google: 'tSFXXxeK1C4D-BZuHfJSc0nbyPqDTB7U60rXqIn9MOE' },
  facebook: { appId: '1980447875380995' },
}

export const viewport: Viewport = {
  themeColor: '#2196f3',
  viewportFit: 'cover',
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="font-sans">
        {children}
        <Analytics />
        {process.env.NODE_ENV === 'production' && (
          <>
            <noscript>
              <iframe
                title="Google Tag Manager"
                src="https://www.googletagmanager.com/ns.html?id=GTM-K4HJLGF"
                width="0"
                height="0"
                hidden
              />
            </noscript>
            <Script
              src="https://www.googletagmanager.com/gtag/js?id=G-JQFYPE6KT9"
              strategy="lazyOnload"
            />
            <Script id="analytics" strategy="lazyOnload">
              {`
                window.dataLayer = window.dataLayer || [];
                function gtag() { window.dataLayer.push(arguments); }
                gtag('js', new Date());
                gtag('config', 'G-JQFYPE6KT9');
                window.dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' });
                var tag = document.createElement('script');
                tag.src = 'https://www.googletagmanager.com/gtm.js?id=GTM-K4HJLGF';
                document.head.append(tag);
              `}
            </Script>
            <Script id="service-worker" strategy="lazyOnload">
              {`
                if ('serviceWorker' in navigator) {
                  const worker = navigator.serviceWorker;
                  const warm = () => worker.controller?.postMessage({
                    type: 'cache-page',
                    urls: [location.pathname, ...performance.getEntriesByType('resource').map(({ name }) => name)],
                  });
                  worker.addEventListener('controllerchange', warm);
                  worker.register('/service-worker.js', { updateViaCache: 'none' })
                    .then(warm)
                    .catch(console.error);
                }
              `}
            </Script>
          </>
        )}
      </body>
    </html>
  )
}
