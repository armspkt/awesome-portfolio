import { useFrame, useThree } from '@react-three/fiber'
import { useState } from 'react'
import { Vector2, type Node } from 'three/webgpu'
import {
  attribute,
  cameraProjectionMatrix,
  cos,
  exp,
  float,
  fract,
  length,
  min,
  modelViewMatrix,
  positionGeometry,
  screenSize,
  sin,
  smoothstep,
  uniform,
  varying,
  vec2,
  vec4,
} from 'three/tsl'
import type { scenery } from './scenery'

// WebGPU points are one pixel wide. Expand each seed into a camera-facing quad.
const corners = new Float32Array([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0])
const corner = positionGeometry.xy
const radius = length(varying(corner))
const seed = attribute('seed', 'vec3')

function Sprites({
  seeds,
  count = seeds.length / 3,
  vertex,
  fragment,
  snow = false,
}: {
  seeds: Float32Array
  count?: number
  vertex: Node<'vec4'>
  fragment: Node<'vec4'>
  snow?: boolean
}) {
  return (
    <mesh frustumCulled={false} renderOrder={snow ? 2 : 1}>
      <instancedBufferGeometry instanceCount={count}>
        <bufferAttribute attach="attributes-position" args={[corners, 3]} />
        <instancedBufferAttribute attach="attributes-seed" args={[seeds, 3]} />
      </instancedBufferGeometry>
      <nodeMaterial transparent depthWrite={false} depthTest={!snow} vertexNode={vertex} fragmentNode={fragment} />
    </mesh>
  )
}

function flakes() {
  const time = uniform(0),
    drift = uniform(new Vector2()),
    scale = uniform(1)
  const depth = seed.z.pow(4)
  const phase = seed.y.mul(95).add(seed.z.mul(37))
  const speed = depth.mul(0.05).add(0.024).add(cos(phase).mul(0.009))
  const y = fract(seed.y.sub(time.mul(speed)))
  const sway = sin(time.mul(0.65).add(phase)).add(sin(time.mul(0.31).add(y.mul(5))))
  const x = fract(seed.x.add(time.mul(speed).mul(0.17)).add(sway.mul(depth.mul(0.016).add(0.006))))
  const center = fract(vec2(x, y).add(drift.mul(depth)))
    .mul(2)
    .sub(1)
  const size = seed.z.mul(2).add(2).add(depth.mul(depth).mul(4)).mul(scale)
  const opacity = sin(phase)
    .mul(0.3)
    .add(0.58)
    .sub(depth.mul(0.22))
    .mul(smoothstep(0, 0.23, y))
  const alpha = varying(scale.greaterThan(1).select(min(0.96, opacity.mul(1.35)), opacity))
  return {
    time,
    drift,
    scale,
    vertex: vec4(center.add(corner.mul(2).mul(size).div(screenSize)), 0, 1),
    fragment: vec4(1, 1, 1, alpha.mul(smoothstep(0.06, 0.5, radius).oneMinus())),
  }
}

export function Particles({ paused, openSky }: { paused: boolean; openSky: boolean }) {
  const [nodes] = useState(flakes)
  const [seeds] = useState(() => Float32Array.from({ length: 650 * 3 }, Math.random))
  const count = useThree(({ size }) => Math.min(650, Math.ceil((size.width * size.height) / (openSky ? 1850 : 3400))))
  useFrame(({ camera, renderer }, delta) => {
    nodes.scale.value = openSky ? 1.24 * renderer.getPixelRatio() : 1
    nodes.drift.value.set(-camera.position.x * 0.055, (1.96 - camera.position.y) * 0.14)
    if (!paused) nodes.time.value += Math.min(delta, 0.05)
  })
  return <Sprites snow seeds={seeds} count={count} vertex={nodes.vertex} fragment={nodes.fragment} />
}

export function Glows({
  seeds,
  falls,
  time,
}: {
  seeds: Float32Array
  falls: boolean
  time: ReturnType<typeof scenery>['time']
}) {
  const [nodes] = useState(() => {
    const phase = seed.x.mul(13).add(seed.z.mul(7))
    const t = fract(time.mul(0.15).add(phase))
    const offset = vec4(t.mul(-0.38).sub(sin(phase.add(time.mul(0.7))).mul(0.07)), t.mul(0.83), 0, 0)
    const p = vec4(seed, 1)
    const view = modelViewMatrix.mul(falls ? p.add(offset) : p).add(vec4(0, 0, 0.018, 0))
    const vertex = cameraProjectionMatrix.mul(view).add(
      vec4(
        corner
          .mul(falls ? 4.5 : 0.96)
          .mul(screenSize.y)
          .div(screenSize),
        0,
        0,
      ),
    )
    const strength = varying(sin(t.mul(Math.PI)).mul(smoothstep(-0.2, 1.8, seed.z.negate()).add(1).mul(0.038)))
    const d = radius.mul(2),
      sq = d.mul(d).negate()
    const fragment = falls
      ? vec4(0.73, 0.83, 0.94, strength.mul(exp(sq.mul(5))))
      : vec4(
          1,
          float(0.58).add(exp(sq.mul(220)).mul(0.34)),
          0.22,
          exp(d.mul(-4))
            .mul(0.8)
            .add(exp(sq.mul(190))),
        )
    return { vertex, fragment }
  })
  return <Sprites seeds={seeds} {...nodes} />
}
