# LocalWorks

A neighbourhood repair marketplace for Shivaji Nagar. Search by task or pick one of 15 repairs. The customer and worker share a single booking.

[Design guide](DESIGN.md) · [Open the screenshot gallery](docs/preview.html) · [Example work receipt](docs/screens/receipt.pdf) · [Release notes and limits](docs/operations.md)

## Start locally

Use Node.js 24. No package installation or build is needed to run the checked-in web application. From this directory in PowerShell run

```powershell
$env:PORT = '4427'
node server/index.mjs
```

Open [LocalWorks](http://127.0.0.1:4427). Without a port setting the server listens on 4396. The local database is created automatically under `data/localworks.sqlite`. The old LocalWorks folder and database remain separate.

## Deploy

The repository includes a Render Blueprint for a free Node.js 24 web service. Deploy it from the Render dashboard, then confirm the service URL matches `PUBLIC_ORIGIN` in `render.yaml`. Render's free filesystem is ephemeral, so the SQLite database may reset after deploys or restarts; use a paid persistent disk for reliable data.

## Homepage

Six things in the kitchen are broken. Tap one to repair it and book that job, search, or choose from all 15 repairs. **When suits you?** moves the sun and carries the chosen time into the request.

The quote, the people and the job cards further down are examples. They are labelled on the page and save nothing.

## First booking

1. In a separate browser profile or private window, select **For workers** or **Sign in → Worker**. Create a worker account with a unique email and choose a trade. Opt in, then add a photo, years of experience and a description. Phone sharing is optional. A worker can change availability from Jobs.
2. In your regular browser, search **kitchen faucet** and select **Leaking tap**. Choose a future time, add job details if needed and select **Find workers**. Sign in or create a customer account. The two accounts use different emails. Tabs in one browser profile share a login.
3. Compare matching profiles. **Hire** opens a confirmation for a single invitation. The worker can accept or decline. **Invite bids** lets available workers in the same trade make private estimates. Selecting a bid closes bidding and creates a quote for separate approval. If nobody is available, change the time or leave bidding open. No worker profiles or reviews are preloaded.
4. The visit fee is ₹0. A worker can quote ₹500 labour and ₹150 parts. After the customer approves, change the parts to ₹200 and give the reason “New washer kit”. The new ₹700 total requires a new decision. Declining leaves work on hold until another quote is approved.
5. The assigned pair can use **Visit messages** to coordinate. The worker marks the job done, then the customer confirms it. Open **Print / save PDF** on the shared receipt. Only the customer can publish one rating per completed job. Arrange payments separately.

The app checks for changes every nine seconds when the tab is visible and no form or dialog is active. Refresh after a handoff for an immediate update.

## Checks

```powershell
node scripts/check.mjs
node --test tests/*.test.mjs
```

The optional browser checks use Chrome and Playwright 1.62.1. To use Playwright's own Chromium, set `LOCALWORKS_BROWSER_CHANNEL` to an empty string.

Run `node scripts/browser.cjs` for the full walkthrough. It starts an isolated in-memory server, creates temporary customer and worker accounts, and saves captures to `docs/screens`. Set `LOCALWORKS_SCREENSHOT_PATH` to change that destination. No test data is added to the normal server.

Run `node scripts/home-browser.cjs` for search, all repair links, the example quote, touch targets, reduced motion and responsive layout.

Run `node scripts/worst-case-browser.cjs` to fill every screen with long, one-letter and non-Latin names, maximum prices, full-length notes and a 29-booking history. It checks for overflow, small targets and raw values at four widths. Set `LOCALWORKS_SCREENSHOT_PATH` to keep the captures.

Run `node scripts/access-browser.cjs` to check larger text, keyboard search, long names, five-digit prices and forced-colour selection. Set the environment variable `LOCALWORKS_LARGE_TEXT` to `1` for 200% text instead of 125%.

There is no build step and no runtime dependency. The kitchen pictures are already rendered. See [asset credits](docs/assets.md) to change them.
