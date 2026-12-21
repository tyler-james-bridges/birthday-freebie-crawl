import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { scrapeBirthdayPerk } from "../src/lib/firecrawl";
import type { Brand } from "../src/lib/types";

const REGISTRY_PATH = path.join(process.cwd(), "src/data/registry.json");

async function main(): Promise<void> {
  const apiKey = process.env.FIRECRAWL_API_KEY?.trim();
  if (!apiKey) {
    console.error("FIRECRAWL_API_KEY is required to verify the registry.");
    process.exit(1);
  }

  const raw = await readFile(REGISTRY_PATH, "utf8");
  const registry = JSON.parse(raw) as Brand[];
  const today = new Date().toISOString().slice(0, 10);

  for (const brand of registry) {
    process.stdout.write(`Verifying ${brand.name}... `);
    try {
      const result = await scrapeBirthdayPerk(brand.sourceUrl, apiKey);
      brand.verifiedAt = result.verifiedAt || today;
      brand.verifiedBy = "firecrawl";
      if (result.quote) {
        brand.quote = result.quote;
      }
      console.log(`${result.verdict} · ${brand.verifiedAt}`);
    } catch (error) {
      const message = error instanceof Error ? error.message : "failed";
      console.log(`SKIP (${message})`);
    }
  }

  await writeFile(REGISTRY_PATH, `${JSON.stringify(registry, null, 2)}\n`, "utf8");
  console.log(`Wrote ${REGISTRY_PATH}`);
}

void main();
