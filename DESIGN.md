# LocalWorks design guide

LocalWorks helps a household in Shivaji Nagar find a local repair worker, agree on the work and price, and keep a shared record. Use the [product brief](PRODUCT.md) for rules and the [screen gallery](docs/preview.html) for visual reference.

## Approved direction

**Daylight** is the customer experience and the common foundation for sign-in, account, request, worker list, bid, job and receipt screens. **Blueprint** highlights the worker’s next invitation, its review screen and the invitation to join as a worker. Keep the shared estimate identical for both people. A role change should never change the meaning of a price or decision.

| Visual reference | What to preserve |
| --- | --- |
| [Customer home](docs/screens/home-390.png) and [desktop](docs/screens/home-1440.png) | An open, pale blue field, a single search action, the cutaway kitchen and real links on the fittings |
| [Visit request](docs/screens/request-390.png) | Tinted selections, solid submit button, ₹0 term beside it |
| [Worker list](docs/screens/directory-320.png) | Public job details on demand, prominent profiles and direct hire, bidding beside availability |
| [Worker offer](docs/screens/offer-390.png) and [invitation](docs/screens/invitation-390.png) | Navy isolates the decision, sky identifies the next action, the reason comes from the offer |
| [Quote change](docs/screens/revision-320.png) and [paused record](docs/screens/paused-390.png) | One price comparison, the changed line, reason and signed difference, an explicit decision next to any paused amount |
| [Work receipt](docs/screens/receipt-390.png) | Paper edge, tabular amounts, green completion mark, both confirmations and the booking reference |

The kitchen and tools supply the colour and character. Keep the white service gallery neutral. Earlier cream, green and mixed pastel treatments gave too much weight to decoration. Keep the fast still illustration with keyboard and touch links. Avoid live 3D dependencies, invented worker claims and decorative switches.

## Colour and typography

The shared `:root` block in [styles.css](public/styles.css) owns the palette, fonts, elevation and interaction colours. Use its roles in component styles. If the brand changes, update the browser fallback in [index.html](public/index.html) and the embedded [SVG mark](public/mark.svg) at the same time.

| CSS role | Value | Use |
| --- | --- | --- |
| `--hero` / `--white` | `#F3F7FE` / `#FFFFFF` | Daylight background and working paper |
| `--ink` / `--muted` | `#102342` / `#4A5C76` | Main type and supporting details |
| `--accent` / `--deep` | `#174ECD` / `#0B369F` | Next action and its interactive state |
| `--soft` / `--focus` | `#E7F0FF` / `#1351C5` | Selected control fill and keyboard outline |
| `--field` / `--line` | `#697D9B` / `#DCE4F2` | Interactive edges and quiet dividers |
| `--offer` / `--offer-accent` | `#122341` / `#A9D6FF` | Worker offer panel and action |
| `--change` / `--change-ink` | `#FFF3C6` / `#744500` | Changed price or scope and signed difference |
| `--success` / `--danger` | `#096957` / `#9B2616` | Confirmed completion or active availability, and errors or destructive actions |

Use the locally hosted Manrope for headings and DM Sans for controls, explanations and prices. Keep base text at 1rem. Use tabular figures and right-aligned money columns. Let names and repair descriptions wrap. Keep dates, numbers and the ₹ symbol together when possible. Never use colour alone to convey the decision.

## Layout and behaviour

- Keep the customer’s task in reach. The rotating word must never push the search field. Display the area, ₹0 visit fee and approval terms without requiring a help page.
- Keep the home container near 1280 px and working forms near 1090 px. Use the existing responsive gutters. On narrow screens put the decision before supporting details. Allow the calendar, tabs, button groups and long numbers to reflow when type grows.
- Use filled blue for the action that advances the step. For a selection, use a pale fill, thicker edge and stronger text. On a navy offer, use a sky action with dark ink and a clear outlined alternative. Give repeated worker actions names that include the worker.
- When workers are available, offer direct hiring first. Place Invite bids beside the available count. When no worker matches, make bidding easy to reach along with rescheduling and cancellation.
- Keep prices and actions visible immediately. Present old and proposed terms in the same table and highlight only changed lines. Show a signed difference or “Same total”. Preserve the reason, scope and hold message. Keep approval and decline together on a small phone.
- Label the current amount “Declined quote”, “Pending approval” or “Approved quote” when paused. A pause and a quote decision have independent meanings. Do not label a declined quote as an amount due.
- Use the same receipt for both roles. Preserve the separate completion timestamps, let print work without backgrounds, and distinguish the work record from a payment receipt.

## Interaction and accessibility

Use a 44 px hit area for primary touch controls. Keep keyboard focus visible on the group and on the specific button inside search. Test Clear, Search, kitchen shortcuts, catalogue tabs, dialog return and the selected visit time. Use a light ring on navy. Respect forced colours, reduced motion and native page zoom.

The headline rotates every 2.8 seconds. The repair links pause on hover and continue when the pointer leaves. The hero and Common repairs controls pause or resume both animations. Reduced motion shows a static headline and the complete link set. A delayed catalogue shows immediate interaction feedback followed by “Opening…” after 180 ms. Use the native repair route if the catalogue fails.

## Review before release

Run `node scripts/check.mjs` and `node --test tests/*.test.mjs`. With Playwright and Chrome available, run the scripts in the [README](README.md#checks) against isolated data. Verify 320 × 568, 390 × 844 and desktop. Check long names, large text, a price decrease, a same-price scope change, decline then pause, and a refreshed receipt. Keep screenshots synthetic. Use a real phone and screen reader before a public launch.
