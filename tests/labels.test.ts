import { describe, expect, it } from "vitest";
import { displayStamp, localityLine, stopsLabel } from "@/lib/labels";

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
});
