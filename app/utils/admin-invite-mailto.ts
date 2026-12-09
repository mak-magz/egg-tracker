function formatExpiryDate(iso: string | null): string {
  if (!iso) return 'Never'
  return new Date(iso).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

export function buildInviteMailtoHref(item: {
  code: string
  email: string | null
  expiresAt: string | null
}): string {
  const origin = typeof window !== 'undefined' ? window.location.origin : ''
  const appUrl = origin ? `${origin}/welcome` : ''
  const subject = 'Your Tamago Egg Farm Cloud Invite Code'
  const lines = [
    'Hello,',
    '',
    'Here is your invite code to activate your Tamago cloud farm account:',
    `Invite Code: ${item.code}`,
    ...(appUrl ? ['', `Get started here: ${appUrl}`] : []),
    ...(item.expiresAt ? [`Expires: ${formatExpiryDate(item.expiresAt)}`] : []),
  ]
  const recipient = item.email ? encodeURIComponent(item.email) : ''
  return `mailto:${recipient}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(lines.join('\n'))}`
}
