import { describe, expect, it } from "vitest";
import { GET } from "@/app/api/crawl/route";

describe("/api/crawl JSON shape", () => {
  it("returns daysUntilBirthday, three buckets, quotes, and utility URLs", async () => {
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
  });
});
