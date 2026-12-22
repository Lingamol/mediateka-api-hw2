# API documentation

ROADMAP task: API documentation. Status: done.

## Goal

A client developer learns the whole API from one place: an OpenAPI description in `docs/openapi.yaml`, shown on a Swagger UI page where they can also send real requests. The description stays true to the code: when an endpoint changes, the description changes in the same change, and the tests catch a drift.

## Done when

### Page and file

- `GET /docs` opens the Swagger UI page: it redirects (301) to `/docs/`, because the page loads its files by relative URLs.
- `GET /docs/openapi.yaml` returns the raw description file.
- Both work in every `NODE_ENV` (`development`, `test`, `production`).
- Both are public: no session is needed.
- The page loads fully with no internet access: none of its files come from an outside server, and it makes no request to the Swagger validator.
- Under `/docs` the server answers only the page, the description file and the files the page loads. Any other path, such as `/docs/foo` or a file of the Swagger UI package like `/docs/index.html`, answers the usual 404 `{ "message": "Route not found" }`.

### Trying requests

- "Try it out" sends real requests to the same server that serves the page.
- The description names the server by the relative URL `/`, so requests reach the server on any `PORT`.
- After the reader sends `POST /auth/login` from the page, the session cookie is set and the protected requests from the page succeed.
- The description tells the reader this order: log in first, then call the other endpoints.
- The login entry warns that in `production` the session cookie works only over HTTPS.

### Content

- All text in the description is in English.
- Every endpoint of the API has an entry: `POST /auth/register`, `POST /auth/login`, `POST /auth/logout`, `GET /auth/me`, `GET /media`, `POST /media`, `GET /media/{id}`, `PATCH /media/{id}`, `DELETE /media/{id}`.
- Each entry lists every response status the endpoint can return, with the shape of its body: success, 400, 401, 404, 409, as they apply.
- The 400 body shape `{ message, errors }` carries a note that it may change (`PRD.md`, open question 12).
- Each entry states the business rules from `PRD.md` that apply to it, in one or two sentences beside the endpoint or the field. Every rule in `PRD.md` sections "Media items", "List" and "Accounts and sessions" appears at least once.
- Each entry has request and response examples. The examples use the demo user `demo@example.com`.
- Where `PRD.md` lists a rule as an open question, the description states the current behaviour as plain fact, with no "temporary" mark. The one exception is the 400 note above.
- The description shows API version `1.0.0`. Whoever changes the API changes the version by hand in the same change.

### Checks

- `npm test` fails when a method and path pair exists in the routers but not in `docs/openapi.yaml`, or the other way round. The test finds every router mounted in `app.ts` by itself, so a new router is checked too.
- `npm test` fails when `docs/openapi.yaml` is not a valid OpenAPI description.

### Docs

- `README.md` has a short section on the documentation page with the address `/docs`, next to "Try it with curl".
- `CLAUDE.md` "Traps" has one line: when you change an endpoint, update `docs/openapi.yaml` in the same change.

## Edge cases

- **Request from the page before login:** a protected endpoint answers 401, and the page shows that response.
- **Changed `PORT`:** "Try it out" still reaches the server that serves the page.
- **No internet:** the page still renders and sends requests.
- **`NODE_ENV=production`:** the page and the file stay available.
- **Endpoint added, removed or moved without a description change:** `npm test` fails.
- **Broken `docs/openapi.yaml`:** `npm test` fails.
- **Rules a reader can easily miss**, each stated in the description:
  - A rating on an item that is not completed answers 400.
  - `PATCH { "rating": null }` answers 400; the rating goes away only when the status leaves `completed`.
  - A client cannot send `completedAt`; the server sets it when the item becomes completed, again on each new completion.
  - Leaving `completed` clears the rating and the completion date without a warning.
  - An update with no fields answers 400.
  - Another user's item answers 404, as if it does not exist.
  - A page past the end of the list returns an empty list.
  - A failed login gives the same answer for an unknown email and a wrong password.
  - The type of an item can change after creation (`PRD.md` rule 1).

## Out of scope

- The behaviour of the existing endpoints stays as it is.
- The description is written by hand; it is not generated from the Zod schemas.
- API versions, such as a `/v1` prefix.
- Generated client libraries.
- Checks that compare request and response fields between the code and the description; the test compares method and path pairs only.
- Routes made with `router.all()`: OpenAPI has no such method, so the route test skips them.
- `GET /docs` and `GET /docs/openapi.yaml` themselves are not in the description, and the route test does not count them.
- The 404 `{ "message": "Route not found" }` answer for a path that does not exist is not in the description.

## Decisions

Decided by the product owner on 2026-12-22.

1. **Changing the type:** the type of an item can change after it is created. During the interview the product owner first asked to forbid it, then decided to keep the current behaviour. No ROADMAP task forbids it. `PRD.md` rule 1 records the rule, and open question 1 is marked as decided.
