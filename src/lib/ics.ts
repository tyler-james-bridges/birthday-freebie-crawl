import {
  DEFAULT_TIMEZONE,
  addDays,
  compareYmd,
  formatBirthdayLabel,
  getZonedYmd,
  nextBirthdayYmd,
  ymdToIcsDate,
} from "@/lib/birthday";
import { signupCutoffLabel } from "@/lib/classify";
import { brandVisibleInCity } from "@/lib/city";
import type { BirthdayInput, Brand, Ymd } from "@/lib/types";

const encoder = new TextEncoder();

export function foldIcsLine(line: string): string {
  const bytes = encoder.encode(line);
  if (bytes.length <= 75) return line;

  const chunks: string[] = [];
  let start = 0;
  let first = true;
  while (start < line.length) {
    const limit = first ? 75 : 74;
    let end = start;
    let size = 0;
    while (end < line.length) {
      const nextSize = encoder.encode(line[end]).length;
      if (size + nextSize > limit) break;
      size += nextSize;
      end += 1;
    }
    const piece = line.slice(start, end);
    chunks.push(first ? piece : ` ${piece}`);
    first = false;
    start = end;
  }
  return chunks.join("\r\n");
}

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/\n/g, "\\n")
    .replace(/,/g, "\\,")
    .replace(/;/g, "\\;");
}

export function reminderDateForBirthday(
  birthday: BirthdayInput,
  now: Date = new Date(),
  timeZone: string = DEFAULT_TIMEZONE,
  leadDays = 30,
): { reminder: Ymd; birthdayDate: Ymd; rolledToFollowingYear: boolean } {
  const today = getZonedYmd(now, timeZone);
  let birthdayDate = nextBirthdayYmd(birthday, today);
  let reminder = addDays(birthdayDate, -leadDays);
  let rolledToFollowingYear = false;

  if (compareYmd(reminder, today) < 0) {
    const dayAfterBirthday = addDays(birthdayDate, 1);
    birthdayDate = nextBirthdayYmd(birthday, dayAfterBirthday);
    reminder = addDays(birthdayDate, -leadDays);
    rolledToFollowingYear = true;
  }

  return { reminder, birthdayDate, rolledToFollowingYear };
}

export function advanceCutoffBrands(brands: Brand[], city: string): Brand[] {
  return brands.filter((brand) => {
    if (!brandVisibleInCity(brand, city)) return false;
    if (brand.bucketMode === "walk-in" || brand.bucketMode === "bs") return false;
    return brand.cutoffDays > 0 || brand.bucketMode === "month-prior";
  });
}

export function buildBirthdayIcs(options: {
  birthday: BirthdayInput;
  city: string;
  brands: Brand[];
  memberIds?: readonly string[];
  now?: Date;
  timeZone?: string;
  uidHost?: string;
}): string {
  const now = options.now ?? new Date();
  const timeZone = options.timeZone ?? DEFAULT_TIMEZONE;
  const brands = advanceCutoffBrands(options.brands, options.city).filter(
    (brand) => !options.memberIds?.includes(brand.id),
  );
  const leadDays = Math.max(30, ...brands.map((brand) =>
    brand.bucketMode === "month-prior"
      ? Math.max(options.birthday.day, brand.cutoffDays)
      : brand.cutoffDays,
  ));
  const { reminder, birthdayDate } = reminderDateForBirthday(
    options.birthday,
    now,
    timeZone,
    leadDays,
  );
  const stamp = now.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
  const uid = `birthday-crawl-${ymdToIcsDate(birthdayDate)}-${options.city
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")}@${options.uidHost ?? "birthday-freebie-crawl"}`;

  const descriptionLines = [
    `Birthday: ${formatBirthdayLabel(options.birthday)} (${ymdToIcsDate(birthdayDate)})`,
    `City: ${options.city}`,
    brands.length
      ? "Sign up or save your birthday on these accounts before the cutoff."
      : "Check that your birthday and contact preferences are up to date in your rewards accounts.",
    ...brands.map(
      (brand) =>
        `- ${brand.name}: ${brand.offer} | ${brand.signupNote ?? signupCutoffLabel(brand)} | ${brand.sourceUrl}`,
    ),
  ];

  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Birthday Freebie Crawl//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${uid}`,
    `DTSTAMP:${stamp}`,
    `DTSTART;VALUE=DATE:${ymdToIcsDate(reminder)}`,
    `DTEND;VALUE=DATE:${ymdToIcsDate(addDays(reminder, 1))}`,
    `SUMMARY:${escapeIcsText(`Birthday crawl signup reminder — ${formatBirthdayLabel(options.birthday)}`)}`,
    `DESCRIPTION:${escapeIcsText(descriptionLines.join("\n"))}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ];

  return `${lines.map(foldIcsLine).join("\r\n")}\r\n`;
}
