/**
 * Runtime environment helpers for server routes, database setup, and CLI scripts.
 */

/**
 * Returns the trimmed `NODE_ENV` value, defaulting to `'development'` when unset or blank.
 */
export function getNodeEnv(): string {
  return process.env.NODE_ENV?.trim() || 'development'
}

/**
 * Returns `true` when running with `NODE_ENV === 'production'` or on Vercel (`VERCEL` is set).
 */
export function isProductionEnv(): boolean {
  return getNodeEnv() === 'production' || Boolean(process.env.VERCEL)
}

/**
 * Returns `true` when running in a serverless environment (Vercel, AWS Lambda, or Netlify).
 */
export function isServerlessEnv(): boolean {
  return Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME || process.env.NETLIFY)
}
