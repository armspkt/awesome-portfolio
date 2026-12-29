import { Vector2, Vector3, type Node } from 'three/webgpu'

import {
  vec3,
  fract,
  dot,
  Fn,
  floor,
  mul,
  sub,
  vec2,
  mix,
  dFdx,
  dFdy,
  cross,
  normalize,
  add,
  float,
  sin,
  cos,
  uniform,
  attribute,
  positionGeometry,
  positionView,
  length,
  smoothstep,
  abs,
  pow,
  exp,
  clamp,
  max,
  sqrt,
  If,
  mod,
  select,
  step,
  min,
  vec4,
} from 'three/tsl'

const hash = Fn(
  ([p]: [Node<'vec2'>]) => {
    const q = fract(p.xyx.mul(vec3(0.1031, 0.11369, 0.13787))).toVar()
    q.addAssign(dot(q, q.yzx.add(19.19)))

    return fract(q.x.add(q.y).mul(q.z))
  },
  { p: 'vec2', return: 'float' },
)

const noise = Fn(
  ([p]: [Node<'vec2'>]) => {
    const f = fract(p).toVar(),
      i = floor(p)
    f.assign(f.mul(f).mul(sub(3.0, mul(2.0, f))))

    return mix(mix(hash(i), hash(i.add(vec2(1, 0))), f.x), mix(hash(i.add(vec2(0, 1))), hash(i.add(1.0)), f.x), f.y)
  },
  { p: 'vec2', return: 'float' },
)

const paint = attribute('paint', 'vec4')
export const kind = paint.a.mul(255).round()

// Local lamp position and lane center for the two opposing directions of travel.
export const headlights = {
  taxi: { x: 0.772, y: 0.248, z: 0.271, lane: 3.28, direction: 1 },
  tram: { x: -1.471, y: 0.26, z: 0.29, lane: 2.16, direction: -1 },
} as const

function roadBeam(x: Node<'float'>, z: Node<'float'>, vehicle: keyof typeof headlights) {
  const lamp = headlights[vehicle]
  const forward = x.sub(lamp.x).mul(lamp.direction)
  const distance = max(0, forward)
  const spread = distance.mul(0.24).add(0.11)
  const lateral = abs(z)
    .sub(lamp.z * 0.7)
    .div(spread)
  return smoothstep(0.04, 0.46, forward)
    .mul(exp(lateral.mul(lateral).negate()))
    .mul(exp(distance.mul(-0.94)))
    .mul(smoothstep(1.6, 2.9, distance).oneMinus())
}

