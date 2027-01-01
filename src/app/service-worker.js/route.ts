import { readFile } from 'node:fs/promises'
import { join } from 'node:path'

export const dynamic = 'force-static'

// Stamp the worker once per production build, including deploys with unchanged worker code.
export async function GET() {
  const worker = await readFile(join(process.cwd(), 'src/service-worker.js'), 'utf8')
  return new Response(`const cacheName = 'armm-portfolio-${Date.now()}'\n${worker}`, {
    headers: { 'Content-Type': 'application/javascript; charset=utf-8', 'Cache-Control': 'no-cache' },
  })
}
