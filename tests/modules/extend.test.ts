import { makeFetch } from 'supertest-fetch'
import { describe, expect, it } from 'vitest'
import { App } from '../../packages/app/src/index'

describe('extendMiddleware', () => {
  describe('request extensions', () => {
    it('should add req.query from URL query string', async () => {
      const app = new App()
      app.get('/search', (req, res) => {
        res.end(JSON.stringify(req.query))
      })
      const server = app.listen()
      const fetch = makeFetch(server)

      const res = await fetch('/search?q=hello&page=1').expect(200)
      const body = JSON.parse(await res.text())
      expect(body.q).toBe('hello')
      expect(body.page).toBe('1')
    })

    it('should set req.xhr based on X-Requested-With header', async () => {
      const app = new App()
      app.get('/', (req, res) => {
        res.end(String(req.xhr))
      })
      const server = app.listen()
      const fetch = makeFetch(server)

      await fetch('/', { headers: { 'x-requested-with': 'XMLHttpRequest' } }).expect(200, 'true')
      await fetch('/').expect(200, 'false')
    })

    it('should set req.fresh and req.stale', async () => {
      const app = new App()
      app.get('/', (req, res) => {
        res.writeHead(200, { ETag: '"123"' })
        res.end(JSON.stringify({ fresh: req.fresh, stale: req.stale }))
      })
      const server = app.listen()
      const fetch = makeFetch(server)

      // Request without matching ETag should be stale
      const res1 = await fetch('/')
      const body1 = JSON.parse(await res1.text())
      expect(body1.fresh).toBe(false)
      expect(body1.stale).toBe(true)
    })

    it('should set req.is for content type checking', async () => {
      const app = new App()
      app.post('/', (req, res) => {
        res.end(String(req.is('json', 'text')))
      })
      const server = app.listen()
      const fetch = makeFetch(server)

      await fetch('/', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: '{}'
      }).expect(200, 'json')
    })

    it('should provide req.accepts', async () => {
      const app = new App()
      app.get('/', (req, res) => {
        const type = req.accepts('json', 'html')
        res.end(String(type))
      })
      const server = app.listen()
      const fetch = makeFetch(server)

      await fetch('/', { headers: { accept: 'application/json' } }).expect(200, 'json')
    })

    it('should provide req.acceptsCharsets', async () => {
      const app = new App()
      app.get('/', (req, res) => {
        const charset = req.acceptsCharsets('utf-8', 'iso-8859-1')
        res.end(String(charset))
      })
      const server = app.listen()
      const fetch = makeFetch(server)

      await fetch('/', { headers: { 'accept-charset': 'utf-8' } }).expect(200, 'utf-8')
    })

    it('should provide req.acceptsEncodings', async () => {
      const app = new App()
      app.get('/', (req, res) => {
        const enc = req.acceptsEncodings('gzip', 'deflate')
        res.end(String(enc))
      })
      const server = app.listen()
      const fetch = makeFetch(server)

      await fetch('/', { headers: { 'accept-encoding': 'gzip' } }).expect(200, 'gzip')
    })

    it('should provide req.acceptsLanguages', async () => {
      const app = new App()
      app.get('/', (req, res) => {
        const lang = req.acceptsLanguages('en', 'fr')
        res.end(String(lang))
      })
      const server = app.listen()
      const fetch = makeFetch(server)

      await fetch('/', { headers: { 'accept-language': 'fr' } }).expect(200, 'fr')
    })
  })

  describe('response extensions', () => {
    it('should add res.get for reading response headers', async () => {
      const app = new App()
      app.get('/', (_req, res) => {
        res.setHeader('X-Custom', 'value')
        res.end(res.get('X-Custom') as string)
      })
      const server = app.listen()
      const fetch = makeFetch(server)

      await fetch('/').expect(200, 'value')
    })

    it('should add res.type for setting content type', async () => {
      const app = new App()
      app.get('/', (_req, res) => {
        res.type('json')
        res.end('{}')
      })
      const server = app.listen()
      const fetch = makeFetch(server)

      const response = await fetch('/').expect(200)
      expect(response.headers.get('content-type')).toContain('application/json')
    })

    it('should add res.links for setting Link header', async () => {
      const app = new App()
      app.get('/', (_req, res) => {
        res.links({ next: '/page/2', last: '/page/5' })
        res.end('ok')
      })
      const server = app.listen()
      const fetch = makeFetch(server)

      const response = await fetch('/').expect(200)
      const link = response.headers.get('link')
      expect(link).toContain('</page/2>; rel="next"')
      expect(link).toContain('</page/5>; rel="last"')
    })

    it('should add res.vary for setting Vary header', async () => {
      const app = new App()
      app.get('/', (_req, res) => {
        res.vary('Accept')
        res.vary('Accept-Encoding')
        res.end('ok')
      })
      const server = app.listen()
      const fetch = makeFetch(server)

      const response = await fetch('/').expect(200)
      expect(response.headers.get('vary')).toContain('Accept')
    })

    it('should set res.locals to empty object if not already set', async () => {
      const app = new App()
      app.get('/', (_req, res) => {
        res.end(JSON.stringify(res.locals))
      })
      const server = app.listen()
      const fetch = makeFetch(server)

      await fetch('/').expect(200, '{}')
    })
  })

  describe('network extensions', () => {
    it('should set network properties when networkExtensions is enabled', async () => {
      const app = new App({ settings: { networkExtensions: true } })
      app.get('/', (req, res) => {
        res.end(
          JSON.stringify({
            protocol: req.protocol,
            secure: req.secure,
            ip: req.ip
          })
        )
      })
      const server = app.listen()
      const fetch = makeFetch(server)

      const response = await fetch('/').expect(200)
      const body = JSON.parse(await response.text())
      expect(body.protocol).toBe('http')
      expect(body.secure).toBe(false)
      expect(body.ip).toBeDefined()
    })

    it('should not set network properties when networkExtensions is disabled', async () => {
      const app = new App()
      app.get('/', (req, res) => {
        res.end(
          JSON.stringify({
            protocol: req.protocol,
            secure: req.secure,
            ip: req.ip
          })
        )
      })
      const server = app.listen()
      const fetch = makeFetch(server)

      const response = await fetch('/').expect(200)
      const body = JSON.parse(await response.text())
      expect(body.protocol).toBeUndefined()
      expect(body.ip).toBeUndefined()
    })
  })

  describe('bindAppToReqRes', () => {
    it('should bind app to req and res when enabled', async () => {
      const app = new App({ settings: { bindAppToReqRes: true } })
      app.get('/', (req, res) => {
        res.end(String(req.app === app && res.app === app))
      })
      const server = app.listen()
      const fetch = makeFetch(server)

      await fetch('/').expect(200, 'true')
    })

    it('should not bind app when disabled', async () => {
      const app = new App()
      app.get('/', (req, res) => {
        res.end(String(req.app === undefined))
      })
      const server = app.listen()
      const fetch = makeFetch(server)

      await fetch('/').expect(200, 'true')
    })
  })
})
