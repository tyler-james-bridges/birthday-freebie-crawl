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
  BucketMode,
  ClassifiedBrand,
  CrawlBuckets,
  StampVerdict,
  Ymd,
} from "@/lib/types";

export function signupCutoffLabel(brand: Brand): string {
  switch (brand.bucketMode) {
    case "walk-in":
      return "None — walk in with ID";
    case "member":
      return brand.cutoffDays <= 0
        ? "Membership required"
        : `Join at least ${brand.cutoffDays} day${brand.cutoffDays === 1 ? "" : "s"} ahead`;
    case "cutoff":
      return `Join at least ${brand.cutoffDays} day${brand.cutoffDays === 1 ? "" : "s"} prior`;
    case "month-prior":
      return "Sign up before the 1st of your birthday month";
    case "bs":
      return brand.cutoffDays > 0
        ? `Listed cutoff ${brand.cutoffDays} days (not actually free)`
        : "No real freebie";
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
  const mode: BucketMode = brand.bucketMode;
  switch (mode) {
    case "walk-in":
      return true;
    case "bs":
      return false;
    case "month-prior":
      return monthPriorStillOpen(today, nextBirthday);
    case "member":
    case "cutoff":
      return daysUntil >= brand.cutoffDays;
    default: {
      const exhaustive: never = mode;
      return exhaustive;
    }
  }
}

export function classifyBrand(
  brand: Brand,
  daysUntil: number,
  today: Ymd,
  nextBirthday: Ymd,
): ClassifiedBrand {
  const stillOpen = isSignupStillOpen(brand, daysUntil, today, nextBirthday);
  let bucket: BucketId;
  let stamp: StampVerdict;

  if (brand.verdict === "BS" || brand.bucketMode === "bs") {
    bucket = "notActuallyFree";
    stamp = "BS";
  } else if (brand.bucketMode === "walk-in") {
    bucket = "walkIn";
    stamp = brand.verdict;
  } else if (!stillOpen) {
    bucket = "missed";
    stamp = "MISSED";
  } else {
    bucket = "member";
    stamp = brand.verdict;
  }

  return {
    ...brand,
    bucket,
    stamp,
    locality: localityLabel(brand),
    signupCutoffLabel: signupCutoffLabel(brand),
    stillOpen,
  };
}

export function classifyRegistry(
  brands: Brand[],
  birthday: BirthdayInput,
  city: string,
  now: Date = new Date(),
  timeZone: string = DEFAULT_TIMEZONE,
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
    classifyBrand(brand, daysUntil, today, nextBirthday),
  );

  return {
    daysUntilBirthday: daysUntil,
    countdown: formatCountdown(daysUntil),
    today,
    nextBirthday,
    brands: classified,
    walkIn: classified.filter((brand) => brand.bucket === "walkIn"),
    member: classified.filter((brand) => brand.bucket === "member"),
    missed: classified.filter((brand) => brand.bucket === "missed"),
    notActuallyFree: classified.filter((brand) => brand.bucket === "notActuallyFree"),
  };
}
