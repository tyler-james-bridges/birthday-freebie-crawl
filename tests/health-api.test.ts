import { describe, expect, it } from "vitest";
import { GET } from "@/app/api/health/route";
import { REGISTRY } from "@/lib/registry";

describe("/api/health", () => {
  it("returns healthy JSON with the registry brand count", async () => {
    const response = await GET();
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      status: "healthy",
      service: "birthday-freebie-crawl",
      brands: REGISTRY.length,
    });
  });
});
