'use client'

import styles from './home.module.css'
import { useEffect, useRef, useState } from 'react'
import dynamic from 'next/dynamic'
import lightFrame from './frame-light.webp'
import darkFrame from './frame-dark.webp'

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
  const [selected, setSelected] = useState(0)
  const requested = scenes[selected].id
  const [shown, setShown] = useState<SceneId>('tree')
  const [ready, setReady] = useState(false)
  const [prepared, setPrepared] = useState<SceneId[]>([])
  const mounted = [...new Set([shown, requested, ...prepared])]
  // Only one neighbor needs GPU resources. The other keeps its worker result.
  const warm = prepared.filter((id) => id !== 'hills' && id !== 'tree').at(-1)

  function select(index: number) {
    if (index === selected) return
    const id = scenes[index].id
    setSelected(index)
    setPrepared(neighbors(index).includes(shown) ? [shown] : [])
    if (id === 'tree' || id === 'hills') setShown(id)
  }

  useEffect(() => {
    if ((!ready && requested === 'tree') || unsupported || requested !== shown) return
    const connection = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection
    if (connection?.saveData || connection?.effectiveType?.includes('2g')) return
    const queue = neighbors(selected).filter((id) => id !== 'tree')
    let timer: number
    let idle: number | undefined
    const prepare = () => {
      if (document.hidden || !navigator.onLine) return
      if (document.querySelector('[data-motion="press"], [data-motion="drag"], [data-motion="snap"]')) return schedule()
      const next = queue.shift()
      if (!next) return
      setPrepared((ids) => ids.includes(next) ? ids : [...ids, next])
      if (queue.length) schedule()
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
  }, [ready, selected, shown, requested, unsupported])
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

  const poster = (
    <>
      <div className={styles.poster} style={{ backgroundImage: `url(${lightFrame.src})` }} />
      <div className={styles.poster} style={{ backgroundImage: `url(${darkFrame.src})` }} />
    </>
  )
  if (unsupported) return <div aria-hidden="true" className={styles.snow} data-scene="tree">{poster}</div>

  return (
    <>
      <div aria-hidden="true" className={styles.snow} data-scene={shown}>
        {!ready && shown === 'tree' && poster}
        {mounted.includes('hills') && (
          <img
            className={styles.grove}
            hidden={shown !== 'hills'}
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
            id={shown}
            mounted={mounted}
            warm={warm}
            requested={requested}
            onPrepared={setShown}
            onReady={() => setReady(true)}
            dark={dark}
            still={still}
          />
        )}
      </div>
      <div className={styles.controls}>
        <SceneRing selected={selected} select={select} still={still !== false} />
      </div>
    </>
  )
}

const wrap = (index: number) => ((index % scenes.length) + scenes.length) % scenes.length

function neighbors(index: number) {
  return [scenes[wrap(index + 1)].id, scenes[wrap(index - 1)].id]
}

