import { describe, expect, it } from "vitest";
import { GET } from "@/app/api/receipt/route";

describe("/api/receipt", () => {
  it("prints only checked walk-ins and checked memberships eligible for a stop", async () => {
    async function receipt(query: string) {
      const response = await GET(new Request(`http://localhost/api/receipt?birthday=12-21&${query}`));
      return Buffer.from(await response.arrayBuffer());
    }
    const none = await receipt("");
    const unconfirmed = await receipt("stops=dutch-bros,dunkin&members=dunkin");
    expect(unconfirmed.equals(none)).toBe(true);
    const member = await receipt("stops=dutch-bros&members=dutch-bros");
    expect(member.equals(none)).toBe(false);
    expect((await receipt("members=dutch-bros")).equals(none)).toBe(true);
  });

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
