const SECRET_PATTERNS = [
  /fc-[a-zA-Z0-9]+/g,
  /Bearer\s+[A-Za-z0-9._\-]+/gi,
  /api[_-]?key["']?\s*[:=]\s*["']?[^"'&\s]+/gi,
  /FIRECRAWL_API_KEY[=:][^\s]+/gi,
];

export function scrubErrorMessage(error: unknown): string {
  const raw =
    error instanceof Error
      ? error.message
      : typeof error === "string"
        ? error
        : "Verification failed.";

  let cleaned = raw;
  for (const pattern of SECRET_PATTERNS) {
    cleaned = cleaned.replace(pattern, "[redacted]");
  }

  cleaned = cleaned.replace(/https?:\/\/[^\s]+firecrawl[^\s]*/gi, "[firecrawl]");
  if (cleaned.length > 240) {
    cleaned = `${cleaned.slice(0, 237)}...`;
  }
  return cleaned || "Verification failed.";
}

export function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return request.headers.get("x-real-ip")?.trim() || "unknown";
}

export function requestOrigin(request: Request): string {
  const url = new URL(request.url);
  const proto = request.headers.get("x-forwarded-proto") ?? url.protocol.replace(":", "");
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? url.host;
  return `${proto}://${host}`;
}
