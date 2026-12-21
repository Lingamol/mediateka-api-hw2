# Sort by rating

ROADMAP task: Sort the media list by rating. Status: in progress.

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

## Open questions

1. **Parameter names and values?** The names of the query parameters and of their values are part of the public API and are not chosen yet.
2. **Invalid direction without rating order?** An invalid value answers 400, but a direction without rating order is ignored. Which rule wins for an invalid direction sent without rating order: 400 or ignored?
3. **Case of values?** Should values in another case, such as `Rating` or `DESC`, be accepted or answer 400? Today the `status` filter accepts only the exact lower-case value.
4. **Empty value?** Should an empty value, such as a parameter sent with nothing after `=`, mean "not given" or answer 400?
5. **`PRD.md` update?** `PRD.md` lists sort by rating in open question 4 and states only the newest-first order in rule 12. Should `PRD.md` record the decisions in this spec, and who confirms them as the product owner?
