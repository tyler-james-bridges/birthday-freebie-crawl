import { describe, expect, it } from "vitest";
import {
  countdownPill,
  displayCountdown,
  displayStamp,
  isSelectableStop,
  localityLine,
  signupSurfaceCue,
  stampTone,
  stopsLabel,
} from "@/lib/labels";

describe("plain-English labels", () => {
  it("maps registry stamps to readable badges", () => {
    expect(displayStamp("FREE")).toBe("FREE");
    expect(displayStamp("NEEDS $")).toBe("PURCHASE REQ");
    expect(displayStamp("BS")).toBe("NOT FREE");
    expect(displayStamp("MISSED")).toBe("PRIOR SIGNUP");
    expect(displayStamp("JOIN")).toBe("SIGN UP");
    expect(displayStamp("TOMORROW")).toBe("TOMORROW");
    expect(displayStamp("CHECK")).toBe("CHECK");
    expect(stampTone("JOIN")).toBe("free");
    expect(stampTone("TOMORROW")).toBe("free");
    expect(stampTone("CHECK")).toBe("missed");
    expect(displayStamp("NO PERK FOUND")).toBe("NO PERK");
  });

  it("formats locality and selected-stop copy", () => {
    expect(localityLine("LOCAL", "Gilbert, AZ")).toBe("Gilbert local bonus · Gilbert, AZ");
    expect(localityLine("NATIONAL")).toBe("National");
    expect(stopsLabel(0)).toBe("0 stops");
    expect(stopsLabel(1)).toBe("1 stop selected");
    expect(stopsLabel(3)).toBe("3 stops selected");
  });

  it("formats the countdown chip", () => {
    expect(displayCountdown(0)).toBe("TODAY");
    expect(displayCountdown(1)).toBe("TOMORROW · 1 DAY");
    expect(displayCountdown(12)).toBe("IN 12 DAYS");
  });

  it("labels web and app-only signup surfaces", () => {
    expect(signupSurfaceCue("web")).toBe("Web signup · agent can enroll");
    expect(signupSurfaceCue("app-only")).toBe("App only · install on phone");
    expect(signupSurfaceCue("walk-in")).toBeNull();
  });

  it("allows only walk-ins and self-reported memberships on a route", () => {
    expect(isSelectableStop("walkIn")).toBe(true);
    expect(isSelectableStop("member")).toBe(true);
    expect(isSelectableStop("join")).toBe(false);
    expect(isSelectableStop("check")).toBe(false);
    expect(isSelectableStop("missed")).toBe(false);
    expect(isSelectableStop("notActuallyFree")).toBe(false);
  });

  it("formats the native countdown pill", () => {
    expect(countdownPill(1, 12, 21)).toBe("Tomorrow · Dec 21");
    expect(countdownPill(0, 12, 21)).toBe("Today · Dec 21");
    expect(countdownPill(12, 3, 4)).toBe("In 12 days · Mar 4");
  });
});
