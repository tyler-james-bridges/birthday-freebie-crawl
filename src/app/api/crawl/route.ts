import { memberIdsFromQuery } from "@/lib/memberships";
import { resolveBirthdayQuery } from "@/lib/birthday";
import { buildCrawlPlan } from "@/lib/crawl";
import { requestOrigin } from "@/lib/errors";

export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const resolved = resolveBirthdayQuery(url.searchParams.get("birthday"));
  if (!resolved.ok) {
    return Response.json({ error: resolved.error }, { status: 400 });
  }
  const city = url.searchParams.get("city") ?? undefined;
  const plan = buildCrawlPlan({
    birthday: resolved.birthday,
    memberIds: memberIdsFromQuery(url.searchParams),
    city,
    origin: requestOrigin(request),
  });
  return Response.json(plan);
}
