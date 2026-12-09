import { describe, expect, it } from 'vitest'
import {
  AUTH_ERROR_COPY,
  mapAuthError,
  mapResetRequestError,
  mapUpdatePasswordError,
  mapUpgradeError,
  mapVerifyRecoveryError,
} from '../../app/utils/auth-errors'

function authErr(message: string, status: number, code?: string) {
  return Object.assign(new Error(message), { name: 'AuthApiError', status, code })
}
function retryableErr(message: string, status: number) {
  return Object.assign(new Error(message), { name: 'AuthRetryableFetchError', status })
}
function firebaseErr(code: string, message = code) {
  return Object.assign(new Error(message), { name: 'FirebaseError', code })
}

describe('mapAuthError', () => {
  it('maps wrong email or password to invalid_credentials (same for unknown emails, AC3)', () => {
    expect(mapAuthError(firebaseErr('auth/invalid-credential'))).toBe('invalid_credentials')
    expect(mapAuthError(firebaseErr('auth/user-not-found'))).toBe('invalid_credentials')
    expect(mapAuthError(firebaseErr('auth/wrong-password'))).toBe('invalid_credentials')
    expect(mapAuthError(firebaseErr('auth/invalid-email'))).toBe('invalid_credentials')
    expect(mapAuthError(firebaseErr('auth/invalid-login-credentials'))).toBe('invalid_credentials')
    expect(mapAuthError(authErr('Invalid login credentials', 400, 'invalid_credentials'))).toBe('invalid_credentials')
    expect(mapAuthError(authErr('Invalid login credentials', 400, undefined))).toBe('invalid_credentials')
  })

  it('maps no connection to network (AC6)', () => {
    expect(mapAuthError(firebaseErr('auth/network-request-failed'))).toBe('network')
    expect(mapAuthError(retryableErr('Failed to fetch', 0))).toBe('network')
    expect(mapAuthError(new TypeError('Failed to fetch'))).toBe('network')
    expect(mapAuthError({ status: 0 })).toBe('network')
  })

  it('maps 429, auth/too-many-requests and over_*_rate_limit to rate_limited', () => {
    expect(mapAuthError(firebaseErr('auth/too-many-requests'))).toBe('rate_limited')
    expect(mapAuthError(authErr('Too many requests', 429, 'over_request_rate_limit'))).toBe('rate_limited')
    expect(mapAuthError({ status: 400, code: 'over_email_send_rate_limit' })).toBe('rate_limited')
  })

  it('maps anything else to unknown', () => {
    expect(mapAuthError(firebaseErr('auth/operation-not-allowed'))).toBe('unknown')
    expect(mapAuthError(authErr('Email logins are disabled', 422, 'email_provider_disabled'))).toBe('unknown')
    expect(mapAuthError(authErr('boom', 500, 'unexpected_failure'))).toBe('unknown')
    expect(mapAuthError(null)).toBe('unknown')
    expect(mapAuthError('nope')).toBe('unknown')
  })
})

describe('mapResetRequestError', () => {
  it('distinguishes network, rate-limit and unknown', () => {
    expect(mapResetRequestError(firebaseErr('auth/network-request-failed'))).toBe('network')
    expect(mapResetRequestError(firebaseErr('auth/too-many-requests'))).toBe('rate_limited')
    expect(mapResetRequestError(retryableErr('Failed to fetch', 0))).toBe('network')
    expect(mapResetRequestError(authErr('wait', 429, 'over_email_send_rate_limit'))).toBe('rate_limited')
    expect(mapResetRequestError(authErr('boom', 500, 'unexpected_failure'))).toBe('unknown')
  })
})

describe('mapUpdatePasswordError', () => {
  it('maps weak/same password and 422 to weak_password', () => {
    expect(mapUpdatePasswordError(firebaseErr('auth/weak-password'))).toBe('weak_password')
    expect(mapUpdatePasswordError(authErr('weak', 422, 'weak_password'))).toBe('weak_password')
    expect(mapUpdatePasswordError(authErr('same', 422, 'same_password'))).toBe('weak_password')
    expect(mapUpdatePasswordError(new TypeError('Failed to fetch'))).toBe('network')
    expect(mapUpdatePasswordError(authErr('boom', 500, 'unexpected_failure'))).toBe('unknown')
  })
})

