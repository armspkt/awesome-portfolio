import { useFrame, useThree } from '@react-three/fiber'
import { AdditiveBlending, DoubleSide, MathUtils, Vector3, type Group, type Mesh } from 'three/webgpu'
import { memo, Suspense, useEffect, useRef, useState, type ReactNode } from 'react'
import { builders, roadOffset, roadSlope, taxi, tram, wheelSpecs } from './landmarks'
import Signs from './Billboards'
import { Terrain } from './terrain'

import { cos, exp, Fn, If, length, max, positionGeometry, sin, smoothstep, uniform, vec2, vec3, vec4 } from 'three/tsl'
import { headlights, kind, scenery } from './scenery'
import { Glows } from './Sprites'

const Billboards = memo(Signs)

type Place = keyof typeof builders
type Props = { active: boolean; place: Place; dark: boolean; paused: boolean; still: boolean }

function wheels(vehicle: keyof Traffic, angles: ReturnType<typeof scenery>['angles']) {
  const { axles, surfaceY, radius } = wheelSpecs[vehicle]
  return Fn(() => {
    const p = positionGeometry.toVar()
    If(kind.greaterThanEqual(6), () => {
      const hub = vec2(
        kind
          .lessThan(7)
          .select(axles[0], kind.lessThan(8).select(axles[1], kind.lessThan(9).select(axles[2], axles[3]))),
        surfaceY + radius,
      )
      const v = p.xy.sub(hub).toVar()
      const angle = p.z.greaterThan(0).select(angles.x, angles.y)
      const dx = v.x.mul(cos(angle)).sub(v.y.mul(sin(angle)))
      const dy = v.x.mul(sin(angle)).add(v.y.mul(cos(angle)))
      p.assign(vec3(hub.add(vec2(dx, dy)), p.z))
    })
    return p
  })()
}

function build(make: (m: Terrain) => void) {
  const m = new Terrain()
  make(m)
  return m.finish()
}

const vehicles = { tram, taxi }
// A rigid streetcar spans the chord between its two bogies.
function updatePose(name: keyof Traffic, vehicle: Traffic[keyof Traffic]) {
  const { x } = vehicle
  const lane = headlights[name].lane
  const slope = roadSlope(x, wheelSpecs[name].turnRadius)
  if (name === 'taxi') {
    vehicle.z = lane + roadOffset(x, wheelSpecs.taxi.turnRadius)
    vehicle.yaw = Math.atan(slope)
    return
  }
  const axles = wheelSpecs.tram.axles
  const half = (axles[2] + axles[3]) / (2 * Math.hypot(1, slope))
  const left = roadOffset(x - half)
  const right = roadOffset(x + half)
  vehicle.z = lane + (left + right) / 2
  vehicle.yaw = Math.atan2(right - left, 2 * half)
}

type Traffic = Record<keyof typeof vehicles, { x: number; angle: number; z: number; yaw: number }>
const vehicleNames = ['tram', 'taxi'] as const

// Two-second samples from 00:18–00:36, then ease back through blue to close the loop.
const cycle = [
  0xdb45fa, 0xff197c, 0xff2321, 0xff691a, 0xffaa1b, 0xffdf30, 0xfff7cd, 0xfffaff, 0xddeaff, 0x90efff, 0x5396ff,
  0x8852ff,
].map((rgb) => new Vector3(rgb >> 16, (rgb >> 8) & 255, rgb & 255).divideScalar(255))
function backlight() {
  return uniform(cycle[0].clone())
}
type SignColor = ReturnType<typeof backlight>

