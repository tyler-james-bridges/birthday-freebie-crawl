import type { ClassifiedBrand } from "@/lib/types";

export const PRODUCTION_ORIGIN = "https://birthday-freebie-crawl.vercel.app";

export function closedLoopUrl(options: {
  origin?: string;
  birthday: string;
  city: string;
  memberIds: readonly string[];
}): string {
  const origin = (options.origin || PRODUCTION_ORIGIN).replace(/\/$/, "");
  const params = new URLSearchParams({
    birthday: options.birthday,
    city: options.city,
  });
  if (options.memberIds.length) {
    params.set("members", options.memberIds.join(","));
  }
  return `${origin}/?${params}`;
}

export function buildEnrollPrompt(options: {
  origin?: string;
  birthday: string;
  city: string;
  memberIds: readonly string[];
  enrollable: readonly Pick<ClassifiedBrand, "id" | "name" | "signupUrl" | "signupCutoffLabel">[];
}): string {
  const origin = (options.origin || PRODUCTION_ORIGIN).replace(/\/$/, "");
  if (options.enrollable.length === 0) {
    return [
      `All web-eligible restaurant rewards programs for ${options.city} are already in My apps.`,
      "No auto-enroll is needed.",
    ].join(" ");
  }

  const missing = options.enrollable
    .map((brand) => `${brand.id} (${brand.name}; ${brand.signupUrl}; ${brand.signupCutoffLabel})`)
    .join("\n");
  const already = options.memberIds.length ? options.memberIds.join(",") : "none";
  const returnUrl = closedLoopUrl({
    origin,
    birthday: options.birthday,
    city: options.city,
    memberIds: options.memberIds,
  });

  return [
    `Read ${origin}/SKILL.md and follow the Auto-enroll playbook.`,
    `Birthday: ${options.birthday}`,
    `City: ${options.city}`,
    `Restaurant apps I already have (members=${already}).`,
    "Missing web-eligible brands to enroll:",
    missing,
    "Confirm this brand list with me before creating any accounts.",
    "Use my own browser and vault/profile details. Never fabricate personal info.",
    "Pause and ask me for any SMS/2FA code, captcha, or final submit consent.",
    "For brands with signupSurface set to app-only, do not scrape the App Store. Hand me the signupUrl and a reminder to install the app.",
    `When enrollment is done, return ${returnUrl} with members= set to my existing apps plus every brand you successfully enrolled. That link pre-checks those apps.`,
  ].join("\n");
}