describe('mapVerifyRecoveryError', () => {
  it('shows expired for expired, used or invalid links, network for no connection', () => {
    expect(mapVerifyRecoveryError(firebaseErr('auth/expired-action-code'))).toBe('expired')
    expect(mapVerifyRecoveryError(firebaseErr('auth/invalid-action-code'))).toBe('expired')
    expect(mapVerifyRecoveryError(authErr('Token has expired or is invalid', 403, 'otp_expired'))).toBe('expired')
    expect(mapVerifyRecoveryError(authErr('bad', 400, 'validation_failed'))).toBe('expired')
    expect(mapVerifyRecoveryError(retryableErr('Failed to fetch', 0))).toBe('network')
  })
})

function fetchErr(opts: { statusCode?: number, status?: number, data?: unknown, message?: string }) {
  return Object.assign(new Error(opts.message ?? '[POST] "/api/account/upgrade": 500 Internal Server Error'), {
    name: 'FetchError',
    ...opts,
  })
}

describe('mapUpgradeError', () => {
  it('maps network and 502/503/504 gateway errors to network copy', () => {
    expect(mapUpgradeError(new TypeError('Failed to fetch'))).toBe(AUTH_ERROR_COPY.network)
    expect(mapUpgradeError(firebaseErr('auth/network-request-failed', 'Firebase: Error (auth/network-request-failed).'))).toBe(AUTH_ERROR_COPY.network)
    expect(mapUpgradeError(retryableErr('Failed to fetch', 0))).toBe(AUTH_ERROR_COPY.network)
    expect(mapUpgradeError(fetchErr({ statusCode: undefined }))).toBe(AUTH_ERROR_COPY.network)
    expect(mapUpgradeError({ status: 0 })).toBe(AUTH_ERROR_COPY.network)
    expect(mapUpgradeError(fetchErr({ statusCode: 502 }))).toBe(AUTH_ERROR_COPY.network)
    expect(mapUpgradeError(fetchErr({ status: 503 }))).toBe(AUTH_ERROR_COPY.network)
    expect(mapUpgradeError(fetchErr({ statusCode: 504 }))).toBe(AUTH_ERROR_COPY.network)
  })

  it('maps rate limit errors to rate_limited copy', () => {
    expect(mapUpgradeError(firebaseErr('auth/too-many-requests', 'Firebase: Error (auth/too-many-requests).'))).toBe(AUTH_ERROR_COPY.rate_limited)
    expect(mapUpgradeError(fetchErr({ statusCode: 429 }))).toBe(AUTH_ERROR_COPY.rate_limited)
    expect(mapUpgradeError({ status: 429 })).toBe(AUTH_ERROR_COPY.rate_limited)
    expect(mapUpgradeError({ code: 'over_request_rate_limit' })).toBe(AUTH_ERROR_COPY.rate_limited)
  })

  it('maps expired/invalid token and INVALID_REFRESH_TOKEN to session_expired copy', () => {
    expect(mapUpgradeError(firebaseErr('auth/user-token-expired', 'Firebase: Error (auth/user-token-expired).'))).toBe(AUTH_ERROR_COPY.session_expired)
    expect(mapUpgradeError(firebaseErr('auth/invalid-user-token', 'Firebase: Error (auth/invalid-user-token).'))).toBe(AUTH_ERROR_COPY.session_expired)
    expect(mapUpgradeError(firebaseErr('auth/invalid-refresh-token', 'Firebase: Error (auth/invalid-refresh-token).'))).toBe(AUTH_ERROR_COPY.session_expired)
    expect(mapUpgradeError({ code: 'INVALID_REFRESH_TOKEN', message: 'INVALID_REFRESH_TOKEN' })).toBe(AUTH_ERROR_COPY.session_expired)
    expect(mapUpgradeError(firebaseErr('auth/internal-error', 'Token refresh failed: INVALID_REFRESH_TOKEN'))).toBe(AUTH_ERROR_COPY.session_expired)
  })

  it('maps specific registration/login Firebase auth codes to clear copy', () => {
    expect(mapUpgradeError(firebaseErr('auth/email-already-in-use', 'Firebase: Error (auth/email-already-in-use).'))).toBe(
      'An account with this email already exists. Sign in below to continue.',
    )
    expect(mapUpgradeError(firebaseErr('auth/weak-password', 'Firebase: Password should be at least 6 characters (auth/weak-password).'))).toBe(
      'Password is too weak. Use at least 6 characters.',
    )
    expect(mapUpgradeError(firebaseErr('auth/invalid-email', 'Firebase: Error (auth/invalid-email).'))).toBe(
      'Please enter a valid email address.',
    )
  })

  it('maps Firebase invalid-credential codes to invalid_credentials copy', () => {
    expect(mapUpgradeError(firebaseErr('auth/invalid-credential'))).toBe(AUTH_ERROR_COPY.invalid_credentials)
    expect(mapUpgradeError(firebaseErr('auth/user-not-found'))).toBe(AUTH_ERROR_COPY.invalid_credentials)
    expect(mapUpgradeError(firebaseErr('auth/wrong-password'))).toBe(AUTH_ERROR_COPY.invalid_credentials)
    expect(mapUpgradeError(firebaseErr('auth/invalid-login-credentials'))).toBe(AUTH_ERROR_COPY.invalid_credentials)
  })

  it('maps unknown auth/* codes to unknown copy without leaking raw Firebase text', () => {
    const out1 = mapUpgradeError(firebaseErr('auth/operation-not-allowed', 'Firebase: Error (auth/operation-not-allowed).'))
    expect(out1).toBe(AUTH_ERROR_COPY.unknown)
    expect(out1).not.toContain('Firebase')
    expect(out1).not.toContain('auth/')

    const out2 = mapUpgradeError(firebaseErr('auth/internal-error', 'Firebase: Internal error (auth/internal-error).'))
    expect(out2).toBe(AUTH_ERROR_COPY.unknown)
    expect(out2).not.toContain('Firebase')
    expect(out2).not.toContain('auth/')
  })

  it('extracts nested data.data.message, data.data.fields, and safe top-level data.message from Nitro FetchError envelopes', () => {
    expect(
      mapUpgradeError(
        fetchErr({
          statusCode: 403,
          data: {
            error: true,
            statusCode: 403,
            statusMessage: 'Invalid or expired invite code.',
            message: 'Invalid or expired invite code.',
            data: { code: 'forbidden', message: 'Invalid or expired invite code.' },
          },
        }),
      ),
    ).toBe('Invalid or expired invite code.')

    expect(
      mapUpgradeError(
        fetchErr({
          statusCode: 400,
          data: {
            error: true,
            statusCode: 400,
            statusMessage: 'Bad Request',
            message: 'Bad Request',
            data: {
              code: 'validation_failed',
              fields: { empty: '   ', farmName: 'Farm name is required' },
            },
          },
        }),
      ),
    ).toBe('Farm name is required')

    expect(
      mapUpgradeError(
        fetchErr({
          statusCode: 400,
          data: { message: 'Top-level server message.' },
        }),
      ),
    ).toBe('Top-level server message.')

    expect(
      mapUpgradeError(
        fetchErr({
          statusCode: 400,
          data: {
            error: true,
            statusCode: 400,
            statusMessage: 'Bad Request',
            message: 'Bad Request',
            data: { code: 'validation_failed' },
          },
        }),
      ),
    ).toBe('Upgrade failed. Please try again.')
  })

  it('falls back safely on 5xx Nitro envelopes or unshaped errors without leaking raw error.message', () => {
    const out500 = mapUpgradeError(
      fetchErr({
        statusCode: 500,
        message: '[POST] "/api/account/upgrade": 500 Internal Server Error',
        data: {
          error: true,
          statusCode: 500,
          statusMessage: 'Internal Server Error',
          message: 'Internal Server Error',
          data: { code: 'internal' },
        },
      }),
    )
    expect(out500).toBe('Upgrade failed. Please try again.')
    expect(out500).not.toContain('[POST]')
    expect(out500).not.toContain('/api/')

    const out500WithNestedMsg = mapUpgradeError(
      fetchErr({
        statusCode: 500,
        data: {
          error: true,
          statusCode: 500,
          message: 'Raw DB error',
          data: { message: 'SQLITE_ERROR: table missing' },
        },
      }),
    )
    expect(out500WithNestedMsg).toBe('Upgrade failed. Please try again.')

    expect(mapUpgradeError(new Error('raw internal error'), 'Could not resend verification email.')).toBe(
      'Could not resend verification email.',
    )
    expect(mapUpgradeError(null, 'Custom fallback.')).toBe('Custom fallback.')
    expect(mapUpgradeError('unexpected string')).toBe('Upgrade failed. Please try again.')
  })
})
