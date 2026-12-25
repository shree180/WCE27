# LocalWorks release notes

## Scope

This build runs locally on Node or on Cloudflare. It serves one neighbourhood and three trades. Day and time selection uses India Standard Time. The [design guide](../DESIGN.md) covers the interface. The homepage has a kitchen whose six faults repair when tapped, a sun position that sets the visit time, and an example quote, people and job cards that save nothing. The tap picker uses an SVG diagram with native radio choices and a text preview. Other repairs use the same job description fields.

Public text assets of at least 1 KiB use gzip when the client advertises support. Static files carry an ETag, so an unchanged file costs a 304 reply on later visits. In a local measurement the homepage transferred 0.9 MB before scrolling and 1.7 MB after scrolling to the end, almost all of it pictures. A booking page transferred about 0.2 MB. Later visits sent 27 to 110 KB. The words and search arrive before the pictures, but the first visit is heavier than the earlier version, which sent 227 KB. Check it on a slow phone connection.

## Booking rules

| State | Who can act | Next action |
| --- | --- | --- |
| Choosing | Customer | View available workers, send an invitation, invite bids, change time or cancel |
| Requested | Invited worker | Accept or decline. The customer can withdraw an invitation or change the time. |
| Open for bids | Eligible workers and customer | Workers submit or withdraw one estimate each. Customer compares bids, chooses one, closes bidding or changes time. |
| Accepted | Assigned worker | Send an itemised estimate. Both people can message. |
| Quoted | Customer | Approve the latest terms or decline. A new quote replaces the earlier decision. |
| Declined | Assigned worker | Change the scope or price and give a reason. |
| Approved | Assigned worker | Report completion or request fresh approval for any change. |
| Work reported | Customer | Check the repair and confirm completion. |
| Completed | Both | View the same work receipt. The customer can review the worker. |
| Paused | Reporter | Resolve the issue, then resume. The reporter's note stays out of the other person's view. |
| Cancelled | Customer | View closed record. Cancellation is unavailable after an approval. |

The public marketplace uses customer invitations and open bids. Earlier automatic rotation and synthetic identities are available to explicit test fixtures only. The normal server provides no reset or identity switching endpoints. A worker who declines an invitation is excluded from that visit round. Rescheduling begins a new round. Selection checks the current window and existing commitments. Losing bidders cannot view the selected job.

### Time and money rules

Each rule is enforced in [domain.mjs](../server/domain.mjs), listed for users in [terms.js](../public/terms.js), and checked in [constraints.test.mjs](../tests/constraints.test.mjs).

- A window takes requests, invitations, bids and acceptances until 30 minutes before it ends, even after it starts.
- A worker has one job at a time per window. Reporting it done frees the rest of that window. A report made before the window starts frees nothing until the customer confirms. Pausing or sending the work back holds the worker again.
- The same customer can't book the same repair twice for the same time.
- A bid's arrival time and length must fit inside the window. A bid can be edited until one is chosen, and the customer can only accept the price they saw.
- Up to three photos per request, as JPEGs of at most 1280 pixels and 300 KB, with location removed. Only people who can see the job can open them. They can't be removed once a worker has bid, and cancelling deletes them.
- A worker can leave a job until they report it done, and must give a reason. The next worker can't see the earlier prices or messages.
- A customer can send reported work back. After approving a quote they can cancel only once the window has ended.
- Accounts record which version of the terms they accepted. Raising `TERMS` in [shared.mjs](../server/shared.mjs) asks everyone again before they can act.

## Data and operations

- The server validates actor, booking revision and allowed fields. Actions use idempotency keys. Concurrent bids from the same bidding round are accepted independently. Messages do not invalidate a quoted price. SQLite stores accounts, sessions, command keys, photos and the shared workspace. Clients receive a role-specific view.
- Photos are cropped to a square of at most 300 pixels per side. The server stores small JPEGs separately and checks profile access on reads. Phone numbers are visible only after opt-in. Anyone eligible to see a worker's profile can see the shared number, including before assignment. Email stays private.
- The task and public description are visible to eligible workers. Keep private directions and numbers out of those fields. An assigned worker can see the customer name and private note. Assigned participants can read the conversation. Messages, notes and photographs persist on the server. They are not end-to-end encrypted. A completed job's review appears on the worker profile.
- Keep the data directory private. Set `DATABASE_PATH` for a different persistent SQLite file, `PORT` for the listening port and `HOST` for the bind address. Local development binds to loopback. If deploying behind HTTPS, set `PUBLIC_ORIGIN` to the exact public origin without a trailing slash. Terminate TLS upstream and review proxy limits. The limiter allows each address 240 API requests and 12 sign-ins or registrations a minute. On Cloudflare it uses the visitor’s own address, so people on the same Wi-Fi still share one limit. The Node server uses the connecting socket address, so **behind another proxy such as Render’s, all visitors can share one limit**.
- On Cloudflare, one [Durable Object](https://developers.cloudflare.com/durable-objects/) holds all accounts, photos and bookings in its own SQLite database. Deploys and restarts keep the data. Deleting the Worker, or its entry under `migrations` in `wrangler.jsonc`, deletes it. All bookings share one database row, which Cloudflare caps at 8 MB. The database does not copy anything from an earlier Vercel or Render site.
- To back up a Node server, stop it, copy the database and any SQLite sidecar files together to protected storage, then verify restoration against an isolated path. Never publish the data folder, local logs, drafts or environment files.

## Before public launch

The local application supports the booking workflow. Public deployment, email and phone verification, password recovery, worker vetting, outbound notifications, moderation and staffed dispute handling remain open. A pause does not alert staff. The work receipt records the agreed price and completion, with no payment processing. Establish consent, retention and deletion practices before collecting real customer data.

The single SQLite workspace is read as a JSON snapshot. Benchmark realistic job volumes and concurrent edits before scaling. Plan normalised booking and messaging storage, paging, backup automation, monitoring and a restore drill. Check real phones, assistive technologies, low bandwidth and production HTTPS configuration before launch.

## Verification

- The syntax and local asset checker passed. All 104 Node tests passed, including fresh approvals, role boundaries, a restart with active bids and repeated operations.
- The homepage check covered search, the no-match state, all 15 repair links, the example quote, touch targets, reduced motion and layout between 320 and 1920 pixels.
- An axe scan found no violations on 24 page states at 390 and 1440 px, including every booking stage and the main dialogs.
- The Playwright walkthrough used a fresh in-memory server and three isolated Chrome contexts. It exercised customer registration on submit, both role logins, profile uploads and consent, search, a direct decline and acceptance, a private message, a revised quote, both completion steps, reloading, history, printing, a rating, two concurrent bids, declining a revision, pausing and resuming, an empty directory, rescheduling and cancellation.
- Checked keyboard search, the selected day under forced colours, and text sizes of 125% and 200% on a 320 px viewport.
- The worst-case check created eight workers and 29 bookings through the API with long, one-letter, Devanagari, Arabic and Vietnamese names, maximum prices and full-length notes. Nine views held at 320, 390, 820 and 1440 px.
- Checked the main layouts at 320 × 568, 390 × 844 and 1440 × 960. The revision actions and hold notice were in view at all three sizes for the ₹650 to ₹700 example. The screenshots use test uploads, simulated viewports and fictional accounts. They are separate from the application database.
- The same walkthrough passed on Cloudflare’s runtime (`wrangler dev`) on a local machine, along with registration, sign-in, photo, repeated-request, refused-change and restart checks. A live Cloudflare deployment has not been checked. Confirm there that creating an account works, because password checks need more processing time than a plain free Worker allows; they run in the Durable Object, whose documented limit is 30 seconds.
