import type { BucketId, LiveVerdict, SignupSurface, StampVerdict } from "@/lib/types";

export function displayStamp(stamp: StampVerdict | LiveVerdict): string {
  switch (stamp) {
    case "FREE":
      return "FREE";
    case "JOIN":
      return "SIGN UP";
    case "TOMORROW":
    case "CHECK":
      return stamp;
    case "NEEDS $":
      return "PURCHASE REQ";
    case "BS":
      return "NOT FREE";
    case "MISSED":
      return "PRIOR SIGNUP";
    case "NEXT YEAR":
      return "NEXT YEAR";
    case "NO PERK FOUND":
      return "NO PERK";
    default: {
      const exhaustive: never = stamp;
      return exhaustive;
    }
  }
}

export function stampTone(
  stamp: StampVerdict | LiveVerdict,
): "free" | "needs" | "not-free" | "missed" {
  switch (stamp) {
    case "FREE":
    case "JOIN":
    case "TOMORROW":
      return "free";
    case "NEEDS $":
      return "needs";
    case "BS":
    case "NO PERK FOUND":
      return "not-free";
    case "MISSED":
    case "NEXT YEAR":
    case "CHECK":
      return "missed";
    default: {
      const exhaustive: never = stamp;
      return exhaustive;
    }
  }
}

export function localityLine(locality: "LOCAL" | "NATIONAL", local?: string): string {
  const scope = locality === "LOCAL" ? "Local" : "National";
  return local ? `${scope} · ${local}` : scope;
}

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

export function formatBirthdayShort(month: number, day: number): string {
  return `${MONTHS[month - 1]} ${day}`;
}

export function firecrawlResultLabel(cached: boolean): string {
  return cached ? "Cached Firecrawl result" : "Verified live with Firecrawl";
}

export function isSelectableStop(bucket: BucketId): boolean {
  return bucket === "walkIn" || bucket === "member";
}

export function signupSurfaceCue(surface: SignupSurface): string | null {
  switch (surface) {
    case "web":
      return "Web signup. Your agent can enroll you.";
    case "app-only":
      return "App only. Install the app on your phone.";
    case "walk-in":
      return null;
    default: {
      const exhaustive: never = surface;
      return exhaustive;
    }
  }
}
