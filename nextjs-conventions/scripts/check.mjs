#!/usr/bin/env node
// Checks a Next.js App Router project against the nextjs-conventions skill.
// Usage: node check.mjs [projectRoot]   (no dependencies; exits 1 on errors)
import fs from 'node:fs'
import path from 'node:path'

const root = path.resolve(process.argv[2] ?? '.')
const appDir = ['app', 'src/app'].map((d) => path.join(root, d)).find((d) => fs.existsSync(d))
const results = []
const add = (level, file, msg) => results.push({ level, file: file ? path.relative(root, file) : '', msg })

if (!appDir) {
  console.error(`No app/ or src/app/ directory under ${root}. Is this a Next.js App Router project?`)
  process.exit(2)
}

const SKIP = new Set(['node_modules', '.next', '.git', 'dist', 'build', 'out'])
function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP.has(e.name)) continue
    const p = path.join(dir, e.name)
    if (e.isDirectory()) walk(p, out)
    else if (/\.(tsx?|jsx?|mjs)$/.test(e.name)) out.push(p)
  }
  return out
}
const read = (f) => fs.readFileSync(f, 'utf8')
const firstStatement = (src) =>
  src.replace(/^(\s|\/\/[^\n]*\n|\/\*[\s\S]*?\*\/)*/, '').split('\n')[0].trim()
const isDirective = (src, d) => new RegExp(`^['"]${d}['"];?$`).test(firstStatement(src))

const srcRoot = path.dirname(appDir)
const appFiles = walk(appDir)
const allFiles = walk(srcRoot).filter((f) => !f.startsWith(path.join(root, 'node_modules')))

// 1. App-wide files
for (const name of ['global-error', 'not-found']) {
  if (!['tsx', 'jsx', 'js'].some((x) => fs.existsSync(path.join(appDir, `${name}.${x}`))))
    add('warn', null, `Missing app/${name}.tsx`)
}
for (const name of ['sitemap', 'robots']) {
  if (!['ts', 'js', 'xml', 'txt'].some((x) => fs.existsSync(path.join(appDir, `${name}.${x}`))))
    add('info', null, `No app/${name}.ts (fine for private apps)`)
}
for (const base of new Set([root, srcRoot])) {
  for (const x of ['ts', 'js']) {
    const mw = path.join(base, `middleware.${x}`)
    if (fs.existsSync(mw)) add('warn', mw, 'middleware is deprecated: rename to proxy.ts and export `proxy`')
  }
}

