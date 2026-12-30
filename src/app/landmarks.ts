import { label } from './signs'
import { Terrain, type Point, rock, snow, wood, light } from './terrain'

const { sin, cos, abs, exp } = Math

function waterfall(m: Terrain) {
  const r = m.random
  const bank = (z: number) => 0.28 + 0.43 * z - 0.067 * z * z + 0.11 * sin(z * 1.8)
  const shore = (z: number) => bank(z) - 1.53 - 0.16 * cos(2 * z) - 0.08 * z
  const ridge = (z: number) => 1.82 + 0.24 * sin(z * 1.8) + 0.088 * cos(z * 6)
  const wall = (t: number, z: number): Point => {
    const cut = 0.073 * cos(z * 17 + 3 * t) + 0.038 * sin(z * 38 - t * 6) + 0.026 * cos(z * 85 + t * 11)
    return [
      bank(z) + 0.84 * t ** 1.5 + cut + 0.035 * sin(t * 22 + z * 5),
      ridge(z) * t - 0.12,
      z + 0.052 * sin(5 * t + z),
    ]
  }
  m.grid(
    120,
    160,
    (u, v) => {
      const z = v * 17 - 11
      return [shore(z) - 0.4 + u * 3, 0.009 * sin(z * 16 + u * 30), z]
    },
    0x057798,
    2,
  )
  m.grid(53, 370, (u, v) => wall(u, v * 14 - 9), rock, 4)
  for (let i = 0; i < 280; i++) {
    const z = r() * 10 - 6,
      t = r(),
      [x, y, w] = wall(t, z),
      a = 0.022 + r() ** 3 * 0.094
    m.mound(x, y, w, a, a * 1.1, a * 1.65, rock, 0.61)
    if (r() < 0.42) m.mound(x, y + a * 0.86, w, a * 1.13, a * 0.45, a * 1.64, snow)
  }
  for (const z of [-2.2, -1.84, -1.65, -1.4, -1.14, -0.9, -0.74, -0.47, -0.16, 0.04, 0.42, 0.78, 1.12]) {
    const width = 0.025 + r() ** 2 * 0.16
    m.grid(
      9,
      70,
      (u, v) => {
        const spread = 1.22 - 0.55 * v + 0.14 * sin(v * 19 + z * 7)
        const [x, y, w] = wall(v, z + (u - 0.5) * width * spread)
        // Let the lower jets separate from the rock instead of tracing every ledge.
        const drop = (1 - v) ** 3
        const jet = x - 0.04 - 0.006 * sin(u * 17 + v * 19)
        return [jet + (bank(w) - 0.17 - jet) * drop, y, w]
      },
      0xbfeeff,
      3,
    )
    for (let k = 0; k < 9; k++) m.lights.push(bank(z) - 0.18 - r() * 0.27, r() * 0.22, z + (r() - 0.5) * 0.48)
  }
  for (const side of [-1, 1]) {
    const edge = (z: number) => (side === 1 ? bank(z) + 0.75 : shore(z))
    const height = (z: number) => (side === 1 ? ridge(z) - 0.18 : 0.33 + 0.12 * sin(4 * z))
    m.grid(
      65,
      160,
      (u, v) => {
        const z = v * 17 - 11,
          d = u ** 2 * 27
        return [edge(z) + side * d, height(z) + 0.28 * d + 0.14 * sin(d * 4 + z * 2), z]
      },
      snow,
    )
    for (let i = 0; i < 130; i++) {
      const z = r() * 13 - 9,
        x = edge(z),
        y = height(z),
        a = 0.07 + r() * 0.18
      m.mound(x, y, z, a, a * 0.33, a * 1.6, snow)
      if (side === -1) m.mound(x, y - 0.4, z, a, 0.44, a, rock, 0.36)
      for (let k = 0; k < 4; k++) {
        const p: Point = [x - a * side, y, z + r() * 0.15]
        m.limb(p, [p[0], y - 0.06 - r() ** 3 * 0.56, p[2]], 0.012 + r() * 0.023, 0xbcdff4, 0.03)
      }
    }
    for (let i = 0; i < 43; i++) {
      const z = r() * 9 - 6,
        d = r() * 6 + 0.39,
        x = edge(z) + side * d,
        y = height(z) + 0.28 * d - 0.14
      if (i % 3) m.fir(x, y, z, 1 + r() * 1.86)
      else m.larch(x, y, z, 1.6 + r(), 0.8)
    }
  }
  for (let i = 0; i < 85; i++) {
    const z = r() * 10 - 6,
      x = shore(z) + r() * 1.16,
      a = r() ** 3 * 0.115 + 0.024
    m.mound(x, -a * 0.32, z, a, a, a * 0.83, rock, 0.4)
    m.mound(x, a * 0.54, z, a * 0.9, a * 0.54, a * 0.84, snow)
  }
}

