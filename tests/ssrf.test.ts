import { describe, expect, it } from "vitest";
import { isPrivateOrLocalIp, validatePublicHttpUrl } from "@/lib/ssrf";

describe("SSRF URL validator", () => {
  it("rejects non-http schemes and private hosts", async () => {
    expect((await validatePublicHttpUrl("ftp://example.com")).ok).toBe(false);
    expect((await validatePublicHttpUrl("http://127.0.0.1/secret")).ok).toBe(false);
    expect((await validatePublicHttpUrl("http://localhost/admin")).ok).toBe(false);
    expect((await validatePublicHttpUrl("http://192.168.1.9")).ok).toBe(false);
    expect((await validatePublicHttpUrl("http://10.0.0.4")).ok).toBe(false);
    expect((await validatePublicHttpUrl("http://169.254.169.254/latest")).ok).toBe(false);
    expect((await validatePublicHttpUrl("http://[::1]/")).ok).toBe(false);
  });

  it("rejects hostnames that resolve to private IPs", async () => {
    const result = await validatePublicHttpUrl("https://evil.example", async () => [
      { address: "10.1.2.3", family: 4 },
    ]);
    expect(result.ok).toBe(false);
  });

  it("accepts public https URLs", async () => {
    const result = await validatePublicHttpUrl("https://joesfarmgrill.com/menu", async () => [
      { address: "1.1.1.1", family: 4 },
    ]);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.url.hostname).toBe("joesfarmgrill.com");
    }
  });

  it("flags private IPv4 and IPv6 ranges", () => {
    expect(isPrivateOrLocalIp("127.0.0.1")).toBe(true);
    expect(isPrivateOrLocalIp("8.8.8.8")).toBe(false);
    expect(isPrivateOrLocalIp("::1")).toBe(true);
  });
});
