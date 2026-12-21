import { describe, expect, it } from "vitest";
import { GET } from "@/app/api/crawl/route";
import { buildCrawlPlan, defaultReceiptStops } from "@/lib/crawl";

describe("/api/crawl JSON shape", () => {
  it("returns daysUntilBirthday, buckets, quotes, and utility URLs", async () => {
    const response = await GET(
      new Request("http://localhost:3000/api/crawl?birthday=12-21&city=Gilbert%2C%20AZ"),
    );
    expect(response.status).toBe(200);
    const json = (await response.json()) as Record<string, unknown>;

    expect(json.birthday).toBe("12-21");
    expect(json.city).toBe("Gilbert, AZ");
    expect(typeof json.daysUntilBirthday).toBe("number");
    expect(Array.isArray(json.walkIn)).toBe(true);
    expect(Array.isArray(json.member)).toBe(true);
    expect(Array.isArray(json.missed)).toBe(true);
    expect(Array.isArray(json.bsList)).toBe(true);
    expect(Array.isArray(json.notActuallyFree)).toBe(true);
    expect(json).toHaveProperty("mapsUrl");
    expect(typeof json.icsUrl).toBe("string");

    const brands = json.brands as Array<Record<string, unknown>>;
    expect(brands.length).toBeGreaterThan(0);
    for (const brand of brands) {
      expect(typeof brand.quote).toBe("string");
      expect(typeof brand.sourceUrl).toBe("string");
      expect(typeof brand.verifiedAt).toBe("string");
    }

    const walkIn = json.walkIn as Array<Record<string, unknown>>;
    expect(walkIn.some((brand) => brand.id === "joes-farm-grill")).toBe(true);

    const missed = json.missed as Array<Record<string, unknown>>;
    const bsList = json.bsList as Array<Record<string, unknown>>;
    const notActuallyFree = json.notActuallyFree as Array<Record<string, unknown>>;
    expect(bsList.map((brand) => brand.id)).toEqual(notActuallyFree.map((brand) => brand.id));
    expect(notActuallyFree.map((brand) => brand.id)).toEqual(["dunkin", "crumbl", "red-robin"]);
    expect(missed.some((brand) => brand.id === "dunkin")).toBe(false);
    expect(missed.some((brand) => brand.id === "crumbl")).toBe(false);
    expect(missed.some((brand) => brand.id === "red-robin")).toBe(false);
  });
});

describe("receipt fallback stops", () => {
  it("defaults to walk-in and free member stops so a receipt is never empty", () => {
    const plan = buildCrawlPlan({
      birthday: { month: 12, day: 21 },
      city: "Gilbert, AZ",
      now: new Date("2026-12-20T19:00:00.000Z"),
    });
    const stops = defaultReceiptStops(plan);
    expect(stops.length).toBeGreaterThan(0);
    expect(stops.every((brand) => brand.stamp === "FREE")).toBe(true);
    expect(stops.some((brand) => brand.id === "joes-farm-grill")).toBe(true);
    expect(stops.some((brand) => brand.bucket === "notActuallyFree")).toBe(false);
  });
});
