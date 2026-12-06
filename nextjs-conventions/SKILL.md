---
name: nextjs-conventions
description: Abhishek's conventions for Next.js App Router projects (16+): route-colocated server actions and data access, folder layout, zod validation, Tailwind + shadcn/ui theme tokens, main content within 500 ms, and the production basics agents usually miss. Use when creating, structuring or reviewing routes, pages, forms, server actions, data fetching or page performance in a Next.js app. Not for Pages Router or non-Next.js React apps.
---

# Next.js conventions

Opinionated rules for how I build Next.js apps. Follow them over generic habits.

**API details live in the installed docs, not here.** Before writing Next.js code, read the relevant page in `node_modules/next/dist/docs/` (search `node_modules/next/dist/docs/llms.txt`). APIs change between versions; your training data may be out of date.

**Detail files** (read only the one the task needs):
`references/mutations.md` (actions, forms, uploads, webhooks) · `references/code-hygiene.md` (naming, TS, styling, logging) · `references/database.md` (schema, timestamps, seed) · `references/checklist.md` (production checklist with doc links).

## 1. Every route owns its code

A route folder holds everything that route needs: its components, its server actions and its data access. Changing `/login` must never change `/signup`.

```text
app/
├── (auth)/
│   ├── login/
│   │   ├── page.tsx          # Server Component
│   │   ├── login-form.tsx    # a route with 1-2 components keeps them next to page.tsx
│   │   ├── action.ts         # 'use server' — this route's mutations
│   │   ├── data.ts           # import 'server-only' — this route's DB reads
│   │   ├── schema.ts         # zod schema shared by form and action
│   │   ├── constants.ts      # this route's strings and numbers
│   │   ├── loading.tsx
│   │   ├── error.tsx
│   │   └── WORKING.md        # how this route works
│   └── dashboard/
│       ├── page.tsx
│       ├── _components/      # 3+ components: move them here (ignored by routing)
│       │   ├── stats-card.tsx
│       │   ├── activity-list.tsx
│       │   └── dashboard-skeleton.tsx
│       ├── action.ts
│       └── data.ts
├── layout.tsx
├── not-found.tsx
└── global-error.tsx
components/                   # shared UI used across many routes; shadcn/ui in components/ui/
lib/                          # shared infrastructure only: db, session, env, logger, action result type
```

**Components**
- One or two components: keep them in the route folder next to `page.tsx` (e.g. `login-form.tsx`).
- Three or more: put them in the route's `_components/` folder (skeletons, small pieces, loading and empty states).
- `components/` at the root is only for UI that is genuinely used across many routes, such as avatar, table, loader.

**Server code**
- `action.ts` holds the route's mutations, with `'use server'` on line 1. Split into named files (e.g. `register.ts`) only when a route has several unrelated mutations.
- `data.ts` holds the route's reads, with `import 'server-only'` at the top, called from the Server Component. Never fetch data through a server action.
- `lib/` is only for infrastructure every route needs: the database client, reading the session, validated env (`env.ts`), the logger (`logger.ts`) and the shared action result type. Never feature logic or queries.
- The session helper in `lib/` is wrapped in `React.cache`, so it runs once per request no matter how many components call it.

**Before sharing anything, ask.** If two routes need the same component, query or action, do not move it to `components/` or `lib/` on your own. Tell the user which routes use it and offer the choice: keep a copy in each route, or move one shared version (parameterized to cover both cases) into `components/` or `lib/`. Wait for the answer before writing the shared version.

## 2. Every page shows its main content within 500 ms

Top priority. The static shell paints immediately; the majority of the page's content is on screen within 500 ms of the request.

- Design for it up front: render the shell from static and `'use cache'` content, and stream only the truly per-request parts behind small `<Suspense>` boundaries placed as deep as possible.
- Measure, don't guess: check each route you touch with Request Insights in `next dev` (or the `next-performance` skill) and against a production build (`next build && next start`).
- If a route can't meet 500 ms, don't just ship it. Find the heavy part and tell the user what it is and how long it takes, then propose fixes, most impactful first:
  - **Database:** missing indexes on filtered, joined or sorted columns (check the query plan), N+1 queries, selecting columns you don't render, unpaginated lists.
  - **Waterfalls:** sequential awaits that could run in parallel (`Promise.all`), or a layout awaiting data that only a child needs.
  - **Caching:** data that is the same for everyone, or changes rarely, fetched on every request: cache it with `'use cache'` + `cacheLife` + `cacheTag`.
  - **Slow secondary content:** move it behind its own `<Suspense>`, or defer it until it's needed.
  - **Client JavaScript:** large client components or libraries on the critical path; lazy-load with `next/dynamic` and check `next build --analyze`.
  - **Assets:** the LCP image without `preload`, oversized images, unoptimized fonts.
  - **External APIs:** slow third-party calls on the critical path: cache, prefetch, or move them off it.
- Every external call (`fetch`, SDKs, AI APIs) has a timeout (`signal: AbortSignal.timeout(ms)`) and a fallback, so one slow service can't hang the page.
- Real-user load times are reported with `useReportWebVitals` through the logger, not just measured locally.
- After a change, compare the route's client JS with `next build --analyze`; flag any route that grows by more than ~20 KB.
- Work the user doesn't wait for (emails, analytics, audit logs, outgoing webhooks) runs after the response with `after()` from `next/server`, or in a queue for anything long or retryable. It never counts against the 500 ms.

