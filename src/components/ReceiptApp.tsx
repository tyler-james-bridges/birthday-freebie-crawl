"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import {
  DEFAULT_BIRTHDAY,
  DEFAULT_CITY,
  daysInMonth,
  formatBirthdayParam,
  formatVerifiedStamp,
} from "@/lib/birthday";
import { mapsQueryForBrand } from "@/lib/city";
import { buildCrawlPlan } from "@/lib/crawl";
import { buildMapsRoute } from "@/lib/maps";
import type {
  ClassifiedBrand,
  FilterTab,
  LiveVerifyResult,
  StampVerdict,
} from "@/lib/types";

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

const TABS: FilterTab[] = ["ALL", "WALK-IN", "MEMBER", "MISSED", "BS"];

function subscribeNoop(): () => void {
  return () => {};
}

function subscribeMobile(onStoreChange: () => void): () => void {
  const media = window.matchMedia("(max-width: 767px)");
  media.addEventListener("change", onStoreChange);
  return () => media.removeEventListener("change", onStoreChange);
}

function getOriginSnapshot(): string {
  return window.location.origin;
}

function getServerOriginSnapshot(): string {
  return "";
}

function getMobileSnapshot(): boolean {
  return window.matchMedia("(max-width: 767px)").matches;
}

function getServerMobileSnapshot(): boolean {
  return true;
}

function stampClass(stamp: StampVerdict | "NO PERK FOUND"): string {
  switch (stamp) {
    case "FREE":
      return "stamp stamp-free";
    case "NEEDS $":
      return "stamp stamp-needs";
    case "BS":
    case "NO PERK FOUND":
      return "stamp stamp-bs";
    case "MISSED":
      return "stamp stamp-missed";
    default: {
      const exhaustive: never = stamp;
      return exhaustive;
    }
  }
}

function matchesTab(brand: ClassifiedBrand, tab: FilterTab): boolean {
  switch (tab) {
    case "ALL":
      return true;
    case "WALK-IN":
      return brand.bucket === "walkIn";
    case "MEMBER":
      return brand.bucket === "member";
    case "MISSED":
      return brand.bucket === "missed" && brand.stamp !== "BS";
    case "BS":
      return brand.stamp === "BS";
    default: {
      const exhaustive: never = tab;
      return exhaustive;
    }
  }
}

function Dash() {
  return <div className="dash">{"- ".repeat(48).trim()}</div>;
}

function BrandRow({
  brand,
  checked,
  expanded,
  onToggleCheck,
  onToggleExpand,
}: {
  brand: ClassifiedBrand;
  checked: boolean;
  expanded: boolean;
  onToggleCheck: () => void;
  onToggleExpand: () => void;
}) {
  return (
    <div className="line">
      <div className="line-main">
        <button
          type="button"
          className="check"
          aria-pressed={checked}
          aria-label={`${checked ? "Remove" : "Add"} ${brand.name}`}
          onClick={onToggleCheck}
        >
          {checked ? "[x]" : "[ ]"}
        </button>
        <button type="button" className="item-toggle" onClick={onToggleExpand}>
          <div className="item-name">{brand.name}</div>
          <div className="item-offer">{brand.offer}</div>
          <div className="item-meta">
            {brand.locality}
            {brand.local ? ` · ${brand.local}` : ""}
          </div>
        </button>
        <span className={stampClass(brand.stamp)}>{brand.stamp}</span>
      </div>
      {expanded ? (
        <div className="expand">
          <p className="quote">&ldquo;{brand.quote}&rdquo;</p>
          <p>SIGNUP CUTOFF: {brand.signupCutoffLabel}</p>
          <p>CLAIM WINDOW: {brand.claimWindow}</p>
          <p>
            SOURCE:{" "}
            <a href={brand.sourceUrl} target="_blank" rel="noreferrer">
              {brand.sourceUrl}
            </a>
          </p>
          <p>
            {brand.sourceType === "official" ? "OFFICIAL" : "TRACKER"} ·{" "}
            {formatVerifiedStamp(brand.verifiedAt)}
          </p>
        </div>
      ) : null}
    </div>
  );
}

