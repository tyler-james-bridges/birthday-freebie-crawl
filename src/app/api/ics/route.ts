import { memberIdsFromQuery } from "@/lib/memberships";
import { DEFAULT_CITY, resolveBirthdayQuery } from "@/lib/birthday";
import { normalizeCity } from "@/lib/city";
import { buildBirthdayIcs } from "@/lib/ics";
import { REGISTRY } from "@/lib/registry";

export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const resolved = resolveBirthdayQuery(url.searchParams.get("birthday"));
  if (!resolved.ok) {
    return Response.json({ error: resolved.error }, { status: 400 });
  }
  const city = normalizeCity(url.searchParams.get("city") || DEFAULT_CITY) || DEFAULT_CITY;
  const ics = buildBirthdayIcs({
    birthday: resolved.birthday,
    memberIds: memberIdsFromQuery(url.searchParams),
    city,
    brands: REGISTRY,
    uidHost: new URL(request.url).host,
  });

  return new Response(ics, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="birthday-crawl-reminder.ics"`,
      "Cache-Control": "no-store",
    },
  });
}
