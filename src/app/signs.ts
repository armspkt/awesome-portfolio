import { Terrain, type Point } from './terrain'

// Convert strokes to rows of enamel geometry. No bitmap or font file is loaded.
function enamel(
  m: Terrain,
  width: number,
  height: number,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D) => void,
  point: (x: number, y: number, z: number) => Point = (x, y, z) => [x, y, z],
) {
  const canvas = typeof document === 'undefined' ? new OffscreenCanvas(width, height) : document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  draw(ctx)
  const pixels = ctx.getImageData(0, 0, width, height).data
  const dx = w / width,
    dy = h / height
  for (let row = 0; row < height; row++) {
    let col = 0
    while (col < width) {
      const start = col,
        offset = (row * width + col) * 4
      col++
      if (pixels[offset + 3] < 105) continue
      while (col < width && pixels[(row * width + col) * 4 + 3] >= 105) col++
      const a = x - w / 2 + start * dx,
        b = x - w / 2 + col * dx,
        c = y + h / 2 - row * dy
      const color = (pixels[offset] << 16) + (pixels[offset + 1] << 8) + pixels[offset + 2]

      m.quad(point(a, c, z), point(b, c, z), point(b, c - dy, z), point(a, c - dy, z), color, 1, 1)
    }
  }
}

export function label(
  m: Terrain,
  text: string,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  ink = '#fff8dc',
  point?: (x: number, y: number, z: number) => Point,
) {
  const width = Math.ceil((36 * w) / h)
  enamel(
    m,
    width,
    36,
    x,
    y,
    z,
    w,
    h,
    (ctx) => {
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillStyle = ink
      ctx.font = point ? 'bold 34px Arial, sans-serif' : '900 34px Georgia, serif'
      ctx.fillText(text, width / 2, 19, width)
    },
    point,
  )
}
