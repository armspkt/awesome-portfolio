'use client'

import styles from './home.module.css'
import { useEffect, useRef, useState } from 'react'
import dynamic from 'next/dynamic'

const LandscapeCanvas = dynamic(() => import('./LandscapeCanvas'), { ssr: false })

const scenes = [
  { name: 'Christmas Tree', id: 'tree' },
  { name: 'Mild Seven Hills', id: 'hills' },
  { name: 'Shirahige Waterfall', id: 'falls' },
  { name: 'Ningle Terrace', id: 'terrace' },
  { name: 'Nikka', id: 'nikka' },
] as const

export type SceneId = (typeof scenes)[number]['id']

export default function Snow({ dark }: { dark: boolean }) {
  const [still, setStill] = useState<boolean | null>(null)
  const [unsupported, setUnsupported] = useState(false)
  const [paused, setPaused] = useState(false)
  const [selected, setSelected] = useState(0)
  const scene = scenes[selected]
  const next = scenes[wrap(selected + 1)].id
  const [ready, setReady] = useState(false)
  const [prepared, setPrepared] = useState<SceneId>()
  useEffect(() => {
    if ((!ready && selected === 0) || unsupported || next === 'tree') return
    if ((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData) return

    let timer: number
    let idle: number | undefined
    const prepare = () => {
      if (document.hidden || !navigator.onLine) return
      if (document.querySelector('[data-motion="drag"]')) return schedule()
      setPrepared(next)
    }
    const schedule = () => {
      window.clearTimeout(timer)
      if (idle !== undefined) window.cancelIdleCallback(idle)
      if (!document.hidden && document.readyState === 'complete') {
        // Let the gallery settle and the active scene paint before doing speculative work.
        timer = window.setTimeout(() => {
          if (typeof window.requestIdleCallback === 'function') idle = window.requestIdleCallback(prepare)
          else prepare()
        }, 500)
      }
    }
    schedule()
    window.addEventListener('load', schedule)
    document.addEventListener('visibilitychange', schedule)
    return () => {
      window.clearTimeout(timer)
      if (idle !== undefined) window.cancelIdleCallback(idle)
      window.removeEventListener('load', schedule)
      document.removeEventListener('visibilitychange', schedule)
    }
  }, [ready, selected, next, unsupported])
  useEffect(() => {
    if (!navigator.gpu) {
      const probe = document.createElement('canvas').getContext('webgl2')
      if (!probe) {
        setUnsupported(true)
        return
      }
      probe.getExtension('WEBGL_lose_context')?.loseContext()
    }
    const motion = matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => setStill(motion.matches)
    update()
    motion.addEventListener('change', update)
    return () => motion.removeEventListener('change', update)
  }, [])

  if (unsupported) return <div aria-hidden="true" className={styles.snow} data-scene="tree" />

  const action = (paused ? 'Resume' : 'Pause') + (scene.id === 'tree' || scene.id === 'hills' ? ' snow' : ' animation')
  return (
    <>
      <div aria-hidden="true" className={styles.snow} data-scene={scene.id}>
        {(scene.id === 'hills' || prepared === 'hills') && (
          <img
            className={styles.grove}
            hidden={scene.id !== 'hills'}
            src="/scenes/hills.webp"
            alt=""
            decoding="async"
            onLoad={({ currentTarget }) => {
              if (currentTarget.hidden) void currentTarget.decode().catch(() => {})
            }}
          />
        )}
        {still !== null && (
          <LandscapeCanvas
            id={scene.id}
            upcoming={prepared === next ? prepared : undefined}
            onReady={() => setReady(true)}
            paused={paused}
            dark={dark}
            still={still}
          />
        )}
      </div>
      <div className={styles.controls}>
        <SceneRing selected={selected} select={setSelected} still={still !== false} />
        <button
          hidden={still !== false}
          type="button"
          aria-label={action}
          title={action}
          onClick={() => setPaused(!paused)}
          className={styles.pause}
        >
          <svg aria-hidden="true" width="14" height="14" viewBox="0 0 14 14" fill="currentColor">
            <path d={paused ? 'M3 1L13 7L3 13Z' : 'M3 2H6V12H3ZM8 2H11V12H8Z'} />
          </svg>
        </button>
      </div>
    </>
  )
}

const wrap = (index: number) => ((index % scenes.length) + scenes.length) % scenes.length

function SceneRing({ selected, select, still }: { selected: number; select: (index: number) => void; still: boolean }) {
  const ring = useRef<HTMLDivElement>(null!)
  const lastWheel = useRef(0)
  const drag = useRef<{
    id: number
    width: number
    start: number
    origin: number
    x: number
    time: number
    velocity: number
    moving: boolean
  } | null>(null)
  const turn = () => Number(getComputedStyle(ring.current).getPropertyValue('--scene-turn')) || 0
  function settle(target: number, instant = false) {
    const el = ring.current
    el.dataset.motion = instant ? 'instant' : 'snap'
    el.style.setProperty('--scene-turn', String(target))
    select(wrap(target))
  }
  function choose(index: number, keyboard = false) {
    const current = turn()
    settle(index + scenes.length * Math.round((current - index) / scenes.length), keyboard)
  }
  return (
    <div className={styles.picker}>
      <div
        role="group"
        aria-label="Hokkaido scenery"
        className={styles.ring}
        ref={ring}
        onWheel={(event) => {
          const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY
          if (event.ctrlKey || drag.current || Math.abs(delta) < 3) return
          const previous = lastWheel.current
          lastWheel.current = event.timeStamp
          if (!previous || event.timeStamp - previous > 140) choose(wrap(Math.round(turn()) + Math.sign(delta)))
        }}
        onKeyDown={(event) => {
          const next =
            event.key === 'ArrowLeft'
              ? wrap(selected - 1)
              : event.key === 'ArrowRight'
                ? wrap(selected + 1)
                : event.key === 'Home'
                  ? 0
                  : event.key === 'End'
                    ? scenes.length - 1
                    : null
          if (next === null) return
          event.preventDefault()
          choose(next, true)
          event.currentTarget.querySelectorAll('button')[next].focus({ preventScroll: true })
        }}
        onPointerDown={(event) => {
          if (!event.isPrimary || event.button !== 0 || drag.current) return
          const origin = turn()
          const target = event.target as Element
          target.setPointerCapture(event.pointerId)
          event.currentTarget.dataset.motion = 'instant'
          event.currentTarget.style.setProperty('--scene-turn', String(origin))
          drag.current = {
            id: event.pointerId,
            width: event.currentTarget.querySelector('button')!.offsetWidth,
            start: event.clientX,
            origin,
            x: event.clientX,
            time: event.timeStamp,
            velocity: 0,
            moving: false,
          }
        }}
        onPointerMove={(event) => {
          const d = drag.current
          if (!d || event.pointerId !== d.id) return
          const dx = d.start - event.clientX
          if (!d.moving && Math.abs(dx) < 5) return
          const el = event.currentTarget
          if (!d.moving) {
            el.setPointerCapture(d.id)
            el.dataset.motion = 'drag'
            d.moving = true
          }
          d.velocity = (d.x - event.clientX) / Math.max(1, event.timeStamp - d.time) / d.width
          d.x = event.clientX
          d.time = event.timeStamp
          el.style.setProperty('--scene-turn', String(d.origin + dx / d.width))
        }}
        onPointerUp={(event) => {
          const d = drag.current
          if (!d || d.id !== event.pointerId) return
          drag.current = null
          if (!d.moving) {
            if (event.target === event.currentTarget) choose(selected)
            return
          }
          const coast = still || event.timeStamp - d.time > 100 ? 0 : Math.max(-1, Math.min(1, d.velocity * 120))
          settle(Math.round(turn() + coast))
        }}
        onLostPointerCapture={(event) => {
          if (event.target === event.currentTarget && drag.current?.id === event.pointerId) {
            drag.current = null
            choose(selected)
          }
        }}
        onPointerCancel={(event) => {
          if (drag.current?.id !== event.pointerId) return
          drag.current = null
          choose(selected)
        }}
      >
        {scenes.map(({ id, name }, index) => (
          <button
            key={id}
            type="button"
            aria-label={name}
            aria-pressed={index === selected}
            style={{ '--slot': index } as React.CSSProperties}
            onClick={(event) => choose(index, event.detail === 0)}
          >
            <img
              src={`/scenes/thumb-${id}.webp`}
              alt=""
              draggable={false}
              width="296"
              height="172"
              fetchPriority="low"
            />
          </button>
        ))}
      </div>
      <span aria-live="polite">{scenes[selected].name}</span>
    </div>
  )
}
