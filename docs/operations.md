# LocalWorks release notes

## Scope

This build runs locally. It serves one neighbourhood and three trades. Day and time selection uses India Standard Time. The customer journey uses Daylight. Worker invitations use Blueprint. [Design guidance](../DESIGN.md) covers both. The headline loops through three words and the repair strip pauses on hover. The header of the repairs list and the hero have synchronised pause controls. Reduced motion keeps the title still and shows a static list. The illustrated kitchen links directly to cupboard repair, light fitting and leaking tap. The tap picker uses a still with native radio choices and a text preview. Other repairs use the same job description fields.

Public text assets of at least 1 KiB use gzip when the client advertises support. The trade picker loads on first use. If the download takes longer than 180 ms, the selected trade shows an opening message. The native request route remains available if the picker cannot load.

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

## Data and operations

- The server validates actor, booking revision and allowed fields. Actions use idempotency keys. Concurrent bids from the same bidding round are accepted independently. Messages do not invalidate a quoted price. SQLite stores accounts, sessions, command keys, photos and the shared workspace. Clients receive a role-specific view.
- Photos are cropped to a square of at most 300 pixels per side. The server stores small JPEGs separately and checks profile access on reads. Phone numbers are visible only after opt-in. Anyone eligible to see a worker's profile can see the shared number, including before assignment. Email stays private.
- The task and public description are visible to eligible workers. Keep private directions and numbers out of those fields. An assigned worker can see the customer name and private note. Assigned participants can read the conversation. Messages, notes and photographs persist on the server. They are not end-to-end encrypted. A completed job's review appears on the worker profile.
- Keep the data directory private. Set `DATABASE_PATH` for a different persistent SQLite file, `PORT` for the listening port and `HOST` for the bind address. Local development binds to loopback. If deploying behind HTTPS, set `PUBLIC_ORIGIN` to the exact public origin without a trailing slash. Terminate TLS upstream and review proxy limits. The current limiter uses the connecting socket address.
- To back up, stop the server, copy the database and any SQLite sidecar files together to protected storage, then verify restoration against an isolated path. Never publish the data folder, local logs, drafts or environment files.

## Before public launch

The local application supports the booking workflow. Public deployment, email and phone verification, password recovery, worker vetting, outbound notifications, moderation and staffed dispute handling remain open. A pause does not alert staff. The work receipt records the agreed price and completion, with no payment processing. Establish consent, retention and deletion practices before collecting real customer data.

The single SQLite workspace is read as a JSON snapshot. Benchmark realistic job volumes and concurrent edits before scaling. Plan normalised booking and messaging storage, paging, backup automation, monitoring and a restore drill. Check real phones, assistive technologies, low bandwidth and production HTTPS configuration before launch.

## Verification

- The syntax and local asset checker passed. All 82 Node tests passed, including fresh approvals, role boundaries, a restart with active bids and repeated operations.
- The homepage browser check observed two full headline cycles and checked hover, resume, keyboard order, touch shortcuts, worker registration access, the FAQ, reduced motion and layout between 320 and 1600 pixels. The [motion preview](screens/home-motion.webp) is a short Chrome screen recording with the pointer position drawn over it.
- The Playwright walkthrough used a fresh in-memory server and three isolated Chrome contexts. It exercised customer registration on submit, both role logins, profile uploads and consent, search, a direct decline and acceptance, a private message, a revised quote, both completion steps, reloading, history, printing, a rating, two concurrent bids, declining a revision, pausing and resuming, an empty directory, rescheduling and cancellation.
- Checked slow first use of the catalogue, keyboard focus on Search and Clear, Escape return to the trade, the selected day under forced colours, and text sizes of 125% and 200% on a 320 px viewport. The local server sent 160,994 compressed bytes for the 480,177-byte trade picker.
- Checked the main layouts at 320 × 568, 390 × 844 and 1440 × 960. The revision actions and hold notice were in view at all three sizes for the ₹650 to ₹700 example. The screenshots use test uploads, simulated viewports and fictional accounts. They are separate from the application database.
