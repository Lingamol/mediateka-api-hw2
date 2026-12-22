# Filter by type

ROADMAP task: Filter the media list by type. Status: done.

## Goal

A user sees only the items of one type in `GET /media`, such as only books, when they ask for it. Clients that do not ask for it get the list exactly as today: all types.

## Done when

Confirmed by the product owner on 2026-12-21, unless a `PRD.md` rule is named.

### Choosing the type

- The client picks one type with the query parameter `type` of `GET /media`, for example `type=book`.
- The value is one of `book`, `movie`, `series`, `game` (`PRD.md` rule 1).
- One request filters by one type only.
- Without `type`, the list holds items of all types.

### Together with other list features

- `type` works together with the `status` filter. For example, `type=book&status=completed` returns only completed books.
- `type` works together with `sort=rating` and `order`. The order rules stay as they are (`PRD.md` rule 12).
- `type` works together with `page` and `perPage`. Page size rules stay as they are (`PRD.md` rule 13).
- `totalItems` and `totalPages` count only the items that match the filter.
- The list holds only the current user's items (`PRD.md` rule 11).

### Errors

- An invalid value of `type` answers 400, with the field `type` named in `errors`. Invalid means one of:
  - an unknown type, such as `type=comic`;
  - an empty value, `type=`;
  - a differently cased value, such as `type=Book`.
- `type` given more than once, such as `type=book&type=movie`, answers 400, with the field `type` named in `errors`.

### Docs

- `docs/openapi.yaml` describes the `type` query parameter of `GET /media` and its rules above (`CLAUDE.md`, "Traps").

## Edge cases

- **No item of the chosen type:** 200 with an empty `items` list, not 404.
- **Type and status that match nothing**, such as `type=game&status=completed` with no completed games: 200 with an empty `items` list.
- **Page past the end with `type`:** empty `items` (`PRD.md` rule 13).
- **Another user has items of the chosen type:** they are not in the list and not in `totalItems`.
- **Unknown, empty or differently cased value:** 400.
- **Repeated `type`:** 400.

## Out of scope

- Several types in one request, such as `type=book,movie`.
- Title search and any other new filter.
- Counts of items per type, such as `{ book: 3, movie: 5 }`.
- Changes to the other media endpoints: create, read, update and delete work as today.
- Whether the type of an item can change after it is created. This task does not decide it. It was decided later, on 2026-12-22: the type can change (`PRD.md` rule 1, `specs/api-docs.md` "Decisions").
- The rest of `PRD.md` open question 4: title search and sort by completion date or title stay open.

## Decisions

Confirmed by the product owner on 2026-12-21.

1. **`PRD.md` update:** rule 14 records the type filter; filter by type is removed from open question 4.
2. **Response body:** the response body of `GET /media` stays the same with `type`: same fields as today.
