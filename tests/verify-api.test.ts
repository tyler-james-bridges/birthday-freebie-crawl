import { describe, expect, it } from "vitest";
import { POST } from "@/app/api/verify/route";

describe("/api/verify contracts", () => {
  it("returns 400 when the JSON body is missing a url", async () => {
    const response = await POST(
      new Request("http://localhost:3000/api/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      }),
    );
    expect(response.status).toBe(400);
  });

  it("returns 400 for SSRF loopback and private URLs", async () => {
    const blocked = [
      "http://127.0.0.1/secret",
      "http://localhost/admin",
      "http://192.168.1.9",
      "http://169.254.169.254/latest",
    ];

    for (const url of blocked) {
      const response = await POST(
        new Request("http://localhost:3000/api/verify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ url }),
        }),
      );
      expect(response.status).toBe(400);
      const json = (await response.json()) as { error?: string };
      expect(typeof json.error).toBe("string");
    }
  });
});
