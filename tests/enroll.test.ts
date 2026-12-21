import { describe, expect, it } from "vitest";
import { buildCrawlPlan } from "@/lib/crawl";
import { buildEnrollPrompt, closedLoopUrl } from "@/lib/enroll";

describe("auto-enroll prompt", () => {
  it("lists missing web brands and the closed-loop return URL", () => {
    const plan = buildCrawlPlan({
      birthday: { month: 12, day: 21 },
      city: "Gilbert, AZ",
      memberIds: ["starbucks"],
      now: new Date("2026-12-01T19:00:00.000Z"),
    });
    const prompt = buildEnrollPrompt({
      origin: "https://birthday-freebie-crawl.vercel.app",
      birthday: plan.birthday,
      city: plan.city,
      memberIds: ["starbucks"],
      enrollable: plan.enrollableWebBrands,
    });

    expect(plan.enrollableWebBrands.some((brand) => brand.id === "starbucks")).toBe(false);
    expect(plan.enrollableWebBrands.some((brand) => brand.id === "panera-bread")).toBe(true);
    expect(prompt).toContain("Read https://birthday-freebie-crawl.vercel.app/SKILL.md");
    expect(prompt).toContain("Confirm this brand list with me before creating any accounts.");
    expect(prompt).toContain("Pause and ask me for any SMS/2FA code, captcha, or final submit consent.");
    expect(prompt).toContain("panera-bread");
    expect(prompt).not.toContain("dutch-bros (");
    expect(closedLoopUrl({
      origin: "https://birthday-freebie-crawl.vercel.app",
      birthday: "12-21",
      city: "Gilbert, AZ",
      memberIds: ["starbucks", "panera-bread"],
    })).toBe("https://birthday-freebie-crawl.vercel.app/?birthday=12-21&city=Gilbert%2C+AZ&members=starbucks%2Cpanera-bread");
  });

  it("says when every web brand is already in My apps", () => {
    expect(buildEnrollPrompt({
      birthday: "12-21",
      city: "Gilbert, AZ",
      memberIds: ["starbucks"],
      enrollable: [],
    })).toBe("All web-eligible restaurant rewards programs for Gilbert, AZ are already in My apps. No auto-enroll is needed.");
  });
});
