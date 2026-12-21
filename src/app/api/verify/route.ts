import { clientIp, scrubErrorMessage } from "@/lib/errors";
import { firecrawlConfigured, scrapeBirthdayPerk } from "@/lib/firecrawl";
import { verifyDailyCap, verifyIpLimiter } from "@/lib/rate-limit";
import { validatePublicHttpUrl } from "@/lib/ssrf";
import { verifyCache } from "@/lib/verify-store";

export async function POST(request: Request): Promise<Response> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "JSON body required: { url: string }" }, { status: 400 });
  }

  const urlValue =
    body && typeof body === "object" && "url" in body
      ? (body as { url: unknown }).url
      : undefined;

  if (typeof urlValue !== "string") {
    return Response.json({ error: "JSON body required: { url: string }" }, { status: 400 });
  }

  const validated = await validatePublicHttpUrl(urlValue);
  if (!validated.ok) {
    return Response.json({ error: validated.error }, { status: 400 });
  }

  const cached = verifyCache.get(validated.normalized);
  if (cached) {
    return Response.json({ ...cached, cached: true });
  }

  if (!firecrawlConfigured()) {
    return Response.json(
      { error: "Live local verification requires FIRECRAWL_API_KEY on the server." },
      { status: 503 },
    );
  }

  const ip = clientIp(request);
  if (!verifyIpLimiter.allow(ip)) {
    return Response.json(
      { error: "Rate limit exceeded. Try again later (5 live checks per hour)." },
      { status: 429 },
    );
  }

  if (!verifyDailyCap.allow()) {
    return Response.json(
      { error: "Daily live verification cap reached. Cached results still work." },
      { status: 429 },
    );
  }

  try {
    const result = await scrapeBirthdayPerk(
      validated.url.toString(),
      process.env.FIRECRAWL_API_KEY!.trim(),
    );
    verifyCache.set(validated.normalized, result);
    return Response.json({ ...result, cached: false });
  } catch (error) {
    return Response.json(
      { error: scrubErrorMessage(error) },
      { status: 502 },
    );
  }
}
