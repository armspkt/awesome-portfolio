import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import vm from 'node:vm'

test('the worker caches a public page for offline use and ignores API requests', async () => {
  const origin = 'https://www.armm.dev'
  const handlers = new Map()
  const cached = new Map()
  const warmed = []
  let online = true
  let release = 1

  const code = await readFile(new URL('../public/service-worker.js', import.meta.url), 'utf8')
  vm.runInNewContext(code, {
    URL,
    Request,
    Response,
    console,
    self: {
      location: { origin },
      addEventListener: (event, handler) => handlers.set(event, handler),
    },
    fetch: async (request, options) => {
      if (!online) throw new TypeError('Offline')
      const version = options?.cache === 'no-cache' ? release : 1
      return new Response(String(version))
    },
    caches: {
      open: async () => ({
        add: async (request) => warmed.push(request.url),
        put: async (request, response) => cached.set(request.url, response),
        match: async (request) => cached.get(request.url),
      }),
    },
  })

  async function navigate(path) {
    let response
    const pending = []
    handlers.get('fetch')({
      request: { url: origin + path, method: 'GET', mode: 'navigate' },
      respondWith: (value) => (response = value),
      waitUntil: (value) => pending.push(value),
    })
    const result = await response
    await Promise.all(pending)
    return result
  }

  const paths = ['/about', '/scenes/tram.jpg']
  for (const path of paths) assert.equal(await (await navigate(path)).text(), '1')
  release++
  for (const path of paths) assert.equal(await (await navigate(path)).text(), '2')
  online = false
  for (const path of paths) assert.equal(await (await navigate(path)).text(), '2')
  assert.equal(await navigate('/api/hello'), undefined)
  assert.equal(await navigate('/about?preview=true'), undefined)

  let warming
  handlers.get('message')({
    data: {
      type: 'cache-page',
      urls: [
        '/',
        '/scenes/thumb-tree-light.webp',
        '/scenes/thumb-tree-dark.webp',
        '/scenes/tram.jpg',
        '/api/hello',
        'https://other.example/_next/static/script.js',
      ],
    },
    waitUntil: (value) => (warming = value),
  })
  await warming
  assert.deepEqual(warmed, [origin + '/', origin + '/scenes/thumb-tree-light.webp', origin + '/scenes/thumb-tree-dark.webp'])
})