export function scenery(place: string, dark: boolean, sign?: Node<'vec3'>) {
  const time = uniform(0),
    night = uniform(Number(dark)),
    poses = { taxi: uniform(new Vector3()), tram: uniform(new Vector3()) },
    angles = uniform(new Vector2())
  const tint = paint.rgb
  const depth = positionView.z.negate()
  const fragment = Fn(() => {
    const p = positionGeometry
    const path = abs(p.x.add(0.86).sub(mul(0.16, p.z)))
    const deck = sub(0.37, mul(0.083, p.z))
    const c = tint.toVar()
    const n = normalize(cross(dFdx(p), dFdy(p)))
    const sun = dot(n, normalize(vec3(-0.5, 0.84, 0.32)))
    const light = add(0.78, mul(0.24, sun)).toVar()
    const glow = float(0.0).toVar()
    if (place === 'falls') {
      If(kind.greaterThan(1.5).and(kind.lessThan(2.5)), () => {
        const center = add(0.28, mul(0.43, p.z))
          .sub(mul(0.067, p.z).mul(p.z))
          .add(mul(0.11, sin(p.z.mul(1.8))))
        const edge = center.sub(p.x)

        // The stream moves downstream while the riverbed stays in place.

        const uv = vec2(edge.mul(7.0), p.z.mul(4.0).sub(time.mul(0.46)))
        const current = noise(uv.add(noise(uv.mul(2.5)).mul(0.85)))
        const foam = noise(uv.mul(4.0).add(current.mul(2.0)))
          .mul(0.65)
          .add(noise(uv.mul(9.0).add(current)).mul(0.35))

        // Refract a stationary bed of rounded stones through the moving surface.

        const bed = p.xz.mul(8.0).add(vec2(current, foam).mul(0.19)).toVar()
        bed.addAssign(mul(1.6, vec2(noise(bed.mul(0.33)), noise(bed.mul(0.35).add(8.0)))))
        bed.x.addAssign(mul(0.47, floor(bed.y)))
        const tile = floor(bed)
        const stone = fract(bed)
          .sub(0.5)
          .add(mul(0.31, vec2(hash(tile), hash(tile.add(7.0))).sub(0.5)))
        const radius = length(stone.mul(vec2(0.93, 1.14)))
        const pebble = sub(1.0, smoothstep(0.18, 0.49, radius)).mul(add(0.08, mul(0.8, hash(tile.add(12.0)))))
        const ripple = sub(1.0, smoothstep(0.0, 0.14, abs(current.sub(0.52))))
        const pool = exp(pow(abs(edge.sub(0.36).add(mul(0.1, current))).mul(3.1), 2.0).negate())
        const impact = pool.mul(smoothstep(-2.6, -1.8, p.z)).mul(sub(1.0, smoothstep(0.92, 1.5, p.z)))
        const shallow = clamp(
          add(0.08, pool.mul(0.53))
            .add(current.mul(0.18))
            .add(mul(0.28, noise(p.xz.mul(2.4))))
            .sub(mul(0.12, edge)),
          0.0,
          1.0,
        )
        c.assign(mix(vec3(0.012, 0.14, 0.245), vec3(0.035, 0.75, 0.9), shallow))
        c.addAssign(vec3(0.34, 0.33, 0.27).mul(pebble).mul(add(0.28, shallow)).mul(add(0.84, stone.y)))
        c.addAssign(vec3(0.1, 0.22, 0.24).mul(ripple).mul(foam).mul(shallow))
        c.addAssign(
          vec3(0.58, 0.77, 0.83)
            .mul(smoothstep(0.52, 0.91, foam))
            .mul(add(0.09, impact.mul(0.38))),
        )
        c.addAssign(vec3(0.13, 0.16, 0.19).mul(impact).mul(current))
        light.assign(1.0)
      })
        .ElseIf(kind.greaterThan(2.5).and(kind.lessThan(3.5)), () => {
          // Stable channels follow the rock. Only the fine ripples travel downhill.

          const z = p.z.sub(mul(0.052, sin(p.y.mul(2.7).add(p.z)))).add(mul(0.009, noise(p.zy.mul(8.0))))
          const travel = sqrt(max(0.02, sub(2.3, p.y))).sub(time.mul(0.21))
          const threads = noise(vec2(z.mul(105.0), p.y.mul(2.5)))
          const flow = noise(vec2(z.mul(42.0), travel.mul(14.0)))
          const spray = noise(vec2(z.mul(154.0), travel.mul(51.0)))
          const stream = threads.mul(0.54).add(flow.mul(0.28)).add(spray.mul(0.18))
          const density = smoothstep(0.28, 0.82, stream)
          c.assign(mix(vec3(0.09, 0.15, 0.21), vec3(0.66, 0.81, 0.89), density))
          c.addAssign(
            vec3(0.13, 0.16, 0.18)
              .mul(smoothstep(0.6, 0.91, spray))
              .mul(density),
          )
          c.addAssign(vec3(0.065, 0.105, 0.14).mul(sub(1.0, smoothstep(0.0, 0.38, p.y))))
          light.assign(1.0)
        })
        .ElseIf(kind.greaterThan(3.5).and(kind.lessThan(4.5)), () => {
          const grain = noise(p.zy.mul(16.0).add(p.x.mul(7.0)))
            .mul(0.47)
            .add(noise(p.xy.mul(55.0)).mul(0.22))
          c.mulAssign(add(0.35, grain))
          c.addAssign(
            vec3(0.09, 0.14, 0.16)
              .mul(pow(max(sun, 0.0), 5.0))
              .mul(grain),
          )
        })
        .ElseIf(kind.greaterThan(4.5), () => {
          c.assign(mix(vec3(0.48, 0.62, 0.74), vec3(0.92, 0.97, 1.0), smoothstep(0.45, 1.08, tint.b)))
        })
    }
    if (place === 'terrace') {
      const lamp = length(vec2(path.sub(0.62), mod(p.z.add(4.96), 1.12).sub(0.56)))

      If(c.b.greaterThan(0.68), () => {
        light.subAssign(mul(0.21, exp(abs(path.sub(0.65)).negate().mul(3.0))))
      })

      If(c.r.greaterThan(c.b.mul(1.3)), () => {
        const board = p.y.lessThan(deck.add(0.02)).and(path.lessThan(0.61))
        const grain = select(board, p.xz, vec2(p.x.add(p.z), p.y))

        If(board, () => {
          const dust = noise(p.xz.mul(14.0))
            .mul(0.2)
            .add(noise(p.xz.mul(65.0)).mul(0.12))
          c.assign(mix(c, vec3(0.86, 0.91, 0.98), smoothstep(0.48, 0.74, path.add(dust))))
          light.mulAssign(add(0.69, mul(0.31, smoothstep(0.0, 0.17, fract(p.z.add(5.07).div(0.14))))))
        })

        c.mulAssign(
          add(0.74, mul(0.41, noise(grain.mul(vec2(14.0, 240.0))))).add(mul(0.16, noise(grain.mul(vec2(3.0, 65.0))))),
        )
      })

      glow.assign(mul(0.65, exp(length(p.sub(vec3(0.65, 1.08, 1.18)).mul(vec3(1.45, 1.48, 1.3))).negate())))
      glow.addAssign(mul(0.76, exp(length(p.sub(vec3(-2.1, 1.0, -0.75)).mul(1.7)).negate())))
      glow.addAssign(
        mul(
          0.85,
          exp(
            lamp
              .negate()
              .mul(3.2)
              .sub(abs(p.y.sub(deck)).mul(1.8)),
          ),
        ),
      )
    }

    If(kind.lessThan(0.5).and(c.b.greaterThan(0.66)), () => {
      light.addAssign(mul(0.019, noise(p.xz.mul(85.0)).sub(0.5)))
    })

    If(kind.greaterThan(4.5).and(kind.lessThan(5.5)), () => {
      light.assign(add(0.99, mul(0.035, noise(p.xz.mul(57.0)))))
    })

    if (place === 'nikka') {
      If(p.y.lessThan(0.01).and(tint.b.greaterThan(0.5)), () => {
        const grit = noise(p.xz.mul(96.0))
        const slush = noise(p.xz.mul(vec2(2.0, 6.0)).add(grit.mul(0.32)))
        light.addAssign(mul(0.12, grit).add(mul(0.09, slush)).sub(0.1))
        c.assign(mix(c, vec3(0.91, 0.94, 0.97), smoothstep(0.48, 1.0, slush).mul(0.36)))

      })
    }
    c.mulAssign(light.mul(mix(vec3(1.0), vec3(0.23, 0.37, 0.64), night)))
    if (place === 'tram') {
      If(kind.lessThan(0.5), () => {
        c.addAssign(
          night
            .mul(tint.g)
            .mul(0.28)
            .mul(vec3(0.48, 0.76, 0.74)),
        )
      })
    }
    c.addAssign(glow.mul(vec3(1.0, 0.44, 0.12)).mul(add(0.32, night.mul(0.66))))
    if (place === 'falls') {
      If(kind.greaterThan(1.5).and(kind.lessThan(2.5)), () => {
        c.gb.mulAssign(add(1.0, night.mul(vec2(0.48, 0.24))))
      })
    }

    If(kind.greaterThan(0.5).and(kind.lessThan(1.5)), () => {
      c.assign(tint.mul(add(0.94, mul(0.32, night))))
    })

    if (place === 'terrace') {
      If(kind.greaterThan(0.5).and(kind.lessThan(1.5)), () => {
        const shelf = vec2(p.x.add(p.z), p.y).mul(vec2(16.0, 8.0))
        const item = hash(floor(shelf))
        const cell = fract(shelf)
        const shade = step(cell.y, add(0.18, mul(0.45, item))).mul(
          sub(1.0, smoothstep(0.25, 0.47, abs(cell.x.sub(0.5)))),
        )
        c.assign(mix(vec3(1.0, 0.71, 0.38), vec3(0.64, 0.24, 0.08), shade))
        c.mulAssign(add(0.72, mul(0.28, smoothstep(0.0, 0.1, cell.y))))
        c.addAssign(vec3(0.3, 0.25, 0.21).mul(smoothstep(0.52, 0.89, noise(shelf.mul(1.6)))))

        If(
          abs(path.sub(0.62))
            .lessThan(0.08)
            .and(abs(p.y.sub(deck).sub(0.55)).lessThan(0.08)),
          () => {
            c.assign(vec3(1.0, 0.91, 0.65))
          },
        )
      })
    }
    if (place === 'tram') {
      If(
        kind
          .lessThan(0.5)
          .and(p.z.greaterThan(0.25))
          .and(tint.g.greaterThan(0.7))
          .and(tint.b.lessThan(0.85))
          .and(p.y.lessThan(0.92)),
        () => {
          const t = smoothstep(-1.36, 0.75, p.x.add(mul(0.12, sin(p.y.mul(5.0)))))
          c.assign(mix(vec3(0.71, 0.81, 0.29), vec3(0.035, 0.62, 0.79), t))
          c.mulAssign(add(0.88, mul(0.14, p.y)))
        },
      )
    }
    if (place === 'nikka' && sign) {
      // Vertical strips of reflected light on the bronze piers and recessed glazing.
      If(p.y.greaterThan(0.08).and(p.z.lessThan(0.2)).and(abs(p.x).lessThan(4)), () => {
        const proximity = exp(abs(p.x).sub(0.62).abs().mul(-1.55))
        const rim = pow(fract(abs(p.x).mul(6.6667)), 4)
        const wash = sign
          .mul(proximity)
          .mul(0.18)
          .add(vec3(0.035, 0.14, 0.18).mul(rim))
        const pool = exp(length(p.xy.sub(vec2(0, 0.32))).mul(-1.4))
        c.addAssign(wash.add(vec3(0.97, 0.57, 0.24).mul(pool).mul(0.48)).mul(night))
      })
      If(p.y.lessThan(0.01).and(tint.b.greaterThan(0.5)), () => {
        const streak = noise(p.xz.mul(vec2(5.0, 38.0)))
        const reflection = noise(vec2(p.x.mul(5.0).add(streak), p.z.mul(0.48)))
        const neon = mix(vec3(0.06, 0.65, 0.88), vec3(1.0, 0.34, 0.08), smoothstep(0.35, 0.7, reflection))
        c.addAssign(
          night
            .mul(neon)
            .mul(pow(streak, 2.0))
            .mul(add(0.08, mul(0.32, reflection))),
        )
        const patch = exp(abs(p.x.add(streak.sub(0.5).mul(0.75))).mul(1.65))
        c.addAssign(sign.mul(night).mul(reflection.mul(0.32).add(0.08)).div(patch))
        // Evaluate shadows and beams in each vehicle's local frame.
        const local = (pose: Node<'vec3'>) => {
          const delta = p.xz.sub(pose.xy)
          const tangent = vec2(cos(pose.z), sin(pose.z))
          return vec2(dot(delta, tangent), dot(delta, vec2(tangent.y.negate(), tangent.x)))
        }
        const track = local(poses.tram)
        const lane = local(poses.taxi)
        const shadow = min(length(track.div(vec2(1.53, 0.44))), length(lane.div(vec2(0.88, 0.34))))
        c.mulAssign(sub(1.0, mul(0.72, sub(1.0, smoothstep(0.68, 1.22, shadow)))))
        const taxi = roadBeam(lane.x, lane.y, 'taxi')
        const tram = roadBeam(track.x, track.y, 'tram')
        c.addAssign(vec3(1, 0.84, 0.55).mul(taxi.add(tram)).mul(night).mul(streak.mul(0.32).add(0.76)))
      })

      If(kind.lessThan(0.5).and(p.y.greaterThan(1.0)).and(p.z.lessThan(0.2)), () => {
        c.mulAssign(add(0.92, mul(0.16, noise(p.xy.mul(vec2(240.0, 8.0))))))
      })

      If(
        p.z
          .greaterThan(0.28)
          .and(p.y.lessThan(1.0))
          .and(tint.r.greaterThan(tint.b.mul(1.5))),
        () => {
          c.addAssign(tint.mul(0.48).mul(night))
        },
      )
    }
    const fog = smoothstep(13.0, 24.0, depth).mul(0.81).toVar()
    if (place === 'nikka') {
      fog.mulAssign(0.55)
    }
    c.assign(mix(c, mix(vec3(0.84, 0.91, 0.99), vec3(0.11, 0.19, 0.34), night), fog))

    return vec4(c, 1.0)
  })()
  return { time, night, poses, angles, fragment }
}
