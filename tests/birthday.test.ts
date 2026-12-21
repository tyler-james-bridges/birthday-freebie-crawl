import { describe, expect, it } from "vitest";
import {
  daysUntilBirthday,
  formatCountdown,
  parseBirthdayParam,
} from "@/lib/birthday";
import { classifyRegistry } from "@/lib/classify";
import { REGISTRY } from "@/lib/registry";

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
});

describe("bucket classification", () => {
  it("puts walk-in spots in walkIn and keeps member cutoffs open when birthday is tomorrow", () => {
    const result = classifyRegistry(
      REGISTRY,
      { month: 12, day: 21 },
      "Gilbert, AZ",
      phoenixNoon("2026-12-20"),
    );

    expect(result.daysUntilBirthday).toBe(1);
    expect(result.countdown).toBe("TOMORROW (1 DAY)");
    expect(result.walkIn.map((brand) => brand.id)).toContain("joes-farm-grill");

    const panera = result.brands.find((brand) => brand.id === "panera-bread");
    const starbucks = result.brands.find((brand) => brand.id === "starbucks");
    const chickfila = result.brands.find((brand) => brand.id === "chick-fil-a");
    const ihop = result.brands.find((brand) => brand.id === "ihop");
    const dunkin = result.brands.find((brand) => brand.id === "dunkin");

    expect(panera?.bucket).toBe("member");
    expect(panera?.stamp).toBe("FREE");
    expect(starbucks?.bucket).toBe("missed");
    expect(starbucks?.stamp).toBe("MISSED");
    expect(chickfila?.bucket).toBe("missed");
    expect(ihop?.bucket).toBe("missed");
    expect(ihop?.stamp).toBe("MISSED");
    expect(dunkin?.bucket).toBe("notActuallyFree");
    expect(dunkin?.stamp).toBe("BS");
  });

  it("keeps not-actually-free brands out of the missed cutoff bucket", () => {
    const result = classifyRegistry(
      REGISTRY,
      { month: 12, day: 21 },
      "Gilbert, AZ",
      phoenixNoon("2026-12-20"),
    );

    const notFreeIds = result.notActuallyFree.map((brand) => brand.id);
    expect(notFreeIds).toEqual(["dunkin", "crumbl", "red-robin"]);
    expect(
      result.missed.some((brand) => ["dunkin", "crumbl", "red-robin"].includes(brand.id)),
    ).toBe(false);
    expect(result.missed.every((brand) => brand.stamp === "MISSED")).toBe(true);
    expect(result.notActuallyFree.every((brand) => brand.stamp === "BS")).toBe(true);
  });

  it("opens month-prior brands before the 1st of the birthday month", () => {
    const result = classifyRegistry(
      REGISTRY,
      { month: 12, day: 21 },
      "Gilbert, AZ",
      phoenixNoon("2026-11-30"),
    );

    const ihop = result.brands.find((brand) => brand.id === "ihop");
    const ulta = result.brands.find((brand) => brand.id === "ulta-beauty");
    expect(result.daysUntilBirthday).toBe(21);
    expect(ihop?.bucket).toBe("member");
    expect(ulta?.bucket).toBe("member");
  });

  it("closes month-prior brands once the birthday month has started", () => {
    const result = classifyRegistry(
      REGISTRY,
      { month: 12, day: 21 },
      "Gilbert, AZ",
      phoenixNoon("2026-12-01"),
    );

    const ihop = result.brands.find((brand) => brand.id === "ihop");
    expect(ihop?.bucket).toBe("missed");
    expect(ihop?.stamp).toBe("MISSED");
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
});
