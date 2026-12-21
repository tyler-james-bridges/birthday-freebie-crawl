import { describe, expect, it } from "vitest";
import {
  displayStamp,
  firecrawlResultLabel,
  isSelectableStop,
  localityLine,
  signupSurfaceCue,
  stampTone,
} from "@/lib/labels";

describe("plain-English labels", () => {
  it("maps registry stamps to readable badges", () => {
    expect(displayStamp("FREE")).toBe("FREE");
    expect(displayStamp("NEEDS $")).toBe("PURCHASE REQ");
    expect(displayStamp("BS")).toBe("NOT FREE");
    expect(displayStamp("MISSED")).toBe("PRIOR SIGNUP");
    expect(displayStamp("NEXT YEAR")).toBe("NEXT YEAR");
    expect(stampTone("NEXT YEAR")).toBe("missed");
    expect(firecrawlResultLabel(false)).toBe("Verified live with Firecrawl");
    expect(firecrawlResultLabel(true)).toBe("Cached Firecrawl result");
    expect(displayStamp("JOIN")).toBe("SIGN UP");
    expect(displayStamp("TOMORROW")).toBe("TOMORROW");
    expect(displayStamp("CHECK")).toBe("CHECK");
    expect(stampTone("JOIN")).toBe("free");
    expect(stampTone("TOMORROW")).toBe("free");
    expect(stampTone("CHECK")).toBe("missed");
    expect(displayStamp("NO PERK FOUND")).toBe("NO PERK");
  });

  it("formats locality copy", () => {
    expect(localityLine("LOCAL", "Gilbert, AZ")).toBe("Local · Gilbert, AZ");
    expect(localityLine("NATIONAL")).toBe("National");
  });

  it("labels web and app-only signup", () => {
    expect(signupSurfaceCue("web")).toBe("Web signup. Your agent can enroll you.");
    expect(signupSurfaceCue("app-only")).toBe("App only. Install the app on your phone.");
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
});
