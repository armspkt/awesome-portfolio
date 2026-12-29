// Metres in local scene space. Batch the static surfaces into a single mesh.
export type Point = [number, number, number]
const { sin, cos, PI, hypot } = Math
export const snow = 0xe4f1ff
export const wood = 0x603924
export const rock = 0x26384a
export const light = 0xffad48

export class Terrain {
  // Grow in batches to keep peak memory bounded on mobile.
  private count = 0
  positions = new Float32Array(3 * 8192)
  // Pack RGB and the surface ID into one aligned unorm8x4 vertex attribute.
  paint = new Uint8Array(4 * 8192)
  lights: number[] = []
  private seed = 2026
  random = () => (this.seed = (this.seed * 16807) % 2147483647) / 2147483647

  finish() {
    return {
      positions: this.positions.subarray(0, 3 * this.count),
      paint: this.paint.subarray(0, 4 * this.count),
      lights: new Float32Array(this.lights),
    }
  }

  // Material IDs shared with the shader: light, river, falls, stone, snow cap.

  tri(a: Point, b: Point, c: Point, color: number, shade = 1, surface = 0) {
    if (4 * (this.count + 3) > this.paint.length) {
      const pos = new Float32Array(this.positions.length * 2)
      const paint = new Uint8Array(this.paint.length * 2)
      pos.set(this.positions)
      paint.set(this.paint)
      this.positions = pos
      this.paint = paint
    }
    const offset = this.count * 3
    this.positions.set(a, offset)
    this.positions.set(b, offset + 3)
    this.positions.set(c, offset + 6)
    for (let i = 0; i < 3; i++) {
      this.paint[4 * this.count] = Math.min(255, (color >> 16) * shade)
      this.paint[4 * this.count + 1] = Math.min(255, ((color >> 8) & 255) * shade)
      this.paint[4 * this.count + 2] = Math.min(255, (color & 255) * shade)
      this.paint[4 * this.count + 3] = surface
      this.count++
    }
  }

  quad(a: Point, b: Point, c: Point, d: Point, col: number, shade = 1, surface = 0) {
    this.tri(a, b, c, col, shade, surface)
    this.tri(c, d, a, col, shade, surface)
  }

  box(x: number, y: number, z: number, w: number, h: number, d: number, col: number, lit = false) {
    const p = (i: number, j: number, k: number): Point => [x + (i * w) / 2, y + (j * h) / 2, z + (k * d) / 2]
    for (const s of [-1, 1]) {
      this.quad(p(-1, -1, s), p(1, -1, s), p(1, 1, s), p(-1, 1, s), col, 1, +lit)
      this.quad(p(s, -1, -1), p(s, -1, 1), p(s, 1, 1), p(s, 1, -1), col, 0.76, +lit)
      this.quad(p(-1, s, -1), p(1, s, -1), p(1, s, 1), p(-1, s, 1), col, s > 0 ? 1.12 : 0.48, +lit)
    }
  }

  limb(a: Point, b: Point, width: number, col: number, taper = 0.68) {
    const dx = b[0] - a[0],
      dy = b[1] - a[1],
      dz = b[2] - a[2]
    const k = width / (hypot(dx, dy) || 1)
    const edge = (p: Point, s: number): Point => [p[0] + dy * k * s, p[1] - dx * k * s, p[2]]
    this.quad(edge(a, -1), edge(a, 1), edge(b, taper), edge(b, -taper), col)
    this.quad(
      [a[0], a[1], a[2] - width],
      [a[0], a[1], a[2] + width],
      [b[0], b[1], b[2] + width * taper],
      [b[0], b[1], b[2] - width * taper],
      col,
      0.75,
    )
    if (Math.abs(dz) > Math.abs(dx) + Math.abs(dy))
      this.tri([a[0] - width, a[1], a[2]], [a[0] + width, a[1], a[2]], b, col)
  }

