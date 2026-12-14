import { createHmac, timingSafeEqual } from 'node:crypto'
export default async function file(req, res) {
  const path = String(req.query.path || '')
  const [folder, until, token, ...rest] = path.split('/')
  const key = process.env.BUNDLE_SIGNING_SECRET
  if (
    !key ||
    !['GET', 'HEAD'].includes(req.method) ||
    !/^[a-f0-9-]{36}$/.test(folder) ||
    !/^\d{13}$/.test(until) ||
    Date.now() > Number(until) ||
    !/^[a-f0-9]{64}$/.test(token) ||
    !rest.length ||
    rest.some((p) => !p || p.startsWith('.') || /[^a-zA-Z0-9_@+. -]/.test(p))
  )
    return res.status(403).end()
  const expected = createHmac('sha256', key)
    .update(folder + '/' + until)
    .digest()
  if (!timingSafeEqual(expected, Buffer.from(token, 'hex'))) return res.status(403).end()
  const secret = process.env.SUPABASE_SECRET_KEY
  const result = await fetch(
    process.env.SUPABASE_URL +
      '/storage/v1/object/authenticated/bundles/' +
      folder +
      '/' +
      rest.map(encodeURIComponent).join('/'),
    {
      headers: {
        apikey: secret,
        ...(secret.startsWith('eyJ') ? { Authorization: 'Bearer ' + secret } : {}),
      },
    },
  )
  if (!result.ok) return res.status(404).end()
  res.setHeader('content-type', result.headers.get('content-type') || 'application/octet-stream')
  res.setHeader('cache-control', 'private, max-age=300')
  res.setHeader('x-content-type-options', 'nosniff')
  res.setHeader('referrer-policy', 'no-referrer')
  if (req.method !== 'HEAD') for await (const chunk of result.body) res.write(chunk)
  res.end()
}
