# Sort by rating

ROADMAP task: Sort the media list by rating. Status: done.

## Goal

A user sees their best or worst rated items first in `GET /media`, when they ask for it. Clients that do not ask for it get the list exactly as today: newest first.

## Done when

### Choosing the order

- The client turns on rating order with a query parameter of `GET /media`.
- Without it, the list keeps the current order: newest first by creation time (`PRD.md` rule 12).
- The client can pick the direction: highest rating first (5 → 1) or lowest rating first (1 → 5).
- With rating order on and no direction given, the highest rating comes first.
- A direction given without rating order is ignored: the list stays newest first. A client cannot reverse the default order with it.

### Order of the items

- Items without a rating always come last, in both directions. These are `planned` and `in_progress` items, and `completed` items with no rating.
- Rating order hides no item: the list holds the same items as without it.
- Items with the same rating, and items without a rating, are ordered newest first by creation time. This order does not change with the direction.
- The order is stable across pages: between two identical requests on unchanged data, no item shows up on two pages or on none.

### Together with other list features

- Rating order works together with the `status` filter and with `page` and `perPage`. For example: only `completed` items, highest rating first, page 2.
- `totalItems` and `totalPages` count the same items as without rating order.
- Page size rules stay as they are (`PRD.md` rule 13): a page past the end returns an empty list.
- The list holds only the current user's items (`PRD.md` rule 11).

### Errors

- An unknown value for rating order or for the direction answers 400, with the usual body `{ message, errors }` and the field named in `errors`, as an invalid `status` filter does today.
- Unknown query parameter names are still ignored.

### Docs

- `docs/openapi.yaml` describes the new query parameters and the order rules above for `GET /media` (`CLAUDE.md`, "Traps").

## Edge cases

- **No rated items** (for example, `status=planned` with rating order on): every item is unrated, so the list is newest first.
- **Lowest first with unrated items:** rated items come first (1 → 5), then the unrated items.
- **A `completed` item with no rating:** comes last, with the `planned` and `in_progress` items.
- **Many items with the same rating across a page boundary:** newest first inside that rating; each item appears on exactly one page.
- **Direction alone, such as only "lowest first":** ignored; the list is newest first.
- **Invalid value, such as sorting by `title`:** 400.
- **Page past the end with rating order on:** empty `items`.

## Out of scope

- Sorting by any other field: title, completion date, creation time oldest first.
- Sorting by several fields chosen by the client.
- Filter by type: a separate ROADMAP task.
- Changes to the rating rules: the 1–5 scale, and rating only on completed items.
- Changes to the response body of `GET /media`.

## Decisions

Confirmed by the product owner on 2026-12-21.

1. **Parameter names and values:** `sort=rating` turns on rating order. `order=desc` (highest first, the default) or `order=asc` (lowest first) picks the direction.
2. **Invalid direction without rating order:** answers 400. Validation runs on every parameter; a valid `order` without `sort` is ignored.
3. **Case of values:** only the exact lower-case values. `Rating` or `DESC` answers 400, as the `status` filter does.
4. **Empty value:** `sort=` or `order=` answers 400.
5. **`PRD.md` update:** rule 12 records these rules; sort by rating is removed from open question 4.
