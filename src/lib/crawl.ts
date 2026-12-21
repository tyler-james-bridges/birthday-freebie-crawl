import {
  DEFAULT_CITY,
  DEFAULT_TIMEZONE,
  formatBirthdayParam,
  ymdToIso,
} from "@/lib/birthday";
import { classifyRegistry } from "@/lib/classify";
import { mapsQueryForBrand, normalizeCity } from "@/lib/city";
import { buildMapsRoute } from "@/lib/maps";
import { isSelectableStop } from "@/lib/labels";
import { REGISTRY } from "@/lib/registry";
import type { BirthdayInput, ClassifiedBrand, CrawlPlan } from "@/lib/types";

export function selectedStops(plan: CrawlPlan, ids: readonly string[]): ClassifiedBrand[] {
  return plan.brands.filter((brand) => ids.includes(brand.id) && isSelectableStop(brand.bucket));
}

export function listEnrollableWebBrands(brands: readonly ClassifiedBrand[]): ClassifiedBrand[] {
  return brands
    .filter((brand) => !brand.isMember && brand.signupSurface === "web" && Boolean(brand.signupUrl))
    .slice()
    .sort((left, right) => Number(right.stillOpen) - Number(left.stillOpen));
}

export function buildCrawlPlan(options: {
  birthday: BirthdayInput;
  city?: string;
  now?: Date;
  timeZone?: string;
  origin?: string;
  memberIds?: readonly string[];
}): CrawlPlan {
  const city = normalizeCity(options.city || DEFAULT_CITY) || DEFAULT_CITY;
  const timeZone = options.timeZone ?? DEFAULT_TIMEZONE;
  const now = options.now ?? new Date();
  const { today, nextBirthday, ...classified } = classifyRegistry(
    REGISTRY,
    options.birthday,
    city,
    now,
    timeZone,
    options.memberIds,
  );
  const birthdayParam = formatBirthdayParam(options.birthday);
  const routeStops = classified.walkIn.map((brand) => ({
    name: brand.name,
    query: mapsQueryForBrand(brand, city),
  }));
  const maps = buildMapsRoute(routeStops);
  const mapsMobile = buildMapsRoute(routeStops, { mobile: true });
  const origin = options.origin?.replace(/\/$/, "") ?? "";
  const calendar = new URLSearchParams({ birthday: birthdayParam, city });
  if (classified.member.length) {
    calendar.set("members", classified.member.map((brand) => brand.id).join(","));
  }

  return {
    ...classified,
    birthday: birthdayParam,
    city,
    timezone: timeZone,
    asOf: ymdToIso(today),
    nextBirthday: ymdToIso(nextBirthday),
    bsList: classified.notActuallyFree,
    enrollableWebBrands: listEnrollableWebBrands(classified.brands),
    mapsUrl: maps.url,
    mapsUrlMobile: mapsMobile.url,
    mapsNote: mapsMobile.note,
    icsUrl: `${origin}/api/ics?${calendar}`,
  };
}
