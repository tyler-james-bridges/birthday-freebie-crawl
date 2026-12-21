import { Firecrawl } from "@mendable/firecrawl-js";
import { scrubErrorMessage } from "@/lib/errors";
import type { LiveVerdict, LiveVerifyResult } from "@/lib/types";

const JSON_SCHEMA = {
  type: "object",
  properties: {
    mentionsBirthdayPerk: { type: "boolean" },
    offer: { type: "string" },
    quote: { type: "string" },
    signupCutoff: { type: "string" },
    claimWindow: { type: "string" },
    requiresPurchase: { type: "boolean" },
    requiresMembership: { type: "boolean" },
    pointsOnlyOrNerfed: { type: "boolean" },
  },
  required: ["mentionsBirthdayPerk"],
} as const;

const EXTRACT_PROMPT =
  "Extract the birthday perk or birthday reward from this page if one exists. Quote the rule verbatim. Note signup cutoff, claim window, whether a purchase is required, whether membership is required, and whether the offer is only bonus points or otherwise nerfed. If there is no birthday perk, set mentionsBirthdayPerk to false.";

interface ExtractedPerk {
  mentionsBirthdayPerk?: boolean;
  offer?: string;
  quote?: string;
  signupCutoff?: string;
  claimWindow?: string;
  requiresPurchase?: boolean;
  requiresMembership?: boolean;
  pointsOnlyOrNerfed?: boolean;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return null;
}

function readExtracted(json: unknown): ExtractedPerk | null {
  const record = asRecord(json);
  if (!record) return null;
  return {
    mentionsBirthdayPerk: Boolean(record.mentionsBirthdayPerk),
    offer: typeof record.offer === "string" ? record.offer : undefined,
    quote: typeof record.quote === "string" ? record.quote : undefined,
    signupCutoff: typeof record.signupCutoff === "string" ? record.signupCutoff : undefined,
    claimWindow: typeof record.claimWindow === "string" ? record.claimWindow : undefined,
    requiresPurchase: Boolean(record.requiresPurchase),
    requiresMembership: Boolean(record.requiresMembership),
    pointsOnlyOrNerfed: Boolean(record.pointsOnlyOrNerfed),
  };
}

function heuristicFromMarkdown(markdown: string): ExtractedPerk {
  const lower = markdown.toLowerCase();
  const mentions =
    /\bbirthday\b/.test(lower) &&
    /(free|reward|gift|treat|coupon|voucher|points)/.test(lower);
  const pointsOnly =
    mentions &&
    /(3x points|bonus points|double points|points on)/.test(lower) &&
    !/\bfree\b/.test(lower);
  const quoteMatch = markdown
    .split(/\n+/)
    .map((line) => line.trim())
    .find((line) => /birthday/i.test(line) && line.length > 20 && line.length < 400);

  return {
    mentionsBirthdayPerk: mentions,
    offer: mentions ? "Birthday mention found on page" : "",
    quote: quoteMatch ?? "",
    signupCutoff: "",
    claimWindow: "",
    requiresPurchase: /purchase required|with purchase|minimum purchase/.test(lower),
    requiresMembership: /member|rewards|app/.test(lower),
    pointsOnlyOrNerfed: pointsOnly,
  };
}

export function verdictFromExtraction(extracted: ExtractedPerk): LiveVerdict {
  if (!extracted.mentionsBirthdayPerk) return "NO PERK FOUND";
  if (extracted.pointsOnlyOrNerfed) return "BS";
  if (extracted.requiresPurchase) return "NEEDS $";
  return "FREE";
}

async function scrapeOnce(client: Firecrawl, url: string): Promise<ExtractedPerk> {
  try {
    const doc = await client.scrape(url, {
      formats: [
        "markdown",
        {
          type: "json",
          schema: JSON_SCHEMA,
          prompt: EXTRACT_PROMPT,
        },
      ],
      onlyMainContent: true,
      timeout: 60_000,
    });
    const extracted = readExtracted(doc.json);
    if (extracted) return extracted;
    if (typeof doc.markdown === "string" && doc.markdown.trim()) {
      return heuristicFromMarkdown(doc.markdown);
    }
    throw new Error("Firecrawl returned no JSON or markdown.");
  } catch (error) {
    const fallback = await client.scrape(url, {
      formats: ["markdown"],
      onlyMainContent: true,
      timeout: 60_000,
    });
    if (typeof fallback.markdown === "string" && fallback.markdown.trim()) {
      return heuristicFromMarkdown(fallback.markdown);
    }
    throw error;
  }
}

export async function scrapeBirthdayPerk(
  url: string,
  apiKey: string,
): Promise<Omit<LiveVerifyResult, "cached">> {
  const client = new Firecrawl({ apiKey });
  let lastError: unknown;

  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      const extracted = await scrapeOnce(client, url);
      const verdict = verdictFromExtraction(extracted);
      return {
        verdict,
        offer: extracted.offer?.trim() || (verdict === "NO PERK FOUND" ? "No birthday perk found" : "Birthday perk mentioned"),
        quote: extracted.quote?.trim() || "",
        signupCutoff: extracted.signupCutoff?.trim() || "Not stated",
        claimWindow: extracted.claimWindow?.trim() || "Not stated",
        sourceUrl: url,
        verifiedAt: new Date().toISOString().slice(0, 10),
        verifiedBy: "firecrawl",
      };
    } catch (error) {
      lastError = error;
      if (attempt < 3) {
        await sleep(400 * attempt);
      }
    }
  }

  throw new Error(scrubErrorMessage(lastError));
}

export function firecrawlConfigured(): boolean {
  return Boolean(process.env.FIRECRAWL_API_KEY?.trim());
}
