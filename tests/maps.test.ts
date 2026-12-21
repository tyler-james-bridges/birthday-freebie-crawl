import { describe, expect, it } from "vitest";
import { MOBILE_STOP_CAP, buildMapsRoute } from "@/lib/maps";

const stops = [
  { name: "A", query: "Joe's Farm Grill Gilbert, AZ" },
  { name: "B", query: "eegee's Gilbert, AZ" },
  { name: "C", query: "Starbucks Gilbert, AZ" },
  { name: "D", query: "Panera Bread Gilbert, AZ" },
  { name: "E", query: "Culver's Gilbert, AZ" },
  { name: "F", query: "Sephora Gilbert, AZ" },
];

describe("Google Maps URL builder", () => {
  it("builds a directions URL with origin, destination, and waypoints", () => {
    const route = buildMapsRoute(stops.slice(0, 3));
    expect(route.url).toContain("https://www.google.com/maps/dir/?api=1");
    expect(route.url?.match(/api=1/g)?.length).toBe(1);
    expect(route.url).toContain("origin=");
    expect(route.url).toContain("destination=");
    expect(route.url).toContain("waypoints=");
    expect(route.capped).toBe(false);
  });

  it("caps mobile routes at 5 stops", () => {
    const route = buildMapsRoute(stops, { mobile: true });
    expect(MOBILE_STOP_CAP).toBe(5);
    expect(route.usedStops).toHaveLength(5);
    expect(route.capped).toBe(true);
    expect(route.note).toMatch(/5 stops/);
    expect(route.url).toContain("Culver");
    expect(route.url).not.toContain("Sephora");
  });
});
