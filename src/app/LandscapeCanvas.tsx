import dynamic from 'next/dynamic'
import type { SceneId } from './Snow'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import {
  DoubleSide,
  MathUtils,
  PerspectiveCamera,
  RenderTarget,
  LinearSRGBColorSpace,
  NoToneMapping,
} from 'three/webgpu'
import { qualitySampler } from './quality'
import { spruce } from './spruce'
import { useEffect, useRef, useState } from 'react'
import { Particles } from './Sprites'
import {
  attribute,
  cos,
  fwidth,
  float,
  length,
  mix,
  positionGeometry,
  sin,
  smoothstep,
  texture,
  uniform,
  uv,
  varying,
  vec2,
  vec3,
  vec4,
} from 'three/tsl'

const Diorama = dynamic(() => import('./Diorama'), { ssr: false })

function landscapeNodes(buffer: RenderTarget, dark: boolean) {
  const night = uniform(Number(dark)),
    aspect = uniform(1)
  const x = positionGeometry.x,
    z = positionGeometry.y.negate()
  const a = x.mul(0.68).add(z.mul(0.15)),
    b = x.mul(0.38).sub(z.mul(1.05))
  // Soft wind drifts with broad crests and a smaller ripple across the slope.
  const drift = a.mul(1.6).add(sin(b).mul(0.7))
  const ripple = z.mul(2.35).add(x.mul(0.46)).add(cos(a).mul(1.2))
  const hills = sin(a)
    .mul(0.056)
    .add(sin(b).mul(0.038))
    .add(sin(drift).mul(0.058))
    .add(sin(ripple).mul(0.025))
    .sub(sin(x.mul(0.21)).mul(0.23))
  const light = varying(
    float(0.59)
      .sub(cos(a).mul(0.035))
      .sub(cos(b).mul(0.045))
      .add(sin(drift).mul(0.08))
      .add(cos(ripple).mul(0.06)),
  )
  const ground = vec3(x, hills.mul(smoothstep(0, 4, length(positionGeometry.xy))), z)
  const world = varying(ground)
  const day = mix(
    vec3(0.74, 0.81, 0.89),
    vec3(1, 0.99, 1),
    light.add(sin(world.x.mul(0.42)).mul(0.095)).sub(world.z.mul(0.023)),
  )
  const moonlitSnow = mix(vec3(0.12, 0.2, 0.34), vec3(0.51, 0.65, 0.83), light)
  const snow = vec4(mix(day, moonlitSnow, night), 1)
  const crop = vec4(positionGeometry.xy.mul(vec2(float(0.48).div(aspect), 0.96)).sub(vec2(0, 0.2)), 0, 1)
  // Filter the supersampled branches without requiring mipmaps on a multisampled target.
  const st = uv().flipY()
  const step = fwidth(st).mul(0.25)
  const sample = (x: number, y: number) => texture(buffer.texture, st.add(step.mul(vec2(x, y))))
  const tree = sample(-1, -1).add(sample(1, -1)).add(sample(-1, 1)).add(sample(1, 1)).mul(0.25)
  const moonlight = vec3(0.34, 0.45, 0.59).add(smoothstep(0.4, 0.9, tree.b).mul(0.12))
  const pine = vec4(tree.rgb.mul(mix(vec3(1.08, 1.04, 1), moonlight, night)), tree.a)
  return { night, aspect, ground, snow, crop, pine, tint: vec4(attribute('color', 'vec3'), 1) }
}

type LandscapeProps = { dark: boolean; still: boolean; id: SceneId; onReady: () => void }

