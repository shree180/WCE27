# LocalWorks design guide

LocalWorks helps a household in Shivaji Nagar find a local repair worker, agree on the work and price, and keep a shared record. Use the [product brief](PRODUCT.md) for rules and the [screen gallery](docs/preview.html) for visual reference.

## Direction

The look comes from the job: a pipe on a wall painted in **red-oxide primer**, galvanised metal, and the yellow copy of a tradesman's bill book. The wall in the plumbing photograph supplied the oxide.

One idea carries the product: **the price can't change without you**. The homepage proves it with an example quote that visitors can approve or decline. The same table, yellow line and pair of decisions appear in a real booking.

| Screen | What to preserve |
| --- | --- |
| [Home](docs/screens/home-390.png) and [desktop](docs/screens/home-1440.png) | An oxide field with one question and one search, then a plain index of every repair |
| [Visit request](docs/screens/request-390.png) | Ink-filled day and time, ₹0 term beside the action |
| [Worker list](docs/screens/directory-320.png) | Rows, not cards. Photo or initials, record, one action |
| [Worker offer](docs/screens/offer-390.png) and [invitation](docs/screens/invitation-390.png) | Oxide marks the one offer waiting for a decision |
| [Quote change](docs/screens/revision-320.png) and [paused record](docs/screens/paused-390.png) | One table, the changed line in yellow, the reason, the signed difference and both decisions |
| [Work receipt](docs/screens/receipt-390.png) | The same table, both confirmations and the booking reference |

## Colour

The `:root` block in [styles.css](public/styles.css) owns every colour. If the oxide changes, update the theme colour in [index.html](public/index.html) and the [mark](public/mark.svg).

| Token | Value | Use |
| --- | --- | --- |
| `--oxide` | `#5F1A1B` | The homepage field, a waiting offer, the wordmark and “Your turn” |
| `--ink` | `#1A1D1F` | Text, the main action and anything selected |
| `--zinc` | `#EEF1F1` | Summary panels |
| `--muted` / `--field` / `--line` | `#545B5F` / `#7A8387` / `#D5DBDB` | Supporting text, control edges and dividers |
| `--change` | `#FFEB99` | Only what changed in a quote. Never decoration |
| `--success` / `--danger` | `#146442` / `#B3230F` | Completed or available, and errors or destructive actions |

Colour never carries a decision alone. Muted text is at least 5.7:1 on white, zinc and yellow.

## Type

**Anek** by Ek Type, a Mumbai foundry. It has a width axis, so one file gives condensed headlines (`font-stretch` 80–88%) and normal-width text. A matching Devanagari file downloads only when a name or note needs it.

Both `@font-face` rules must declare the same `font-stretch` range. If one omits it, the browser treats that face as the better match for normal-width text and Latin letters fall back to a system font.

Use tabular figures and right-aligned money. Let names and descriptions wrap in full. Truncate only the account name in the header.

## Rules

- Separate content with space and hairlines. No shadows except on dialogs and the search menu. Corners are 4 px, dialogs 8 px.
- Ten icons exist. Each one is a control or a state. Do not add icons beside headings or list items.
- Show real photographs of the trade. Never present a stock photo as a registered worker. A worker without a photo gets initials.
- Label examples as examples. Do not add ratings, counts or testimonials that the database cannot prove.
- One filled button per decision. In a list, each row can have one.
- Offer direct hiring first with Invite bids beside the count. When no worker matches, put bidding, rescheduling and cancellation within reach.
- Label the amount “Declined quote”, “Pending approval” or “Approved quote” when paused. A declined quote is never an amount due.

## Motion

Motion shows a change of state: the struck-through price after a decision, a dialog arriving, the changed line in a new quote. Nothing loops and nothing moves on scroll. Reduced motion goes straight to the result.

## Accessibility

Touch targets are at least 44 px. Focus is visible everywhere, light on oxide. Selections survive forced colours. Layouts hold at 320 px with 200% text.

## Review before release

Run the checks in the [README](README.md#checks). Look at the captures as well: the automated checks catch overflow, not poor spacing or split words. Use a real phone and a screen reader before a public launch.