## 3. Mutations are server actions

All writes go through server actions, and every action runs auth, then zod validation, then an ownership check, then the write, then cache invalidation. It returns one `ActionResult<T>` shape. **Read `references/mutations.md` before writing an action, form, upload or webhook.** It covers transactions, rate limits, idempotency, soft deletes, accessible forms, optimistic UI, logging, cache tags, uploads and webhooks.

## 4. Server first

- Pages and layouts are Server Components. Add `'use client'` to the smallest leaf that needs state, effects or browser APIs, never to `page.tsx` or `layout.tsx`.
- Pass Client Components only the fields they render.
- `params`, `searchParams`, `cookies()` and `headers()` are async: `await` them, and type pages with `PageProps<'/route/[id]'>`.
- Put request-time reads inside a `<Suspense>` boundary as deep in the tree as possible, so the rest of the page prerenders.
- Fetch independent data in parallel (`Promise.all`), not in a waterfall.
- No `useEffect` for loading data. Load it in a Server Component, or drive it from the URL (`searchParams`) so the server renders it.
- Every list is paginated: no query without a limit (default page size 20). Pagination, filters and sort live in the URL (`?page=2&sort=new`), read from `searchParams` and validated with zod.
- Pagination controls are `next/link` links (not buttons with state), so the next page can be prefetched.
- Search inputs are debounced (~300 ms) and write the query to the URL, so results are shareable and survive a refresh.
- Every list or data view has a designed empty state (message plus the next action), not a blank area.

## 5. Every route segment that fetches data has

- `loading.tsx` (or a local `<Suspense>`) whose skeleton matches the real layout so nothing jumps when content arrives, and `error.tsx` (`'use client'`, logs the error, shows a friendly message and a retry button).
- `notFound()` for missing records, with a `not-found.tsx` where the 404 should look different.
- `generateMetadata` (or `metadata`) with a real title and description.

App-wide, once: `app/not-found.tsx`, `app/global-error.tsx`, `app/sitemap.ts`, `app/robots.ts`.

## 6. Zod everywhere

- Every boundary is validated with zod: form data and action arguments, `params` and `searchParams`, Route Handler bodies, external API responses, and env vars. Never trust a TypeScript type alone at a boundary.
- Each route keeps its schemas in `schema.ts`; derive types with `z.infer` instead of writing them twice.
- Env vars are typed in `lib/env.ts`: one zod schema for server vars (file starts with `import 'server-only'`) and one for `NEXT_PUBLIC_` client vars, parsed at startup so a missing key fails loudly. Code reads `env.X`, never `process.env.X` directly. Client vars must be referenced by their full literal name (`process.env.NEXT_PUBLIC_API_URL`) inside `lib/env.ts` so Next.js can inline them. No extra env package is needed.
- `.env.example` lists every key in `lib/env.ts` with a placeholder value, and is updated in the same change as `env.ts`.

## 7. Code hygiene

Kebab-case files and named exports, strict TypeScript with no `any`, no barrel files, route `constants.ts` instead of magic values, structured logs via `lib/logger.ts`, Tailwind + shadcn/ui with theme tokens only, and ask before adding packages. **Read `references/code-hygiene.md` before creating files, components or styles.**

## 8. Database

Migrations only. Timestamps are stored in UTC and named that way (`createdAtUtc`). Index hot columns, and keep a realistic `db:seed`. **Read `references/database.md` before touching the schema or queries.**

## 9. Working with me

- Before a change that touches more than 5 files, list the plan (files and what changes in each) and wait for my OK.
- Every non-trivial route has a `WORKING.md` (5-15 lines): what the route does, which tables it reads and writes, its load time and any heavy part, and decisions specific to this route. Update it in the same change whenever the route's behaviour changes.
- Ask before sharing code between routes (rule 1), before adding tests (rule 10) and before adding packages (rule 7).

## 10. Tests only for critical flows

- Don't add tests by default. When you build or change a critical flow (sign-up, login, checkout, payments, anything that loses money or users if it breaks), ask the user: "This is a critical flow. Should I add an end-to-end Playwright test for it?"
- If yes: one Playwright test that walks the flow and checks the page shows its main content within 500 ms.

## 11. Production basics agents miss

`next/image`, `next/font` and `next/link`, security headers and CSP, private pages not indexed, automatic security upgrades, `proxy.ts` instead of `middleware.ts`, no secrets in `NEXT_PUBLIC_`, and `default.tsx` for parallel slots. **See `references/checklist.md`** for the full list with doc links.

## 12. Before you finish

Run the checker from the project root and fix what it reports:

```bash
node <this-skill>/scripts/check.mjs
```

Then run the project's typecheck and `next build` if the user asked for verification, and report the load time of each route you changed.

## Related skills

For workflows, install the official Next.js skills instead of re-explaining them here:
`npx skills add vercel/next.js --skill next-dev-loop` (verify changes in a running app) and `next-performance` (diagnose slow routes).
