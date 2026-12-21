import type { Brand } from "@/lib/types";

const ARIZONA_HINTS =
  /\b(az|arizona|gilbert|phoenix|mesa|chandler|tempe|scottsdale|glendale|peoria|surprise|avondale|goodyear|queen creek)\b/i;

export function normalizeCity(city: string): string {
  return city.trim().replace(/\s+/g, " ");
}

export function isArizonaArea(city: string): boolean {
  return ARIZONA_HINTS.test(normalizeCity(city));
}

export function isGilbertArea(city: string): boolean {
  return /\bgilbert\b/i.test(normalizeCity(city));
}

export function brandVisibleInCity(brand: Brand, city: string): boolean {
  if (!brand.local) return true;
  const local = brand.local.toLowerCase();
  if (local.includes("gilbert")) {
    return isArizonaArea(city);
  }
  if (local.includes("arizona") || local === "az") {
    return isArizonaArea(city);
  }
  return normalizeCity(city).toLowerCase().includes(local);
}

export function localityLabel(brand: Brand): "LOCAL" | "NATIONAL" {
  return brand.local ? "LOCAL" : "NATIONAL";
}

export function mapsQueryForBrand(brand: Brand, city: string): string {
  const place = normalizeCity(city) || "Gilbert, AZ";
  return `${brand.name} ${place}`;
}
