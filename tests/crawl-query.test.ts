import { describe, expect, it } from "vitest";
import { DEFAULT_BIRTHDAY, DEFAULT_CITY } from "@/lib/birthday";
import { crawlQueryFromSearch, hydrateCrawlQuery } from "@/lib/crawl-query";
import { mergeMemberships } from "@/lib/memberships";

describe("query-param hydration", () => {
  it("reads birthday, city, and members from the page URL", () => {
    const hydrated = hydrateCrawlQuery(
      crawlQueryFromSearch("?birthday=03-04&city=Austin%2C%20TX&members=starbucks,panera-bread,bogus"),
      ["dutch-bros"],
    );

    expect(hydrated.birthday).toEqual({ month: 3, day: 4 });
    expect(hydrated.city).toBe("Austin, TX");
    expect(hydrated.queryMemberIds).toEqual(["panera-bread", "starbucks"]);
    expect(hydrated.memberIds).toEqual(["dutch-bros", "panera-bread", "starbucks"]);
  });

  it("keeps saved browser selections when query members are missing or invalid", () => {
    expect(hydrateCrawlQuery({}, ["starbucks"]).memberIds).toEqual(["starbucks"]);
    expect(hydrateCrawlQuery({ members: "not-a-brand" }, ["starbucks"]).memberIds).toEqual(["starbucks"]);
    expect(hydrateCrawlQuery({ birthday: "13-40", city: "   " }).birthday).toEqual(DEFAULT_BIRTHDAY);
    expect(hydrateCrawlQuery({ birthday: "13-40", city: "   " }).city).toBe(DEFAULT_CITY);
  });

  it("uses today's date when birthday is omitted and still hydrates ?birthday=", () => {
    expect(hydrateCrawlQuery({}, [], { month: 3, day: 4 }).birthday).toEqual({ month: 3, day: 4 });
    expect(hydrateCrawlQuery({ birthday: "12-21" }, [], { month: 3, day: 4 }).birthday).toEqual({
      month: 12,
      day: 21,
    });
    expect(hydrateCrawlQuery({ city: "Austin, TX" }).city).toBe("Austin, TX");
  });

  it("merges valid member IDs without dropping saved apps", () => {
    expect(mergeMemberships(["dutch-bros", "starbucks"], ["starbucks", "ihop", "walk-in"])).toEqual([
      "dutch-bros",
      "ihop",
      "starbucks",
    ]);
  });
});
