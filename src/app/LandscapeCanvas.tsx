import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { DoubleSide, LinearMipmapLinearFilter, MathUtils, PerspectiveCamera, WebGLRenderTarget } from 'three'
import { spruce } from './spruce'
import { useEffect, useRef, useState } from 'react'
import type { ShaderMaterial } from 'three'

const vertexShader = `
  uniform float time;
  uniform vec2 drift;
  varying float opacity;

  void main() {
    float depth = pow(position.z, 4.0);
    float phase = position.y * 95.0 + position.z * 37.0;
    float speed = 0.024 + depth * 0.05 + 0.009 * cos(phase);
    float y = fract(position.y - time * speed);
    float sway = sin(time * 0.65 + phase) + sin(time * 0.31 + y * 5.0);
    float x = fract(position.x + time * speed * 0.17 + sway * (0.006 + depth * 0.016));
    gl_Position = vec4(fract(vec2(x, y) + drift * depth) * 2.0 - 1.0, -depth, 1.0);
    gl_PointSize = 2.0 + position.z * 2.0 + depth * depth * 4.0;
    opacity = (0.58 + 0.3 * sin(phase) - depth * 0.22) * smoothstep(0.0, 0.23, y);
  }
`

const fragmentShader = `
  varying float opacity;

  void main() {
    float radius = length(gl_PointCoord - 0.5);
    gl_FragColor = vec4(vec3(1.0), opacity * (1.0 - smoothstep(0.06, 0.5, radius)));
  }
`

function Particles({ paused }: { paused: boolean }) {
  const material = useRef<ShaderMaterial>(null!)
  const [uniforms] = useState(() => ({ time: { value: 0 }, drift: { value: [0, 0] } }))
  const [seeds] = useState(() => Float32Array.from({ length: 650 * 3 }, Math.random))
  const count = useThree(({ size }) => Math.min(650, Math.ceil(size.width * size.height / 3400)))

  useFrame(({ camera }, delta) => {
    const drift = material.current.uniforms.drift.value
    drift[0] = -camera.position.x * 0.055
    drift[1] = (1.96 - camera.position.y) * 0.14
    if (!paused) material.current.uniforms.time.value += Math.min(delta, 0.05)
  })

  return (
    <points frustumCulled={false} renderOrder={2}>
      <bufferGeometry drawRange={{ start: 0, count }}>
        <bufferAttribute attach="attributes-position" args={[seeds, 3]} />
      </bufferGeometry>
      <shaderMaterial
        ref={material}
        uniforms={uniforms}
        vertexShader={vertexShader}
        fragmentShader={fragmentShader}
        depthTest={false}
        transparent
        depthWrite={false}
      />
    </points>
  )
}

const groundVertex = `
  varying vec3 world;
  varying float light;
  void main() {
    float x = position.x;
    float z = -position.y;
    float a = x*0.68 + z*0.15;
    float b = x*0.38 - z*1.05;
    float hills = 0.056*sin(a) + 0.038*sin(b) - 0.23*sin(x * 0.21);
    light = 0.52 - 0.035*cos(a) - 0.045*cos(b);
    world = vec3(x, hills*smoothstep(0.0, 4.0, length(position.xy)), z);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(world, 1.);
  }
`

const groundFragment = `
  varying vec3 world;
  varying float light;
  uniform float night;
  void main() {
    float shadow = exp(-length(world.xz * vec2(3.7, 4.0))) * 0.68;
    float trail = max(0., world.x);
    shadow += 0.28 * smoothstep(-0.08,0.4,world.x) * exp(-trail * .7)
      * exp(-abs(world.z - trail * .1) * (3.5 + trail));
    vec3 day = mix(vec3(.74,.81,.89), vec3(1.,.99,1.), light + .095*sin(world.x*.42) - .023*world.z);
    vec3 dusk = mix(vec3(.12,.19,.32), vec3(.44,.54,.68), light);
    gl_FragColor = vec4(mix(day, dusk, night) * (1. - shadow), 1.);
  }
`

