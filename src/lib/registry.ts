import registryJson from "@/data/registry.json";
import type { Brand } from "@/lib/types";

export const REGISTRY: Brand[] = registryJson as Brand[];

export function getBrandById(id: string): Brand | undefined {
  return REGISTRY.find((brand) => brand.id === id);
}
