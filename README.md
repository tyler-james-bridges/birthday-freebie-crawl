# Birthday Freebie Crawl

Phone-first field guide for verified birthday freebies. Defaults to Gilbert, AZ. Built with Next.js App Router, TypeScript, and Tailwind CSS for zero-config Vercel deploys.

## What it does

- Groups offers by walk-in, current member, open signup, unconfirmed timing, advance signup and restricted offers.
- Saves the program IDs selected in **My memberships** in this browser. Remove individual memberships or use **Clear all**. Route stops are separate and last for the session.
- Shows eligible signups and separate welcome offers in **Join**. Confirm any reward in the brand’s app or at the store.
- Shows rule summaries, signup cutoffs, claim windows, and source URLs.
- Checks any local spot URL through Firecrawl `/scrape` JSON extraction (`POST /api/verify`).
- Prints a haul receipt PNG, a Google Maps multi-stop route, and an `.ics` reminder at least 30 days in advance.
- Serves `/SKILL.md`, `/llms.txt`, and `/api/crawl` for agents.
- Human mode is the readable crawl planner. Agent mode is a live handoff console with a copyable prompt, crawl JSON, and curl snippets.

## Local setup

```bash
npm install
cp .env.example .env.local
# optional: set FIRECRAWL_API_KEY for live verification
npm run dev
```

Live checks return HTTP 503 until `FIRECRAWL_API_KEY` is set. The registry crawl does not need the key.

## Scripts

```bash
npm run test
npm run build
npm run verify:registry
```

`verify:registry` scrapes each brand `sourceUrl` with Firecrawl and writes `verifiedAt`, `verifiedBy`, and extracted quotes back to `src/data/registry.json`.

## Agent surface

```
Read https://<origin>/SKILL.md and plan my birthday crawl for 12-21 in Gilbert, AZ.
```

Use `/api/crawl?birthday=12-21&city=Gilbert%2C%20AZ&members=starbucks,dutch-bros` to include existing memberships. `member` contains self-reported memberships with potential birthday rewards. `join` means signup is open. `check` means the signup timing is uncertain. `missed` covers only closed enrollment windows. The Join filter also shows programs from `check` with a separate `welcomeOffer`.

The agent prompt and Agent mode include visible memberships. The calendar request sends relevant memberships to omit them from enrollment reminders. The receipt request sends only checked stops and their membership IDs. Shared links and copied prompts may reveal these choices.

`/api/crawl` still returns `bsList` for older clients. The same brands are also available as `notActuallyFree`.

## Deploy

Import the repo on Vercel. Add `FIRECRAWL_API_KEY` if you want live local verification.