function cabin(m: Terrain, x: number, y: number, z: number, s: number) {
  const facing = x < -1 ? -1 : 1
  const p = (a: number, b: number, d: number): Point => [
    x + facing * s * (a - 0.47 * d),
    y + b * s,
    z + s * (d + 0.47 * a),
  ]
  function beam(a: Point, b: Point, w: number, col: number) {
    m.limb(p(...a), p(...b), w * s, col, 1)
  }
  for (let i = 0; i < 34; i++) {
    const h = i * 0.05 - 0.2,
      w = Math.min(0.63, (1.57 - h) * 0.82)
    beam([-w, h, 0], [w, h, 0], 0.028, i % 2 ? wood : 0x805035)
    if (h < 0.81) {
      beam([0.63, h, 0], [0.63, h, -1.23], 0.029, 0x4d2f26)
      for (const side of [-1, 1]) m.mound(...p(side * 0.61, h, 0.085), 0.031 * s, 0.029 * s, 0.032 * s, 0xa06a41)
    }
  }
  beam([0, 1.66, 0.16], [0, 1.66, -1.35], 0.055, snow)
  for (const side of [-1, 1]) {
    const e = side * 0.77
    for (let j = 0; j < 2; j++) {
      const h = j * 0.114
      m.quad(p(0, 1.57 + h, 0.16), p(e, 0.64 + h, 0.16), p(e, 0.64 + h, -1.35), p(0, 1.57 + h, -1.35), j ? snow : wood)
    }
    beam([e, 0.69, 0.16], [e, 0.69, -1.35], 0.068, snow)
    beam([0, 1.62, 0.16], [e, 0.69, 0.16], 0.081, 0xf1f7ff)
    beam([0, 1.55, 0.18], [e, 0.62, 0.18], 0.038, wood)
    beam([0.6 * side, -0.08, 0.05], [0.6 * side, 0.88, 0.05], 0.033, wood)
    for (let i = 1; i < 13; i++) {
      const t = i / 13
      m.lights.push(...p(t * e, 1.505 - t * 0.93, 0.19))
    }
  }
  m.quad(p(-0.17, -0.02, 0.038), p(0.17, -0.02, 0.038), p(0.17, 0.71, 0.038), p(-0.17, 0.71, 0.038), 0x8a5136)
  for (const a of [-0.38, 0, 0.38]) {
    const h = a ? 0.24 : 0
    m.quad(p(a - 0.144, h, 0.04), p(a + 0.144, h, 0.04), p(a + 0.144, 0.63, 0.04), p(a - 0.144, 0.63, 0.04), 0x321e14)
    m.quad(
      p(a - 0.117, 0.282, 0.05),
      p(a + 0.117, 0.282, 0.05),
      p(a + 0.117, 0.6, 0.05),
      p(a - 0.117, 0.6, 0.05),
      light,
      1,
      1,
    )
    beam([a, 0.27, 0.058], [a, 0.62, 0.058], 0.012, wood)
    beam([a - 0.12, 0.44, 0.058], [a + 0.12, 0.44, 0.058], 0.011, wood)
    m.lights.push(...p(a, 0.46, 0.09))
  }
  // Glazed gable and timber framing.
  m.tri(p(-0.42, 0.81, 0.04), p(0.42, 0.81, 0.04), p(0, 1.34, 0.04), light, 1, 1)
  for (const a of [-0.23, 0, 0.23]) beam([a, 0.8, 0.06], [a, 1.36 - abs(a) * 1.26, 0.06], 0.015, wood)
  beam([-0.54, 0.78, 0.06], [0.54, 0.78, 0.06], 0.036, wood)
  beam([-0.3, 0.98, 0.06], [0.3, 0.98, 0.06], 0.014, wood)
  for (let i = 0; i < 7; i++) {
    const d = -0.17 - i * 0.14
    m.quad(p(0.67, 0.3, d), p(0.67, 0.68, d), p(0.67, 0.68, d - 0.12), p(0.67, 0.3, d - 0.12), light, 0.86, 1)
    beam([0.68, 0.48, d], [0.68, 0.48, d - 0.14], 0.012, wood)
  }
  m.lights.push(...p(0, 1.12, 0.12))
}

function terrace(m: Terrain) {
  const r = m.random
  const path = (z: number) => -0.86 + 0.16 * z
  const deck = (z: number) => 0.37 - 0.083 * z
  const ground = (x: number, z: number) => {
    const distance = abs(x - path(z))
    const drift = 0.12 * sin(x * 2.4 + z) + 0.07 * cos(z * 3.2 - x) + 0.025 * sin(x * 7 + z * 4)
    return deck(z) - 0.06 + Math.min(1, Math.max(0, (distance - 0.51) * 3)) * (0.17 + drift)
  }
  m.grid(
    220,
    160,
    (u, v) => {
      const x = u * 36 - 18,
        z = v * 23 - 15
      return [x, ground(x, z), z]
    },
    snow,
  )
  for (let i = 0; i < 150; i++) {
    const x = (r() - 0.5) * 24,
      z = r() * 13 - 11
    if (z > -5.5 && (abs(x - path(z)) < 0.9 || abs(x) < 3.45)) continue
    m.larch(x, ground(x, z) - 0.22, z, 4 + r() * 3, 0.65 + r())
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 10; i++) {
      const x = side * (2.2 + r() * 5),
        z = 1.8 + r() * 3
      m.larch(x, ground(x, z) - 0.2, z, 4 + r() * 2, 0.7 + r())
    }
    for (let i = 0; i < 12; i++) {
      const x = side * (2.6 + r() * 5),
        z = -3 - r() * 4
      m.fir(x, ground(x, z) - 0.2, z, 2.4 + r() * 3)
    }
  }
  cabin(m, 0.84, 0.32, 1.15, 1.46)
  cabin(m, 0.18, 0.6, -1.75, 1.12)
  cabin(m, -0.55, 0.84, -4.3, 0.98)
  cabin(m, -2.38, 0.54, -0.75, 1.02)
  cabin(m, -4.6, 0.85, -2, 1.2)
  cabin(m, 4.2, 0.73, -2, 1.24)
  for (let i = 0; i < 80; i++) {
    const z = -5 + i * 0.14
    m.box(path(z), deck(z) - 0.04, z, 1.2, 0.08, 0.137, i % 3 ? 0x98684c : 0x81543b)
    for (const side of [-1, 1]) {
      const w = 0.09 + r() * 0.12
      m.mound(path(z) + side * 0.66, deck(z), z, w, 0.06 + r() * 0.065, 0.16, snow)
    }
  }
  for (const side of [-1, 1]) {
    let prev: Point | undefined
    for (let j = 0; j < 10; j++) {
      const z = -4.4 + j * 1.12,
        x = path(z) + side * 0.62,
        y = deck(z)
      m.box(x, y + 0.2, z, 0.085, 0.58, 0.085, wood)
      m.box(x, y + 0.55, z, 0.075, 0.12, 0.075, light, true)
      m.box(x, y + 0.62, z, 0.11, 0.025, 0.11, wood)
      m.mound(x, y + 0.64, z, 0.072, 0.04, 0.072, snow)
      m.lights.push(x, y + 0.55, z + 0.06)
      const to: Point = [x, y + 0.41, z]
      if (prev) {
        let a = prev
        for (let i = 1; i <= 9; i++) {
          const t = i / 9,
            b: Point = [
              prev[0] * (1 - t) + x * t,
              prev[1] * (1 - t) + to[1] * t - 0.12 * sin(t * 3.14),
              z - 1.12 * (1 - t),
            ]
          m.limb(a, b, 0.009, rock, 1)
          m.lights.push(b[0], b[1] - 0.038, b[2])
          a = b
        }
      }
      prev = to
    }
  }
}

