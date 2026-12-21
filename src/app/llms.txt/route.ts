const LLMS = `# Birthday Freebie Crawl

> Verified birthday freebies, a check for offers that are not actually free, a haul receipt PNG, and crawl planning for agents.

- Health: /api/health
- Skill: /SKILL.md
- Crawl JSON: /api/crawl?birthday=MM-DD&city=Gilbert%2C%20AZ
- Live scrape via Firecrawl: POST /api/verify  { "url": "https://..." }
- Receipt PNG: /api/receipt?birthday=MM-DD&city=CITY&stops=id1,id2
- Calendar reminder: /api/ics?birthday=MM-DD&city=CITY

Append &members=id1,id2 for restaurant apps the visitor already has on the crawl, receipt and calendar endpoints. Only include checked apps on the receipt.
Read /SKILL.md before planning a crawl. Registry rules are summaries. Distinguish welcome offers from birthday rewards and new enrollment deadlines from redemption dates.

## Auto-enroll playbook

- Crawl JSON includes \`signupSurface\` (\`web\`, \`app-only\`, \`walk-in\`) and \`enrollableWebBrands\`.
- Enroll only unchecked \`signupSurface: "web"\` brands after the user confirms the list.
- Use the visitor's own browser and profile details. Pause for SMS/2FA, captcha, or final submit consent. Never fabricate personal info.
- For \`app-only\` brands, hand over \`signupUrl\` and a phone-install reminder. Do not scrape the App Store.
- After enrollment, return https://birthday-freebie-crawl.vercel.app/?birthday=MM-DD&city=...&members=id1,id2 so those apps are pre-checked.
`;

export async function GET(): Promise<Response> {
  return new Response(LLMS, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=300",
    },
  });
}