function Landscape({ dark, still }: { dark: boolean; still: boolean }) {
  const [tree] = useState(spruce)
  const [uniforms] = useState(() => ({ night: { value: Number(dark) } }))
  const ground = useRef<ShaderMaterial>(null!)
  // Supersample only the tree. Its framing is independent of the viewport width.
  const [closeup] = useState(() => {
    const camera = new PerspectiveCamera(34, 1, 1, 50)
    camera.setViewOffset(100, 100, 38, 36, 24, 48)
    camera.layers.set(1)
    return camera
  })
  const [buffer] = useState(() => new WebGLRenderTarget(512, 1024, {
    samples: 4, generateMipmaps: true, minFilter: LinearMipmapLinearFilter,
  }))
  useEffect(() => () => buffer.dispose(), [buffer])
  const pine = useRef<ShaderMaterial>(null!)
  const target = useRef({ x: 0, y: 1.96 })
  const invalidate = useThree(state => state.invalidate)

  useEffect(() => {
    if (still) return
    function move(event: PointerEvent) {
      if (event.pointerType !== 'mouse') return
      target.current.x = (event.clientX / innerWidth - 0.5) * 1.1
      target.current.y = 1.96 + (0.5 - event.clientY / innerHeight) * 0.26
      invalidate()
    }
    function reset() {
      target.current = { x: 0, y: 1.96 }
      invalidate()
    }
    window.addEventListener('pointermove', move)
    document.documentElement.addEventListener('pointerleave', reset)
    return () => {
      window.removeEventListener('pointermove', move)
      document.documentElement.removeEventListener('pointerleave', reset)
    }
  }, [invalidate, still])

  useFrame(({ camera, gl, scene, size }, delta) => {
    const dt = Math.min(delta, 0.05)
    const p = camera.position
    p.x = MathUtils.damp(p.x, target.current.x, 4, dt)
    p.y = MathUtils.damp(p.y, target.current.y, 4, dt)
    camera.lookAt(0, 1.96, -2)
    // Match the tree's 48% crop, rounding up so a pinch doesn't allocate on every frame.
    const height = MathUtils.clamp(Math.ceil(size.height * gl.getPixelRatio() * 0.48 / 256) * 256, 1024, 2048)
    if (buffer.height !== height || closeup.position.distanceToSquared(p) > 1e-9) {
      buffer.setSize(height / 2, height)
      closeup.position.copy(p)
      closeup.quaternion.copy(camera.quaternion)
      gl.setRenderTarget(buffer)
      gl.render(scene, closeup)
      gl.setRenderTarget(null)
    }
    const night = still ? Number(dark) : MathUtils.damp(ground.current.uniforms.night.value, Number(dark), 4, dt)
    ground.current.uniforms.night.value = pine.current.uniforms.night.value = night
    if (Math.abs(p.x - target.current.x) + Math.abs(p.y - target.current.y) + Math.abs(night - Number(dark)) > 0.001) invalidate()
  })

  return (
    <>
      <mesh frustumCulled={false}>
        <planeGeometry args={[64, 20, 96, 48]} />
        <shaderMaterial ref={ground} uniforms={uniforms} vertexShader={groundVertex} fragmentShader={groundFragment} />
      </mesh>
      <mesh frustumCulled={false} onAfterRender={renderer => {
        const canvas = renderer.domElement
        if (!canvas.dataset.rendered) canvas.dataset.rendered = 'true'
      }}>
        <planeGeometry />
        <shaderMaterial
          ref={pine}
          uniforms={{ ...uniforms, canopy: { value: buffer.texture } }}
          transparent
          premultipliedAlpha
          depthTest={false}
          depthWrite={false}
          vertexShader={`
            varying vec2 tex;
            void main() {
              tex = uv;
              float aspect = projectionMatrix[1][1] / projectionMatrix[0][0];
              gl_Position = vec4(position.xy * vec2(.48 / aspect, .96) - vec2(0., .2), 0., 1.);
            }
          `}
          fragmentShader={`
            varying vec2 tex;
            uniform sampler2D canopy;
            uniform float night;
            void main() {
              vec4 tree = texture2D(canopy, tex, -0.4);
              vec3 moonlight = vec3(.3,.39,.53) + .12 * smoothstep(.4, .9, tree.b);
              gl_FragColor = vec4(tree.rgb * mix(vec3(1.08,1.04,1.), moonlight, night), tree.a);
            }
          `}
        />
      </mesh>
      <mesh scale={1.22} layers-mask={2}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[tree.positions, 3]} />
          <bufferAttribute attach="attributes-color" args={[tree.colors, 3]} />
        </bufferGeometry>
        <shaderMaterial vertexColors side={DoubleSide}
          vertexShader={`
            varying vec3 tint;
            void main() {
              tint = color;
              gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
            }
          `}
          fragmentShader={`
            varying vec3 tint;
            void main() {
              gl_FragColor = vec4(tint, 1.);
            }
          `}
        />
      </mesh>
    </>
  )
}

// Crop the drawing buffer on pinch zoom while keeping the full scene projection.
function ZoomViewport() {
  const gl = useThree(state => state.gl)
  const size = useThree(state => state.size)
  const invalidate = useThree(state => state.invalidate)
  useEffect(() => {
    const view = window.visualViewport
    const canvas = gl.domElement
    function update() {
      const scale = view?.scale ?? 1
      const width = scale > 1 ? Math.min(view!.width, size.width) : size.width
      const height = scale > 1 ? Math.min(view!.height, size.height) : size.height
      const left = scale > 1 ? view!.pageLeft : 0
      const top = scale > 1 ? view!.pageTop : 0
      const ratio = Math.min(window.devicePixelRatio * scale, Math.sqrt(8_000_000 / (width * height)),
        4096 / Math.max(width, height))
      if (canvas.width !== Math.floor(width * ratio) || canvas.height !== Math.floor(height * ratio)) {
        gl.setDrawingBufferSize(width, height, ratio)
      }
      canvas.style.width = width + 'px'
      canvas.style.height = height + 'px'
      canvas.style.transform = 'translate(' + left + 'px,' + top + 'px)'
      gl.setViewport(-left, top + height - size.height, size.width, size.height)
      invalidate()
    }
    update()
    view?.addEventListener('resize', update)
    view?.addEventListener('scroll', update)
    window.addEventListener('resize', update)
    return () => {
      view?.removeEventListener('resize', update)
      view?.removeEventListener('scroll', update)
      window.removeEventListener('resize', update)
    }
  }, [gl, size, invalidate])
  return null
}

export default function LandscapeCanvas({ paused, dark, still }: { paused: boolean; dark: boolean; still: boolean }) {
  return (
    <Canvas dpr={1} frameloop={paused || still ? 'demand' : 'always'}
      camera={{ position: [0, 1.96, 12], fov: 34, near: 1, far: 50 }} gl={{ antialias: true, powerPreference: 'low-power' }}>
      <ZoomViewport />
      <Landscape dark={dark} still={still} />
      {!still && <Particles paused={paused} />}
    </Canvas>
  )
}
