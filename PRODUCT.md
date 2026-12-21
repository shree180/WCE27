# LocalWorks

LocalWorks connects households and neighbourhood repair workers in Shivaji Nagar. It supports plumbing, electrical and carpentry work. One booking records each handoff between customer and worker. [Design guide](DESIGN.md) · [Run locally](README.md) · [Operational limits](docs/operations.md)

## The booking promise

A customer searches by task, picks a visit window in India Standard Time and describes the repair. The visit fee is ₹0. The customer can open an eligible worker’s profile and invite them, or ask available workers for private bids. Profiles reflect actual account data and reviews from completed work. Contacts follow sharing settings.

Workers choose whether to receive offers. A direct invitation goes to the person the customer selected. If declined, the customer can choose someone else. For bids, choosing a proposal still requires the customer to approve the quote. The existing automatic offer rules remain separate from these customer choices.

Both parties see the scope, labour, parts, visit fee and total. Every revision requires a reason and a fresh decision, even at the same price or a lower price. A declined revision leaves work on hold. Pausing and resuming cannot approve a quote. The assigned worker marks approved work done. The customer separately confirms it. The shared receipt records the agreed work and price. Payment is handled separately.

## When a plan changes

Keep the repair details when changing the window. Make rescheduling, bidding and cancellation visible if no one matches. Explain when a change removes an existing bid. Keep the original approval and revision history for reference. Only the person who paused a booking can resume it.

## Product checks

A customer should be able to find a named worker without opening bidding, identify what changed in a quote, decline without ambiguity and reopen the agreed receipt. A worker should see the location, time and reason for a visit offer before deciding. Private notes must stay private until assignment. Avoid fictitious demand, unearned verification claims, guarantees of arrival and claims that the app collects money.
