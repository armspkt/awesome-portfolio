import { builders } from './landmarks'
import { Terrain } from './terrain'

self.onmessage = ({ data: place }: MessageEvent<keyof typeof builders>) => {
  const terrain = new Terrain()
  builders[place](terrain)
  // Transfer only the used portions of the growable buffers.
  const { positions, paint, lights } = terrain.finish()
  const data = { positions: positions.slice(), paint: paint.slice(), lights }
  self.postMessage(data, { transfer: [data.positions.buffer, data.paint.buffer, data.lights.buffer] })
}
