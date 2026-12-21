import { DEFAULT_BIRTHDAY, DEFAULT_CITY, parseBirthdayParam } from "@/lib/birthday";
import { normalizeCity } from "@/lib/city";
import { mergeMemberships, memberIdsFromQuery } from "@/lib/memberships";
import type { BirthdayInput } from "@/lib/types";

export interface CrawlQueryInput {
  birthday?: string | string[] | null;
  city?: string | string[] | null;
  members?: string | string[] | null;
}

export interface HydratedCrawlQuery {
  birthday: BirthdayInput;
  city: string;
  queryMemberIds: string[];
  memberIds: string[];
}

export function firstQueryValue(value: string | string[] | null | undefined): string | null {
  const raw = Array.isArray(value) ? value[0] : value;
  const trimmed = raw?.trim();
  return trimmed ? trimmed : null;
}

export function crawlQueryFromSearch(search: string): CrawlQueryInput {
  const params = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
  return {
    birthday: params.get("birthday"),
    city: params.get("city"),
    members: params.get("members"),
  };
}

export function hydrateCrawlQuery(
  query: CrawlQueryInput,
  savedMembers: readonly string[] = [],
  fallbackBirthday: BirthdayInput = DEFAULT_BIRTHDAY,
): HydratedCrawlQuery {
  const birthday = parseBirthdayParam(firstQueryValue(query.birthday)) ?? fallbackBirthday;
  const city = normalizeCity(firstQueryValue(query.city) ?? "") || DEFAULT_CITY;
  const members = firstQueryValue(query.members);
  const queryMemberIds = members
    ? memberIdsFromQuery(new URLSearchParams({ members }))
    : [];
  return {
    birthday,
    city,
    queryMemberIds,
    memberIds: mergeMemberships(savedMembers, queryMemberIds),
  };
}
