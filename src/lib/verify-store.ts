import { TtlCache, VERIFY_CACHE_TTL_MS } from "@/lib/ttl-cache";
import type { LiveVerifyResult } from "@/lib/types";

export const verifyCache = new TtlCache<Omit<LiveVerifyResult, "cached">>(
  VERIFY_CACHE_TTL_MS,
);
