'use client'

import styles from './home.module.css'
import { useEffect, useState } from 'react'
import dynamic from 'next/dynamic'

const LandscapeCanvas = dynamic(() => import('./LandscapeCanvas'), { ssr: false })

export default function Snow({ dark }: { dark: boolean }) {
  const [still, setStill] = useState<boolean | null>(null)
  const [paused, setPaused] = useState(false)

  useEffect(() => {
    if (!document.createElement('canvas').getContext('webgl2')) return
    const motion = matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => setStill(motion.matches)
    update()
    motion.addEventListener('change', update)
    return () => motion.removeEventListener('change', update)
  }, [])

  return (
    <>
      <div aria-hidden="true" className={styles.snow}>
        {still !== null && <LandscapeCanvas paused={paused} dark={dark} still={still} />}
      </div>
      <button
        hidden={still !== false}
        type="button"
        onClick={() => setPaused(!paused)}
        className="absolute bottom-[max(3%,env(safe-area-inset-bottom))] right-[6%] flex min-h-11 cursor-pointer items-center gap-2 text-xs hover:underline underline-offset-4"
      >
        <svg aria-hidden="true" width="14" height="14" viewBox="0 0 14 14" fill="currentColor">
          <path d={paused ? 'M3 1L13 7L3 13Z' : 'M3 2H6V12H3ZM8 2H11V12H8Z'} />
        </svg>
        {paused ? 'Resume snow' : 'Pause snow'}
      </button>
    </>
  )
}
