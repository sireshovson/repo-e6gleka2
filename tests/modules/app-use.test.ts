import { makeFetch } from 'supertest-fetch'
import { describe, expect, it } from 'vitest'
import { App } from '../../packages/app/src/index'
import { InitAppAndTest } from '../../test_helpers/initAppAndTest'

describe('App.use() edge cases', () => {
  it('should handle use() with an array of path strings', async () => {
    const app = new App()

    app.use(['/foo', '/bar'] as any, (_req, res) => {
      res.end('matched')
    })

    const server = app.listen()
    const fetch = makeFetch(server)

    await fetch('/foo').expect(200, 'matched')
    await fetch('/bar').expect(200, 'matched')
  })

  it('should handle use() with a single string path', async () => {
    const app = new App()

    app.use('/hello', (_req, res) => {
      res.end('world')
    })

    const server = app.listen()
    const fetch = makeFetch(server)

    await fetch('/hello').expect(200, 'world')
  })

  it('should handle use() with sub-app mounted on multiple paths', async () => {
    const app = new App()
    const subApp = new App()

    subApp.get('/', (_req, res) => {
      res.end('sub')
    })

    app.use('/api', subApp)
    app.use('/v1', subApp)

    const server = app.listen()
    const fetch = makeFetch(server)

    await fetch('/api').expect(200, 'sub')
    await fetch('/v1').expect(200, 'sub')
  })

  it('should handle URIError in URL params by returning 400', async () => {
    const app = new App()

    app.get('/:name', (req, res) => {
      res.end(`Hello ${req.params.name}`)
    })

    const server = app.listen()
    const fetch = makeFetch(server)

    // %E0%A4%A is an incomplete percent-encoded sequence that causes URIError in decodeURIComponent
    await fetch('/%E0%A4%A').expect(400)
  })

  it('should handle valid encoded URL params', async () => {
    const app = new App()

    app.get('/:name', (req, res) => {
      res.end(`Hello ${req.params.name}`)
    })

    const server = app.listen()
    const fetch = makeFetch(server)

    await fetch('/%E2%9C%93').expect(200, 'Hello \u2713')
  })

  it('should mount app at path without leading slash', async () => {
    const app = new App()

    app.use('test', (_req, res) => {
      res.end('ok')
    })

    const server = app.listen()
    const fetch = makeFetch(server)

    await fetch('/test').expect(200, 'ok')
  })

  it('should support route() method', async () => {
    const app = new App()

    app.route('/items').get((_req, res) => {
      res.end('items list')
    })

    const server = app.listen()
    const fetch = makeFetch(server)

    await fetch('/items').expect(200, 'items list')
  })
})

describe('App error handling', () => {
  it('should handle string errors in onError', async () => {
    const { fetch } = InitAppAndTest((_req, _res, next) => {
      next('something went wrong')
    })

    await fetch('/').expect(500)
  })

  it('should handle Error objects in onError', async () => {
    const { fetch } = InitAppAndTest((_req, _res, next) => {
      const err = new Error('fail') as any
      err.code = 503
      next(err)
    })

    await fetch('/').expect(503)
  })

  it('should handle errors with status property', async () => {
    const { fetch } = InitAppAndTest((_req, _res, next) => {
      const err = { status: 404, message: 'not found' }
      next(err)
    })

    await fetch('/').expect(404)
  })

  it('should default to 500 for errors without valid code or status', async () => {
    const { fetch } = InitAppAndTest((_req, _res, next) => {
      const err = { message: 'unknown error' }
      next(err)
    })

    await fetch('/').expect(500)
  })

  it('should handle Buffer errors in onError', async () => {
    const { fetch } = InitAppAndTest((_req, _res, next) => {
      next(Buffer.from('buffer error'))
    })

    await fetch('/').expect(500, 'buffer error')
  })

  it('should delegate to parent onError when sub-app uses default handler', async () => {
    const app = new App({
      onError: (_err, _req, res) => {
        res.writeHead(503).end('parent handled')
      }
    })
    const subApp = new App()

    subApp.use((_req, _res, next) => {
      next('sub error')
    })

    app.use('/sub', subApp)

    const server = app.listen()
    const fetch = makeFetch(server)

    await fetch('/sub').expect(503, 'parent handled')
  })

  it('should handle async errors', async () => {
    const app = new App({
      onError: (_err, _req, res) => {
        res.writeHead(500).end('caught async')
      }
    })

    app.use(async (_req, _res) => {
      throw new Error('async fail')
    })

    const server = app.listen()
    const fetch = makeFetch(server)

    await fetch('/').expect(500, 'caught async')
  })
})