export function ReceiptApp() {
  const [month, setMonth] = useState(DEFAULT_BIRTHDAY.month);
  const [day, setDay] = useState(DEFAULT_BIRTHDAY.day);
  const [city, setCity] = useState(DEFAULT_CITY);
  const [tab, setTab] = useState<FilterTab>("ALL");
  const [checked, setChecked] = useState<string[]>([]);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [verifyUrl, setVerifyUrl] = useState("");
  const [verifyBusy, setVerifyBusy] = useState(false);
  const [verifyError, setVerifyError] = useState<string | null>(null);
  const [verifyResult, setVerifyResult] = useState<LiveVerifyResult | null>(null);
  const [copied, setCopied] = useState(false);
  const origin = useSyncExternalStore(
    subscribeNoop,
    getOriginSnapshot,
    getServerOriginSnapshot,
  );
  const isMobile = useSyncExternalStore(
    subscribeMobile,
    getMobileSnapshot,
    getServerMobileSnapshot,
  );

  const maxDay = daysInMonth(2024, month);
  const safeDay = Math.min(day, maxDay);

  const plan = useMemo(
    () =>
      buildCrawlPlan({
        birthday: { month, day: safeDay },
        city,
        origin,
      }),
    [month, safeDay, city, origin],
  );

  const visibleBrands = plan.brands.filter((brand) => matchesTab(brand, tab));
  const checkedBrands = plan.brands.filter((brand) => checked.includes(brand.id));
  const maps = buildMapsRoute(
    checkedBrands.map((brand) => ({
      name: brand.name,
      query: mapsQueryForBrand(brand, plan.city),
    })),
    { mobile: isMobile },
  );

  const birthdayParam = formatBirthdayParam({ month, day: safeDay });
  const receiptHref = `/api/receipt?birthday=${encodeURIComponent(birthdayParam)}&city=${encodeURIComponent(plan.city)}&stops=${encodeURIComponent(checked.join(","))}`;
  const icsHref = `/api/ics?birthday=${encodeURIComponent(birthdayParam)}&city=${encodeURIComponent(plan.city)}`;
  const agentPrompt = `Read ${origin || "https://<origin>"}/SKILL.md and plan my birthday crawl for ${birthdayParam} in ${plan.city}`;

  function toggleCheck(id: string) {
    setChecked((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
    );
  }

  function clearSpotCheck() {
    setVerifyError(null);
    setVerifyResult(null);
  }

  async function runVerify() {
    setVerifyBusy(true);
    setVerifyError(null);
    setVerifyResult(null);
    try {
      const response = await fetch("/api/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: verifyUrl }),
      });
      const data = (await response.json()) as LiveVerifyResult & { error?: string };
      if (!response.ok) {
        setVerifyError(data.error || "Verification failed.");
        return;
      }
      setVerifyResult(data);
    } catch {
      setVerifyError("Verification failed.");
    } finally {
      setVerifyBusy(false);
    }
  }

  async function copyPrompt() {
    await navigator.clipboard.writeText(agentPrompt);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1500);
  }

  const sections: Array<{ title: string; brands: ClassifiedBrand[] }> = [
    { title: "WALK-IN WITH ID", brands: visibleBrands.filter((brand) => brand.bucket === "walkIn") },
    { title: "ONLY IF ALREADY A MEMBER", brands: visibleBrands.filter((brand) => brand.bucket === "member") },
    { title: "MISSED THIS YEAR (SET REMINDER)", brands: visibleBrands.filter((brand) => brand.bucket === "missed") },
  ];

  return (
    <div className="desk">
      <article className="receipt">
        <div className="tear" />
        <div className="receipt-body">
          <div className="brand-title">BIRTHDAY FREEBIE CRAWL</div>
          <div className="brand-sub">VERIFIED PERKS · BS DETECTOR</div>
          <Dash />

          <div className="field-row">
            <label htmlFor="birthday-month">BIRTHDAY</label>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 72px", gap: 8 }}>
              <select
                id="birthday-month"
                value={month}
                onChange={(event) => {
                  setMonth(Number(event.target.value));
                  clearSpotCheck();
                }}
              >
                {MONTHS.map((label, index) => (
                  <option key={label} value={index + 1}>
                    {label}
                  </option>
                ))}
              </select>
              <select
                id="birthday-day"
                aria-label="Birthday day"
                value={safeDay}
                onChange={(event) => {
                  setDay(Number(event.target.value));
                  clearSpotCheck();
                }}
              >
                {Array.from({ length: maxDay }, (_, index) => index + 1).map((value) => (
                  <option key={value} value={value}>
                    {value}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="countdown">{plan.countdown}</div>

          <div className="field-row">
            <label htmlFor="city">CITY</label>
            <input
              id="city"
              value={city}
              onChange={(event) => {
                setCity(event.target.value);
                clearSpotCheck();
              }}
              autoComplete="address-level2"
            />
          </div>

          <div className="tabs" role="tablist" aria-label="Offer filters">
            {TABS.map((item, index) => (
              <span key={item}>
                {index > 0 ? " · " : null}
                <button
                  type="button"
                  aria-pressed={tab === item}
                  onClick={() => setTab(item)}
                >
                  {item}
                </button>
              </span>
            ))}
          </div>

          <Dash />

          {sections.map((section) =>
            section.brands.length === 0 ? null : (
              <section key={section.title}>
                <h2 className="section-title">{section.title}</h2>
                {section.brands.map((brand) => (
                  <BrandRow
                    key={brand.id}
                    brand={brand}
                    checked={checked.includes(brand.id)}
                    expanded={expanded === brand.id}
                    onToggleCheck={() => toggleCheck(brand.id)}
                    onToggleExpand={() =>
                      setExpanded((current) => (current === brand.id ? null : brand.id))
                    }
                  />
                ))}
              </section>
            ),
          )}

          {visibleBrands.length === 0 ? <p className="note">NO LINES MATCH THIS FILTER.</p> : null}

          <Dash />
          <h2 className="section-title">CHECK ANY LOCAL SPOT</h2>
          <div className="verify-strip">
            <input
              value={verifyUrl}
              onChange={(event) => setVerifyUrl(event.target.value)}
              placeholder="https://local-spot.example"
              inputMode="url"
              aria-label="Local spot URL"
            />
            <button type="button" onClick={() => void runVerify()} disabled={verifyBusy}>
              {verifyBusy ? "CHECKING" : "CHECK"}
            </button>
          </div>
          {verifyError ? <p className="note">{verifyError}</p> : null}
          {verifyResult ? (
            <div className="live-result">
              <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                <strong>{verifyResult.offer}</strong>
                <span className={stampClass(verifyResult.verdict)}>{verifyResult.verdict}</span>
              </div>
              {verifyResult.quote ? <p className="quote">&ldquo;{verifyResult.quote}&rdquo;</p> : null}
              <p>SIGNUP CUTOFF: {verifyResult.signupCutoff}</p>
              <p>CLAIM WINDOW: {verifyResult.claimWindow}</p>
              <p>
                SOURCE:{" "}
                <a href={verifyResult.sourceUrl} target="_blank" rel="noreferrer">
                  {verifyResult.sourceUrl}
                </a>
              </p>
              <p>
                VERIFIED · {verifyResult.verifiedAt.toUpperCase()}
                {verifyResult.cached ? " · CACHED" : ""}
              </p>
            </div>
          ) : null}

          <Dash />
          <div className="tearoff">
            <h2 className="section-title">TEAR OFF</h2>
            <p>
              <a href={receiptHref} target="_blank" rel="noreferrer">
                DOWNLOAD HAUL RECEIPT PNG
              </a>
            </p>
            <p>
              {maps.url ? (
                <a href={maps.url} target="_blank" rel="noreferrer">
                  OPEN GOOGLE MAPS ROUTE
                </a>
              ) : (
                "CHECK STOPS TO BUILD A MAPS ROUTE"
              )}
            </p>
            {maps.note ? <p className="note">{maps.note}</p> : null}
            <p>
              <a href={icsHref}>ADD 30-DAY SIGNUP REMINDER (.ICS)</a>
            </p>
            <p className="note">
              CHECKED {checkedBrands.length} · BS ON FILE {plan.bsList.length} · $0.00 PAID
            </p>
          </div>

          <Dash />
          <div className="tearoff">
            <h2 className="section-title">AGENT TEAR-OFF</h2>
            <button type="button" className="agent-prompt" onClick={() => void copyPrompt()}>
              {copied ? "COPIED" : agentPrompt}
            </button>
            <p>
              <a href="/SKILL.md">/SKILL.md</a>
              {" · "}
              <a href="/llms.txt">/llms.txt</a>
              {" · "}
              <a href={`/api/crawl?birthday=${encodeURIComponent(birthdayParam)}&city=${encodeURIComponent(plan.city)}`}>
                /api/crawl
              </a>
            </p>
          </div>

          <div className="footer">KEEP THIS RECEIPT · RULES CHANGE · READ THE QUOTE</div>
        </div>
        <div className="tear tear-bottom" />
      </article>
    </div>
  );
}
