import { describe, expect, it } from "vitest";
import { GET as getCrawl } from "@/app/api/crawl/route";
import { GET as getIcs } from "@/app/api/ics/route";
import { GET as getReceipt } from "@/app/api/receipt/route";
import {
  DEFAULT_BIRTHDAY,
  INVALID_BIRTHDAY_ERROR,
  resolveBirthdayQuery,
} from "@/lib/birthday";

const INVALID = ["13-40", "02-30", "abc"] as const;

describe("resolveBirthdayQuery", () => {
  it("defaults when birthday is omitted or empty", () => {
    expect(resolveBirthdayQuery(null)).toEqual({ ok: true, birthday: DEFAULT_BIRTHDAY });
    expect(resolveBirthdayQuery("")).toEqual({ ok: true, birthday: DEFAULT_BIRTHDAY });
    expect(resolveBirthdayQuery("   ")).toEqual({ ok: true, birthday: DEFAULT_BIRTHDAY });
  });

  it("accepts valid MM-DD values including Feb 29", () => {
    expect(resolveBirthdayQuery("12-21")).toEqual({
      ok: true,
      birthday: { month: 12, day: 21 },
    });
    expect(resolveBirthdayQuery("02-29")).toEqual({
      ok: true,
      birthday: { month: 2, day: 29 },
    });
  });

  it("rejects invalid calendar values", () => {
    for (const value of INVALID) {
      expect(resolveBirthdayQuery(value)).toEqual({
        ok: false,
        error: INVALID_BIRTHDAY_ERROR,
      });
    }
  });
});

describe("birthday query params on crawl, ics, and receipt", () => {
  it("returns 200 for a valid birthday and when birthday is omitted", async () => {
    const valid = await getCrawl(
      new Request("http://localhost:3000/api/crawl?birthday=12-21&city=Gilbert%2C%20AZ"),
    );
    const omitted = await getCrawl(
      new Request("http://localhost:3000/api/crawl?city=Gilbert%2C%20AZ"),
    );
    expect(valid.status).toBe(200);
    expect(omitted.status).toBe(200);
    expect(((await omitted.json()) as { birthday: string }).birthday).toBe("12-21");
  });

  it("returns 400 for invalid birthday values on all three routes", async () => {
    for (const value of INVALID) {
      const crawl = await getCrawl(
        new Request(`http://localhost:3000/api/crawl?birthday=${value}`),
      );
      const ics = await getIcs(
        new Request(`http://localhost:3000/api/ics?birthday=${value}`),
      );
      const receipt = await getReceipt(
        new Request(`http://localhost:3000/api/receipt?birthday=${value}`),
      );

      expect(crawl.status).toBe(400);
      expect(ics.status).toBe(400);
      expect(receipt.status).toBe(400);
      expect(await crawl.json()).toEqual({ error: INVALID_BIRTHDAY_ERROR });
      expect(await ics.json()).toEqual({ error: INVALID_BIRTHDAY_ERROR });
      expect(await receipt.json()).toEqual({ error: INVALID_BIRTHDAY_ERROR });
    }
  });
});
