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
    case "CHECK":
      return "missed";
    default: {
      const exhaustive: never = stamp;
      return exhaustive;
    }
  }
}

export function localityLine(locality: "LOCAL" | "NATIONAL", local?: string): string {
  if (locality === "LOCAL" && local && /\bgilbert\b/i.test(local)) {
    return `Gilbert local bonus · ${local}`;
  }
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

export function displayCountdown(daysUntil: number): string {
  if (daysUntil === 0) return "TODAY";
  if (daysUntil === 1) return "TOMORROW · 1 DAY";
  return `IN ${daysUntil} DAYS`;
}

export function countdownPill(daysUntil: number, month: number, day: number): string {
  const date = formatBirthdayShort(month, day);
  if (daysUntil === 0) return `Today · ${date}`;
  if (daysUntil === 1) return `Tomorrow · ${date}`;
  return `In ${daysUntil} days · ${date}`;
}

export function isSelectableStop(bucket: BucketId): boolean {
  return bucket === "walkIn" || bucket === "member";
}

export function signupSurfaceCue(surface: SignupSurface): string | null {
  switch (surface) {
    case "web":
      return "Web signup · agent can enroll";
    case "app-only":
      return "App only · install on phone";
    case "walk-in":
      return null;
    default: {
      const exhaustive: never = surface;
      return exhaustive;
    }
  }
}

export function stopsLabel(count: number): string {
  if (count === 0) return "0 stops";
  if (count === 1) return "1 stop selected";
  return `${count} stops selected`;
}
