'use client'

import { useEffect, useState, type ReactNode } from 'react'
import Snow from './Snow'
import styles from './home.module.css'

type Mode = 'light' | 'dark' | 'auto'

function savedMode(): Mode {
  try {
    const mode = localStorage.getItem('winter-theme')
    if (mode === 'light' || mode === 'dark') return mode
  } catch {
    // Private browsing may block storage.
  }
  return 'auto'
}

function isNight() {
  const hour = (new Date().getUTCHours() + 7) % 24
  return hour < 6 || hour >= 18
}

export default function WinterScene({ children }: { children: ReactNode }) {
  const [mode, setMode] = useState<Mode | null>(null)

  const [night, setNight] = useState(false)
  const dark = mode === 'auto' ? night : mode === 'dark'

  useEffect(() => {
    if (!mode) {
      setMode(savedMode())
      setNight(isNight())
      return
    }
    if (mode !== 'auto') return
    const update = () => setNight(isNight())
    update()
    const timer = setInterval(update, 60000)
    document.addEventListener('visibilitychange', update)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', update)
    }
  }, [mode])

  useEffect(() => {
    if (!mode) return
    const sky = getComputedStyle(document.documentElement).getPropertyValue('--sky').trim()
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', sky)
  }, [mode, dark])

  function toggleTheme() {
    const next = dark ? 'light' : 'dark'
    setMode(next)
    try {
      localStorage.setItem('winter-theme', next)
    } catch {
      // The selection still applies to this visit.
    }
  }

  return (
    <div data-theme={mode ? (dark ? 'dark' : 'light') : undefined} className={styles.theme} suppressHydrationWarning>
      <script data-cfasync="false" dangerouslySetInnerHTML={{ __html: `
        (() => {
          let m
          try { m = localStorage.getItem('winter-theme') } catch {}
          const h = (new Date().getUTCHours() + 7) % 24
          const dark = m === 'dark' || (m !== 'light' && (h < 6 || h >= 18))
          document.currentScript.parentElement.dataset.theme = dark ? 'dark' : 'light'
          const meta = document.querySelector('meta[name="theme-color"]')
          if (dark && meta) meta.content = '#08162f'
        })()
      ` }} />
      <div className={styles.page}>
        <header className="mx-auto flex w-[88%] max-w-7xl items-center justify-between pt-[max(1.25rem,env(safe-area-inset-top))] sm:pt-[max(2rem,env(safe-area-inset-top))]">
          <a href="/" aria-label="Arm home" className="flex items-center text-xl font-semibold tracking-tight">
            <span className="mr-2 size-10 overflow-hidden rounded-full bg-white ring-1 ring-black/5 sm:size-12">
              <img src="/static/armmm-400.webp" width={400} height={400} alt="" className="origin-top scale-150" />
            </span>
            Arm.
          </a>
          <nav className="flex items-center gap-1 whitespace-nowrap text-sm font-medium min-[850px]:gap-8">
            <a href="https://github.com/armspkt" aria-label="GitHub" title="GitHub"
              className="grid min-h-11 min-w-11 place-items-center underline-offset-4 hover:underline">
              <svg className="min-[850px]:hidden" width="21" height="21" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M12 .3a12 12 0 0 0-3.8 23.39c.6.11.82-.26.82-.58v-2.23c-3.34.73-4.04-1.42-4.04-1.42-.55-1.39-1.34-1.76-1.34-1.76-1.09-.75.08-.73.08-.73 1.21.09 1.84 1.24 1.84 1.24 1.07 1.84 2.81 1.31 3.5 1 .11-.78.42-1.31.76-1.61-2.66-.3-5.46-1.33-5.46-5.93 0-1.31.47-2.38 1.24-3.22-.12-.3-.54-1.52.12-3.18 0 0 1.01-.32 3.3 1.23a11.5 11.5 0 0 1 6 0c2.29-1.55 3.3-1.23 3.3-1.23.66 1.66.24 2.88.12 3.18.77.84 1.24 1.91 1.24 3.22 0 4.61-2.81 5.62-5.48 5.92.43.37.82 1.11.82 2.24v3.28c0 .32.22.7.83.58A12 12 0 0 0 12 .3Z"/>
              </svg>
              <span className="hidden min-[850px]:inline">GitHub ↗</span>
            </a>
            <a
              href="/static/supakorn-thongtra.pdf"
              target="_blank"
              rel="noopener"
              aria-label="View résumé PDF in a new tab"
              title="View résumé (PDF)"
              className="grid min-h-11 min-w-11 place-items-center underline-offset-4 hover:underline"
            >
              <svg className="min-[850px]:hidden" width="21" height="21" viewBox="0 0 24 24" fill="none"
                stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M8 12h8M8 16h6" />
              </svg>
              <span className="hidden min-[850px]:inline">View résumé</span>
            </a>
            <button
              type="button"
              className={styles.switcher}
              aria-label="Dark mode"
              aria-pressed={dark}
              title={dark ? 'Switch to light mode' : 'Switch to dark mode'}
              onClick={toggleTheme}
            >
              <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <g className={styles.sun}>
                  <circle cx="12" cy="12" r="4" />
                  <path d="M12 1v2m0 18v2M1 12h2m18 0h2M4.2 4.2l1.5 1.5m12.6 12.6 1.5 1.5m0-15.6-1.5 1.5M5.7 18.3l-1.5 1.5" />
                </g>
                <path className={styles.moon} d="M20.8 14.2A9 9 0 0 1 9.8 3.2a9.1 9.1 0 1 0 11 11Z" />
              </svg>
            </button>
          </nav>
        </header>
        {children}
        <Snow dark={dark} />
      </div>
    </div>
  )
}
