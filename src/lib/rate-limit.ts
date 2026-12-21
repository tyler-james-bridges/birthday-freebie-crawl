export class SlidingWindowLimiter {
  private readonly hits = new Map<string, number[]>();

  constructor(
    private readonly limit: number,
    private readonly windowMs: number,
  ) {}

  allow(key: string, now: number = Date.now()): boolean {
    const cutoff = now - this.windowMs;
    const recent = (this.hits.get(key) ?? []).filter((stamp) => stamp > cutoff);
    if (recent.length >= this.limit) {
      this.hits.set(key, recent);
      return false;
    }
    recent.push(now);
    this.hits.set(key, recent);
    return true;
  }
}

export class DailyCap {
  private day = "";
  private count = 0;

  constructor(private readonly limit: number) {}

  allow(now: Date = new Date()): boolean {
    const day = now.toISOString().slice(0, 10);
    if (day !== this.day) {
      this.day = day;
      this.count = 0;
    }
    if (this.count >= this.limit) return false;
    this.count += 1;
    return true;
  }
}

export const verifyHourlyIpLimit = 5;
export const verifyDailyLimit = 100;
export const verifyIpLimiter = new SlidingWindowLimiter(verifyHourlyIpLimit, 60 * 60 * 1000);
export const verifyDailyCap = new DailyCap(verifyDailyLimit);
