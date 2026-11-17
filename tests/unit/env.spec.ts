import { afterEach, describe, expect, it } from 'vitest'
import { getNodeEnv, isProductionEnv, isServerlessEnv } from '../../server/utils/env'

const TRACKED_KEYS = [
  'NODE_ENV',
  'VERCEL',
  'AWS_LAMBDA_FUNCTION_NAME',
  'NETLIFY',
] as const

type TrackedKey = (typeof TRACKED_KEYS)[number]

const originalEnv: Record<TrackedKey, string | undefined> = {
  NODE_ENV: process.env.NODE_ENV,
  VERCEL: process.env.VERCEL,
  AWS_LAMBDA_FUNCTION_NAME: process.env.AWS_LAMBDA_FUNCTION_NAME,
  NETLIFY: process.env.NETLIFY,
}

function clearTrackedEnv() {
  for (const key of TRACKED_KEYS) {
    Reflect.deleteProperty(process.env, key)
  }
}

afterEach(() => {
  for (const key of TRACKED_KEYS) {
    const original = originalEnv[key]
    if (original === undefined) {
      Reflect.deleteProperty(process.env, key)
    }
    else {
      process.env[key] = original
    }
  }
})

describe('getNodeEnv', () => {
  it('defaults to development when NODE_ENV is unset or blank', () => {
    clearTrackedEnv()
    expect(getNodeEnv()).toBe('development')

    process.env.NODE_ENV = ''
    expect(getNodeEnv()).toBe('development')

    process.env.NODE_ENV = '   '
    expect(getNodeEnv()).toBe('development')
  })

  it('returns trimmed NODE_ENV for explicit values', () => {
    clearTrackedEnv()

    process.env.NODE_ENV = 'development'
    expect(getNodeEnv()).toBe('development')

    process.env.NODE_ENV = 'production'
    expect(getNodeEnv()).toBe('production')

    process.env.NODE_ENV = 'test'
    expect(getNodeEnv()).toBe('test')

    process.env.NODE_ENV = ' production '
    expect(getNodeEnv()).toBe('production')
  })
})

describe('isProductionEnv', () => {
  it('returns false when NODE_ENV is unset, development, or test without VERCEL', () => {
    clearTrackedEnv()
    expect(isProductionEnv()).toBe(false)

    process.env.NODE_ENV = 'development'
    expect(isProductionEnv()).toBe(false)

    process.env.NODE_ENV = 'test'
    expect(isProductionEnv()).toBe(false)
  })

  it('returns true when NODE_ENV is production', () => {
    clearTrackedEnv()
    process.env.NODE_ENV = 'production'
    expect(isProductionEnv()).toBe(true)
  })

  it('returns true when VERCEL is set regardless of NODE_ENV', () => {
    clearTrackedEnv()
    process.env.VERCEL = '1'
    expect(isProductionEnv()).toBe(true)

    process.env.NODE_ENV = 'development'
    expect(isProductionEnv()).toBe(true)

    process.env.NODE_ENV = 'test'
    expect(isProductionEnv()).toBe(true)
  })
})

describe('isServerlessEnv', () => {
  it('returns false when no serverless platform env vars are set', () => {
    clearTrackedEnv()
    expect(isServerlessEnv()).toBe(false)

    process.env.NODE_ENV = 'production'
    expect(isServerlessEnv()).toBe(false)
  })

  it('returns true when VERCEL is set', () => {
    clearTrackedEnv()
    process.env.VERCEL = '1'
    expect(isServerlessEnv()).toBe(true)
  })

  it('returns true when AWS_LAMBDA_FUNCTION_NAME is set', () => {
    clearTrackedEnv()
    process.env.AWS_LAMBDA_FUNCTION_NAME = 'tamago-api-handler'
    expect(isServerlessEnv()).toBe(true)
  })

  it('returns true when NETLIFY is set', () => {
    clearTrackedEnv()
    process.env.NETLIFY = 'true'
    expect(isServerlessEnv()).toBe(true)
  })
})
