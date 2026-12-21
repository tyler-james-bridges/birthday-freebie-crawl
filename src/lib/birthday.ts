import type { BirthdayInput, Ymd } from "@/lib/types";

export const DEFAULT_TIMEZONE = "America/Phoenix";
export const DEFAULT_BIRTHDAY: BirthdayInput = { month: 12, day: 21 };
export const DEFAULT_CITY = "Gilbert, AZ";
export const INVALID_BIRTHDAY_ERROR =
  "Invalid birthday format. Expected MM-DD (e.g. 12-21).";

const MONTH_LABELS = [
  "JAN",
  "FEB",
  "MAR",
  "APR",
  "MAY",
  "JUN",
  "JUL",
  "AUG",
  "SEP",
  "OCT",
  "NOV",
  "DEC",
] as const;

export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function isValidBirthday(month: number, day: number): boolean {
  if (!Number.isInteger(month) || !Number.isInteger(day)) return false;
  if (month < 1 || month > 12 || day < 1) return false;
  return day <= daysInMonth(2024, month);
}

export function birthdayFromIsoDay(isoDay: string): BirthdayInput {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDay.trim());
  if (!match) return DEFAULT_BIRTHDAY;
  const month = Number(match[2]);
  const day = Number(match[3]);
  return isValidBirthday(month, day) ? { month, day } : DEFAULT_BIRTHDAY;
}

export function parseBirthdayParam(value: string | null | undefined): BirthdayInput | null {
  if (!value) return null;
  const trimmed = value.trim();
  const iso = /^(\d{1,2})-(\d{1,2})$/.exec(trimmed);
  if (iso) {
    const month = Number(iso[1]);
    const day = Number(iso[2]);
    return isValidBirthday(month, day) ? { month, day } : null;
  }
  return null;
}

export function resolveBirthdayQuery(
  value: string | null | undefined,
): { ok: true; birthday: BirthdayInput } | { ok: false; error: string } {
  if (value == null || value.trim() === "") {
    return { ok: true, birthday: DEFAULT_BIRTHDAY };
  }
  const birthday = parseBirthdayParam(value);
  if (!birthday) {
    return { ok: false, error: INVALID_BIRTHDAY_ERROR };
  }
  return { ok: true, birthday };
}

export function formatBirthdayParam(birthday: BirthdayInput): string {
  return `${String(birthday.month).padStart(2, "0")}-${String(birthday.day).padStart(2, "0")}`;
}

export function formatBirthdayLabel(birthday: BirthdayInput): string {
  return `${MONTH_LABELS[birthday.month - 1]} ${birthday.day}`;
}

export function getZonedYmd(date: Date, timeZone: string = DEFAULT_TIMEZONE): Ymd {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);

  const lookup = (type: Intl.DateTimeFormatPartTypes): number => {
    const part = parts.find((item) => item.type === type);
    return Number(part?.value ?? "0");
  };

  return {
    year: lookup("year"),
    month: lookup("month"),
    day: lookup("day"),
  };
}

export function currentDay(): string {
  return ymdToIso(getZonedYmd(new Date()));
}

export function compareYmd(a: Ymd, b: Ymd): number {
  if (a.year !== b.year) return a.year - b.year;
  if (a.month !== b.month) return a.month - b.month;
  return a.day - b.day;
}

export function addDays(ymd: Ymd, days: number): Ymd {
  const utc = Date.UTC(ymd.year, ymd.month - 1, ymd.day + days);
  const next = new Date(utc);
  return {
    year: next.getUTCFullYear(),
    month: next.getUTCMonth() + 1,
    day: next.getUTCDate(),
  };
}

export function ymdToIso(ymd: Ymd): string {
  return `${ymd.year}-${String(ymd.month).padStart(2, "0")}-${String(ymd.day).padStart(2, "0")}`;
}

export function ymdToIcsDate(ymd: Ymd): string {
  return `${ymd.year}${String(ymd.month).padStart(2, "0")}${String(ymd.day).padStart(2, "0")}`;
}

function observedBirthdayDay(year: number, month: number, day: number): number {
  const max = daysInMonth(year, month);
  return Math.min(day, max);
}

export function nextBirthdayYmd(
  birthday: BirthdayInput,
  today: Ymd,
): Ymd {
  const thisYearDay = observedBirthdayDay(today.year, birthday.month, birthday.day);
  const thisYear: Ymd = {
    year: today.year,
    month: birthday.month,
    day: thisYearDay,
  };
  if (compareYmd(thisYear, today) >= 0) {
    return thisYear;
  }
  const nextYear = today.year + 1;
  return {
    year: nextYear,
    month: birthday.month,
    day: observedBirthdayDay(nextYear, birthday.month, birthday.day),
  };
}

export function diffDays(from: Ymd, to: Ymd): number {
  const start = Date.UTC(from.year, from.month - 1, from.day);
  const end = Date.UTC(to.year, to.month - 1, to.day);
  return Math.round((end - start) / 86_400_000);
}

export function daysUntilBirthday(
  birthday: BirthdayInput,
  now: Date = new Date(),
  timeZone: string = DEFAULT_TIMEZONE,
): number {
  const today = getZonedYmd(now, timeZone);
  const next = nextBirthdayYmd(birthday, today);
  return diffDays(today, next);
}

export function formatCountdown(daysUntil: number): string {
  if (daysUntil === 0) return "TODAY";
  if (daysUntil === 1) return "TOMORROW (1 DAY)";
  return `IN ${daysUntil} DAYS`;
}

export function formatVerifiedStamp(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoDate);
  if (!match) return `VERIFIED · ${isoDate.toUpperCase()}`;
  const month = Number(match[2]);
  const day = Number(match[3]);
  return `VERIFIED · ${MONTH_LABELS[month - 1]} ${day}, ${match[1]}`;
}

export function monthPriorStillOpen(today: Ymd, nextBirthday: Ymd): boolean {
  const firstOfBirthdayMonth: Ymd = {
    year: nextBirthday.year,
    month: nextBirthday.month,
    day: 1,
  };
  return compareYmd(today, firstOfBirthdayMonth) < 0;
}
