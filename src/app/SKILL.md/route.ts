const SKILL = `---
name: birthday-freebie-crawl
description: Plan a verified birthday freebie crawl from Birthday Freebie Crawl. Use when the user wants birthday freebies, a crawl route, BS detection, or a 30-day signup reminder.
---

# Birthday Freebie Crawl

Use this skill to plan a birthday freebie crawl from live, sourced rules. Do not invent dollar amounts, quotes, or URLs.

## When to use

- The user asks what free birthday food, drinks, or gifts they can claim.
- The user wants a Maps route of birthday stops.
- The user wants a reminder to join rewards programs before cutoff dates.
- The user pastes a local restaurant URL and asks whether a birthday perk exists.

## Endpoints

Replace \`ORIGIN\` with this site's origin.

1. Read this file: \`GET ORIGIN/SKILL.md\`
2. Index: \`GET ORIGIN/llms.txt\`
3. Crawl plan: \`GET ORIGIN/api/crawl?birthday=MM-DD&city=CITY\`
4. Live local check: \`POST ORIGIN/api/verify\` with JSON \`{ "url": "https://example.com" }\`
5. Receipt PNG: \`GET ORIGIN/api/receipt?birthday=MM-DD&city=CITY&stops=id1,id2\`
6. Calendar reminder: \`GET ORIGIN/api/ics?birthday=MM-DD&city=CITY\`

## How to call \`/api/crawl\`

Example:

\`\`\`
GET /api/crawl?birthday=12-21&city=Gilbert%2C%20AZ
\`\`\`

The JSON includes:

- \`daysUntilBirthday\` and \`countdown\` (\`TODAY\`, \`TOMORROW (1 DAY)\`, or \`IN N DAYS\`)
- \`walkIn\`: claimable on the birthday with ID and no advance signup
- \`member\`: claimable if the user already has the rewards account, or if \`daysUntilBirthday\` still clears the signup cutoff
- \`missed\`: cutoff already passed for this birthday, plus BS offers
- \`bsList\`: nerfed or fake-feeling offers stamped \`BS\`
- \`mapsUrl\` and \`mapsUrlMobile\` (mobile routes cap at 5 stops)
- \`icsUrl\`
- every brand's verbatim \`quote\`, \`sourceUrl\`, \`verifiedAt\`, \`claimWindow\`, and \`signupCutoffLabel\`

## How to interpret verdicts

- \`FREE\`: a real no-purchase birthday item, according to the quoted rule
- \`NEEDS $\`: a birthday perk that still requires spend, a prior purchase, or a paid transaction
- \`BS\`: points multipliers, discontinued freebies, or tier-gated crumbs that are not a real freebie
- \`MISSED\`: the advance signup window for this birthday has already closed
- \`NO PERK FOUND\`: live verification found no birthday perk on that page

Always quote the \`quote\` field. Prefer official \`sourceUrl\` values. If \`sourceType\` is \`tracker\`, say the rule is tracker-sourced.

## Optional local verification

If the user names a local spot that is not in the registry:

1. \`POST /api/verify\` with the official URL.
2. If the response is HTTP 503, tell the user live checks need \`FIRECRAWL_API_KEY\` on the server. Do not invent a verdict.
3. Return the live \`verdict\`, \`quote\`, \`signupCutoff\`, \`claimWindow\`, and \`sourceUrl\`.

## Deliverable

Give the user:

1. A short crawl plan split into walk-in, member, and missed/BS.
2. The verbatim rule for each recommended stop.
3. The Google Maps route URL.
4. The \`.ics\` reminder link for advance-cutoff brands.
5. Honest notes: ID required, membership required, purchase required, or missed this year.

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
