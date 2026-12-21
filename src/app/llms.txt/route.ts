const LLMS = `# Birthday Freebie Crawl

> Verified birthday freebies, not-actually-free detection, haul receipt share card, and agent crawl planning.

- Health: /api/health
- Skill: /SKILL.md
- Crawl JSON: /api/crawl?birthday=MM-DD&city=Gilbert%2C%20AZ
- Live local verification: POST /api/verify  { "url": "https://..." }
- Receipt PNG: /api/receipt?birthday=MM-DD&city=CITY&stops=id1,id2
- Calendar reminder: /api/ics?birthday=MM-DD&city=CITY

Append &members=id1,id2 for restaurant apps the visitor already has on the crawl, receipt and calendar endpoints. Only include checked apps on the receipt.
Read /SKILL.md before planning a crawl. Registry rules are summaries. Distinguish welcome offers from birthday rewards and new enrollment deadlines from redemption dates.
`;

export async function GET(): Promise<Response> {
  return new Response(LLMS, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=300",
    },
  });
}
