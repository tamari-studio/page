// The waitlist endpoint for the Tamari landing page (a Cloudflare Worker with one D1 database).
//
//   POST /join     Adds an email to the waitlist. Takes JSON (the page's script) or a plain form post
//                  (the page without JavaScript). Fields: email, ref, plan, and `nickname2`, a honeypot
//                  that people never see and bots fill in (a name browsers don't autofill).
//   GET  /export   The whole list as CSV, for Lennert. Needs `Authorization: Bearer <EXPORT_TOKEN>`.
//
// Only the page origins in PAGES may post (CORS and an Origin check). An address that is already on
// the list gets the same answer as a new one, so the form can't be used to test who signed up. The
// rate limit counts requests per visitor IP in Cloudflare's rate limiter; no IP address is stored.

const MAX_EMAIL = 254
const EMAIL = /^[^\s@<>()[\]\\,;:"]+@[^\s@<>()[\]\\,;:"]+\.[a-z]{2,}$/i

export default {
  async fetch(request, env) {
    const url = new URL(request.url)
    const pages = JSON.parse(env.PAGES) // { origin: page URL }, see wrangler.toml
    const origin = request.headers.get('Origin') || ''
    const allowed = Object.hasOwn(pages, origin)
    const cors = allowed ? { 'Access-Control-Allow-Origin': origin, Vary: 'Origin' } : { Vary: 'Origin' }

    if (url.pathname === '/join') {
      if (request.method === 'OPTIONS') {
        if (!allowed) return new Response(null, { status: 403, headers: cors })
        return new Response(null, {
          status: 204,
          headers: { ...cors, 'Access-Control-Allow-Methods': 'POST', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '86400' },
        })
      }
      if (request.method !== 'POST') return new Response('Method not allowed', { status: 405, headers: { Allow: 'POST' } })
      return join(request, env, { pages, origin, allowed, cors })
    }

    if (url.pathname === '/export' && request.method === 'GET') return exportCsv(request, env)

    return new Response('Not found', { status: 404 })
  },
}

async function join(request, env, { pages, origin, allowed, cors }) {
  const type = request.headers.get('Content-Type') || ''
  const isForm = type.startsWith('application/x-www-form-urlencoded') || type.startsWith('multipart/form-data')

  // A plain form post goes back to the page: #joined or #not-joined shows the matching line there.
  const reply = (ok, status, error) => {
    if (isForm && allowed) return Response.redirect(`${pages[origin]}#${ok ? 'joined' : 'not-joined'}`, 303)
    return Response.json(ok ? { ok } : { ok, error }, { status, headers: cors })
  }

  if (!allowed) return Response.json({ ok: false, error: 'origin' }, { status: 403, headers: cors })

  const ip = request.headers.get('CF-Connecting-IP') || 'unknown'
  if (env.JOIN_LIMIT) {
    const { success } = await env.JOIN_LIMIT.limit({ key: ip })
    if (!success) return reply(false, 429, 'rate')
  }

  let fields
  try {
    if (isForm) fields = Object.fromEntries(await request.formData())
    else if (type.startsWith('application/json')) fields = await request.json()
    else return reply(false, 415, 'type')
  } catch {
    return reply(false, 400, 'body')
  }
  if (!fields || typeof fields !== 'object') return reply(false, 400, 'body')

  if (String(fields.nickname2 || '').trim()) return reply(true, 200) // the honeypot: answer as if it worked, store nothing

  const email = String(fields.email || '').trim().toLowerCase()
  if (email.length > MAX_EMAIL || !EMAIL.test(email)) return reply(false, 400, 'email')
  const ref = String(fields.ref || '').toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 40)
  const plan = String(fields.plan || '').replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 80)

  try {
    await env.DB.prepare('INSERT INTO signups (email, ref, plan, page, created_at) VALUES (?, ?, ?, ?, ?) ON CONFLICT (email) DO NOTHING')
      .bind(email, ref, plan, origin, new Date().toISOString())
      .run()
  } catch (error) {
    console.error('waitlist insert failed', error)
    return reply(false, 500, 'store')
  }
  return reply(true, 200)
}

async function exportCsv(request, env) {
  const token = env.EXPORT_TOKEN || ''
  const given = (request.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '')
  if (!token || !(await sameSecret(given, token))) {
    return new Response('Unauthorized', { status: 401, headers: { 'WWW-Authenticate': 'Bearer' } })
  }
  const { results } = await env.DB.prepare('SELECT created_at, email, ref, plan, page FROM signups ORDER BY id').all()
  const columns = ['created_at', 'email', 'ref', 'plan', 'page']
  const lines = [columns.join(','), ...results.map((row) => columns.map((c) => cell(row[c])).join(','))]
  return new Response(lines.join('\r\n') + '\r\n', {
    headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="tamari-waitlist.csv"', 'Cache-Control': 'no-store' },
  })
}

// One CSV cell. A leading = + - @ is defused so a spreadsheet does not run it as a formula.
function cell(value) {
  let text = String(value ?? '')
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

// Compares two secrets in constant time by comparing their SHA-256 digests.
async function sameSecret(a, b) {
  const enc = new TextEncoder()
  const [x, y] = await Promise.all([a, b].map((s) => crypto.subtle.digest('SHA-256', enc.encode(s))))
  return crypto.subtle.timingSafeEqual(x, y)
}
