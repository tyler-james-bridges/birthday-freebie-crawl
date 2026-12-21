# Birthday Freebie Crawl

Phone-first thermal receipt for verified birthday freebies. Defaults to Gilbert, AZ. Built with Next.js App Router, TypeScript, and Tailwind CSS for zero-config Vercel deploys.

## What it does

- Computes `daysUntilBirthday` and sorts offers into walk-in, member, and missed/BS buckets.
- Shows verbatim rules, signup cutoffs, claim windows, and source URLs.
- Checks any local spot URL through Firecrawl `/scrape` JSON extraction (`POST /api/verify`).
- Prints a haul receipt PNG, a Google Maps multi-stop route, and a 30-day `.ics` reminder.
- Serves `/SKILL.md`, `/llms.txt`, and `/api/crawl` for agents.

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
Read https://<origin>/SKILL.md and plan my birthday crawl for 12-21 in Gilbert, AZ
```

## Deploy

Import the repo on Vercel. Add `FIRECRAWL_API_KEY` if you want live local verification.
