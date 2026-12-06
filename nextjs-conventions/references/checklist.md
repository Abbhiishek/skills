# Next.js production checklist (App Router, 16.x)

Things agents often skip. Start with the short list, then the details by area.

## Short list
- `next/image` for every image: `width`/`height`, or `fill` + `sizes`; `preload` (not the deprecated `priority`) or `loading="eager"` on the LCP image; remote hosts in `images.remotePatterns`, not `domains`. [image](https://nextjs.org/docs/app/api-reference/components/image)
- `next/font` for fonts, `next/link` for internal links, `next/script` for third-party scripts. [fonts](https://nextjs.org/docs/app/getting-started/fonts)
- Security headers and a Content Security Policy are set once, in `next.config.ts` `headers()` (or `proxy.ts` if the CSP needs a nonce). [CSP](https://nextjs.org/docs/app/guides/content-security-policy)
- `proxy.ts`, not `middleware.ts`. Keep it thin; it is not an auth boundary on its own. [proxy](https://nextjs.org/docs/app/api-reference/file-conventions/proxy)
- Secrets never use the `NEXT_PUBLIC_` prefix; `.env*` files stay in `.gitignore`. [env vars](https://nextjs.org/docs/app/guides/environment-variables)
- Parallel route slots (`@slot`) each have a `default.tsx`, or the build fails. [parallel routes](https://nextjs.org/docs/app/api-reference/file-conventions/parallel-routes)

Each line links to the official page. For the installed version, read the bundled copy in `node_modules/next/dist/docs/`.

## Routing and errors
- `loading.tsx` or `<Suspense>` where a segment fetches data. [loading](https://nextjs.org/docs/app/api-reference/file-conventions/loading)
- `error.tsx` per data-fetching segment (Client Component); `app/global-error.tsx` with its own `<html>` and `<body>`. [error handling](https://nextjs.org/docs/app/getting-started/error-handling)
- `notFound()` for missing records; `app/not-found.tsx` for unmatched URLs. [not-found](https://nextjs.org/docs/app/api-reference/file-conventions/not-found)
- Route groups `(name)` to share a layout without changing the URL; private folders `_name` for non-route files. [project structure](https://nextjs.org/docs/app/getting-started/project-structure)

## Data and caching
- Async request APIs: `await params`, `await searchParams`, `await cookies()`, `await headers()`. Type with `PageProps<'/path'>`. [page](https://nextjs.org/docs/app/api-reference/file-conventions/page)
- Do not call your own Route Handlers from Server Components; call the data function directly. [production checklist](https://nextjs.org/docs/app/guides/production-checklist)
- Parallel fetches with `Promise.all`; deduplicate per request with `React.cache`. [fetching data](https://nextjs.org/docs/app/getting-started/fetching-data)
- With Cache Components: `'use cache'` + `cacheLife` + `cacheTag` for shared data; `<Suspense>` around request-time reads; `updateTag` in actions for read-your-writes; `revalidateTag(tag, 'max')` needs a profile. [caching](https://nextjs.org/docs/app/getting-started/caching)
- Server actions run one at a time per client; don't `Promise.all` actions from the client. [server actions](https://nextjs.org/docs/app/guides/server-actions)

## Security
- Security upgrades: run `next upgrade --ci` once to add a GitHub workflow that upgrades Next.js and opens a PR for security releases. [upgrading with an agent](https://nextjs.org/docs/app/guides/upgrading/agent-upgrade)
- Auth, input validation and ownership check inside every server action and route handler. [data security](https://nextjs.org/docs/app/guides/data-security)
- `import 'server-only'` in files that touch the DB or secrets.
- Self-hosting on several instances: set `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY`. [self-hosting](https://nextjs.org/docs/app/guides/self-hosting)

## UI and performance
- Keep `'use client'` at leaves; lazy-load heavy client widgets with `next/dynamic`. [lazy loading](https://nextjs.org/docs/app/guides/lazy-loading)
- Check bundle size with `next build --analyze`. [package bundling](https://nextjs.org/docs/app/guides/package-bundling)

## SEO
- Private pages (dashboard, settings, admin) set `robots: { index: false }` in metadata; public pages set a canonical URL (`alternates.canonical`) and an OG image.
- `metadata` / `generateMetadata` on every page; `app/sitemap.ts`, `app/robots.ts`, `opengraph-image`. [metadata](https://nextjs.org/docs/app/getting-started/metadata-and-og-images)