function Landscape({ dark, still, id, paused, onReady }: LandscapeProps & { paused: boolean }) {
  const visible = id === 'tree'
  const [tree] = useState(spruce)
  // Supersample only the tree. Its framing is independent of the viewport width.
  const [closeup] = useState(() => {
    const camera = new PerspectiveCamera(34, 1, 1, 50)
    camera.setViewOffset(100, 100, 38, 36, 24, 48)
    camera.layers.set(1)
    return camera
  })
  const [buffer] = useState(
    () =>
      new RenderTarget(512, 1024, {
        samples: 4,
      }),
  )
  const [nodes] = useState(() => landscapeNodes(buffer, dark))
  const needsDraw = useRef(true)
  useEffect(() => {
    if (!visible) return
    return () => {
      needsDraw.current = true
      buffer.dispose()
    }
  }, [buffer, visible])
  const target = useRef({ x: 0, y: 1.96 })
  const invalidate = useThree((state) => state.invalidate)

  useEffect(() => {
    if (still || paused || id === 'hills') return
    function move(event: PointerEvent) {
      if (event.pointerType !== 'mouse') return
      target.current.x = (event.clientX / innerWidth - 0.5) * 1.1
      target.current.y = 1.96 + (0.5 - event.clientY / innerHeight) * 0.26
    }
    function reset() {
      target.current = { x: 0, y: 1.96 }
    }
    window.addEventListener('pointermove', move)
    document.documentElement.addEventListener('pointerleave', reset)
    return () => {
      window.removeEventListener('pointermove', move)
      document.documentElement.removeEventListener('pointerleave', reset)
    }
  }, [paused, still, id])

  useFrame(({ camera, renderer: gl, scene, size }, delta) => {
    const dt = Math.min(delta, 0.05)
    const p = camera.position
    const fixed = still || id === 'hills'
    const x = fixed ? 0 : target.current.x
    const y = fixed ? 1.96 : target.current.y
    if ((fixed || !paused) && (p.x !== x || p.y !== y)) {
      p.x = fixed || Math.abs(x - p.x) < 0.0001 ? x : MathUtils.damp(p.x, x, 4, dt)
      p.y = fixed || Math.abs(y - p.y) < 0.0001 ? y : MathUtils.damp(p.y, y, 4, dt)
      camera.lookAt(0, 1.96, -2)
    }
    if (!visible) return
    nodes.aspect.value = size.width / size.height
    // Match the tree's 48% crop, rounding up so a pinch doesn't allocate on every frame.
    const height = MathUtils.clamp(Math.ceil((size.height * gl.getPixelRatio() * 0.48) / 256) * 256, 1024, 2048)
    const moved = closeup.position.distanceToSquared(p)
    const settled = p.x === x && p.y === y
    if (needsDraw.current || buffer.height !== height || moved > (settled ? 0 : 1e-6)) {
      buffer.setSize(height / 2, height)
      closeup.position.copy(p)
      closeup.quaternion.copy(camera.quaternion)
      gl.setRenderTarget(buffer)
      gl.render(scene, closeup)
      gl.setRenderTarget(null)
      needsDraw.current = false
    }
    const night = still ? Number(dark) : MathUtils.damp(nodes.night.value, Number(dark), 4, dt)
    nodes.night.value = night
    if (paused && Math.abs(night - Number(dark)) > 0.001) invalidate()
  })

  return (
    <group visible={visible}>
      <mesh frustumCulled={false}>
        <planeGeometry args={[64, 20, 160, 96]} />
        <nodeMaterial positionNode={nodes.ground} fragmentNode={nodes.snow} />
      </mesh>
      <mesh
        frustumCulled={false}
        onAfterRender={(renderer) => {
          const canvas = renderer.domElement
          if (!canvas.dataset.rendered) {
            canvas.dataset.rendered = 'true'
            onReady()
          }
        }}
      >
        <planeGeometry />
        <nodeMaterial
          transparent
          premultipliedAlpha
          depthTest={false}
          depthWrite={false}
          vertexNode={nodes.crop}
          fragmentNode={nodes.pine}
        />
      </mesh>
      <mesh scale={1.22} layers-mask={2}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[tree.positions, 3]} />
          <bufferAttribute attach="attributes-color" args={[tree.colors, 3]} />
        </bufferGeometry>
        <nodeMaterial side={DoubleSide} fragmentNode={nodes.tint} />
      </mesh>
    </group>
  )
}

// Keep the viewport inside the GPU attachment, including during Safari pinch zoom.
function ZoomViewport({ id, running }: { id: SceneId; running: boolean }) {
  const size = useThree((state) => state.size)
  const setDpr = useThree((state) => state.setDpr)
  const [quality, setQuality] = useState(1)
  const sample = useRef(qualitySampler())
  useEffect(() => {
    sample.current = qualitySampler()
    setQuality(1)
  }, [id, running, size])
  useFrame((_, delta) => {
    if (!running) return
    const next = sample.current(delta)
    if (next !== quality) setQuality(next)
  })
  useEffect(() => {
    const view = window.visualViewport
    function update() {
      const { width, height } = size
      if (width && height)
        setDpr(
          Math.min(
            devicePixelRatio * (view?.scale ?? 1),
            Math.sqrt(8000000 / (width * height)),
            4096 / Math.max(width, height),
          ) * quality,
        )
    }
    update()
    view?.addEventListener('resize', update)
    return () => view?.removeEventListener('resize', update)
  }, [quality, size, setDpr])
  return null
}

export default function LandscapeCanvas({
  dark,
  still,
  id,
  mounted,
  warm,
  requested,
  onPrepared,
  onReady,
}: LandscapeProps & {
  mounted: SceneId[]
  warm?: SceneId
  requested: SceneId
  onPrepared: (place: SceneId) => void
}) {
  const [hidden, setHidden] = useState(false)
  useEffect(() => {
    const update = () => setHidden(document.hidden)
    update()
    document.addEventListener('visibilitychange', update)
    return () => document.removeEventListener('visibilitychange', update)
  }, [])
  return (
    <Canvas
      dpr={1}
      frameloop={hidden ? 'never' : still ? 'demand' : 'always'}
      camera={{ position: [0, 1.96, 12], rotation: [0, 0, 0], fov: 34, near: 1, far: 50 }}
      renderer={{ alpha: true, antialias: true, powerPreference: 'low-power' }}
      onCreated={({ renderer, webGPUSupported }) => {
        // The scene palettes and sign textures already contain display values.
        renderer.outputColorSpace = LinearSRGBColorSpace
        renderer.toneMapping = NoToneMapping
        renderer.domElement.dataset.backend = webGPUSupported ? 'webgpu' : 'webgl2'
      }}
    >
      <ZoomViewport id={id} running={!hidden && !still} />
      <Landscape paused={hidden} id={id} dark={dark} still={still} onReady={onReady} />
      {mounted.map((place) =>
        place !== 'tree' && place !== 'hills' ? (
          <Diorama
            key={place}
            place={place}
            active={place === id}
            warm={place === warm || place === requested}
            dark={dark}
            paused={hidden}
            still={still}
            onPrepared={place === requested ? onPrepared : undefined}
          />
        ) : null,
      )}
      {!still && <Particles paused={hidden} openSky={id === 'tree' || id === 'hills'} />}
    </Canvas>
  )
}