// 2. Per-file checks
for (const f of appFiles) {
  const src = read(f)
  const base = path.basename(f)
  const rel = path.relative(appDir, f)

  if (/^(page|layout)\.(tsx|jsx|js)$/.test(base) && isDirective(src, 'use client'))
    add('warn', f, `'use client' on ${base}: move client code into a leaf component`)

  if (/^(error|global-error)\.(tsx|jsx|js)$/.test(base) && !isDirective(src, 'use client'))
    add('error', f, `${base} must start with 'use client'`)

  const looksLikeAction = /(^|\/)actions?\.(ts|js)$/.test(rel) || /\bexport\s+async\s+function\s+\w+Action\b/.test(src)
  if (looksLikeAction && /^(actions?)\.(ts|js)$/.test(base) && !isDirective(src, 'use server'))
    add('error', f, `${base} should have 'use server' on its first line`)

  if (isDirective(src, 'use server')) {
    if (!/\b(auth|getSession|getCurrentUser|currentUser|requireUser|verifySession|session)\s*\(/.test(src))
      add('warn', f, 'server action file with no visible auth/session check')
    if (!/\.(safeParse|parse)\s*\(/.test(src))
      add('warn', f, 'server action file with no schema validation (safeParse/parse)')
  }

  if (/^data\.(ts|js)$/.test(base) && !/import\s+['"]server-only['"]/.test(src))
    add('warn', f, "data.ts should start with import 'server-only'")

  if (/\bfetch\(\s*[`'"]\/api\//.test(src) && !isDirective(src, 'use client'))
    add('warn', f, 'Server code fetching its own /api route: call the data function directly')
}

// 3. Whole-source checks
for (const f of allFiles) {
  const src = read(f)
  if (/<img[\s>]/.test(src) && /\.(tsx|jsx)$/.test(f)) add('warn', f, '<img> tag: use next/image')
  if (/<Image[^>]*\spriority\b/.test(src)) add('warn', f, '`priority` is deprecated: use `preload` or loading="eager"')
  if (/\brevalidateTag\(\s*[^,()]+\)/.test(src)) add('warn', f, "revalidateTag needs a profile: revalidateTag(tag, 'max'), or updateTag in actions")
  if (/\bparams\.\w+/.test(src) && /\bparams\b[^\n]*:\s*\{/.test(src) && !/await\s+(props\.)?params|use\((props\.)?params\)/.test(src))
    add('warn', f, 'params looks synchronous: await params (or use(params))')
  if (/NEXT_PUBLIC_\w*(SECRET|PRIVATE|PASSWORD|TOKEN|SERVICE_ROLE)\w*/.test(src))
    add('error', f, 'NEXT_PUBLIC_ variable looks like a secret: it ships to the browser')
}

// 3b. Env access, client data fetching, naming
for (const f of allFiles) {
  const src = read(f)
  const rel = path.relative(srcRoot, f)
  if (/\bprocess\.env\.\w+/.test(src) && !/^lib\/env(\.|\/)/.test(rel) && !/(next|tailwind|postcss|eslint|drizzle|prisma|playwright|vitest)\.config\./.test(rel) && !/^(instrumentation|proxy)\./.test(rel))
    add('warn', f, 'process.env read directly: import the typed env from lib/env.ts')
  if (isDirective(src, 'use client') && /useEffect\s*\(/.test(src) && /\bfetch\s*\(|axios\./.test(src))
    add('warn', f, 'data fetched in useEffect: load it in a Server Component or from searchParams')
  const base = path.basename(f)
  if (/^[A-Z]/.test(base) && /\.(tsx|jsx|ts|js)$/.test(base) && !/\.d\.ts$/.test(base))
    add('info', f, 'file name is not kebab-case')
}

// 3c. Hygiene and database naming
for (const f of allFiles) {
  const src = read(f)
  const base = path.basename(f)
  if (/^index\.(ts|tsx|js)$/.test(base)) {
    const lines = src.split('\n').filter((l) => l.trim() && !/^\s*\/\//.test(l))
    if (lines.length && lines.every((l) => /^\s*export\s+(\*|\{[^}]*\})\s+from\s+/.test(l)))
      add('warn', f, 'barrel file (only re-exports): import from the source files instead')
  }
  if (/\.(ts|tsx)$/.test(base) && /:\s*any\b|<any>|\bas\s+any\b/.test(src)) add('warn', f, 'uses `any`: type it or parse with zod')
  if (/\b(timestamp|datetime|DateTime|timestamptz)\b/.test(src)) {
    const bad = [...src.matchAll(/\b([a-z][A-Za-z0-9]*At|[a-z][a-z0-9_]*_at)\b(?!Utc|_utc)/g)]
      .map((m) => m[1]).filter((n, i, a) => a.indexOf(n) === i && !/Utc$|_utc$/.test(n))
    if (bad.length) add('warn', f, `timestamp names without a UTC suffix: ${bad.slice(0, 5).join(', ')} (use e.g. createdAtUtc)`)
  }
  if (isDirective(src, 'use server') && /\.(delete|deleteMany)\s*\(|\bDELETE\s+FROM\b/i.test(src))
    add('info', f, 'hard delete in an action: prefer setting deletedAtUtc')
}

// 3d. Non-trivial routes need WORKING.md
for (const f of appFiles) {
  if (!/^page\.(tsx|jsx|js)$/.test(path.basename(f))) continue
  const dir = path.dirname(f)
  const names = fs.readdirSync(dir)
  if (names.some((n) => /^(action|data)\.(ts|js)$/.test(n)) && !names.includes('WORKING.md'))
    add('info', dir, 'route with actions or data access has no WORKING.md')
}

// 3e. env.example mirrors lib/env.ts, structured logs, security headers
const envTs = ['lib/env.ts', 'src/lib/env.ts'].map((p) => path.join(root, p)).find((p) => fs.existsSync(p))
const envEx = path.join(root, '.env.example')
if (envTs) {
  const keysTs = new Set([...read(envTs).matchAll(/\b([A-Z][A-Z0-9_]{2,})\s*:/g)].map((m) => m[1]))
  if (!fs.existsSync(envEx)) add('warn', null, '.env.example is missing (it should list every key in lib/env.ts)')
  else {
    const keysEx = new Set([...read(envEx).matchAll(/^\s*([A-Z][A-Z0-9_]*)\s*=/gm)].map((m) => m[1]))
    const missing = [...keysTs].filter((k) => !keysEx.has(k))
    const extra = [...keysEx].filter((k) => !keysTs.has(k))
    if (missing.length) add('warn', envEx, `missing keys from lib/env.ts: ${missing.join(', ')}`)
    if (extra.length) add('warn', envEx, `keys not in lib/env.ts: ${extra.join(', ')}`)
  }
}
for (const f of appFiles) {
  const src = read(f)
  if (!isDirective(src, 'use client') && /\bconsole\.(log|error|warn)\s*\(/.test(src) && !/(^|\/)(error|global-error)\./.test(f))
    add('warn', f, 'console.* in server code: use lib/logger.ts for structured logs')
}
const nextConfig = ['next.config.ts', 'next.config.mjs', 'next.config.js'].map((p) => path.join(root, p)).find((p) => fs.existsSync(p))
if (nextConfig && !/headers\s*\(/.test(read(nextConfig)) && !['proxy.ts', 'src/proxy.ts'].some((p) => fs.existsSync(path.join(root, p)) && /Content-Security-Policy/i.test(read(path.join(root, p)))))
  add('info', nextConfig, 'no security headers or CSP configured')

// 3f. Theme tokens: no hard-coded colors in components
for (const f of allFiles) {
  if (!/\.(tsx|jsx)$/.test(f)) continue
  const src = read(f)
  const m = src.match(/\b(?:bg|text|border|ring|fill|stroke|from|to|via|outline|shadow|decoration|accent|caret)-\[(?:#|rgb|hsl|oklch)[^\]]*\]|(?:color|background(?:Color)?|borderColor)\s*:\s*['"`](?:#[0-9a-fA-F]{3,8}|rgb|hsl|oklch)/)
  if (m) add('warn', f, `hard-coded color (${m[0].slice(0, 30)}): use a theme token class`)
}

// 3g. External fetches need a timeout
for (const f of allFiles) {
  const src = read(f)
  if (isDirective(src, 'use client')) continue
  if (/\bfetch\(\s*[`'"]https?:/.test(src) && !/AbortSignal\.timeout|signal\s*:/.test(src))
    add('warn', f, 'external fetch without a timeout: add signal: AbortSignal.timeout(ms)')
}

// 4. Feature logic in lib/
for (const dir of ['lib', 'services', 'utils'].map((d) => path.join(srcRoot, d))) {
  if (!fs.existsSync(dir)) continue
  for (const f of walk(dir)) {
    const src = read(f)
    if (isDirective(src, 'use server')) add('warn', f, 'server action outside app/: keep it in the route folder')
    else if (/\b(findMany|findFirst|findUnique|insert|update|delete|select)\s*\(/.test(src) && !/client|db|prisma|drizzle|connection/i.test(path.basename(f)))
      add('info', f, 'query logic in a shared folder: move it into the route that uses it')
  }
}

// 5. Routes with 3+ loose components should use _components/
const SPECIAL = /^(page|layout|loading|error|global-error|not-found|template|default|route|forbidden|unauthorized|opengraph-image|twitter-image|icon|apple-icon|sitemap|robots|manifest)\./
const byDir = {}
for (const f of appFiles) {
  const dir = path.dirname(f), base = path.basename(f)
  if (/\/_[^/]+(\/|$)/.test(path.relative(appDir, dir))) continue
  if (/\.(tsx|jsx)$/.test(base) && !SPECIAL.test(base)) (byDir[dir] ??= []).push(base)
}
for (const [dir, files] of Object.entries(byDir))
  if (files.length > 2) add('info', dir, `${files.length} components next to the page: move them into _components/`)

// 6. Parallel route slots need default
for (const f of appFiles) {
  const dir = path.dirname(f)
  if (path.basename(dir).startsWith('@') && /^page\./.test(path.basename(f))) {
    if (!fs.readdirSync(dir).some((n) => /^default\.(tsx|jsx|js)$/.test(n)))
      add('error', dir, `parallel slot ${path.basename(dir)} has no default.tsx (build fails in 16+)`)
  }
}

// 7. .env files ignored
const gi = fs.existsSync(path.join(root, '.gitignore')) ? read(path.join(root, '.gitignore')) : ''
if (!/^\.env/m.test(gi)) add('warn', null, '.gitignore does not ignore .env files')

// Report
const order = { error: 0, warn: 1, info: 2 }
results.sort((a, b) => order[a.level] - order[b.level] || a.file.localeCompare(b.file))
for (const r of results) console.log(`${r.level.toUpperCase().padEnd(5)} ${r.file ? r.file + ': ' : ''}${r.msg}`)
const n = (l) => results.filter((r) => r.level === l).length
console.log(`\n${n('error')} errors, ${n('warn')} warnings, ${n('info')} notes`)
process.exit(n('error') ? 1 : 0)
