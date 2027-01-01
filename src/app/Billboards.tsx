import { useEffect } from 'react'
import { useLoader } from '@react-three/fiber'
import { TextureLoader } from 'three/webgpu'
import { mix, vec2, vec3, vec4, texture, uv, smoothstep, max } from 'three/tsl'

import type { Node, Texture } from 'three/webgpu'
import { facade, facadeSlope } from './landmarks'

// Decode before the first GPU upload so the render loop doesn't wait for WebP decoding.
class SignLoader extends TextureLoader {
  override load(...[url, ready, progress]: Parameters<TextureLoader['load']>) {
    const pending = super.load(
      url,
      (photo) => {
        const show = () => ready?.(photo)
        photo.image.decode().then(show, show)
      },
      progress,
      // A missing sign during background preload must not take down the visible scene.
      () => ready?.(pending),
    )
    return pending
  }
}

// Panels share photos. Keep the GPU copy across quick round trips through the gallery.
const users = new WeakMap<Texture, { count: number; timer?: number }>()
function useSign(src: string) {
  const photo = useLoader(SignLoader, src)
  useEffect(() => {
    if (!photo.image) return () => useLoader.clear(SignLoader, src)
    const entry = users.get(photo) ?? { count: 0 }
    window.clearTimeout(entry.timer)
    entry.count++
    users.set(photo, entry)
    return () => {
      if (--entry.count === 0) entry.timer = window.setTimeout(() => photo.dispose(), 15000)
    }
  }, [photo, src])
  return photo
}

function wall(side: number, start: number, end: number, y: number, height: number, offset = 0.08) {
  return {
    position: facade(side, (start + end) / 2, y, offset),
    yaw: side * Math.atan(facadeSlope),
    size: [(end - start) * Math.hypot(1, facadeSlope), height],
  }
}

type Panel = { position: number[]; size: number[]; top: number[]; bottom: number[]; yaw?: number }

// Pixel corners in the supplied Susukino photograph, left to right along each edge.
// Interpolate both edges to undo the perspective before projecting onto each sign.
const signs = [
  { position: [0, 3.833, 0.143], size: [1.23, 0.236], top: [804, 105, 1097, 99], bottom: [804, 171, 1097, 165] },
  { ...wall(-1, 1.48, 3.28, 2.375, 3.27), top: [22, 527, 410, 309], bottom: [28, 1303, 423, 1238] },
  { ...wall(-1, 1.48, 3.28, 4.59, 1.01, 0.025), top: [33, 178, 461, 2], bottom: [36, 505, 458, 279] },
  { ...wall(1, 2.35, 3.28, 2, 2.46), top: [1681, 876, 1777, 911], bottom: [1672, 1343, 1789, 1346] },
  ...[-1, 1].map((side) => ({
    ...wall(side, 1.18, 1.43, 2.495, 1.19),
    top: [1576, 680, 1618, 664],
    bottom: [1572, 831, 1613, 824],
  })),
]

const rooftop = [
  { position: [0, 4.58, 0.128], size: [1.21, 0.82], top: [494, 58, 723, 82], bottom: [488, 194, 727, 211] },
  { ...wall(1, 0.04, 3.27, 4.59, 1.02, 0.016), top: [733, 66, 863, 202], bottom: [732, 216, 872, 354] },
]

const wrap = [
  { position: [0, 0.309, 0.346], size: [2.72, 0.334], top: [196, 842, 966, 831], bottom: [196, 927, 966, 923] },
]

// Recessed shop glass behind the projecting fins, sampled from the night reference.
const shopGlass = [
  { ...wall(-1, 0.04, 1.15, 2.02, 2.4, 0.03), top: [473, 252, 778, 174], bottom: [478, 849, 776, 833] },
  { ...wall(1, 0.04, 2.31, 2.02, 2.4, 0.03), top: [1146, 183, 1633, 349], bottom: [1146, 824, 1633, 861] },
  { ...wall(1, 2.35, 3.28, 2, 2.46, 0.083), top: [1697, 493, 1758, 515], bottom: [1684, 993, 1785, 998] },
]

function StoreWindows() {
  const reflection = smoothstep(0.22, 0.25, uv().x.add(uv().y.mul(0.056))).mul(
    smoothstep(0.25, 0.37, uv().x).oneMinus(),
  )
  const glass = vec4(0.58, 0.79, 0.91, uv().y.mul(0.13).add(reflection.mul(0.15)))
  return [-1, 1].map((side) => {
    const pane = wall(side, 0.03, 3.28, 0.275, 0.376, 0.039)
    return (
      <mesh key={side} position={pane.position} rotation-y={pane.yaw}>
        <planeGeometry args={[pane.size[0], pane.size[1]]} />
        <nodeMaterial transparent depthWrite={false} fragmentNode={glass} />
      </mesh>
    )
  })
}