function Headlight({ vehicle, night }: { vehicle: keyof Traffic; night: ReturnType<typeof scenery>['night'] }) {
  const lamp = headlights[vehicle]
  const [fragment] = useState(() => {
    // Light scattered in the air above the pool on the road.
    const x = positionGeometry.x.mul(lamp.direction).add(0.85)
    const y = positionGeometry.y
    const halo = exp(length(vec2(x, y)).mul(-15))
    const d = max(0, x)
    const height = y.add(d.mul(0.13)).div(d.mul(0.16).add(0.038))
    const beam = smoothstep(0, 0.07, x)
      .mul(exp(height.mul(height).negate().sub(d.mul(1.65))))
      .mul(smoothstep(-lamp.y, -0.16, y))
      .mul(smoothstep(1.35, 2, d).oneMinus())
    return vec4(1, 0.85, 0.56, night.mul(halo.mul(0.94).add(beam.mul(0.38))))
  })
  return (
    <mesh position={[lamp.x + lamp.direction * 0.85, lamp.y, lamp.z]}>
      <planeGeometry args={[2.3, 0.6]} />
      <nodeMaterial transparent blending={AdditiveBlending} depthWrite={false} fragmentNode={fragment} />
    </mesh>
  )
}

// Each Suspense boundary can finish loading its textures in a different frame.
function WarmGroup({ active, children }: { active: boolean; children: ReactNode }) {
  const group = useRef<Group>(null!)
  const get = useThree((state) => state.get)
  const compiled = useRef(false)
  useEffect(() => {
    if (compiled.current) return
    compiled.current = true
    if (active) return
    const { renderer, camera, scene } = get()
    // Compile the child directly while its parent keeps it out of the live render.
    renderer.compileAsync(group.current, camera, scene).catch(() => {
      // A normal render will retry when the scene becomes visible.
    })
  }, [get, active])
  return <group ref={group}>{children}</group>
}

function Model({
  prepared,
  active,
  place,
  dark,
  paused,
  still,
  moving,
  traffic,
  color,
}: Props & { prepared?: ReturnType<typeof build>; moving?: keyof Traffic; traffic: Traffic; color?: SignColor }) {
  const [data] = useState(() => prepared ?? build(moving ? vehicles[moving] : builders[place]))
  const [u] = useState(() => scenery(moving ?? place, dark, color))
  const [position] = useState(() => (moving ? wheels(moving, u.angles) : undefined))
  const mesh = useRef<Mesh>(null!)
  const invalidate = useThree((s) => s.invalidate)
  useFrame((_, delta) => {
    if (!active) return
    const dt = Math.min(0.05, delta)
    if (!paused && !still) u.time.value += dt
    u.night.value = still ? +dark : MathUtils.damp(u.night.value, +dark, 5, dt)
    if (paused && Math.abs(u.night.value - +dark) > 0.001) invalidate()
    if (place === 'nikka') {
      if (moving) {
        const { x, z, yaw } = traffic[moving]
        mesh.current.position.set(x, 0, z)
        mesh.current.rotation.y = -yaw
        // Inside and outside tires travel different distances through a bend.
        const offset = moving === 'taxi' ? (0.2625 * yaw) / wheelSpecs.taxi.radius : 0
        u.angles.value.set(traffic[moving].angle + offset, traffic[moving].angle - offset)
      } else {
        for (const name of vehicleNames) {
          const { x, z, yaw } = traffic[name]
          u.poses[name].value.set(x, z, yaw)
        }
      }
    }
  })
  return (
    <>
      <mesh ref={mesh} position={[0, 0, moving ? headlights[moving].lane : 0]}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[data.positions, 3]} />
          <bufferAttribute attach="attributes-paint" args={[data.paint, 4, true]} />
        </bufferGeometry>
        <nodeMaterial side={DoubleSide} positionNode={position} fragmentNode={u.fragment} />
        {place === 'nikka' && !moving && color && (
          <Suspense fallback={null}>
            <WarmGroup active={active}>
              <Billboards night={u.night} color={color} />
            </WarmGroup>
          </Suspense>
        )}
        {moving && <Headlight vehicle={moving} night={u.night} />}
        {moving === 'tram' && (
          <Suspense fallback={null}>
            <WarmGroup active={active}>
              <Billboards tram />
            </WarmGroup>
          </Suspense>
        )}
      </mesh>
      {data.lights.length > 0 && <Glows seeds={data.lights} falls={place === 'falls'} time={u.time} />}
    </>
  )
}

