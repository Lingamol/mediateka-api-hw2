# mediateka-api

REST API for a personal list of books, movies, series and games. Setup, scripts and curl examples are in `README.md`.

## Docs

- `PRD.md`: product scope, business rules and open questions. Read it before you change what the API accepts, returns or stores, and before you add a feature.
- `ROADMAP.md`: planned tasks in priority order. Read it before you pick the next task or add a feature.
- `specs/`: one spec per feature: behaviour, edge cases, scope, open questions. Read the feature's spec before you implement or change that feature.
- `docs/openapi.yaml`: the public API contract (OpenAPI 3.1), served at `/docs` (Swagger UI) and `/docs/openapi.yaml`. Read it to learn the current request and response shapes, status codes and error formats before you change an endpoint. Update it in the same change when you add, remove or change an endpoint, a request field, a query param, a response field, a status code or an error message.

## Reuse before you write

Layers: router → controller → service. Services call `prisma` from `src/db/prisma.ts` directly.

- `validate({ body, query, params })` in `src/middleware/validate.ts`: parses with Zod. The parsed body replaces `req.body`. Parsed query and params go to `res.locals.query` and `res.locals.params`, never to `req`.
- `authenticate` and `getAuthUser(res)` in `src/middleware/authenticate.ts`: protect a route and read `{ id, email }` of the current user.
- `setSessionCookie`, `clearSessionCookie`, `readSessionToken` in the same file: the only code that touches the `session` cookie.
- `hashToken` in `src/helpers/hash-token.ts`: session tokens are stored only as this hash.
- `applyCompletionRule` in `src/media/completion-rule.ts`: the single source of truth for `status`, `rating` and `completedAt`. Route every create and update of these fields through it.
- `mediaSelect` in `src/media/media.service.ts`: the response shape of a media item, without `userId`.
- `errorHandler` in `src/middleware/error-handler.ts`: turns errors into responses. Throw `createError(status, message)` from `http-errors` for business errors. Throw a `ZodError` with a `path` to get a field error in `errors`.
- Zod schemas: `src/auth/auth.schema.ts` (`registerSchema`, `loginSchema`), `src/media/media.schema.ts` (`mediaTypeSchema`, `mediaStatusSchema`, `ratingSchema`, `createMediaSchema`, `updateMediaSchema`, `listMediaQuerySchema`, `mediaIdParamsSchema`), `src/config/env.ts` (`env`). Extend these schemas instead of writing parallel ones.

## Checks

Run all three after every change. All pass on the current code (2026-12-20).

```sh
npm run typecheck
npm run lint
npm run format:check
```

## Traps

- Node runs the `.ts` files directly, with no build (`erasableSyntaxOnly`, `verbatimModuleSyntax`). Write type-only syntax: no TypeScript `enum`, `namespace` or constructor parameter properties. Import local files with the `.ts` extension, and types with `import type`.
- The Prisma client and enums live in `generated/prisma/`, which git ignores. Import enums from `generated/prisma/enums.ts`.
- Express 5 forwards errors thrown in async handlers. Throw; skip try/catch wrappers.
- Ownership: every media query filters by `{ id, userId }`. Another user's item returns 404, never 403.
- Body schemas are `z.strictObject`: an unknown key returns 400. The list query schema is a plain `z.object`: unknown query params are ignored.
- `updateMediaSchema` has a refine with `when`, so the "at least one field" error appears only when the body has no other errors. Keep the `when` if you add fields.
- `ratingSchema` is not nullable on purpose: `PATCH { "rating": null }` returns 400 (see `PRD.md`).
- When you add, remove or change an endpoint, update `docs/openapi.yaml` in the same change. `src/docs/openapi.test.ts` fails when routes and paths differ, but it does not compare fields.
- `npm run format` and `npm run db:reset` change files: `db:reset` deletes all data in `dev.db`.