type Lighting = { color: Node<'vec3'>; night: Node<'float'> }

// Both themes use the same mosaic, logo and frame. Only the lower ad crossfades.
function NeonSign({ color, night }: Lighting) {
  const photo = useSign('/scenes/susukino-led.webp')
  const day = useSign('/scenes/susukino.webp')
  if (!photo.image || !day.image) return null
  const st = uv()
  const pixel = mix(vec2(7, 697), vec2(7, 10), st.y).add(vec2(st.x.mul(mix(287, 282, st.y)), 0))
  const texel = texture(photo, vec2(pixel.x.div(304), pixel.y.div(745).oneMinus()))
  // Key the illuminated glass only outside the hat, face, hand and barley.
  const left = smoothstep(78, 90, pixel.x)
    .oneMinus()
    .mul(smoothstep(237, 245, pixel.y.add(pixel.x.mul(0.52))).oneMinus())
  const right = smoothstep(218, 232, pixel.x).mul(
    smoothstep(193, 211, pixel.y.sub(pixel.x.sub(224).mul(0.52))).oneMinus(),
  )
  const aboveHat = smoothstep(28, 41, pixel.y.sub(max(0, pixel.x.sub(104)).mul(0.32))).oneMinus()
  const outline = max(aboveHat, max(left, right))
  const yellow = smoothstep(0.1, 0.27, texel.g.sub(texel.b)).mul(smoothstep(0.38, 0.67, texel.g))
  const backlit = mix(texel.rgb, color.mul(texel.r), yellow.mul(outline))
  const daylight = backlit.mul(0.72).add(vec3(0.19, 0.21, 0.26))
  const adUV = vec2(
    mix(807, 1110, st.x).div(1842),
    mix(1302, 1102, st.y.mul(687 / 197))
      .div(1411)
      .oneMinus(),
  )
  const advert = texture(day, adUV)
  const unlit = mix(daylight, advert.rgb, smoothstep(498, 502, pixel.y))
  const rgb = mix(unlit, backlit, night)
  return (
    <mesh position={[0, 2.03, 0.133]}>
      <planeGeometry args={[1.18, 2.58]} />
      <nodeMaterial fragmentNode={vec4(rgb, 1)} />
    </mesh>
  )
}

export default function Billboards(props: { tram: true } | Lighting) {
  if ('tram' in props) return <Panels src="/scenes/tram.jpg" panels={wrap} />
  return (
    <>
      <Panels src="/scenes/tram.jpg" panels={rooftop} />
      <NeonSign {...props} />
      <StoreWindows />
      <Panels
        src="/scenes/susukino-led.webp"
        panels={[
          { position: [0, 0.633, 0.133], size: [1.29, 0.163], top: [6, 1424, 592, 1424], bottom: [6, 1484, 592, 1484] },
        ]}
      />
      <Panels src="/scenes/susukino.webp" panels={signs} />
      <Panels src="/scenes/susukino-shops.webp" panels={shopGlass} opacity={props.night} />
    </>
  )
}

function samplePanel(photo: Texture<HTMLImageElement>, { top, bottom }: Panel) {
  const row = mix(vec4(bottom[0], bottom[1], bottom[2], bottom[3]), vec4(top[0], top[1], top[2], top[3]), uv().y)
  const pixel = mix(row.xy, row.zw, uv().x).div(vec2(photo.image.width, photo.image.height))
  return texture(photo, vec2(pixel.x, pixel.y.oneMinus()))
}

function Panels({ src, panels, opacity }: { src: string; panels: Panel[]; opacity?: Node<'float'> }) {
  const photo = useSign(src)
  if (!photo.image) return null
  return panels.map((panel, i) => {
    const { position, size, yaw = 0 } = panel
    const sample = samplePanel(photo, panel)

    return (
      <mesh key={i} rotation-y={yaw} position={[position[0], position[1], position[2]]}>
        <planeGeometry args={[size[0], size[1]]} />
        <nodeMaterial
          transparent={!!opacity}
          depthWrite={!opacity}
          fragmentNode={opacity ? vec4(sample.rgb, opacity) : sample}
        />
      </mesh>
    )
  })
}
