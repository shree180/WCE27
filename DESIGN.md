# LocalWorks design guide

LocalWorks helps a household in Shivaji Nagar find a local repair worker, agree on the work and price, and keep a shared record. Use the [product brief](PRODUCT.md) for rules and the [screen gallery](docs/preview.html) for visual reference.

## Direction

**One kitchen in Shivaji Nagar supplies everything.** If a new screen can’t point to something in the room, it doesn’t belong.

| In the room | In the app |
| --- | --- |
| The teal wall | The band behind the header and the job title on every screen |
| Marigold cupboard doors | The main action, and whose turn it is |
| Jaali light on the wall | The mark, the loading state and the tile behind a worker’s initial |
| The sun moving across the wall | Choosing 9–11 am, 12–2 pm or 3–5 pm |
| Lamp on, sky dark | A completed job and the end of the home page |
| The pink, blue and green kitchens | Jobs a worker can take. Pink always means an offer waiting for a worker |

One idea carries the product: **the price can’t change without you**. The home page proves it with an example quote that visitors can approve or decline. The same table, tinted line and pair of decisions appear in a real booking.

| Screen | What to preserve |
| --- | --- |
| [Home](docs/screens/home-390.png) and [desktop](docs/screens/home-1440.png) | One question, one search, and six broken things that repair themselves when tapped |
| [Visit request](docs/screens/request-390.png) | The wall lit for the chosen time, and the ₹0 term beside the action |
| [Worker list](docs/screens/directory-320.png) | Photo or initial, record and one Hire button in the first screen |
| [Worker offer](docs/screens/offer-390.png) and [invitation](docs/screens/invitation-390.png) | Pink marks the one offer waiting for a decision |
| [Quote change](docs/screens/revision-320.png) and [paused record](docs/screens/paused-390.png) | The changed line, the reason, the signed difference and both decisions together |
| [Work receipt](docs/screens/receipt-390.png) | The kitchen at night, the same table and both confirmations |

## Colour

The `:root` block in [styles.css](public/styles.css) owns every colour. If the wall changes, update the theme colour in [index.html](public/index.html), the [mark](public/mark.svg) and the paint in [kitchen.py](scene/kitchen.py).

| Token | Value | Use |
| --- | --- | --- |
| `--wall` / `--wall-deep` / `--night` | `#006B6A` / `#00393D` / `#02161F` | The band, its dark controls, and the footer |
| `--marigold` | `#FFB81C` | The main action, a selected choice, “Your turn” |
| `--ink` / `--soft` | `#04282C` / `#486568` | Text and supporting text |
| `--ceramic` / `--paper` | `#F1F5F3` / white | The page and the sheets on it |
| `--pink` | `#F3A9B9` | An offer waiting for a worker |
| `--change` / `--change-ink` | `#FFE9E2` / `#8E160C` | Only what changed in a quote. Never decoration |
| `--leaf` / `--chilli` | see the file | Completed, and errors or destructive actions |

Marigold text on the wall reaches only 3.7:1. Use it for bars and large type, and white for small labels. Colour never carries a decision alone.

## Type

**Familjen Grotesk**, one variable file from 400 to 700. Headlines are 700 with tight tracking, about −0.05em, and labels are 600. Vietnamese and extended Latin letters download only when a name needs them, and so does **Anek Devanagari**.

`font-synthesis` is off. A weight above 700 would make the browser smear the letters, so 700 is the maximum.

Money is right-aligned. A changing price rolls or counts to the new amount so the difference is seen. Names and descriptions wrap in full. Truncate only the account name in the header and the reminder on the home page.

## Pictures

There are no stock photos. [kitchen.py](scene/kitchen.py) models the room and renders it, so paint, hour, damage and camera are settings. See [asset credits](docs/assets.md). A worker without a photo gets their initial on a painted tile. Never present a picture as a registered worker.

## Icons

All icons are drawn for this project in [icons.js](public/icons.js), in two families that must not mix:

- **Objects** are solid, on a 48-unit grid, and the part that needs fixing is marigold. Each of the 15 repairs has its own.
- **Controls** are a single 2.25 px line, so nobody mistakes an action for an object.

## Rules

- The band holds where you are. A white sheet overlaps it and holds what to do.
- Corners are 14 px on controls and 22 px on sheets. Shadows appear only on things that float: dialogs, menus, and the bar with both quote decisions.
- One marigold button per decision. In a list of workers, each row can have one.
- Label examples as examples. Do not add ratings, counts or testimonials that the database cannot prove.
- Offer direct hiring first with Invite bids beside the count. When no worker matches, put bidding, rescheduling and cancellation within reach.
- Label the amount “Declined quote”, “Pending approval” or “Approved quote” when paused. A declined quote is never an amount due.

## Motion

Things move the way they would in the room. A shelf swings and settles, a tap drips, the sun crosses the wall. A repair icon plays its fault once on hover.

- The kitchen runs on one [spring](public/spring.js). It starts from wherever the object is now, so an interrupted repair never jumps.
- Movement answers a tap, a scroll or a change of state. The drip and the flickering lamp are the only things that move unprompted, because they show what’s broken. Repairing them stops them, and they pause off screen.
- Booking pages move only to show a change, such as the amount in a revised quote.
- Reduced motion goes straight to the result, everywhere.

## Accessibility

Touch targets are at least 44 px. Focus is visible everywhere, light on teal and dark on marigold. The kitchen has a plain list of the same six repairs. Selections survive forced colours. Layouts hold at 320 px with 200% text.

## Review before release

Run the checks in the [README](README.md#checks). Look at the captures as well: the automated checks catch overflow, not poor spacing or split words. Use a real phone and a screen reader before a public launch.
