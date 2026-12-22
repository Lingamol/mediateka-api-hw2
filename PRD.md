# Mediateka API: product requirements

## Product

Mediateka is a REST API that lets a person keep a private list of books, movies, series and games. The person records what they plan to consume, what they are consuming now, and what they finished, with a rating for finished items. There is no frontend: clients use `curl` or any HTTP client. It is a learning project; all data is fictional.

## Users

- One kind of user: a registered person who manages their own list.
- Each user sees and changes only their own items. There are no roles, admins or shared lists.

## Features

- **Account:** register with email and password, log in, log out, see the current user. A session cookie keeps the user logged in.
- **Media list:** create, read, update and delete items. Each item has a title, a type, a status, a rating and a completion date.
- **Browsing:** list one's own items, newest first or by rating, with an optional status filter and pages.

## Business rules

### Media items

1. Type is one of `book`, `movie`, `series`, `game`. The type can change after the item is created. _(confirmed by the product owner)_ Code: `prisma/schema.prisma:11-16`, `src/media/media.schema.ts:4`, `src/media/media.schema.ts:21`, `src/media/media.service.ts:125`.
2. Status is one of `planned`, `in_progress`, `completed`. The default is `planned`. Code: `prisma/schema.prisma:18-22`, `src/media/media.schema.ts:5`, `src/media/media.schema.ts:14`.
3. Title is required: 1 to 100 characters after trimming spaces. Code: `src/media/media.schema.ts:7`, `src/media/media.schema.ts:12`.
4. Duplicate titles are allowed, also with the same type. _(confirmed by the product owner)_ Code: `prisma/schema.prisma:42-55` (no unique constraint on `title`).
5. Rating is a whole number from 1 to 5. Code: `src/media/media.schema.ts:9`.
6. Only a completed item can have a rating. A rating on any other status is rejected with 400. Code: `src/media/completion-rule.ts:22-31`.
7. A rating is optional on a completed item. A client cannot clear it with `rating: null`; the only way to remove it is to change the status. _(confirmed by the product owner)_ Code: `src/media/media.schema.ts:9` (not nullable), `src/media/media.schema.ts:15`, `src/media/media.schema.ts:23`, `src/media/completion-rule.ts:35-41`.
8. Only the server sets the completion date: the moment the item becomes completed. A client cannot send it. Completing an item again sets a new date. _(confirmed by the product owner)_ Code: `src/media/completion-rule.ts:43`, `src/media/media.schema.ts:11-16` and `src/media/media.schema.ts:18-24` (strict objects without `completedAt`).
9. Any status change is allowed, in any direction. Leaving `completed` clears the rating and the completion date without a warning. _(confirmed by the product owner)_ Code: `src/media/completion-rule.ts:20`, `src/media/completion-rule.ts:32`.
10. An update must change at least one field. Code: `src/media/media.schema.ts:25-29`.
11. A user can read, change or delete only their own items. Another user's item answers 404, as if it does not exist. Code: `src/media/media.service.ts:86-95`, `src/media/media.service.ts:120-136`, `src/media/media.service.ts:139-146`.

### List

12. Items are sorted by creation time, newest first. With `sort=rating` they are sorted by rating instead: highest first, or lowest first with `order=asc`. Items without a rating come last in both directions. Items with the same rating, and unrated items, are newest first. `order` without `sort` is ignored. An invalid, empty or differently cased value of `sort` or `order` answers 400. _(confirmed by the product owner)_ Code: `src/media/media.schema.ts:34-36`, `src/media/media.service.ts:41-60`.
13. Page size is 20 by default and at most 100. A page past the end returns an empty list. Code: `src/media/media.schema.ts:37-38`, `src/media/media.service.ts:72-73`.
14. The list can be filtered by one type with `type`, such as `type=book`. It works together with the `status` filter, sort and pages; `totalItems` and `totalPages` count only the matching items. Without `type` the list holds all types. An invalid, empty, differently cased or repeated value of `type` answers 400. _(confirmed by the product owner)_ Code: `src/media/media.schema.ts:32`, `src/media/media.service.ts:66-82`.

### Accounts and sessions

15. Email must be valid and unique. It is stored in lower case. Code: `src/auth/auth.schema.ts:3`, `prisma/schema.prisma:26`, `src/auth/auth.service.ts:47-53`.
16. Password has at least 8 characters. Code: `src/auth/auth.schema.ts:7`.
17. A failed login gives the same answer for an unknown email and a wrong password. Code: `src/auth/auth.service.ts:58-68`.
18. A session lasts 7 days from login and does not extend with use. Each login creates a new session. Logout ends the current session only. Code: `src/auth/auth.service.ts:9`, `src/auth/auth.service.ts:26-36`, `src/auth/auth.service.ts:69`, `src/auth/auth.service.ts:73-75`, `src/auth/auth.service.ts:91-94`.
19. Deleting a user deletes their sessions and items. Code: `prisma/schema.prisma:37`, `prisma/schema.prisma:50`.

## Open questions

These rules are not decided. The code has a current behaviour, shown in brackets; keep it until the product owner decides. A decided question keeps its number, so that links to the other questions stay valid, and points to its rule.

1. Can the type of an item change after it is created? _Decided on 2026-12-22: yes, see rule 1._
2. Is the 1-5 whole-number rating scale final? _(yes)_
3. Is 100 characters the right title limit? Are any characters forbidden? _(100, none forbidden)_
4. Are more list features needed: title search, sort by completion date or title? _(none)_
5. Are 20 per page and a maximum of 100 the right values? _(yes)_
6. Password rules beyond 8 characters, including a maximum length? _(none; bcrypt ignores bytes past 72)_
7. Are email verification, password change or reset, and account deletion needed? _(none)_
8. Session limits: how many per user, should use extend the lifetime, is "log out everywhere" needed? _(no limit, fixed 7 days, no)_
9. Should another user's item return 404 or 403? _(404)_
10. Should each type have its own fields, such as author, platform or season? _(no)_
11. Are statistics or export needed, such as counts by status or a yearly summary? _(no)_
12. Is the 400 error format `{ message, errors }` a fixed contract for clients? Which language should error messages use? _(this format, English)_
