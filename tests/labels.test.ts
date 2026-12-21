import { describe, expect, it } from "vitest";
import {
  countdownPill,
  displayCountdown,
  displayStamp,
  isSelectableStop,
  localityLine,
  stopsLabel,
} from "@/lib/labels";

describe("plain-English labels", () => {
  it("maps registry stamps to readable badges", () => {
    expect(displayStamp("FREE")).toBe("FREE");
    expect(displayStamp("NEEDS $")).toBe("PURCHASE REQ");
    expect(displayStamp("BS")).toBe("NOT FREE");
    expect(displayStamp("MISSED")).toBe("MISSED");
    expect(displayStamp("NO PERK FOUND")).toBe("NO PERK");
  });

  it("formats locality and selected-stop copy", () => {
    expect(localityLine("LOCAL", "Gilbert, AZ")).toBe("Local · Gilbert, AZ");
    expect(localityLine("NATIONAL")).toBe("National");
    expect(stopsLabel(0)).toBe("0 stops");
    expect(stopsLabel(1)).toBe("1 stop selected");
    expect(stopsLabel(3)).toBe("3 stops selected");
  });

  it("formats the warm countdown chip and blocks missed or not-free stops", () => {
    expect(displayCountdown(0)).toBe("TODAY");
    expect(displayCountdown(1)).toBe("TOMORROW · 1 DAY");
    expect(displayCountdown(12)).toBe("IN 12 DAYS");
    expect(isSelectableStop("walkIn")).toBe(true);
    expect(isSelectableStop("member")).toBe(true);
    expect(isSelectableStop("missed")).toBe(false);
    expect(isSelectableStop("notActuallyFree")).toBe(false);
  });

  it("formats the native countdown pill", () => {
    expect(countdownPill(1, 12, 21)).toBe("Tomorrow · Dec 21");
    expect(countdownPill(0, 12, 21)).toBe("Today · Dec 21");
    expect(countdownPill(12, 3, 4)).toBe("In 12 days · Mar 4");
  });
});