// Distance along the street is measured on X. Signs and masonry share this plane.
export const facadeSlope = 1
export function facade(side: number, u: number, y: number, offset = 0): Point {
  return [side * (0.68 + u + offset), y, 0.055 - u * facadeSlope + offset]
}

// A quarter circle joins the two 45° streets. Both lanes share its center.
const trackRadius = 3.25
export function roadOffset(x: number, radius = trackRadius) {
  const z = abs(x) < radius * Math.SQRT1_2 ? Math.sqrt(radius * radius - x * x) : radius * Math.SQRT2 - abs(x)
  return 0.22 + z - radius
}

export function roadSlope(x: number, radius = trackRadius) {
  return abs(x) < radius * Math.SQRT1_2 ? -x / Math.sqrt(radius * radius - x * x) : -Math.sign(x)
}

function roadPoint(x: number, y: number, offset: number): Point {
  const slope = roadSlope(x)
  const dz = offset / Math.hypot(1, slope)
  return [x - dz * slope, y, 2.16 + roadOffset(x) + dz]
}

function nikka(m: Terrain) {
  const r = m.random
  m.box(0, -0.1, 0, 54, 0.2, 48, 0x888e99)
  for (let x = -24; x < 24; x += 0.125) {
    const end = x + 0.125
    function strip(y: number, from: number, to: number, color: number) {
      m.quad(roadPoint(x, y, from), roadPoint(end, y, from), roadPoint(end, y, to), roadPoint(x, y, to), color)
    }
    if (abs(x + 0.0625) > 3 && Math.floor(abs(x + 0.0625) * 2) % 2 === 0) strip(0.005, 0.55, 0.58, 0xe1e4e8)
    for (const rail of [-0.26, 0.26]) {
      strip(0.012, rail - 0.029, rail + 0.029, 0x343339)
      strip(0.017, rail - 0.0085, rail + 0.0085, 0x868787)
    }
    for (const wire of [0, 0.13]) m.limb(roadPoint(x, 1.38, wire), roadPoint(end, 1.38, wire), 0.002, 0x30343c, 1)
    for (const curb of [-0.94, 2.25]) {
      if (curb > 0 && abs(x + 0.0625) < 1.625) continue
      const dir = Math.sign(curb)
      if (curb < 0) strip(0.08, curb, curb - 0.68, 0xab9a91)
      else {
        const a = roadPoint(x, 0.08, curb)
        const b = roadPoint(end, 0.08, curb)
        m.quad(a, b, [b[0], 0.08, 10], [a[0], 0.08, 10], 0xa7acb7)
      }
      strip(0.082, curb, curb + dir * 0.06, 0xc9c5bd)
      m.quad(roadPoint(x, 0, curb), roadPoint(end, 0, curb), roadPoint(end, 0.08, curb), roadPoint(x, 0.08, curb), 0x888d94)
    }
  }
  m.box(0, 0.039, 0.45, 2.35, 0.078, 0.9, 0xab9a91)
  for (let i = -3; i <= 3; i++) m.box(...roadPoint(i * 0.54, 0.18, -1.05), 0.033, 0.21, 0.033, 0x28353a)
  for (const side of [-1, 1]) {
    const point = (u: number, y: number, offset = 0) => facade(side, u, y, offset)
    function panel(u: number, v: number, y: number, h: number, offset: number, color: number, lit = false) {
      m.quad(point(u, y, offset), point(v, y, offset), point(v, y + h, offset), point(u, y + h, offset), color, 1, +lit)
    }
    panel(0, 3.3, 0, 4.05, 0, 0x24242b)
    panel(0, 3.3, 0.53, 0.19, 0.054, 0x40332f)
    panel(0, 3.3, 3.24, 0.18, 0.058, 0x393639)
    panel(0, 3.3, 3.98, 0.073, 0.06, 0xc2bdbd)
    panel(0, 3.3, 4.06, 1.06, 0.01, side < 0 ? 0xe6e4df : 0xb52531)
    // The shop signs follow the same two receding walls as the windows below.
    function lettering(text: string, u: number, width: number, height: number, ink: string) {
      label(m, text, side * u, 0.583, 0.109, width, height, ink, (x, y, z) => point(side * x, y, z))
    }
    if (side < 0) {
      panel(1.46, 3.3, 0.472, 0.237, 0.086, 0x1d242b)
      panel(1.48, 2.17, 0.509, 0.148, 0.092, 0x154bb2, true)
      lettering('HOKKAIDO HAPPY LIFESTYLE', 1.825, 0.65, 0.077, '#f5fbff')
      lettering('さっぽろっこ', 2.35, 0.31, 0.078, '#ffefd1')
      panel(2.54, 3.3, 0.495, 0.18, 0.092, 0xeaf3ee, true)
      for (const [i, ink] of [0xc42034, 0x007d54, 0xef6928].entries()) {
        panel(2.54, 3.3, 0.512 + i * 0.055, 0.03, 0.096, ink, true)
      }
      panel(2.84, 3.0, 0.5, 0.17, 0.1, 0xf8fff7, true)
      lettering('7', 2.92, 0.11, 0.186, '#d63120')
    } else {
      panel(1.5, 2.46, 0.467, 0.224, 0.083, 0x374147)
      panel(1.52, 2.44, 0.487, 0.185, 0.092, 0xedfaff, true)
      for (const u of [1.535, 2.19]) panel(u, u + 0.235, 0.514, 0.134, 0.098, 0x124abe, true)
      lettering('LAWSON', 1.98, 0.389, 0.137, '#083885')
      panel(1.53, 2.43, 0.364, 0.083, 0.06, 0x9d201f, true)
      lettering('すすきのビル', 1.125, 0.47, 0.079, '#e7f6fc')
      for (let i = 0; i < 24; i++) {
        const u = 0.778 + i * 0.029
        const y = 0.556 + 0.15 * sin((i * Math.PI) / 24)
        const next = 0.556 + 0.15 * sin(((i + 1) * Math.PI) / 24)
        m.quad(
          point(u, 0.47, 0.086),
          point(u + 0.029, 0.47, 0.086),
          point(u + 0.029, next, 0.086),
          point(u, y, 0.086),
          0x141d25,
        )
        m.limb(point(u, y, 0.09), point(u + 0.029, next, 0.09), 0.006, 0xb4c1cc, 1)
      }
    }
    for (let i = 0; i < 22; i++) {
      const u = i * 0.15

      const door = [3, 4, 8, 9, 12, 13, 18, 19].includes(i)
      const warm = side > 0 && i < 10
      const frame = 0x303439
      const lamp = warm ? 0xffcc8a : 0xb3dee7
      panel(u, u + 0.15, 0.08, 0.39, 0.005, door ? 0x3a4144 : warm ? 0x845333 : 0x425e6b, true)
      panel(u, u + 0.15, 0.47, 0.06, 0.055, frame)
      panel(u + 0.019, u + 0.13, 0.478, 0.008, 0.057, lamp, true)
      // Return surfaces give the mullions and shelves visible depth from the crossing.
      m.quad(point(u, 0.08, 0.006), point(u, 0.47, 0.006), point(u, 0.47, 0.048), point(u, 0.08, 0.048), frame)
      panel(u, u + 0.012, 0.08, 0.39, 0.048, frame)
      panel(u + 0.012, u + 0.015, 0.08, 0.39, 0.049, 0x85898a)
      panel(u, u + 0.15, 0.395, 0.014, 0.045, frame)
      if (door) {
        const handle = u + ([3, 8, 12, 18].includes(i) ? 0.125 : 0.028)
        panel(handle, handle + 0.006, 0.19, 0.088, 0.052, 0xd9c7a4, true)
        panel(u + 0.016, u + 0.146, 0.09, 0.028, 0.044, frame)
      } else if (i === 0 || i === 7) {
        panel(u + 0.012, u + 0.15, 0.08, 0.39, 0.05, 0x645d54)
        for (let row = 1; row < 6; row++) panel(u + 0.012, u + 0.15, 0.08 + row * 0.064, 0.003, 0.051, frame)
      } else {
        for (let row = 0; row < 3; row++) {
          const y = 0.15 + 0.081 * row
          m.quad(point(u, y, 0.006), point(u + 0.15, y, 0.006), point(u + 0.15, y, 0.032), point(u, y, 0.032), 0x957755)
          panel(u, u + 0.15, y - 0.009, 0.009, 0.033, frame)
          for (let j = 0; j < 5; j++) {
            const x = u + 0.017 + j * 0.025
            const k = (i * 7 + row * 3 + j * 11) % 5
            panel(
              x,
              x + 0.019,
              y + 0.002,
              0.026 + k * 0.008,
              0.023,
              [lamp, 0xa7492d, 0x413934, 0xe4cbaa, 0x46606a][k],
              true,
            )
          }
        }
      }
      if (i % 3 === 1) m.lights.push(...point(u + 0.07, 0.465, 0.065))
      panel(u, u + 0.14, 3.42, 0.55, 0.02, 0x8793a5)
      panel(u, u + 0.14, 3.64, 0.012, 0.025, 0x383539)
      for (let j = 0; j < 4; j++) {
        panel(u, u + 0.11, 0.83 + j * 0.6, 0.43, 0.016, r() < 0.13 ? 0xc39e73 : 0x535561)
      }
      for (let j = 0; j < 4; j++) {
        const y = 0.83 + j * 0.6
        panel(u + 0.067, u + 0.11, y + 0.24, 0.009, 0.022, 0x182531)
        if ((i * 7 + j * 9) % 11 < 3)
          panel(u + 0.07, u + 0.107, y + 0.31, 0.028, 0.024, j % 2 ? 0x7fa9bb : 0xde9752, true)
      }
      panel(u, u + 0.067, 0.76, 2.49, 0.07, 0xa28c7c)
      m.quad(point(u, 0.76, 0.07), point(u, 3.25, 0.07), point(u, 3.25, 0.014), point(u, 0.76, 0.014), 0x564c48)
      for (let j = 1; j < 5; j++) panel(u, u + 0.067, 0.76 + j * 0.5, 0.009, 0.071, 0x655954)
      panel(u, u + 0.16, 0, 0.08, 0.1, 0xbab2ae)
    }
    const [corner, y, start] = roadPoint(side * 1.625, 0.08, 2.25)
    m.quad([corner, 0, start], [corner, y, start], [corner, y, 10], [corner, 0, 10], 0x888d94)
    m.box(corner + side * 0.03, y, start + 2, 0.06, 0.008, 4, 0xc9c5bd)
    for (let i = 0; i < 12; i++)
      m.mound(corner + side * (0.24 + 0.06 * sin(i)), y, start + 0.24 + i * 0.29, 0.23, 0.11 + 0.05 * cos(i), 0.32, snow)
    // Cross each arm of the junction from curb to curb, below the rail heads.
    const stripe = (u: number, v: number) => roadPoint(side * u, 0.005, v)
    for (let i = 0; i < 13; i++) {
      const d = -0.89 + i * 0.25
      m.quad(stripe(2.1, d), stripe(2.8, d), stripe(2.8, d + 0.12), stripe(2.1, d + 0.12), 0xf8f9fa)
    }
    // Continue the block along each street, behind the inner sidewalk.
    for (let i = 0; i < 12; i++) {
      const u = 3.3 + i * 1.7
      const h = 2.2 + r() * 3.2
      const depth = -0.15 - (i % 3) * 0.18
      panel(u, u + 1.7, 0, h, depth, 0x575963)
      m.quad(point(u, 0, depth), point(u, h, depth), point(u, h, -1.5), point(u, 0, -1.5), 0x363944)
      for (let y = 0.12; y < h - 0.31; y += 0.42)
        for (let k = 0; k < 5; k++) {
          const start = u + 0.04 + k * 0.34
          panel(start, start + 0.26, y, 0.31, depth + 0.012, r() < 0.24 ? 0xf2cb8a : 0x97a7b1, r() < 0.18)
        }
    }
    // Frames project just beyond the bronze fins.
    if (side < 0) {
      panel(1.46, 3.3, 0.718, 3.322, 0.077, 0x24252c)
      panel(1.46, 3.3, 4.055, 1.07, 0.02, 0x24252c)
    } else panel(2.33, 3.3, 0.74, 2.52, 0.077, 0x24252c)
    panel(1.165, 1.445, 1.88, 1.23, 0.077, 0x262832)
    for (let k = 0; k < 5; k++) {
      const u = 3.78 + k * 0.85
      panel(u - 0.21, u + 0.21, 0.96, 1.84, 0.04, 0x262935)
      panel(u - 0.18, u + 0.18, 1, 1.76, 0.055, [0x293e55, 0xae273c, 0x087969, 0x8b3826, 0x213868][k], true)
      for (const [j, ch] of [...['居酒屋', '札幌', '北海道', '喫茶店', '食堂'][k]].entries())
        label(m, ch, side * u, 2.45 - j * 0.39, 0.066, 0.29, 0.28, '#fff8dc', (x, y, z) => point(side * x, y, z))
    }
    for (let i = 0; i < 18; i++) {
      const x = side * (i < 6 ? 1.15 + r() * 0.57 : 3.18 + r() * 2.6)
      m.mound(...roadPoint(x, 0.08, -1.13), 0.21, 0.045 + r() * 0.09, 0.14, snow)
    }
  }
  m.box(0, 2, -0.54, 1.44, 4, 1.2, 0x292939)
  for (let i = -4; i <= 4; i++) {
    m.box(i * 0.15, 3.66, 0.088, 0.13, 0.6, 0.04, 0x92a2b5)
    m.box(i * 0.15, 0.28, 0.12, 0.136, 0.52, 0.07, i % 3 === 0 ? 0xdaa66e : 0x3a3639, i % 3 === 0)
  }
  for (let i = -4; i <= 4; i++) {
    const x = i * 0.15
    m.box(x, 0.305, 0.158, 0.129, 0.39, 0.004, i % 3 === 0 ? 0xe99847 : 0x372e29, i % 3 === 0)
    for (let k = 0; k < 4; k++) {
      m.box(x, 0.18 + k * 0.071, 0.162, 0.12, 0.006, 0.002, 0x634028)
      if (i % 3 === 0)
        for (let j = -2; j <= 2; j++)
          m.box(
            x + j * 0.022,
            0.202 + k * 0.071,
            0.164,
            0.014,
            0.038 * r() + 0.008,
            0.003,
            j % 2 ? 0xffdf8c : 0xb35c26,
            true,
          )
    }
    m.box(x + 0.068, 0.31, 0.172, 0.009, 0.42, 0.016, 0x201e20)
  }
  for (const y of [0.12, 0.42, 0.51]) m.box(0, y, 0.164, 1.38, 0.014, 0.013, 0x252531)
  for (let i = -4; i <= 4; i++) {
    m.box(i * 0.15, 0.537, 0.17, 0.056, 0.012, 0.04, 0xffda96, true)
    m.lights.push(i * 0.15, 0.534, 0.19)
  }
  m.box(0, 2.03, 0.09, 1.23, 2.66, 0.08, 0x282631)
  m.box(0, 0.633, 0.09, 1.34, 0.17, 0.08, 0x352e2a)
  m.box(0, 3.833, 0.12, 1.27, 0.26, 0.04, 0x24252c)
  m.box(0, 4.02, 0.08, 1.45, 0.09, 0.13, 0xc0bdb5)
  m.box(0, 4.57, 0, 1.43, 1.04, 0.21, 0xb52531)
  m.box(0, 4.58, 0.115, 1.21, 0.82, 0.02, 0xe6dfcd)

  for (const side of [-1, 1]) {
    const x = side * 2.38
    m.box(x, 0.64, 0.46, 0.022, 1.28, 0.022, 0x504549)
    let last: Point = [x, 1.28, 0.46]
    for (let i = 1; i <= 12; i++) {
      const a = (i * Math.PI) / 24
      const next: Point = [x - side * 0.49 * (1 - cos(a)), 1.28 + 0.5 * sin(a), 0.46]
      m.limb(last, next, 0.012, 0x896f60, 1)
      last = next
    }
    m.box(last[0], 1.755, 0.46, 0.105, 0.044, 0.075, 0xffe2ac, true)
    m.lights.push(last[0], 1.745, 0.51)
  }
  for (const x of [-3.72, 0.93]) {
    const z = 1.01 + Math.min(0, roadOffset(x))
    m.box(x, 0.81, z, 0.033, 1.62, 0.035, 0x636974)
    m.limb([x, 1.52, z], [x + 0.64, 1.67, z], 0.017, rock, 1)
    m.box(x + 0.64, 1.69, z - 0.01, 0.164, 0.38, 0.11, 0x22252a)
    for (let i = 0; i < 3; i++)
      m.mound(x + 0.64, 1.81 - i * 0.12, z + 0.058, 0.051, 0.051, 0.023, i === 2 ? 0x3bdc94 : 0x444651)
    m.lights.push(x + 0.64, 1.57, z + 0.09)
  }
  for (const x of [-4.62, 4.62]) {
    const pole = 0.81 + roadOffset(x)
    m.box(x, 1, pole, 0.036, 2, 0.035, rock)
    m.limb([x, 1.95, pole], roadPoint(x * 0.73, 1.38, 0.13), 0.011, rock, 1)
  }
  // Stand on the near edge of the left sidewalk, clear of the tram envelope.
  const cx = -2.48,
    cz = 0.82 + roadOffset(cx),
    cy = 2.43
  m.box(cx, 0.14, cz, 0.235, 0.13, 0.21, 0x565d63)
  m.box(cx, 1.29, cz, 0.081, 2.28, 0.084, 0xbcc7cf)
  for (let j = -3; j <= 3; j++) m.box(cx + j * 0.034, 1.27, cz + 0.06, 0.016, 0.36, 0.038, 0x8699a5)
  for (const side of [-1, 1]) {
    const yaw = side * 0.63
    const point = (u: number, v: number, d: number): Point => [
      cx + side * 0.146 + u * cos(yaw) + d * sin(yaw),
      cy + v,
      cz + u * -sin(yaw) + d * cos(yaw),
    ]
    m.limb([cx, 1.53, cz], point(side * 0.105, -0.29, 0), 0.023, snow, 1)
    for (let j = -4; j <= 4; j++) m.box(...point(j * 0.035, 0, 0), 0.014, 0.57, 0.042, 0xb7c6ce)
    const dial = (a: number, r: number, d: number) => point(r * sin(a), r * cos(a), d)
    for (let i = 0; i < 60; i++) {
      const a = (i * Math.PI) / 30,
        b = ((i + 1) * Math.PI) / 30
      m.quad(dial(a, 0.15, 0.022), dial(b, 0.15, 0.022), dial(b, 0.15, 0.062), dial(a, 0.15, 0.062), 0x65717b)
      m.quad(dial(a, 0.15, 0.062), dial(b, 0.15, 0.062), dial(b, 0.137, 0.062), dial(a, 0.137, 0.062), 0xadbcc3)
      m.tri(point(0, 0, 0.062), dial(a, 0.137, 0.062), dial(b, 0.137, 0.062), 0xcad7d8, 1, 1)
      const hour = i % 5 === 0
      m.limb(dial(a, hour ? 0.103 : 0.122, 0.065), dial(a, 0.131, 0.065), hour ? 0.005 : 0.0018, 0x272931, 1)
    }
    m.limb(point(0, 0, 0.069), dial(-0.76, 0.076, 0.069), 0.009, rock)
    m.limb(point(0, 0, 0.07), dial(2.57, 0.115, 0.07), 0.005, rock)
  }
}

