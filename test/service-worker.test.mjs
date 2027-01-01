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

  const code = await readFile(new URL('../src/service-worker.js', import.meta.url), 'utf8')
  vm.runInNewContext(code, {
    cacheName: 'armm-portfolio-3',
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

test('activation retains one prior build offline and leaves unrelated caches alone', async () => {
  const origin = 'https://www.armm.dev'
  const names = ['other-app', 'armm-portfolio-v1', 'armm-portfolio-2', 'armm-portfolio-3']
  const handlers = {}
  const worker = await readFile(new URL('../src/service-worker.js', import.meta.url), 'utf8')
  vm.runInNewContext(worker, {
    URL, Response, cacheName: 'armm-portfolio-3',
    self: {
      location: { origin }, clients: { claim() {} },
      addEventListener(type, handler) { handlers[type] = handler },
    },
    caches: {
      keys: async () => names,
      delete: async key => names.splice(names.indexOf(key), 1),
      open: async key => ({ match: async () => key === 'armm-portfolio-2' ? new Response('offline') : undefined }),
    },
    fetch: async () => { throw new TypeError('Offline') },
  })
  let result
  handlers.activate({ waitUntil: promise => (result = promise) })
  await result
  assert.deepEqual(names, ['other-app', 'armm-portfolio-2', 'armm-portfolio-3'])
  handlers.fetch({
    request: { mode: 'navigate', url: origin + '/', method: 'GET' },
    respondWith: promise => (result = promise),
  })
  assert.equal(await (await result).text(), 'offline')
})
