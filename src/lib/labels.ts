import type { LiveVerdict, StampVerdict } from "@/lib/types";

export function displayStamp(stamp: StampVerdict | LiveVerdict): string {
  switch (stamp) {
    case "FREE":
      return "FREE";
    case "NEEDS $":
      return "PURCHASE REQ";
    case "BS":
      return "NOT FREE";
    case "MISSED":
      return "MISSED";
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
      return "free";
    case "NEEDS $":
      return "needs";
    case "BS":
    case "NO PERK FOUND":
      return "not-free";
    case "MISSED":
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

export function isSelectableStop(bucket: "walkIn" | "member" | "missed" | "notActuallyFree"): boolean {
  switch (bucket) {
    case "walkIn":
    case "member":
      return true;
    case "missed":
    case "notActuallyFree":
      return false;
    default: {
      const exhaustive: never = bucket;
      return exhaustive;
    }
  }
}

export function stopsLabel(count: number): string {
  if (count === 0) return "0 stops";
  if (count === 1) return "1 stop selected";
  return `${count} stops selected`;
}