export default function Diorama({
  warm,
  onPrepared,
  ...props
}: Props & { warm: boolean; onPrepared?: (place: Place) => void }) {
  const [prepared, setPrepared] = useState<ReturnType<typeof build> | null>()
  useEffect(() => {
    if (prepared !== undefined) return
    let worker: Worker
    try {
      worker = new Worker(new URL('./terrain.worker.ts', import.meta.url))
    } catch {
      setPrepared(null)
      return
    }
    worker.onmessage = (event) => setPrepared(event.data)
    worker.onerror = (event) => {
      event.preventDefault()
      setPrepared(null)
    }
    worker.postMessage(props.place)
    return () => worker.terminate()
  }, [props.place, prepared])
  useEffect(() => {
    if (prepared !== undefined && !props.active) onPrepared?.(props.place)
  }, [onPrepared, prepared, props.active, props.place])
  if (prepared === undefined || (!props.active && !warm)) return null
  return <Scene {...props} prepared={prepared ?? undefined} />
}

function Scene({ prepared, ...props }: Props & { prepared?: ReturnType<typeof build> }) {
  const falls = props.place === 'falls'
  const city = props.place === 'nikka'
  const [color] = useState(backlight)
  const elapsed = useRef(0)
  const [traffic] = useState<Traffic>(() => {
    const initial = { tram: { x: 0, angle: 0, z: 0, yaw: 0 }, taxi: { x: 2.6, angle: 0, z: 0, yaw: 0 } }
    if (city) for (const name of vehicleNames) updatePose(name, initial[name])
    return initial
  })
  useFrame(
    ({ size }, delta) => {
      if (!props.active || !city || props.paused || props.still) return
      elapsed.current = (elapsed.current + Math.min(delta, 0.1)) % (cycle.length * 2)
      const phase = elapsed.current / 2
      const i = Math.floor(phase)
      color.value.lerpVectors(cycle[i], cycle[(i + 1) % cycle.length], MathUtils.smoothstep(phase - i, 0, 1))
      // At 45° each unit out also adds one unit of camera depth.
      const halfView = (Math.tan(MathUtils.degToRad(17)) * size.width) / size.height
      const edge = Math.min(23, (6.6 * halfView) / Math.max(0.01, 1 - halfView) + 1.8)
      const dt = Math.min(0.05, delta)
      for (const name of vehicleNames) {
        const wheel = wheelSpecs[name]
        const vehicle = traffic[name]
        const distance = wheel.speed * dt
        vehicle.x += distance / Math.hypot(1, roadSlope(vehicle.x, wheel.turnRadius))
        // Rolling without slipping. Wrapping across the screen adds no travel.
        vehicle.angle = (vehicle.angle - distance / wheel.radius) % (2 * Math.PI)
        if (vehicle.x < -edge) vehicle.x += 2 * edge
        if (vehicle.x > edge) vehicle.x -= 2 * edge
        updatePose(name, vehicle)
      }
    },
    { priority: 1 },
  )
  return (
    <group
      visible={props.active}
      rotation-x={falls ? 0.68 : city ? -0.025 : 0}
      position-y={falls ? 0.5 : city ? 0.19 : 0}
      position-z={city ? 1.85 : 0}
    >
      <WarmGroup active={props.active}>
        <Model {...props} traffic={traffic} color={color} prepared={prepared} />
        {props.place === 'nikka' && (
          <>
            <Model {...props} traffic={traffic} moving="tram" />
            <Model {...props} traffic={traffic} moving="taxi" />
          </>
        )}
      </WarmGroup>
    </group>
  )
}
