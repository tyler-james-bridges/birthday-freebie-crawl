import { describe, expect, it } from "vitest";
import { GET as calendar } from "@/app/api/ics/route";
import { GET } from "@/app/api/crawl/route";
import { buildCrawlPlan, selectedStops } from "@/lib/crawl";

describe("/api/crawl JSON shape", () => {
  it("personalizes only known local memberships and skips them in the reminder", async () => {
    const response = await GET(new Request(
      "https://example.org/api/crawl?birthday=12-21&city=Austin%2C%20TX&members=eegees,starbucks,%20starbucks,bogus,dunkin",
    ));
    const plan: Awaited<ReturnType<typeof buildCrawlPlan>> = await response.json();
    expect(plan.member.map(({ id }) => id)).toEqual(["starbucks"]);
    expect(plan.enrollableWebBrands.some(({ id }) => id === "starbucks")).toBe(false);
    expect(plan.notActuallyFree.find(({ id }) => id === "dunkin")?.isMember).toBe(true);
    expect(plan.mapsUrl).toBeNull();
    expect(new URL(plan.icsUrl).searchParams.get("members")).toBe("starbucks");
    const reminder = (await (await calendar(new Request(plan.icsUrl))).text()).replace(/\r\n /g, "");
    expect(reminder).not.toContain("Starbucks");
    expect(reminder).toContain("IHOP");
    expect(reminder).toContain("7 days");
  });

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
    expect(Array.isArray(json.join)).toBe(true);
    expect(Array.isArray(json.check)).toBe(true);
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
      expect(["web", "app-only", "walk-in"]).toContain(brand.signupSurface);
    }

    expect(brands.find((brand) => brand.id === "joes-farm-grill")?.signupSurface).toBe("walk-in");
    expect(brands.find((brand) => brand.id === "dutch-bros")?.signupSurface).toBe("app-only");
    expect(brands.find((brand) => brand.id === "starbucks")?.signupSurface).toBe("web");
    expect(brands.find((brand) => brand.id === "chick-fil-a")?.signupSurface).toBe("web");
    expect(brands.find((brand) => brand.id === "crumbl")?.signupSurface).toBe("web");
    expect(brands.find((brand) => brand.id === "eegees")?.signupSurface).toBe("web");

    const enrollable = json.enrollableWebBrands as Array<Record<string, unknown>>;
    expect(Array.isArray(enrollable)).toBe(true);
    expect(enrollable.every((brand) => brand.signupSurface === "web" && brand.signupUrl)).toBe(true);
    expect(enrollable.some((brand) => brand.id === "dutch-bros")).toBe(false);
    expect(enrollable.some((brand) => brand.id === "joes-farm-grill")).toBe(false);
    expect(enrollable.some((brand) => brand.id === "starbucks")).toBe(true);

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

describe("receipt stops", () => {
  it("keeps only the walk-in when other stops have no confirmed membership", () => {
    const plan = buildCrawlPlan({
      birthday: { month: 12, day: 21 },
      city: "Gilbert, AZ",
      now: new Date("2026-12-20T19:00:00.000Z"),
    });
    const stops = selectedStops(plan, ["joes-farm-grill", "dutch-bros", "starbucks", "dunkin"]);
    expect(stops).toHaveLength(1);
    expect(stops.every((brand) => brand.stamp === "FREE")).toBe(true);
    expect(stops.some((brand) => brand.id === "joes-farm-grill")).toBe(true);
    expect(stops.some((brand) => brand.bucket === "notActuallyFree")).toBe(false);
  });
});
