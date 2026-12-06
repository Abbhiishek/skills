# Code hygiene: naming, TypeScript, styling, logging, dependencies

Read before creating files, components or styles, or adding a package.

- File names are kebab-case (`login-form.tsx`, `stats-card.tsx`). Use named exports, except where Next.js requires a default export (`page`, `layout`, `loading`, `error`, `not-found`).
- TypeScript is `strict: true`. No `any`, and no `as` casts on outside data: parse it with zod instead.
- No barrel files (`index.ts` that only re-exports); import from the file itself.
- No magic strings or numbers in components. Put them in the route's `constants.ts` (or `lib/` only if truly app-wide, after asking).
- Ask before adding an npm package. Say what it does, why the platform or an existing dependency can't, and roughly what it adds to the client bundle.
- Server logs are structured JSON lines through `lib/logger.ts`: level, message, request ID, route, action name and duration. No bare `console.log` in server code. The logger masks personal data (emails, phone numbers, tokens, passwords) by default.
- Styling is Tailwind with shadcn/ui. Colors, radii and fonts come from theme tokens (CSS variables in `app/globals.css`, exposed to Tailwind), used as classes like `bg-primary` or `text-muted-foreground`. Never hard-code hex, rgb or arbitrary color values (`bg-[#1e293b]`) in components; add a token instead. shadcn/ui components live in `components/ui/`. Every token has a light and a dark value, so dark mode works without per-component changes.
- Mobile first: design for small screens, then add `sm:`/`md:`/`lg:` breakpoints. Tap targets are at least 44 px.
- Images always have fixed dimensions (`width`/`height`, or `fill` + `sizes`), so nothing shifts while they load.
