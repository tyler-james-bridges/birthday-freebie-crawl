import { DEFAULT_BIRTHDAY, parseBirthdayParam } from "@/lib/birthday";
import { buildCrawlPlan } from "@/lib/crawl";
import { requestOrigin } from "@/lib/errors";

export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const birthday =
    parseBirthdayParam(url.searchParams.get("birthday")) ?? DEFAULT_BIRTHDAY;
  const city = url.searchParams.get("city") ?? undefined;
  const plan = buildCrawlPlan({
    birthday,
    city,
    origin: requestOrigin(request),
  });
  return Response.json(plan);
}
