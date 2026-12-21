import { describe, expect, it } from "vitest";
import { buildBirthdayIcs, reminderDateForBirthday } from "@/lib/ics";
import { REGISTRY } from "@/lib/registry";

describe("RFC 5545 ICS generator", () => {
  it("warns before the month starts when a birthday falls on the 31st", () => {
    const options = {
      birthday: { month: 1, day: 31 },
      city: "Gilbert, AZ",
      brands: REGISTRY,
      now: new Date("2026-12-21T19:00:00Z"),
    };
    expect(buildBirthdayIcs(options)).toContain("DTSTART;VALUE=DATE:20261231");
    expect(buildBirthdayIcs({ ...options, memberIds: ["ulta-beauty", "ihop"] }))
      .toContain("DTSTART;VALUE=DATE:20270101");
  });

  it("emits a valid all-day reminder 30 days before the next birthday", () => {
    const now = new Date("2026-10-01T19:00:00.000Z");
    const reminder = reminderDateForBirthday({ month: 12, day: 21 }, now);
    expect(reminder.reminder).toEqual({ year: 2026, month: 11, day: 21 });

    const ics = buildBirthdayIcs({
      birthday: { month: 12, day: 21 },
      city: "Gilbert, AZ",
      brands: REGISTRY,
      now,
    });

    expect(ics.startsWith("BEGIN:VCALENDAR\r\n")).toBe(true);
    expect(ics).toContain("VERSION:2.0\r\n");
    expect(ics).toContain("BEGIN:VEVENT\r\n");
    expect(ics).toContain("DTSTART;VALUE=DATE:20261121\r\n");
    expect(ics).toContain("DTEND;VALUE=DATE:20261122\r\n");
    expect(ics).toContain("END:VEVENT\r\n");
    expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
    const unfolded = ics.replace(/\r\n[ \t]/g, "");
    expect(unfolded).toContain("https://www.starbucks.com/rewards/terms");
    expect(unfolded).toContain("https://www.ihop.com/en/rewards");
  });
});
