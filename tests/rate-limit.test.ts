import { describe, expect, it } from "vitest";
import {
  DailyCap,
  SlidingWindowLimiter,
  verifyDailyLimit,
  verifyHourlyIpLimit,
} from "@/lib/rate-limit";

describe("live verify limits", () => {
  it("allows 100 checks per day and 5 checks per IP each hour", () => {
    expect(verifyDailyLimit).toBe(100);
    expect(verifyHourlyIpLimit).toBe(5);

    const daily = new DailyCap(verifyDailyLimit);
    const day = new Date("2026-12-21T15:00:00.000Z");
    for (let index = 0; index < verifyDailyLimit; index += 1) {
      expect(daily.allow(day)).toBe(true);
    }
    expect(daily.allow(day)).toBe(false);
    expect(daily.allow(new Date("2026-12-22T15:00:00.000Z"))).toBe(true);

    const hourly = new SlidingWindowLimiter(verifyHourlyIpLimit, 60 * 60 * 1000);
    const now = Date.parse("2026-12-21T15:00:00.000Z");
    for (let index = 0; index < verifyHourlyIpLimit; index += 1) {
      expect(hourly.allow("203.0.113.8", now)).toBe(true);
    }
    expect(hourly.allow("203.0.113.8", now)).toBe(false);
    expect(hourly.allow("203.0.113.9", now)).toBe(true);
    expect(hourly.allow("203.0.113.8", now + 60 * 60 * 1000)).toBe(true);
  });
});
