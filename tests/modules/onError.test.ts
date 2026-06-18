import { makeFetch } from 'supertest-fetch'
import { describe, expect, it, vi } from 'vitest'
import { App } from '../../packages/app/src/index'

describe('onErrorHandler', () => {
  it('should respond with 500 for string errors', async () => {
    const app = new App()
    app.use((_req, _res, next) => {
      next('string error')
    })

    const server = app.listen()
    const fetch = makeFetch(server)

    await fetch('/').expect(500, 'string error')
  })

  it('should respond with 500 for Buffer errors', async () => {
    const app = new App()
    app.use((_req, _res, next) => {
      next(Buffer.from('buf error'))
    })

    const server = app.listen()
    const fetch = makeFetch(server)

    await fetch('/').expect(500, 'buf error')
  })

  it('should respond with error.code when it is a valid HTTP status', async () => {
    const app = new App()
    app.use((_req, _res, next) => {
      const err = new Error('forbidden') as any
      err.code = 403
      next(err)
    })

    const server = app.listen()
    const fetch = makeFetch(server)

    await fetch('/').expect(403)
  })

  it('should respond with error.status when code is invalid', async () => {
    const app = new App()
    app.use((_req, _res, next) => {
      const err = { code: 9999, status: 502, message: 'bad gateway' }
      next(err)
    })

    const server = app.listen()
    const fetch = makeFetch(server)

    await fetch('/').expect(502)
  })

  it('should respond with 500 and error.message when neither code nor status is valid', async () => {
    const app = new App()
    app.use((_req, _res, next) => {
      next({ message: 'internal failure' })
    })

    const server = app.listen()
    const fetch = makeFetch(server)

    await fetch('/').expect(500, 'internal failure')
  })

  it('should log Error objects to console.error', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const app = new App()
    const error = new Error('test error') as any
    error.code = 500

    app.use((_req, _res, next) => {
      next(error)
    })

    const server = app.listen()
    const fetch = makeFetch(server)

    await fetch('/').expect(500)
    expect(spy).toHaveBeenCalledWith(error)
    spy.mockRestore()
  })

  it('should not log non-Error objects to console.error', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const app = new App()

    app.use((_req, _res, next) => {
      next('just a string')
    })

    const server = app.listen()
    const fetch = makeFetch(server)

    await fetch('/').expect(500)
    expect(spy).not.toHaveBeenCalled()
    spy.mockRestore()
  })

  it('should escalate to parent app when sub-app has default onError', async () => {
    const app = new App({
      onError: (_err, _req, res) => {
        res.writeHead(503).end('parent caught it')
      }
    })

    const subApp = new App()
    subApp.use((_req, _res, next) => {
      next('whoops')
    })

    app.use('/sub', subApp)

    const server = app.listen()
    const fetch = makeFetch(server)

    await fetch('/sub').expect(503, 'parent caught it')
  })

  it('should use sub-app onError when defined', async () => {
    const app = new App({
      onError: (_err, _req, res) => {
        res.writeHead(503).end('parent')
      }
    })

    const subApp = new App({
      onError: (_err, _req, res) => {
        res.writeHead(418).end('child handled')
      }
    })
    subApp.use((_req, _res, next) => {
      next('sub error')
    })

    app.use('/sub', subApp)

    const server = app.listen()
    const fetch = makeFetch(server)

    await fetch('/sub').expect(418, 'child handled')
  })
})