export const wheelSpecs = {
  tram: { axles: [-1, -0.78, 0.78, 1], radius: 0.1, surfaceY: 0.017, speed: -0.79, turnRadius: trackRadius },
  taxi: { axles: [-0.555, 0.551, 0, 0], radius: 0.111, surfaceY: 0, speed: 1.48, turnRadius: trackRadius + 1.12 },
}

function wheels(m: Terrain, vehicle: keyof typeof wheelSpecs, z: number) {
  const { axles, radius: r, surfaceY } = wheelSpecs[vehicle]
  const tread = vehicle === 'tram' ? 0.17 : 0.063
  for (const [index, x] of axles.entries()) {
    if (!x) continue
    // Surface IDs 6–9 identify the axle in the vertex shader.
    const id = 6 + index
    const rim = (i: number, radius: number, d: number): Point => [
      x + radius * cos((i * Math.PI) / 20),
      surfaceY + r + radius * sin((i * Math.PI) / 20),
      z + Math.sign(z) * d,
    ]
    for (let i = 0; i < 40; i++) {
      if (vehicle === 'tram') {
        m.quad(rim(i, r, -2 * z), rim(i + 1, r, -2 * z), rim(i + 1, r, tread - 2 * z), rim(i, r, tread - 2 * z), 0x15161a, 1, id)
      }
      if (vehicle === 'taxi') {
        // The far wheel exposes the back of the rim below the sill.
        const inner = (j: number) => rim(j, r * 0.62, -tread)
        m.quad(rim(i, r, -tread), rim(i + 1, r, -tread), inner(i + 1), inner(i), 0x1b1e24, 1, id)
        m.tri(inner(i), inner(i + 1), rim(0, 0, -tread), i % 8 < 3 ? 0x89909a : 0x30343b, 1, id)
      }
      const rubber = vehicle === 'taxi' && i % 3 === 0 ? 0x343840 : 0x15161a
      m.quad(rim(i, r, -tread), rim(i + 1, r, -tread), rim(i + 1, r, 0), rim(i, r, 0), rubber, 1, id)
      m.quad(rim(i, r, 0), rim(i + 1, r, 0), rim(i + 1, r * 0.65, 0.006), rim(i, r * 0.65, 0.006), 0x17191c, 1, id)
      m.quad(
        rim(i, r * 0.65, 0.006),
        rim(i + 1, r * 0.65, 0.006),
        rim(i + 1, r * 0.56, 0.007),
        rim(i, r * 0.56, 0.007),
        0x9299a1,
        1,
        id,
      )
      m.quad(
        rim(i, r * 0.56, 0.007),
        rim(i + 1, r * 0.56, 0.007),
        rim(i + 1, r * 0.19, 0.012),
        rim(i, r * 0.19, 0.012),
        i % 8 < 3 ? 0xc3cad0 : 0x29313c,
        1,
        id,
      )
      m.tri(rim(i, r * 0.19, 0.012), rim(i + 1, r * 0.19, 0.012), rim(0, 0, 0.016), 0x87919e, 1, id)
    }
  }
}

