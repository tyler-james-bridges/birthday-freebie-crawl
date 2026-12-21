import { describe, expect, it } from "vitest";
import {
  birthdayFromIsoDay,
  daysUntilBirthday,
  formatCountdown,
  parseBirthdayParam,
} from "@/lib/birthday";
import { classifyRegistry } from "@/lib/classify";
import { buildCrawlPlan, selectedStops } from "@/lib/crawl";
import { REGISTRY } from "@/lib/registry";
import type { Brand } from "@/lib/types";

const phoenixNoon = (isoDate: string) => new Date(`${isoDate}T19:00:00.000Z`);

describe("daysUntilBirthday", () => {
  it("returns 0 on the birthday in America/Phoenix", () => {
    expect(daysUntilBirthday({ month: 12, day: 21 }, phoenixNoon("2026-12-21"))).toBe(0);
    expect(formatCountdown(0)).toBe("TODAY");
  });

  it("returns 1 the day before a Dec 21 birthday", () => {
    expect(daysUntilBirthday({ month: 12, day: 21 }, phoenixNoon("2026-12-20"))).toBe(1);
    expect(formatCountdown(1)).toBe("TOMORROW (1 DAY)");
  });

  it("rolls to next year after the birthday", () => {
    expect(daysUntilBirthday({ month: 12, day: 21 }, phoenixNoon("2026-12-22"))).toBe(364);
    expect(formatCountdown(12)).toBe("IN 12 DAYS");
  });

  it("parses MM-DD birthday params", () => {
    expect(parseBirthdayParam("12-21")).toEqual({ month: 12, day: 21 });
    expect(parseBirthdayParam("13-01")).toBeNull();
  });

  it("reads a calendar day from an ISO date", () => {
    expect(birthdayFromIsoDay("2026-12-21")).toEqual({ month: 12, day: 21 });
    expect(birthdayFromIsoDay("2026-03-04")).toEqual({ month: 3, day: 4 });
  });
});

