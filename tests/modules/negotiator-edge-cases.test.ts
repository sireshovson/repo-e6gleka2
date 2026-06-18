import { describe, expect, it } from 'vitest'
import { Negotiator } from '../../packages/accepts/src/negotiator'

function createRequest(headers: Record<string, string | string[] | undefined> = {}) {
  return { headers }
}

describe('Negotiator media type edge cases', () => {
  describe('wildcard parameter matching', () => {
    it('should match when accept has wildcard parameter value', () => {
      const negotiator = new Negotiator(createRequest({ accept: 'text/html;charset=*' }))
      expect(negotiator.mediaTypes(['text/html;charset=utf-8'])).toEqual(['text/html;charset=utf-8'])
    })

    it('should match wildcard param against any value', () => {
      const negotiator = new Negotiator(createRequest({ accept: 'application/json;version=*' }))
      expect(negotiator.mediaTypes(['application/json;version=2'])).toEqual(['application/json;version=2'])
    })

    it('should match multiple wildcard params', () => {
      const negotiator = new Negotiator(createRequest({ accept: 'text/html;level=*;charset=*' }))
      expect(negotiator.mediaTypes(['text/html;level=1;charset=utf-8'])).toEqual(['text/html;level=1;charset=utf-8'])
    })
  })

  describe('compareSpecs priority ordering', () => {
    it('should prefer higher specificity (s) when quality is equal', () => {
      // text/html has higher specificity than text/* for text/html
      const negotiator = new Negotiator(createRequest({ accept: 'text/html, text/*' }))
      const result = negotiator.mediaTypes(['text/html', 'text/plain'])
      expect(result[0]).toBe('text/html')
    })

    it('should prefer earlier accept order (o) when quality and specificity are equal', () => {
      // Both are exact matches with same quality, but text/html comes first in Accept
      const negotiator = new Negotiator(createRequest({ accept: 'text/html, text/plain' }))
      const result = negotiator.mediaTypes(['text/plain', 'text/html'])
      expect(result[0]).toBe('text/html')
      expect(result[1]).toBe('text/plain')
    })

    it('should prefer earlier provided index (i) when all else is equal', () => {
      // Same accept, same quality, same specificity, same order
      const negotiator = new Negotiator(createRequest({ accept: '*/*' }))
      const result = negotiator.mediaTypes(['text/html', 'text/plain'])
      expect(result[0]).toBe('text/html')
      expect(result[1]).toBe('text/plain')
    })

    it('should prefer params match for higher specificity', () => {
      // text/html;level=1 is more specific than text/html
      const negotiator = new Negotiator(createRequest({ accept: 'text/html;level=1, text/html' }))
      const result = negotiator.mediaTypes(['text/html;level=1', 'text/html;level=2'])
      expect(result[0]).toBe('text/html;level=1')
    })
  })

  describe('media type parameter case insensitivity', () => {
    it('should match parameters case-insensitively', () => {
      const negotiator = new Negotiator(createRequest({ accept: 'text/html;CHARSET=UTF-8' }))
      expect(negotiator.mediaTypes(['text/html;charset=utf-8'])).toEqual(['text/html;charset=utf-8'])
    })

    it('should match type case-insensitively', () => {
      const negotiator = new Negotiator(createRequest({ accept: 'TEXT/HTML' }))
      expect(negotiator.mediaTypes(['text/html'])).toEqual(['text/html'])
    })
  })

  describe('splitMediaTypes with quoted commas', () => {
    it('should handle commas inside quoted parameters correctly', () => {
      const negotiator = new Negotiator(createRequest({ accept: 'text/html;foo="a,b,c", application/json' }))
      const types = negotiator.mediaTypes()
      expect(types).toEqual(['text/html', 'application/json'])
    })
  })

  describe('splitParameters with quoted semicolons', () => {
    it('should handle semicolons inside quoted parameters', () => {
      const negotiator = new Negotiator(createRequest({ accept: 'text/html;foo="a;b";q=0.9, text/plain' }))
      const types = negotiator.mediaTypes()
      expect(types[0]).toBe('text/plain')
      expect(types[1]).toBe('text/html')
    })
  })

  describe('charset negotiation edge cases', () => {
    it('should handle charset with quality 1 explicitly', () => {
      const negotiator = new Negotiator(createRequest({ 'accept-charset': 'utf-8;q=1.0, iso-8859-1;q=0.5' }))
      expect(negotiator.charsets()).toEqual(['utf-8', 'iso-8859-1'])
    })

    it('should handle empty charset header', () => {
      const negotiator = new Negotiator(createRequest({ 'accept-charset': '' }))
      expect(negotiator.charsets()).toEqual([])
    })
  })

  describe('encoding negotiation edge cases', () => {
    it('should return identity when no Accept-Encoding header', () => {
      const negotiator = new Negotiator(createRequest())
      expect(negotiator.encodings()).toEqual(['identity'])
    })

    it('should prefer gzip over identity when both present', () => {
      const negotiator = new Negotiator(createRequest({ 'accept-encoding': 'gzip, identity' }))
      expect(negotiator.encodings()).toEqual(['gzip', 'identity'])
    })

    it('should filter by provided encodings', () => {
      const negotiator = new Negotiator(createRequest({ 'accept-encoding': 'gzip, deflate, br' }))
      expect(negotiator.encodings(['gzip', 'br'])).toEqual(['gzip', 'br'])
    })

    it('should handle wildcard encoding', () => {
      const negotiator = new Negotiator(createRequest({ 'accept-encoding': '*' }))
      expect(negotiator.encodings(['gzip', 'deflate'])).toEqual(['gzip', 'deflate'])
    })

    it('should exclude q=0 encodings', () => {
      const negotiator = new Negotiator(createRequest({ 'accept-encoding': 'gzip, identity;q=0' }))
      expect(negotiator.encodings()).toEqual(['gzip'])
    })

    it('should handle empty Accept-Encoding header', () => {
      const negotiator = new Negotiator(createRequest({ 'accept-encoding': '' }))
      // Empty encoding string still allows identity
      expect(negotiator.encodings()).toEqual(['identity'])
    })
  })

  describe('language negotiation edge cases', () => {
    it('should handle complex language tags', () => {
      const negotiator = new Negotiator(createRequest({ 'accept-language': 'zh-Hans-CN, en-US;q=0.9' }))
      expect(negotiator.languages()).toEqual(['zh-Hans-CN', 'en-US'])
    })

    it('should handle empty language header', () => {
      const negotiator = new Negotiator(createRequest({ 'accept-language': '' }))
      expect(negotiator.languages()).toEqual([])
    })
  })
})
