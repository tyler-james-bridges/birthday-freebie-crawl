import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

export interface UrlValidationOk {
  ok: true;
  url: URL;
  normalized: string;
}

export interface UrlValidationErr {
  ok: false;
  error: string;
}

export type UrlValidation = UrlValidationOk | UrlValidationErr;

export type DnsLookup = (
  hostname: string,
) => Promise<Array<{ address: string; family: number }>>;

const BLOCKED_HOSTS = new Set([
  "localhost",
  "localhost.localdomain",
  "metadata.google.internal",
  "metadata.google.com",
]);

function ipv4ToInt(ip: string): number | null {
  const parts = ip.split(".");
  if (parts.length !== 4) return null;
  const nums = parts.map((part) => Number(part));
  if (nums.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return null;
  return ((nums[0] << 24) >>> 0) + (nums[1] << 16) + (nums[2] << 8) + nums[3];
}

function inCidr(ipInt: number, base: string, bits: number): boolean {
  const baseInt = ipv4ToInt(base);
  if (baseInt === null) return false;
  const mask = bits === 0 ? 0 : (~0 << (32 - bits)) >>> 0;
  return (ipInt & mask) === (baseInt & mask);
}

export function isPrivateOrLocalIp(ip: string): boolean {
  const version = isIP(ip);
  if (version === 4) {
    const n = ipv4ToInt(ip);
    if (n === null) return true;
    return (
      inCidr(n, "0.0.0.0", 8) ||
      inCidr(n, "10.0.0.0", 8) ||
      inCidr(n, "127.0.0.0", 8) ||
      inCidr(n, "169.254.0.0", 16) ||
      inCidr(n, "172.16.0.0", 12) ||
      inCidr(n, "192.168.0.0", 16) ||
      inCidr(n, "192.0.0.0", 24) ||
      inCidr(n, "192.0.2.0", 24) ||
      inCidr(n, "198.51.100.0", 24) ||
      inCidr(n, "203.0.113.0", 24) ||
      inCidr(n, "224.0.0.0", 4) ||
      inCidr(n, "240.0.0.0", 4)
    );
  }

  if (version === 6) {
    const normalized = ip.toLowerCase();
    if (normalized === "::1" || normalized === "::") return true;
    if (normalized.startsWith("fe80:")) return true;
    if (normalized.startsWith("fc") || normalized.startsWith("fd")) return true;
    if (normalized.startsWith("::ffff:")) {
      const mapped = normalized.slice("::ffff:".length);
      if (isIP(mapped) === 4) return isPrivateOrLocalIp(mapped);
    }
    return false;
  }

  return true;
}

function hostnameLooksPrivate(hostname: string): boolean {
  const host = hostname.replace(/\.$/, "").toLowerCase();
  if (BLOCKED_HOSTS.has(host)) return true;
  if (host.endsWith(".localhost") || host.endsWith(".local") || host.endsWith(".internal")) {
    return true;
  }
  if (host === "0" || host === "0.0.0.0") return true;
  return false;
}

export function normalizeHttpUrl(raw: string): URL | null {
  try {
    const url = new URL(raw.trim());
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    if (url.username || url.password) return null;
    url.hash = "";
    return url;
  } catch {
    return null;
  }
}

const defaultLookup: DnsLookup = async (hostname) => {
  const results = await lookup(hostname, { all: true, verbatim: true });
  return results.map((item) => ({ address: item.address, family: item.family }));
};

export async function validatePublicHttpUrl(
  raw: string,
  dnsLookup: DnsLookup = defaultLookup,
): Promise<UrlValidation> {
  if (!raw || typeof raw !== "string") {
    return { ok: false, error: "A URL is required." };
  }

  const url = normalizeHttpUrl(raw);
  if (!url) {
    return { ok: false, error: "Only http: and https: URLs are allowed." };
  }

  const hostname = url.hostname.replace(/^\[|\]$/g, "");
  if (!hostname) {
    return { ok: false, error: "URL hostname is missing." };
  }

  if (hostnameLooksPrivate(hostname)) {
    return { ok: false, error: "Private or local hosts are not allowed." };
  }

  if (isIP(hostname)) {
    if (isPrivateOrLocalIp(hostname)) {
      return { ok: false, error: "Private, loopback, and link-local IPs are blocked." };
    }
  } else {
    try {
      const records = await dnsLookup(hostname);
      if (records.length === 0) {
        return { ok: false, error: "Hostname did not resolve." };
      }
      if (records.some((record) => isPrivateOrLocalIp(record.address))) {
        return { ok: false, error: "Hostname resolves to a private or local address." };
      }
    } catch {
      return { ok: false, error: "Hostname could not be resolved." };
    }
  }

  return { ok: true, url, normalized: url.toString() };
}
