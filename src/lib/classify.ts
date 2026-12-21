import {
  DEFAULT_TIMEZONE,
  daysUntilBirthday,
  formatCountdown,
  getZonedYmd,
  monthPriorStillOpen,
  nextBirthdayYmd,
} from "@/lib/birthday";
import { brandVisibleInCity, localityLabel } from "@/lib/city";
import type {
  BirthdayInput,
  Brand,
  BucketId,
  ClassifiedBrand,
  CrawlBuckets,
  StampVerdict,
  Ymd,
} from "@/lib/types";

const WEEK_OR_MONTH_LEAD = new Set(["nothing-bundt-cakes", "culvers"]);

function needsWeekOrMonthLead(brand: Brand): boolean {
  if (brand.bucketMode === "month-prior") return true;
  if (brand.bucketMode === "cutoff" && brand.cutoffDays >= 7) return true;
  return WEEK_OR_MONTH_LEAD.has(brand.id);
}

function likelyNextYearGuidance(brand: Brand): string {
  if (brand.bucketMode === "unknown") {
    return "Likely next year. Join in the app and check your Rewards tab. Verify live with Firecrawl.";
  }
  return "Likely next year. Join in the app and check your Rewards tab.";
}

export function signupCutoffLabel(brand: Brand): string {
  const days = `${brand.cutoffDays} day${brand.cutoffDays === 1 ? "" : "s"}`;
  switch (brand.bucketMode) {
    case "walk-in":
      return "Walk in with ID";
    case "member":
    case "cutoff":
      return brand.cutoffDays <= 0
        ? "Rewards app required"
        : `Sign up at least ${days} before your birthday`;
    case "month-prior":
      return brand.cutoffDays > 0
        ? `Sign up before your birthday month and at least ${days} before your birthday`
        : "Sign up before your birthday month";
    case "unknown":
      return "Signup deadline unconfirmed";
    case "next-day":
      return "Birthday signups take until the next day";
    case "birthday-month":
      return "You can sign up during your birthday month. Activation time varies.";
    case "bs":
      return "No standard free birthday reward";
    default: {
      const exhaustive: never = brand.bucketMode;
      return exhaustive;
    }
  }
}

export function isSignupStillOpen(
  brand: Brand,
  daysUntil: number,
  today: Ymd,
  nextBirthday: Ymd,
): boolean {
  if (brand.verdict === "BS") return false;
  switch (brand.bucketMode) {
    case "walk-in":
    case "next-day":
    case "birthday-month":
      return true;
    case "bs":
    case "unknown":
      return false;
    case "month-prior":
      return monthPriorStillOpen(today, nextBirthday) && daysUntil >= brand.cutoffDays;
    case "member":
    case "cutoff":
      return daysUntil >= brand.cutoffDays;
    default: {
      const exhaustive: never = brand.bucketMode;
      return exhaustive;
    }
  }
}

export function classifyBrand(
  brand: Brand,
  daysUntil: number,
  today: Ymd,
  nextBirthday: Ymd,
  memberIds: readonly string[] = [],
): ClassifiedBrand {
  const stillOpen = isSignupStillOpen(brand, daysUntil, today, nextBirthday);
  const deadline = signupCutoffLabel(brand);
  const isMember = brand.bucketMode !== "walk-in" && memberIds.includes(brand.id);
  let bucket: BucketId;
  let stamp: StampVerdict;
  let guidance = brand.signupNote ?? deadline;

  if (brand.verdict === "BS" || brand.bucketMode === "bs") {
    bucket = "notActuallyFree";
    stamp = "BS";
    if (isMember) guidance = brand.memberNote ?? deadline;
  } else if (brand.bucketMode === "walk-in") {
    bucket = "walkIn";
    stamp = brand.verdict;
  } else if (isMember) {
    bucket = "member";
    stamp = brand.verdict;
    guidance = brand.memberNote ?? "Check your account for an active birthday reward.";
  } else if (brand.bucketMode === "unknown") {
    bucket = "check";
    stamp = "CHECK";
  } else if (!stillOpen) {
    bucket = "missed";
    stamp = "MISSED";
  } else {
    bucket = "join";
    stamp = brand.bucketMode === "next-day" && daysUntil === 0 ? "TOMORROW" : "JOIN";
    if (brand.bucketMode === "next-day" && daysUntil > 0) {
      guidance = "Sign up before your birthday and check the app on the day.";
    }
  }

  if (
    daysUntil === 0 &&
    !isMember &&
    needsWeekOrMonthLead(brand) &&
    (bucket === "missed" || bucket === "check")
  ) {
    stamp = "NEXT YEAR";
    guidance = likelyNextYearGuidance(brand);
  }

  return {
    ...brand,
    bucket,
    stamp,
    locality: localityLabel(brand),
    signupCutoffLabel: deadline,
    stillOpen,
    isMember,
    guidance,
  };
}

export function classifyRegistry(
  brands: Brand[],
  birthday: BirthdayInput,
  city: string,
  now: Date = new Date(),
  timeZone: string = DEFAULT_TIMEZONE,
  memberIds: readonly string[] = [],
): CrawlBuckets & {
  daysUntilBirthday: number;
  countdown: string;
  today: Ymd;
  nextBirthday: Ymd;
  brands: ClassifiedBrand[];
} {
  const today = getZonedYmd(now, timeZone);
  const nextBirthday = nextBirthdayYmd(birthday, today);
  const daysUntil = daysUntilBirthday(birthday, now, timeZone);
  const visible = brands.filter((brand) => brandVisibleInCity(brand, city));
  const classified = visible.map((brand) =>
    classifyBrand(brand, daysUntil, today, nextBirthday, memberIds),
  );

  return {
    daysUntilBirthday: daysUntil,
    countdown: formatCountdown(daysUntil),
    today,
    nextBirthday,
    brands: classified,
    walkIn: classified.filter((brand) => brand.bucket === "walkIn"),
    member: classified.filter((brand) => brand.bucket === "member"),
    join: classified.filter((brand) => brand.bucket === "join"),
    check: classified.filter((brand) => brand.bucket === "check"),
    missed: classified.filter((brand) => brand.bucket === "missed"),
    notActuallyFree: classified.filter((brand) => brand.bucket === "notActuallyFree"),
  };
}
