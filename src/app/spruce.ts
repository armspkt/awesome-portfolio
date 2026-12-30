import { MathUtils, Vector3 } from 'three/webgpu'

// Keep the silhouette stable across reloads and draw the whole tree in one mesh.
export function spruce() {
  // Each shoot writes three XYZ vertices and their RGB values.
  let positions = new Float32Array(640_000)
  let colors = new Float32Array(positions.length)
  let cursor = 0
  const edgePoint = new Vector3()
  let seed = 153
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647
  const up = new Vector3(0, 1, 0)
  const needles = [0.145, 0.155, 0.125]
  const bark = [0.23, 0.19, 0.17]
  const snow = [0.81, 0.92, 1]

  function vertex(point: Vector3, color: number[], light: number) {
    if (cursor + 3 > positions.length) {
      const next = new Float32Array(positions.length * 2)
      const rgb = new Float32Array(next.length)
      next.set(positions)
      rgb.set(colors)
      positions = next
      colors = rgb
    }
    point.toArray(positions, cursor)
    colors[cursor++] = color[0] * light
    colors[cursor++] = color[1] * light
    colors[cursor++] = color[2] * light
  }

  // Each tapered shoot has a shaded base and a lighter, exposed tip.
  function shoot(base: Vector3, end: Vector3, axis: Vector3, width: number, color: number[], light: number) {
    vertex(edgePoint.copy(base).addScaledVector(axis, -width), color, light * 0.55)
    vertex(edgePoint.copy(base).addScaledVector(axis, width), color, light)
    vertex(end, color, light * 1.15)
  }

  const height = 1.92
  // Crown radii sampled from the reference spruce, from lower boughs to leader.
  const profile = [0.405, 0.46, 0.42, 0.42, 0.38, 0.32, 0.23, 0.27, 0.29, 0.26, 0.25, 0.16, 0.018]
  const tiers = [0.51, 0.56, 0.64, 0.71, 0.79, 0.85, 0.89, 0.93, 0.96]
  for (let i = 0; i < 10; i++) {
    const angle = i * Math.PI / 5
    vertex(new Vector3(0.036, 0.045, 0).applyAxisAngle(up, angle), bark, 0.65)
    vertex(new Vector3(0.036, 0.045, 0).applyAxisAngle(up, angle + Math.PI / 5), bark, 0.95)
    vertex(new Vector3(0, height, 0), bark, 0.45)
  }

  const lower = 72
  for (let i = 0; i < lower + tiers.length * 5; i++) {
    const crown = i >= lower
    const tier = Math.floor((i - lower) / 5)
    const t = crown ? tiers[tier] + random() * 0.035 : i / lower * 0.5
    const angle = crown ? i * Math.PI * 0.4 + tier * 0.64 + random() * 0.47 : i * 2.4 + random() * 0.7
    const out = new Vector3(Math.cos(angle), 0, Math.sin(angle))
    const side = new Vector3(-out.z, 0, out.x)
    const level = t * (profile.length - 1)
    const index = Math.floor(level)
    const radius = MathUtils.lerp(profile[index], profile[index + 1], level - index)
    const length = radius * (crown ? 0.66 + 0.37 * random() : 0.57 + 0.43 * random())
    const root = new Vector3(0, 0.28 + t * (height - 0.28), 0)
    const slope = crown ? 0.25 + random() * 0.37 : 0.69 - t * 0.35 + random() * 0.27
    const light = 0.9 + 0.56 * random() - 0.35 * out.x
    const depth = (crown ? 0.021 : 0.032) * (0.8 + 0.4 * random())
    const bend = random() * 0.35 - 0.175
    const steps = 6 + Math.ceil(length * 45)
    let last = root
    for (let j = 1; j <= steps; j++) {
      const u = j / steps
      const base = root.clone().addScaledVector(out, length * u)
        .addScaledVector(side, bend * length * u * u)
        .addScaledVector(up, length * u * ((crown ? 0.52 * u * u : 0.52 * u) - slope))
      shoot(last, base, up, (crown ? 0.009 : 0.014) * (1 - 0.65 * u), bark, light)
      last = base
      if (random() < (crown ? 0.14 : 0.06)) continue
      const spread = (j % 2 ? 1 : -1) * (0.6 + random() * 0.5)
      const size = (0.016 + length * (1 - u) * (crown ? 0.23 : 0.36)) * (0.72 + random() * 0.65)
      const tip = base.clone().addScaledVector(side, spread * size)
        .addScaledVector(out, size * 0.85).addScaledVector(up, size * (random() * 0.7 - 0.52))
      shoot(base, tip, up, crown ? 0.006 : 0.011, needles, light)
      const cover = depth * (0.8 + 0.62 * random())
      for (let k = 0; k < 9; k++) {
        const bud = base.clone().lerp(tip, k / 9).addScaledVector(up, Math.sin(k * 0.36) * size * -0.18)
        const reach = (0.011 + random() * 0.032) * (1 - 0.6 * t ** 2)
        const end = bud.clone().addScaledVector(out, reach * (random() + 0.25))
          .addScaledVector(side, spread * reach * random())
          .addScaledVector(up, reach * (k % 3 ? -1 - random() : 0.85))
        shoot(bud, end, side, crown ? 0.0035 : 0.005, needles, light * (0.75 + random() * 0.65))
        shoot(bud, end, out, crown ? 0.003 : 0.004, needles, light)
        if (k < 8) {
          const thickness = cover * (0.55 + 0.6 * Math.sin(k * 0.45))
          const cap = bud.clone().addScaledVector(up, thickness)
          const edge = cap.clone().addScaledVector(out, cover * 1.15).addScaledVector(up, -thickness * 0.65)
          shoot(cap, edge, side, cover * 0.78, snow, 0.67 + light * 0.32)
          shoot(edge, bud, side, cover * 0.58, snow, 0.45 + light * 0.25)
        }
      }
    }
  }
  const leader = new Vector3(0, height - 0.14, 0)
  shoot(leader, new Vector3(0, height + 0.05, 0), new Vector3(1, 0, 0), 0.008, bark, 0.8)
  for (let i = 0; i < 28; i++) {
    const base = leader.clone().addScaledVector(up, i * 0.006)
    const tip = new Vector3(0.018 + random() * 0.022, 0.025 + random() * 0.02, 0)
      .applyAxisAngle(up, i * 2.4).add(base)
    shoot(base, tip, up, 0.016, needles, 0.75 + random() * 0.6)
    shoot(tip, base.clone().addScaledVector(up, 0.026), up, 0.01, snow, 1)
  }
  return { positions: positions.subarray(0, cursor), colors: colors.subarray(0, cursor) }
}