  mound(x: number, y: number, z: number, w: number, h: number, d: number, col: number, rough = 0.04) {
    let last: Point[] = []
    for (let j = 0; j <= 5; j++) {
      const t = (j / 5 - 0.5) * PI
      const row: Point[] = []
      for (let i = 0; i < 9; i++) {
        const a = (i * 2 * PI) / 9,
          f = cos(t) * (1 + rough * (this.random() - 0.5))
        row.push([x + w * f * cos(a), y + h * sin(t), z + d * f * sin(a)])
      }
      if (j)
        for (let i = 0; i < 9; i++) {
          const k = (i + 1) % 9
          this.quad(
            last[i],
            last[k],
            row[k],
            row[i],
            col,
            0.8 + 0.22 * sin(t) - 0.08 * cos((i * 2 * PI) / 9),
            col === rock ? 4 : col === snow ? 5 : 0,
          )
        }
      last = row
    }
  }

  grid(nx: number, nz: number, point: (i: number, j: number) => Point, col: number, surface = 0) {
    let last: Point[] = []
    for (let j = 0; j <= nz; j++) {
      const row = Array.from({ length: nx + 1 }, (_, i) => point(i / nx, j / nz))
      if (j) for (let i = 0; i < nx; i++) this.quad(last[i], last[i + 1], row[i + 1], row[i], col, 1, surface)
      last = row
    }
  }

  larch(x: number, y: number, z: number, h: number, radius: number) {
    const rand = this.random,
      lean = (rand() - 0.5) * h * 0.074
    const trunk = (t: number): Point => [x + lean * t, y + t * h, z]
    this.limb(trunk(0), trunk(1), h * (0.006 + rand() * 0.007), 0x292834, 0.08)
    const count = 16
    for (let i = 0; i < count; i++) {
      const t = 0.14 + (0.85 * (i + rand())) / count,
        a = i * 2.4 + rand() * 0.8
      const len = radius * (0.4 + rand() * 0.66) * (1 - 0.79 * t ** 5)
      const p = trunk(t)
      const branch = (u: number): Point => [
        p[0] + len * u * cos(a),
        p[1] + len * u * (0.04 + 0.43 * u * u + 0.42 * t ** 5),
        z + len * u * sin(a),
      ]
      let prev = p
      for (let j = 1; j <= 3; j++) {
        const u = j / 3,
          q = branch(u)
        this.limb(prev, q, h * 0.0021 * (1 - 0.7 * u), 0x3e3e46)
        if (rand() < 0.5)
          this.limb([prev[0], prev[1] + 0.005, prev[2]], [q[0], q[1] + 0.005, q[2]], 0.003, snow)
        const b = a - rand() * 1.5
        const f = len * (0.1 + rand() * 0.27)
        const tip: Point = [q[0] + f * cos(b), q[1] + f * (rand() * 1.5 - 0.45), q[2] + f * sin(b)]
        this.tri([q[0] - 0.002, q[1], q[2]], [q[0] + 0.002, q[1] + 0.002, q[2]], tip, 0x31323a)
        prev = q
      }
    }
  }

  fir(x: number, y: number, z: number, h: number) {
    const rand = this.random
    this.limb([x, y, z], [x, y + h, z], 0.019 * h, wood, 0.06)
    for (let i = 0; i < 58; i++) {
      const t = i / 58,
        a = i * 2.4,
        len = h * (0.12 + 0.16 * rand()) * (1 - t) ** 0.76
      const p: Point = [x, y + h * (0.2 + 0.8 * t), z]
      for (let j = -1; j <= 1; j++) {
        const b = a + j * 0.24
        const tip: Point = [x + len * cos(b), p[1] - len * (0.3 + rand() * 0.4), z + len * sin(b)]
        const mid: Point = [x + len * cos(b) * 0.62, p[1] - len * 0.14, z + len * sin(b) * 0.62]
        this.limb(p, tip, len * 0.18, 0x1b3849, 0.08)
        this.limb(p, mid, len * 0.115, snow, 1)
        this.limb(mid, tip, len * 0.112, 0xc4d9ef, 0.12)
      }
    }
  }
}
