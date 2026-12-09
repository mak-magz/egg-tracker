import { getRequestHeader, readBody, setCookie } from 'h3'
import { z } from 'zod'
import { recordAdminAuditLog } from '../../repositories/admin-audit'
import { getFirebaseAdminAuth } from '../../utils/auth'
import { isProductionEnv } from '../../utils/env'
import { apiError, zodFields } from '../../utils/errors'
import { defineAdminLoginHandler } from '../../utils/handlers'
import { assertRateLimit, getRateLimitClientKey } from '../../utils/rate-limit'

const adminLoginBodySchema = z.object({
  idToken: z.string().trim().min(1).max(8192).optional(),
  email: z.string().trim().email().max(320).optional(),
  password: z.string().min(1).max(1024).optional(),
})

export default defineAdminLoginHandler(async (event) => {
  assertRateLimit(getRateLimitClientKey(event, 'admin-login'), 10, 15 * 60 * 1000)

  const rawBody = (event as { _body?: Record<string, unknown> })._body ?? (await readBody(event).catch(() => ({})) || {})
  const parsed = adminLoginBodySchema.safeParse(rawBody)
  if (!parsed.success) {
    throw apiError(400, 'validation_failed', zodFields(parsed.error, rawBody))
  }

  const authHeader = getRequestHeader(event, 'authorization')
  const bearerToken = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : null
  const idToken = parsed.data.idToken ?? bearerToken
  const email = parsed.data.email ? parsed.data.email.trim().toLowerCase() : ''
  const password = parsed.data.password

  const adminEmailsRaw = process.env.ADMIN_EMAILS?.trim() || ''
  const adminEmails = adminEmailsRaw
    .split(',')
    .map(e => e.trim().toLowerCase())
    .filter(Boolean)

  const adminAuth = getFirebaseAdminAuth(event)
  let verifiedEmail: string
  let verifiedUid: string
  let emailVerified: boolean
  let tokenForCookie: string | null | undefined = idToken

  if (idToken) {
    try {
      const decoded = await adminAuth.verifyIdToken(idToken, true)
      verifiedEmail = (decoded.email || '').toLowerCase()
      verifiedUid = decoded.uid
      emailVerified = decoded.email_verified === true
    }
    catch (err) {
      const code = (err as { code?: string })?.code ?? 'unknown'
      console.error('[admin:login] Token verification failed:', code)
      throw apiError(401, 'unauthenticated')
    }
  }
  else if (email && password) {
    const apiKey = process.env.NUXT_PUBLIC_FIREBASE_API_KEY || (isProductionEnv() ? '' : 'fake-api-key')
    if (!apiKey) {
      console.error('[admin:login] Missing NUXT_PUBLIC_FIREBASE_API_KEY')
      throw apiError(500, 'internal')
    }
    const endpoint = process.env.FIREBASE_AUTH_EMULATOR_HOST
      ? `http://${process.env.FIREBASE_AUTH_EMULATOR_HOST}/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${apiKey}`
      : `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${apiKey}`

    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, returnSecureToken: true }),
      })

      if (!res.ok) {
        throw apiError(401, 'unauthenticated')
      }

      const data = await res.json() as { idToken?: string, localId?: string, email?: string }
      if (!data.idToken) {
        throw apiError(401, 'unauthenticated')
      }
      tokenForCookie = data.idToken
      const decoded = await adminAuth.verifyIdToken(data.idToken, true)
      verifiedEmail = (decoded.email || data.email || email).toLowerCase()
      verifiedUid = decoded.uid || data.localId || ''
      emailVerified = decoded.email_verified === true
    }
    catch (e) {
      if ((e as { statusCode?: number }).statusCode === 401) throw e
      throw apiError(401, 'unauthenticated')
    }
  }
  else {
    throw apiError(400, 'validation_failed')
  }

  // Uniform 401 unauthenticated for unverified email or non-admin email (prevents email enumeration)
  if (!emailVerified || !verifiedEmail || !adminEmails.includes(verifiedEmail)) {
    console.warn(`[admin:login] Access denied (configured allowlist count: ${adminEmails.length})`)
    throw apiError(401, 'unauthenticated')
  }

  // Mint and set 5-day session cookie; fail explicitly if session creation fails
  if (tokenForCookie) {
    try {
      const expiresIn = 5 * 24 * 60 * 60 * 1000 // 5 days
      const sessionCookie = await adminAuth.createSessionCookie(tokenForCookie, { expiresIn })
      setCookie(event, '__session', sessionCookie, {
        maxAge: 5 * 24 * 60 * 60,
        httpOnly: true,
        secure: isProductionEnv(),
        path: '/',
        sameSite: 'lax',
      })
    }
    catch (err) {
      const code = (err as { code?: string })?.code ?? 'unknown'
      console.error('[admin:login] Session cookie creation failed:', code)
      throw apiError(500, 'internal')
    }
  }

  await recordAdminAuditLog({
    operatorEmail: verifiedEmail,
    actionType: 'operator_login',
    targetId: verifiedUid || 'operator',
    summary: 'Operator signed in via admin portal',
  })

  return {
    ok: true,
    email: verifiedEmail,
    role: 'operator',
  }
})
