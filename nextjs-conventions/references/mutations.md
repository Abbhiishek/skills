# Mutations: server actions, forms, uploads, webhooks

Read before writing or changing a server action, form, upload or webhook.

- All writes go through server actions called from `<form action>` or `startTransition`. Use a Route Handler (`route.ts`) only for webhooks, third-party callers or non-React clients.
- Every action is a public POST endpoint. Inside each one, in this order:
  1. Read the session and check the user is signed in.
  2. Validate input with the route's zod schema (`safeParse`).
  3. Check the user may act on *this* resource (ownership).
  4. Mutate, then `updateTag` / `revalidatePath` for what changed, then `redirect` if needed (it throws, so it goes last).
- Actions that write to more than one table run inside one DB transaction.
- Rate-limit actions that are sensitive or cost money: login, sign-up, password reset, anything that sends email or charges a card.
- Money-moving actions take an idempotency key, so a double-click or retry never charges twice.
- Delete user data softly: set `deletedAtUtc` instead of removing the row, and filter it out in reads.
- Permission checks (roles, plans) live next to the query in the route's `action.ts` and `data.ts`. Hiding a button in the UI is never the check.
- Sensitive actions (role changes, deletes, payments, settings that affect others) write an audit row: who, what, which record, `createdAtUtc`. Write it in `after()` so it costs no load time.
- Every action returns the same shape, `ActionResult<T>` from `lib/`: `{ ok: true, data }` or `{ ok: false, message, fieldErrors? }`. Forms handle it one way everywhere. Throw only for bugs.
- Return only what the UI needs, never raw DB rows.
- Forms are accessible: every input has a `<label>`, field errors render next to the field and are announced with `aria-live="polite"`, and the submit button is disabled while pending (`useActionState`'s `pending` or `useFormStatus`).
- Quick, low-risk actions (like, toggle, reorder) update the UI immediately with `useOptimistic` and roll back on error.
- Errors reach the logs: catch unexpected failures, log them with `lib/logger.ts` (never secrets or passwords), and return a friendly message.
- After a deploy, an open tab can call an action that no longer exists ("Failed to find Server Action"). Catch it and show a "refresh and try again" message, not a crash.
- After a submit or an error, move focus to the result message (or the first invalid field), so keyboard and screen-reader users aren't lost.
- Cache tags name the entity: `user:${id}`, `post:${id}`, `posts:list`. Reads tag what they return; actions `updateTag` exactly what they changed.
- File uploads go straight from the browser to storage with a short-lived signed URL. The action that issues the URL checks auth and validates type and size with zod; the server never streams the file body.
- Webhooks (`route.ts`): verify the signature on the raw body first, make handling idempotent (store the event ID), reply 2xx fast and do slow work in `after()` or a queue.
