import { REGISTRY } from "@/lib/registry";

export const programs = REGISTRY.filter((brand) => brand.bucketMode !== "walk-in")
  .sort((a, b) => a.name.localeCompare(b.name, "en-US"));

export function knownMemberships(ids: unknown): string[] {
  if (!Array.isArray(ids)) return [];
  return programs.filter(({ id }) => ids.includes(id)).map(({ id }) => id);
}

export function mergeMemberships(saved: unknown, incoming: unknown): string[] {
  return knownMemberships([
    ...(Array.isArray(saved) ? saved : []),
    ...(Array.isArray(incoming) ? incoming : []),
  ]);
}

export function memberIdsFromQuery(params: URLSearchParams): string[] {
  return knownMemberships(params.get("members")?.split(",").map((id) => id.trim()));
}