export function taxi(m: Terrain) {
  const paint = 0xe6e9eb
  const glass = 0x314454
  // Cross sections from trunk to bonnet, including the sloped windscreens.
  const profile = [
    [-0.84, 0.24, 0.228],
    [-0.79, 0.296, 0.252],
    [-0.61, 0.31, 0.256],
    [-0.43, 0.49, 0.213],
    [-0.36, 0.51, 0.212],
    [0.19, 0.51, 0.213],
    [0.26, 0.49, 0.22],
    [0.49, 0.304, 0.256],
    [0.77, 0.285, 0.25],
    [0.84, 0.238, 0.234],
  ]
  const point = (i: number, side: number): Point => [profile[i][0], profile[i][1], side * profile[i][2]]
  for (let i = 0; i < profile.length - 1; i++) {
    m.quad(point(i, -1), point(i, 1), point(i + 1, 1), point(i + 1, -1), i === 2 || i === 6 ? glass : paint)
    for (const side of [-1, 1]) {
      const z = side * 0.255
      const base = (j: number): Point => [profile[j][0], 0.096, z]
      m.quad(base(i), base(i + 1), point(i + 1, side), point(i, side), paint, 0.89)
    }
  }
  for (const side of [-1, 1]) {
    const z = side * 0.258
    const top = side * 0.224
    m.quad([-0.565, 0.313, z], [0.443, 0.313, z], [0.231, 0.476, top], [-0.403, 0.476, top], glass)
    for (const x of [-0.47, -0.11, 0.41]) {
      m.limb([x, 0.31, z], [x * 0.82 - 0.02, 0.48, top], 0.009, 0x121923, 1)
      m.box(x, 0.21, z, 0.005, 0.184, 0.008, 0x65686a)
    }
    m.box(-0.04, 0.302, z, 1.12, 0.012, 0.012, 0x38414b)
    // Stop the stripe at the lenses so coplanar faces cannot fight for depth.
    m.box(-0.02, 0.235, z, 1.466, 0.036, 0.014, 0x059980)
    m.box(0, 0.115, z, 1.6, 0.017, 0.012, 0x42494d)
    for (const x of [-0.405, -0.04]) m.box(x, 0.271, z, 0.065, 0.012, 0.014, 0x434c52)
    m.box(0.406, 0.335, z, 0.064, 0.038, 0.088, paint)
    m.box(0.772, 0.248, z, 0.118, 0.055, 0.014, 0xffedbf, true)
    m.box(-0.792, 0.223, z, 0.077, 0.091, 0.014, 0xb3291c, true)
    for (const x of [-0.75, 0.75]) m.box(x, 0.135, z, 0.21, 0.055, 0.044, 0x3d4245)
  }
  // Close the end faces visible when the cab rounds the corner.
  for (const side of [-1, 1]) {
    const x = side * 0.84
    const i = side < 0 ? 0 : profile.length - 1
    m.quad([x, 0.096, -0.255], [x, 0.096, 0.255], point(i, 1), point(i, -1), paint)
    m.box(x, 0.135, 0, 0.029, 0.055, 0.52, 0x3d4245)
    m.box(x, 0.183, 0, 0.016, 0.047, 0.112, 0x145945)
    for (const z of [-0.184, 0.184])
      m.box(x, 0.222, z, 0.017, 0.048, 0.114, side > 0 ? 0xffedbf : 0xb3291c, true)
  }
  m.box(0.844, 0.226, 0, 0.015, 0.048, 0.242, 0x25303a)
  for (const side of [-1, 1]) wheels(m, 'taxi', side * 0.294)
  m.box(-0.06, 0.542, 0, 0.124, 0.068, 0.092, light, true)
  label(m, 'TAXI', -0.246, 0.176, 0.272, 0.16, 0.044, '#142239')
}
export function tram(m: Terrain) {
  m.box(0, 0.33, 0, 2.72, 0.44, 0.64, 0xb9cd53)
  m.box(0, 0.69, 0, 2.72, 0.46, 0.66, 0xe5dcc6)
  m.box(0, 0.94, 0, 2.72, 0.068, 0.69, 0x244e52)
  m.box(0, 0.984, 0, 2.72, 0.028, 0.62, snow)
  for (let i = -5; i <= 5; i++) {
    m.box(i * 0.25, 0.698, 0.34, 0.22, 0.33, 0.025, 0x283945)
    m.box(i * 0.25, 0.73, 0.358, 0.19, 0.262, 0.018, i % 3 === 0 ? 0x92765a : 0xeeb677, true)
    m.box(i * 0.25, 0.71, 0.371, 0.19, 0.014, 0.018, rock)
  }
  wheels(m, 'tram', 0.37)
  for (let j = -1; j <= 1; j++) {
    m.box(j * 0.59, 1.036, 0, 0.42, 0.084, 0.47, 0x616973)
    for (let i = -3; i <= 3; i++) m.box(j * 0.59 + i * 0.046, 1.036, 0.24, 0.023, 0.046, 0.012, rock)
  }
  for (const side of [-1, 1]) {
    // Rounded cab ends with a raked windscreen and a projecting bumper.
    const cab = (i: number, y: number, depth: number, width: number): Point => {
      const a = (i * Math.PI) / 16
      return [side * (1.36 + depth * sin(a)), y, width * cos(a)]
    }
    for (let i = 0; i < 16; i++) {
      const band = (y: number, h: number, d: number, top: number, w: number, color: number) =>
        m.quad(cab(i, y, d, w), cab(i + 1, y, d, w), cab(i + 1, h, top, w), cab(i, h, top, w), color)
      band(0.08, 0.15, 0.17, 0.19, 0.349, 0x273239)
      band(0.15, 0.48, 0.15, 0.16, 0.331, 0xe6dfcb)
      const pillar = i === 0 || i === 15 || i === 4 || i === 11
      band(0.48, 0.866, 0.16, 0.09, 0.33, pillar ? 0x182529 : 0x304753)
      band(0.866, 0.92, 0.09, 0.088, 0.33, 0xe6dfcb)
      band(0.92, 0.974, 0.112, 0.105, 0.345, 0x244e52)
      m.tri([side * 1.36, 0.998, 0], cab(i, 0.974, 0.105, 0.345), cab(i + 1, 0.974, 0.105, 0.345), snow)
    }
    for (const z of [-0.24, 0.24]) {
      m.box(side * 1.465, 0.26, z, 0.061, 0.084, 0.081, 0x303c40)
      m.box(side * 1.471, 0.26, z, 0.057, 0.059, 0.087, side < 0 ? 0xffedbf : 0xe53929, true)
    }
    m.box(side * 1.518, 0.35, 0, 0.014, 0.073, 0.155, 0x24343e)
  }
  for (let i = -5; i <= 5; i++) {
    if (i === -5 || i === 1) continue
    const x = i * 0.25 + 0.036 * sin(i * 7)
    m.mound(x, 0.664, 0.379, 0.034, 0.042, 0.01, 0x48393b)
    m.mound(x, 0.583, 0.379, 0.073, 0.068, 0.01, 0x383642)
  }
  m.box(0, 0.133, 0.333, 2.72, 0.021, 0.019, 0xe0bc8a)
  for (const x of [-1.23, 0.25]) {
    m.box(x, 0.51, 0.38, 0.245, 0.72, 0.026, 0xdecda9)
    for (const k of [-1, 1]) m.box(x + k * 0.057, 0.61, 0.401, 0.087, 0.42, 0.018, 0x294051)
  }
  for (let i = -4; i <= 4; i++) {
    m.box(i * 0.25, 0.704, 0.392, 0.18, 0.013, 0.018, rock)
    m.box(i * 0.25, 0.63, 0.393, 0.012, 0.26, 0.018, rock)
  }
  m.box(-0.12, 1.38, 0, 0.022, 0.012, 0.46, rock)
  m.limb([-0.3, 0.99, 0], [0.2, 1.26, 0], 0.012, rock)
  m.limb([0.2, 1.26, 0], [-0.12, 1.38, 0], 0.012, rock)
}

export const builders = { falls: waterfall, terrace, nikka }
