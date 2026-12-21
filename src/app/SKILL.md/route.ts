const SKILL = `---
name: birthday-freebie-crawl
description: Plan a verified birthday freebie crawl from Birthday Freebie Crawl. Use when the user wants birthday freebies, a crawl route, not-actually-free detection, or an advance signup reminder.
---

# Birthday Freebie Crawl

Use this skill to plan a birthday freebie crawl from the registry. Do not invent dollar amounts, quotes, or URLs.

## When to use

- The user asks what free birthday food, drinks, or gifts they can claim.
- The user wants a Maps route of birthday stops.
- The user wants a reminder to join rewards programs before cutoff dates.
- The user pastes a local restaurant URL and asks whether a birthday perk exists.

## Endpoints

Replace \`ORIGIN\` with this site's origin.

1. Health: \`GET ORIGIN/api/health\`
2. Read this file: \`GET ORIGIN/SKILL.md\`
3. Index: \`GET ORIGIN/llms.txt\`
4. Crawl plan: \`GET ORIGIN/api/crawl?birthday=MM-DD&city=CITY\`
5. Live scrape via Firecrawl: \`POST ORIGIN/api/verify\` with JSON \`{ "url": "https://example.com" }\`
6. Receipt PNG: \`GET ORIGIN/api/receipt?birthday=MM-DD&city=CITY&stops=id1,id2\`
7. Calendar reminder: \`GET ORIGIN/api/ics?birthday=MM-DD&city=CITY\`

## How to call \`/api/crawl\`

Example:

\`\`\`
GET /api/crawl?birthday=12-21&city=Gilbert%2C%20AZ
\`\`\`

If the user has named restaurant rewards apps they already have, append \`&members=starbucks,dutch-bros\` with their actual program IDs to the crawl and calendar calls. On the receipt, include only those app IDs for the selected stops. Do not infer an existing rewards app from the date or schedule a stop until the user confirms the reward.

The crawl response has these fields.

- \`daysUntilBirthday\` and \`countdown\` (\`TODAY\`, \`TOMORROW (1 DAY)\`, or \`IN N DAYS\`)
- \`walkIn\`: claimable on the birthday with ID and no advance signup
- \`member\`: restaurant apps the user already has. Check \`guidance\`, prior purchases and account coupons
- \`join\`: restaurant signup is open. Use \`signupUrl\` and explain when the birthday reward may arrive
- \`check\`: birthday signup timing is unclear. Show any separate \`welcomeOffer\` with its purchase conditions
- \`missed\`: advance signup closed for a new signup. This says nothing about a reward for someone who already has the app
- \`notActuallyFree\`: chains people still visit after the freebie was removed or gated
- \`bsList\`: backwards-compatible alias of \`notActuallyFree\` (registry stamp remains \`BS\`)
- \`mapsUrl\` and \`mapsUrlMobile\` (mobile routes cap at 5 stops)
- \`icsUrl\`
- \`enrollableWebBrands\`: unchecked brands with \`signupSurface: "web"\` and a \`signupUrl\`. Open or upcoming cutoffs come first
- each brand's rule summary in \`quote\`, \`sourceUrl\`, \`verifiedAt\`, \`claimWindow\`, \`signupCutoffLabel\`, and \`signupSurface\` (\`web\`, \`app-only\`, or \`walk-in\`)

## Auto-enroll playbook

Use this when the visitor wants their own agent to enroll them in web-eligible restaurant rewards programs before a birthday.

1. Call \`GET /api/crawl?birthday=MM-DD&city=...&members=...\` with the visitor's actual app IDs. Filter to unchecked brands with \`signupSurface: "web"\` (or use \`enrollableWebBrands\`). Prioritize open or upcoming signup cutoffs.
2. Confirm the brand list with the user before creating any accounts.
3. Use the user's own browser and vault/profile details. Never fabricate personal info. Pause and ask the user for any SMS/2FA code, captcha, or final submit consent.
4. For \`signupSurface: "app-only"\` brands, do not scrape the App Store. Hand the user the direct \`signupUrl\` and a reminder to install the app on their phone.
5. After enrollment, return the pre-filled URL \`https://birthday-freebie-crawl.vercel.app/?birthday=MM-DD&city=...&members=<comma-separated-ids>\` so those apps are pre-checked on birthday morning. Include apps the visitor already had and every brand you enrolled.

## How to interpret verdicts

- \`FREE\`: a real no-purchase birthday item, under the listed conditions
- \`NEEDS $\`: a birthday perk that still requires spend, a prior purchase, or a paid transaction
- \`BS\`: points multipliers, discontinued freebies, or paid-tier perks. Tell the user this is **not actually free**.
- \`JOIN\`, \`TOMORROW\`, \`CHECK\`: signup guidance. A welcome offer and a birthday reward can have different dates. Use \`verdict\` for any purchase requirement
- \`NEXT YEAR\`: on the birthday, a chain that needs a week or a month of advance signup. The reward is likely next year
- \`MISSED\`: the advance signup window for this birthday has already closed
- \`NO PERK FOUND\`: live verification found no birthday perk on that page

Paraphrase registry summaries and link to the brand. Only live checks return an extracted quote. Prefer official \`sourceUrl\` values. If \`sourceType\` is \`tracker\`, say the rule is tracker-sourced.

## Optional local verification

If the user names a local spot that is not in the registry, \`POST /api/verify\` asks Firecrawl to scrape that page.

1. \`POST /api/verify\` with the official URL. Firecrawl returns the live quote.
2. If the response is HTTP 503, tell the user live checks need \`FIRECRAWL_API_KEY\` on the server. Do not invent a verdict.
3. Return the live \`verdict\`, \`quote\`, \`signupCutoff\`, \`claimWindow\`, and \`sourceUrl\`.

Invalid \`birthday\` query values return HTTP 400. \`POST /api/verify\` returns HTTP 400 for private, loopback, or otherwise unsafe URLs.

## What to return

Give the user:

1. Separate walk-ins, restaurant apps the user already has, new signups, unconfirmed timing, advance signup and restricted offers.
2. Give the conditions and source link for each stop.
3. Use the visitor's selected route if supplied. Otherwise the default Maps link includes only walk-ins.
4. Share the \`.ics\` reminder link for programs that still require enrollment.
5. Flag ID checks, purchase requirements, delayed rewards and limited stock.

Never fabricate a freebie that the quote does not support.
`;

export async function GET(): Promise<Response> {
  return new Response(SKILL, {
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Cache-Control": "public, max-age=300",
    },
  });
}
