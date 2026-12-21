import { describe, expect, it } from "vitest";
import { brandVisibleInCity } from "@/lib/city";
import { classifyRegistry } from "@/lib/classify";
import { REGISTRY } from "@/lib/registry";

const phoenixNoon = (isoDate: string) => new Date(`${isoDate}T19:00:00.000Z`);
const joes = REGISTRY.find((brand) => brand.id === "joes-farm-grill");
const eegees = REGISTRY.find((brand) => brand.id === "eegees");
const starbucks = REGISTRY.find((brand) => brand.id === "starbucks");

describe("local-spot city filtering", () => {
  it("keeps Gilbert and Arizona locals for Gilbert, Phoenix, and AZ cities", () => {
    expect(joes).toBeDefined();
    expect(eegees).toBeDefined();
    for (const city of ["Gilbert, AZ", "Phoenix, AZ", "Mesa, Arizona"]) {
      expect(brandVisibleInCity(joes!, city)).toBe(true);
      expect(brandVisibleInCity(eegees!, city)).toBe(true);
    }
  });

  it("hides Gilbert-only and Arizona local spots outside Arizona", () => {
    expect(brandVisibleInCity(joes!, "Austin, TX")).toBe(false);
    expect(brandVisibleInCity(eegees!, "Austin, TX")).toBe(false);
    expect(brandVisibleInCity(starbucks!, "Austin, TX")).toBe(true);
  });

  it("drops local walk-ins from the crawl plan when the city leaves Arizona", () => {
    const gilbert = classifyRegistry(
      REGISTRY,
      { month: 12, day: 21 },
      "Gilbert, AZ",
      phoenixNoon("2026-12-21"),
    );
    const austin = classifyRegistry(
      REGISTRY,
      { month: 12, day: 21 },
      "Austin, TX",
      phoenixNoon("2026-12-21"),
    );

    expect(gilbert.brands.some((brand) => brand.id === "joes-farm-grill")).toBe(true);
    expect(austin.brands.some((brand) => brand.id === "joes-farm-grill")).toBe(false);
    expect(austin.brands.some((brand) => brand.id === "eegees")).toBe(false);
    expect(austin.brands.some((brand) => brand.id === "starbucks")).toBe(true);
    expect(austin.walkIn).toEqual([]);
  });
});
