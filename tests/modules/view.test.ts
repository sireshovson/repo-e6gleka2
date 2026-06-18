import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { View } from '../../packages/app/src/view'

const fixturesDir = join(process.cwd(), 'tests/fixtures/views')

const dummyEngine = (path: string, data: Record<string, unknown>, _opts: unknown, cb: (...args: never) => unknown) => {
  ;(cb as (err: null, result: string) => void)(null, `rendered: ${path}`)
}

describe('View', () => {
  describe('constructor', () => {
    it('should throw when no default engine and no extension', () => {
      expect(() => new View('index', { engines: { '.eta': dummyEngine } })).toThrow(
        'No default engine was specified and no extension was provided.'
      )
    })

    it('should throw when no engine found for extension', () => {
      expect(() => new View('index.pug', { root: fixturesDir, engines: { '.eta': dummyEngine } })).toThrow(
        'No engine was found for .pug'
      )
    })

    it('should throw when view not found in single root directory', () => {
      expect(() => new View('nonexistent.eta', { root: fixturesDir, engines: { '.eta': dummyEngine } })).toThrow(
        `Failed to lookup view "nonexistent.eta" in views directory "${fixturesDir}"`
      )
    })

    it('should throw when view not found in multiple root directories', () => {
      const roots = [join(fixturesDir, 'root1'), join(fixturesDir, 'root2')]
      expect(() => new View('nothere.eta', { root: roots, engines: { '.eta': dummyEngine } })).toThrow(
        `Failed to lookup view "nothere.eta" in views directories "${roots[0]}" or "${roots[1]}"`
      )
    })

    it('should resolve view in first root directory', () => {
      const roots = [join(fixturesDir, 'root1'), join(fixturesDir, 'root2')]
      const view = new View('user.eta', { root: roots, engines: { '.eta': dummyEngine } })
      expect(view.path).toBe(join(roots[0], 'user.eta'))
    })

    it('should resolve view in second root directory when not in first', () => {
      const roots = [join(fixturesDir, 'root1'), join(fixturesDir, 'root2')]
      const view = new View('home.eta', { root: roots, engines: { '.eta': dummyEngine } })
      expect(view.path).toBe(join(roots[1], 'home.eta'))
    })

    it('should resolve index file in subdirectory', () => {
      const view = new View('views', {
        root: join(process.cwd(), 'tests/fixtures'),
        defaultEngine: 'eta',
        engines: { '.eta': dummyEngine }
      })
      expect(view.path).toBe(join(process.cwd(), 'tests/fixtures/views/index.eta'))
    })

    it('should use defaultEngine when name has no extension', () => {
      const view = new View('index', { root: fixturesDir, defaultEngine: 'eta', engines: { '.eta': dummyEngine } })
      expect(view.ext).toBe('.eta')
      expect(view.path).toBe(join(fixturesDir, 'index.eta'))
    })

    it('should handle defaultEngine with leading dot', () => {
      const view = new View('index', { root: fixturesDir, defaultEngine: '.eta', engines: { '.eta': dummyEngine } })
      expect(view.ext).toBe('.eta')
    })

    it('should set name property', () => {
      const view = new View('index.eta', { root: fixturesDir, engines: { '.eta': dummyEngine } })
      expect(view.name).toBe('index.eta')
    })
  })

  describe('render', () => {
    it('should call the engine function with path, data, options, and callback', () => {
      let calledWith: any[] = []
      const engine = (...args: any[]) => {
        calledWith = args
        args[3](null, 'result')
      }
      const view = new View('index.eta', { root: fixturesDir, engines: { '.eta': engine } })

      const cb = (_err: any, _html: any) => {}
      view.render({ async: false }, { name: 'test' }, cb)

      expect(calledWith[0]).toBe(view.path)
      expect(calledWith[1]).toEqual({ name: 'test' })
      expect(calledWith[2]).toEqual({ async: false })
      expect(calledWith[3]).toBe(cb)
    })
  })
})
