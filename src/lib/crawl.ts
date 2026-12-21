import {
  DEFAULT_CITY,
  DEFAULT_TIMEZONE,
  formatBirthdayParam,
  ymdToIso,
} from "@/lib/birthday";
import { classifyRegistry } from "@/lib/classify";
import { mapsQueryForBrand, normalizeCity } from "@/lib/city";
import { buildMapsRoute } from "@/lib/maps";
import { REGISTRY } from "@/lib/registry";
import type { BirthdayInput, ClassifiedBrand, CrawlPlan } from "@/lib/types";

export function defaultReceiptStops(plan: Pick<CrawlPlan, "walkIn" | "member">): ClassifiedBrand[] {
  return [...plan.walkIn, ...plan.member.filter((brand) => brand.stamp === "FREE")];
}

export function buildCrawlPlan(options: {
  birthday: BirthdayInput;
  city?: string;
  now?: Date;
  timeZone?: string;
  origin?: string;
}): CrawlPlan {
  const city = normalizeCity(options.city || DEFAULT_CITY) || DEFAULT_CITY;
  const timeZone = options.timeZone ?? DEFAULT_TIMEZONE;
  const now = options.now ?? new Date();
  const classified = classifyRegistry(REGISTRY, options.birthday, city, now, timeZone);
  const birthdayParam = formatBirthdayParam(options.birthday);
  const routeStops = [...classified.walkIn, ...classified.member].map((brand) => ({
    name: brand.name,
    query: mapsQueryForBrand(brand, city),
  }));
  const maps = buildMapsRoute(routeStops);
  const mapsMobile = buildMapsRoute(routeStops, { mobile: true });
  const origin = options.origin?.replace(/\/$/, "") ?? "";
  const icsPath = `/api/ics?birthday=${encodeURIComponent(birthdayParam)}&city=${encodeURIComponent(city)}`;
  const notActuallyFree = classified.notActuallyFree;

  return {
    birthday: birthdayParam,
    city,
    daysUntilBirthday: classified.daysUntilBirthday,
    countdown: classified.countdown,
    timezone: timeZone,
    asOf: ymdToIso(classified.today),
    nextBirthday: ymdToIso(classified.nextBirthday),
    walkIn: classified.walkIn,
    member: classified.member,
    missed: classified.missed,
    notActuallyFree,
    bsList: notActuallyFree,
    brands: classified.brands,
    mapsUrl: maps.url,
    mapsUrlMobile: mapsMobile.url,
    mapsNote: mapsMobile.note,
    icsUrl: origin ? `${origin}${icsPath}` : icsPath,
  };
}
