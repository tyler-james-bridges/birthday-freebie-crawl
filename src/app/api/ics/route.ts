import { DEFAULT_BIRTHDAY, DEFAULT_CITY, parseBirthdayParam } from "@/lib/birthday";
import { normalizeCity } from "@/lib/city";
import { buildBirthdayIcs } from "@/lib/ics";
import { REGISTRY } from "@/lib/registry";

export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const birthday =
    parseBirthdayParam(url.searchParams.get("birthday")) ?? DEFAULT_BIRTHDAY;
  const city = normalizeCity(url.searchParams.get("city") || DEFAULT_CITY) || DEFAULT_CITY;
  const ics = buildBirthdayIcs({
    birthday,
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