describe("bucket classification", () => {
  const birthday = { month: 12, day: 21 };
  const today = phoenixNoon("2026-12-21");

  it("distinguishes walk-ins, same-day signup, uncertain rules and prior signup", () => {
    const plan = buildCrawlPlan({ birthday, now: today });

    expect(plan.member).toEqual([]);
    expect(plan.walkIn.map((brand) => brand.id)).toContain("joes-farm-grill");
    expect(plan.join.find((brand) => brand.id === "dutch-bros")).toMatchObject({
      stamp: "TOMORROW",
      stillOpen: true,
    });
    expect(plan.join.find((brand) => brand.id === "sephora")).toMatchObject({
      stamp: "JOIN",
      stillOpen: true,
    });
    expect(plan.check.find((brand) => brand.id === "eegees")).toMatchObject({
      stamp: "CHECK",
      stillOpen: false,
    });
    expect(plan.missed.find((brand) => brand.id === "starbucks")).toMatchObject({
      stamp: "NEXT YEAR",
      stillOpen: false,
    });
    for (const id of ["starbucks", "ihop", "ulta-beauty", "nothing-bundt-cakes", "culvers"]) {
      expect(plan.brands.find((brand) => brand.id === id)?.guidance).toMatch(/^Likely next year\./);
    }
    expect(plan.check.find((brand) => brand.id === "culvers")?.stamp).toBe("NEXT YEAR");
    expect(plan.check.find((brand) => brand.id === "nothing-bundt-cakes")?.stamp).toBe("NEXT YEAR");
    expect(plan.brands.find((brand) => brand.id === "sephora")?.guidance).toBe(
      "Join Beauty Insider, then grab your birthday gift at checkout or online.",
    );
    expect(plan.brands.every((brand) => !brand.isMember && brand.guidance.trim())).toBe(true);
    expect(plan.icsUrl).not.toContain("members=");
  });

  it("keeps membership separate from new signup deadlines and purchase requirements", () => {
    const plan = buildCrawlPlan({
      birthday,
      now: today,
      memberIds: ["eegees", "starbucks", "dutch-bros", "dutch-bros", "invalid"],
    });
    expect(plan.member.map((brand) => brand.id)).toEqual(["eegees", "starbucks", "dutch-bros"]);
    for (const brand of plan.member) {
      expect(brand.isMember).toBe(true);
      expect(brand.guidance).toBe(brand.memberNote);
    }
    expect(plan.member.find((brand) => brand.id === "starbucks")).toMatchObject({
      stamp: "NEEDS $",
      stillOpen: false,
    });
    expect(plan.member.find((brand) => brand.id === "dutch-bros")).toMatchObject({
      stamp: "FREE",
      stillOpen: true,
    });
    expect(plan.missed.some((brand) => brand.id === "starbucks")).toBe(false);
  });

  it("does not add memberships to automatic receipts or directions", () => {
    const options = { birthday, now: today, memberIds: ["sephora", "starbucks"] };
    const plan = buildCrawlPlan(options);
    expect(selectedStops(plan, [])).toEqual([]);
    expect(decodeURIComponent(plan.mapsUrl ?? "")).toContain("Joe's Farm Grill");
    expect(plan.mapsUrlMobile).toBe(plan.mapsUrl);

    const elsewhere = buildCrawlPlan({ ...options, city: "Austin, TX" });
    expect(elsewhere.member).toHaveLength(2);
    expect(selectedStops(elsewhere, ["joes-farm-grill"])).toEqual([]);
    expect(elsewhere.mapsUrl).toBeNull();
    expect(elsewhere.mapsUrlMobile).toBeNull();
  });

  it("passes only visible, eligible memberships to the calendar", () => {
    const plan = buildCrawlPlan({
      birthday,
      now: today,
      city: "Austin, TX",
      origin: "https://example.org/",
      memberIds: ["eegees", "starbucks", "dunkin", "sephora", "sephora", "missing"],
    });
    const calendar = new URL(plan.icsUrl);
    expect(calendar.searchParams.get("members")).toBe("starbucks,sephora");
    expect(calendar.searchParams.get("city")).toBe("Austin, TX");
  });

  it("keeps marked programs with no free offer out of membership stops", () => {
    const plan = buildCrawlPlan({
      birthday,
      now: today,
      memberIds: ["joes-farm-grill", "dunkin", "crumbl", "red-robin"],
    });
    expect(plan.member).toEqual([]);
    expect(plan.walkIn[0]).toMatchObject({ id: "joes-farm-grill", isMember: false });
    expect(plan.notActuallyFree.map((brand) => brand.id)).toEqual(["dunkin", "crumbl", "red-robin"]);
    for (const brand of plan.notActuallyFree) {
      expect(brand).toMatchObject({ stamp: "BS", isMember: true, stillOpen: false });
      expect(brand.guidance).toBe(brand.memberNote);
    }
    expect(plan.missed.every((brand) => brand.stamp === "MISSED" || brand.stamp === "NEXT YEAR")).toBe(
      true,
    );
    expect(plan.missed.find((brand) => brand.id === "chick-fil-a")?.stamp).toBe("MISSED");
  });

  it("uses the inclusive signup boundary without assuming membership", () => {
    const oneWeek = buildCrawlPlan({ birthday, now: phoenixNoon("2026-12-14") });
    const sixDays = buildCrawlPlan({ birthday, now: phoenixNoon("2026-12-15") });
    expect(oneWeek.join.find((brand) => brand.id === "starbucks")).toMatchObject({
      stamp: "JOIN",
      verdict: "NEEDS $",
      stillOpen: true,
    });
    expect(sixDays.missed.find((brand) => brand.id === "starbucks")).toMatchObject({
      stamp: "MISSED",
    });
    expect(sixDays.brands.find((brand) => brand.id === "starbucks")?.guidance).not.toMatch(/Likely next year/);
    const dutchBros = oneWeek.join.find((brand) => brand.id === "dutch-bros");
    expect(dutchBros?.stamp).toBe("JOIN");
    expect(dutchBros?.guidance).not.toMatch(/today|tomorrow/i);
    expect(oneWeek.check.map((brand) => brand.id)).toContain("eegees");
  });

  it("calls out the full 24-hour rule when the birthday is tomorrow", () => {
    const plan = buildCrawlPlan({ birthday, now: phoenixNoon("2026-12-20") });
    expect(plan.daysUntilBirthday).toBe(1);
    expect(plan.countdown).toBe("TOMORROW (1 DAY)");
    expect(plan.join.find((brand) => brand.id === "chick-fil-a")?.guidance).toMatch(/24/);
    const onBirthday = buildCrawlPlan({ birthday, now: today });
    expect(onBirthday.missed.map((brand) => brand.id)).toContain("chick-fil-a");
  });

  it("requires both advance notice and registration before the birthday month", () => {
    const brand: Brand = { ...REGISTRY[0], bucketMode: "month-prior", cutoffDays: 7 };
    const check = (date: string, day: number) =>
      classifyRegistry([brand], { month: 1, day }, "Gilbert, AZ", phoenixNoon(date)).brands[0];

    expect(check("2026-12-31", 7).bucket).toBe("join");
    expect(check("2026-12-31", 6).bucket).toBe("missed");
    expect(check("2027-01-01", 21).bucket).toBe("missed");
  });

  it("hides Arizona local spots outside AZ", () => {
    const result = classifyRegistry(
      REGISTRY,
      { month: 12, day: 21 },
      "Austin, TX",
      phoenixNoon("2026-12-20"),
    );
    expect(result.brands.some((brand) => brand.id === "joes-farm-grill")).toBe(false);
    expect(result.brands.some((brand) => brand.id === "eegees")).toBe(false);
    expect(result.brands.some((brand) => brand.id === "starbucks")).toBe(true);
  });

  it("never tells a visitor to ask a cashier", () => {
    const cashierAsk = /\bask\s+(if|about|in store|when)\b/i;
    for (const brand of REGISTRY) {
      expect(`${brand.signupNote ?? ""} ${brand.memberNote ?? ""}`).not.toMatch(cashierAsk);
    }
    const onBirthday = buildCrawlPlan({ birthday, now: today });
    for (const brand of onBirthday.brands) {
      expect(brand.guidance).not.toMatch(cashierAsk);
    }
  });
});