function SceneRing({ selected, select, still }: { selected: number; select: (index: number) => void; still: boolean }) {
  const ring = useRef<HTMLDivElement>(null!)
  const lastWheel = useRef(0)
  const position = useRef(selected)
  const [preview, setPreview] = useState(selected)
  const frame = useRef(0)
  useEffect(() => () => cancelAnimationFrame(frame.current), [])
  const drag = useRef<{
    id: number
    card?: number
    width: number
    start: number
    startY: number
    origin: number
    x: number
    time: number
    velocity: number
    moving: boolean
  } | null>(null)
  function cancelDrag(event: React.PointerEvent) {
    if (drag.current?.id !== event.pointerId) return
    drag.current = null
    settle(Math.round(position.current))
  }

  function paint(turn: number) {
    const nearest = Math.round(turn)
    if (nearest !== Math.round(position.current)) setPreview(wrap(nearest))
    position.current = turn
    ring.current.style.setProperty('--scene-turn', String(turn))
  }

  function settle(target: number, velocity = 0, instant = false) {
    cancelAnimationFrame(frame.current)
    const el = ring.current
    const origin = position.current
    const distance = target - origin
    function finish() {
      el.dataset.motion = 'idle'
      paint(wrap(target))
      select(wrap(target))
    }
    if (still || instant || Math.abs(distance) < 0.002) return finish()

    // Match the release speed, then decelerate to zero at the selected card.
    el.dataset.motion = 'snap'
    const duration = Math.min(470, 260 + 100 * Math.abs(distance))
    const slope = Math.min(3, Math.max(0, velocity * duration / distance))
    const start = performance.now()
    function tick(now: number) {
      const t = Math.max(0, (now - start) / duration)
      if (t >= 1) return finish()
      const progress = t * t * (3 - 2 * t) + slope * t * (1 - t) ** 2
      paint(origin + distance * progress)
      frame.current = requestAnimationFrame(tick)
    }
    frame.current = requestAnimationFrame(tick)
  }
  function choose(index: number, keyboard = false) {
    const laps = Math.round((position.current - index) / scenes.length)
    settle(index + scenes.length * laps, 0, keyboard)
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
          if (!previous || event.timeStamp - previous > 140) choose(wrap(Math.round(position.current) + Math.sign(delta)))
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
          cancelAnimationFrame(frame.current)
          const origin = position.current
          const card = (event.target as Element).closest('button')
          event.currentTarget.setPointerCapture(event.pointerId)
          event.currentTarget.dataset.motion = 'press'
          paint(origin)
          drag.current = {
            id: event.pointerId,
            card: card ? Number(card.dataset.index) : undefined,
            width: event.currentTarget.querySelector('button')!.offsetWidth * 1.14,
            start: event.clientX,
            startY: event.clientY,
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
          if (!d.moving) {
            const dy = Math.abs(event.clientY - d.startY)
            if (dy > 10) d.card = undefined
            if (Math.abs(dx) < (event.pointerType === 'touch' ? 9 : 5) || Math.abs(dx) < dy * 0.75) return
            event.currentTarget.dataset.motion = 'drag'
            d.moving = true
          }
          const dt = Math.max(1, event.timeStamp - d.time)
          const speed = (d.x - event.clientX) / dt / d.width
          d.velocity += (speed - d.velocity) * (1 - Math.exp(-dt / 38))
          d.x = event.clientX
          d.time = event.timeStamp
          paint(d.origin + dx / d.width)
        }}
        onPointerUp={(event) => {
          const d = drag.current
          if (!d || d.id !== event.pointerId) return
          drag.current = null
          const dx = d.start - event.clientX
          const dy = Math.abs(event.clientY - d.startY)
          const swipe = event.pointerType === 'touch' && Math.abs(dx) >= Math.min(32, d.width * 0.22)
          if (!d.moving && (!swipe || Math.abs(dx) < dy * 0.75)) {
            // An interrupted swipe may never produce a synthetic click on touch screens.
            if (d.card !== undefined && dy <= 10 && Math.abs(dx) < 10) choose(d.card)
            else settle(Math.round(d.origin))
            return
          }
          const velocity = still ? 0 : d.velocity * Math.exp(-(event.timeStamp - d.time) / 60)
          const coast = Math.max(-1.35, Math.min(1.35, velocity * 105))
          const from = Math.round(d.origin)
          let target = Math.round(d.origin + dx / d.width + coast)
          if (swipe && target === from) target += Math.sign(dx)
          settle(target, velocity)
        }}
        onLostPointerCapture={cancelDrag}
        onPointerCancel={cancelDrag}
      >
        {scenes.map(({ id, name }, index) => (
          <button
            key={id}
            type="button"
            data-index={index}
            aria-label={name}
            aria-pressed={index === selected}
            style={{ '--slot': index } as React.CSSProperties}
            onClick={(event) => {
              if (event.detail === 0) choose(index, true)
            }}
          >
            {['light', 'dark'].map((theme) => (
              <img
                key={theme}
                src={`/scenes/thumb-${id}-${theme}.webp`}
                alt=""
                draggable={false}
                width="336"
                height="240"
                fetchPriority="low"
              />
            ))}
          </button>
        ))}
      </div>
      <span aria-hidden="true">{scenes[preview].name}</span>
      <div className="sr-only" aria-live="polite">{scenes[selected].name}</div>
    </div>
  )
}
