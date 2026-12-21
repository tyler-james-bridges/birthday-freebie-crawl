export type RegistryVerdict = "FREE" | "NEEDS $" | "BS";
export type StampVerdict = RegistryVerdict | "MISSED" | "JOIN" | "CHECK" | "TOMORROW";
export type LiveVerdict = RegistryVerdict | "NO PERK FOUND";
export type BucketMode =
  | "walk-in"
  | "member"
  | "cutoff"
  | "bs"
  | "month-prior"
  | "unknown"
  | "next-day"
  | "birthday-month";
export type BucketId = "walkIn" | "member" | "join" | "check" | "missed" | "notActuallyFree";
export type SourceType = "official" | "tracker";
export type VerifiedBy = "registry" | "firecrawl";
export type AppMode = "human" | "agent";
export type SignupSurface = "web" | "app-only" | "walk-in";

export interface Brand {
  id: string;
  name: string;
  local?: string;
  verdict: RegistryVerdict;
  bucketMode: BucketMode;
  signupSurface: SignupSurface;
  cutoffDays: number;
  memberNote?: string;
  signupNote?: string;
  welcomeOffer?: string;
  signupUrl?: string;
  ruleUrl?: string;
  claimWindow: string;
  offer: string;
  quote: string;
  sourceUrl: string;
  sourceType: SourceType;
  verifiedAt: string;
  verifiedBy: VerifiedBy;
}

export interface Ymd {
  year: number;
  month: number;
  day: number;
}

export interface BirthdayInput {
  month: number;
  day: number;
}

export interface CrawlContext {
  birthday: BirthdayInput;
  city: string;
  now?: Date;
  timeZone?: string;
}

export interface ClassifiedBrand extends Brand {
  bucket: BucketId;
  stamp: StampVerdict;
  locality: "LOCAL" | "NATIONAL";
  signupCutoffLabel: string;
  stillOpen: boolean;
  isMember: boolean;
  guidance: string;
}

export type CrawlBuckets = Record<BucketId, ClassifiedBrand[]>;

export interface CrawlPlan extends CrawlBuckets {
  birthday: string;
  city: string;
  daysUntilBirthday: number;
  countdown: string;
  timezone: string;
  asOf: string;
  nextBirthday: string;
  bsList: ClassifiedBrand[];
  brands: ClassifiedBrand[];
  enrollableWebBrands: ClassifiedBrand[];
  mapsUrl: string | null;
  mapsUrlMobile: string | null;
  mapsNote: string | null;
  icsUrl: string;
}

export interface LiveVerifyResult {
  verdict: LiveVerdict;
  offer: string;
  quote: string;
  signupCutoff: string;
  claimWindow: string;
  sourceUrl: string;
  verifiedAt: string;
  verifiedBy: "firecrawl";
  cached: boolean;
}
