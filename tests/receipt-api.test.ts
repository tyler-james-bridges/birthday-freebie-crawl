import { describe, expect, it } from "vitest";
import { GET } from "@/app/api/receipt/route";

describe("/api/receipt", () => {
  it("returns a PNG haul receipt for a valid birthday and city", async () => {
    const response = await GET(
      new Request(
        "http://localhost:3000/api/receipt?birthday=12-21&city=Gilbert%2C%20AZ&stops=joes-farm-grill",
      ),
    );
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("image/png");
    const bytes = new Uint8Array(await response.arrayBuffer());
    expect(bytes.byteLength).toBeGreaterThan(1000);
    expect(Array.from(bytes.slice(0, 8))).toEqual([137, 80, 78, 71, 13, 10, 26, 10]);
  });
});
