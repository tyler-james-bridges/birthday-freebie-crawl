"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import { AgentConsole } from "@/components/AgentConsole";
import { BrandRow } from "@/components/BrandRow";
import {
  DEFAULT_BIRTHDAY,
  DEFAULT_CITY,
  daysInMonth,
  formatBirthdayParam,
} from "@/lib/birthday";
import { mapsQueryForBrand } from "@/lib/city";
import { buildCrawlPlan, defaultReceiptStops } from "@/lib/crawl";
import {
  displayCountdown,
  displayStamp,
  formatBirthdayShort,
  isSelectableStop,
  stampTone,
  stopsLabel,
} from "@/lib/labels";
import { buildMapsRoute } from "@/lib/maps";
import type {
  AppMode,
  ClassifiedBrand,
  FilterTab,
  LiveVerifyResult,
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

const TABS: Array<{ id: FilterTab; label: string }> = [
  { id: "all", label: "All" },
  { id: "walkIn", label: "Walk-in" },
  { id: "appRequired", label: "App required" },
  { id: "missed", label: "Missed" },
  { id: "notFree", label: "Not free" },
];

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

function matchesTab(brand: ClassifiedBrand, tab: FilterTab): boolean {
  switch (tab) {
    case "all":
      return true;
    case "walkIn":
      return brand.bucket === "walkIn";
    case "appRequired":
      return brand.bucket === "member";
    case "missed":
      return brand.bucket === "missed";
    case "notFree":
      return brand.bucket === "notActuallyFree";
    default: {
      const exhaustive: never = tab;
      return exhaustive;
    }
  }
}

export function CrawlApp() {
  const [mode, setMode] = useState<AppMode>("human");
  const [month, setMonth] = useState(DEFAULT_BIRTHDAY.month);
  const [day, setDay] = useState(DEFAULT_BIRTHDAY.day);
  const [city, setCity] = useState(DEFAULT_CITY);
  const [tab, setTab] = useState<FilterTab>("all");
  const [checked, setChecked] = useState<string[]>([]);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [notFreeOpen, setNotFreeOpen] = useState(false);
  const [verifyUrl, setVerifyUrl] = useState("");
  const [verifyBusy, setVerifyBusy] = useState(false);
  const [verifyError, setVerifyError] = useState<string | null>(null);
  const [verifyResult, setVerifyResult] = useState<LiveVerifyResult | null>(null);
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
  const checkedBrands = plan.brands.filter(
    (brand) => checked.includes(brand.id) && isSelectableStop(brand.bucket),
  );
  const maps = buildMapsRoute(
    checkedBrands.map((brand) => ({
      name: brand.name,
      query: mapsQueryForBrand(brand, plan.city),
    })),
    { mobile: isMobile },
  );

  const birthdayParam = formatBirthdayParam({ month, day: safeDay });
  const fallbackStops = defaultReceiptStops(plan);
  const receiptStopIds = checked.length > 0 ? checked : fallbackStops.map((brand) => brand.id);
  const receiptHref = `/api/receipt?birthday=${encodeURIComponent(birthdayParam)}&city=${encodeURIComponent(plan.city)}&stops=${encodeURIComponent(receiptStopIds.join(","))}`;
  const icsHref = `/api/ics?birthday=${encodeURIComponent(birthdayParam)}&city=${encodeURIComponent(plan.city)}`;

  const walkInBrands = visibleBrands.filter((brand) => brand.bucket === "walkIn");
  const memberBrands = visibleBrands.filter((brand) => brand.bucket === "member");
  const missedBrands = visibleBrands.filter((brand) => brand.bucket === "missed");
  const notFreeBrands = visibleBrands.filter((brand) => brand.bucket === "notActuallyFree");
  const showNotFreeList = tab === "notFree" || notFreeOpen;

  const summaryPlace = `${formatBirthdayShort(month, safeDay)} in ${plan.city}`;
  const summaryCounts = `${plan.walkIn.length} walk-in · ${plan.member.length} if you have the app · ${plan.notActuallyFree.length} not actually free`;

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

  function renderSection(title: string, brands: ClassifiedBrand[]) {
    if (brands.length === 0) return null;
    return (
      <section className="section">
        <h2 className="section-title">
          {title} · {brands.length}
        </h2>
        {brands.map((brand) => (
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
    );
  }

  return (
    <div className="desk">
      <div className="guide">
        <header className="topbar">
          <div className="brand-lockup">
            <h1 className="brand-title">Birthday Freebie Crawl</h1>
            <p className="brand-sub">Verified perks · field guide</p>
          </div>
          <div className="mode-switch" role="group" aria-label="Human or Agent mode">
            <button
              type="button"
              aria-pressed={mode === "human"}
              onClick={() => setMode("human")}
            >
              Human
            </button>
            <button
              type="button"
              aria-pressed={mode === "agent"}
              onClick={() => setMode("agent")}
            >
              Agent
            </button>
          </div>
        </header>

        <div className={`guide-body${mode === "human" ? " human" : ""}`}>
          <div className="field-grid">
            <div className="field">
              <label htmlFor="birthday-month">Birthday</label>
              <div className="birthday-row">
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
              <p className="countdown mono">{displayCountdown(plan.daysUntilBirthday)}</p>
            </div>

            <div className="field">
              <label htmlFor="city">City</label>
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
          </div>

          <p className="summary">
            <span className="summary-line">{summaryPlace}</span>
            <span className="summary-line">{summaryCounts}</span>
          </p>

          {mode === "human" ? (
            <>
              <div className="tabs" role="tablist" aria-label="Offer filters">
                {TABS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={tab === item.id}
                    onClick={() => setTab(item.id)}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              {renderSection("Walk in with ID", walkInBrands)}
              {renderSection("If you already have the app", memberBrands)}
              {renderSection("Missed cutoff this year", missedBrands)}

              {notFreeBrands.length > 0 ? (
                <section className="section">
                  <button
                    type="button"
                    className="not-free-toggle"
                    aria-expanded={showNotFreeList}
                    onClick={() => {
                    if (tab === "notFree") return;
                    setNotFreeOpen((current) => !current);
                  }}
                  >
                    <span className="not-free-copy">
                      <span className="section-title">
                        Skip these — not actually free ({notFreeBrands.length})
                      </span>
                      <span className="section-sub">
                        Chains people still drive to that removed or gated their birthday
                        freebie.
                      </span>
                    </span>
                    <span className="details-btn">{showNotFreeList ? "Hide ▴" : "Show ▾"}</span>
                  </button>
                  {showNotFreeList
                    ? notFreeBrands.map((brand) => (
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
                      ))
                    : null}
                </section>
              ) : null}

              {visibleBrands.length === 0 ? (
                <p className="note">No offers match this filter.</p>
              ) : null}

              <section className="verify-block">
                <h2 className="section-title">Check any local spot</h2>
                <p className="section-sub">Paste a restaurant URL for a live Firecrawl check.</p>
                <div className="verify-strip">
                  <input
                    value={verifyUrl}
                    onChange={(event) => setVerifyUrl(event.target.value)}
                    placeholder="https://local-spot.example"
                    inputMode="url"
                    aria-label="Local spot URL"
                  />
                  <button type="button" onClick={() => void runVerify()} disabled={verifyBusy}>
                    {verifyBusy ? "Checking" : "Check"}
                  </button>
                </div>
                {verifyError ? <p className="note">{verifyError}</p> : null}
                {verifyResult ? (
                  <div className="live-result">
                    <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                      <strong>{verifyResult.offer}</strong>
                      <span className={`stamp stamp-${stampTone(verifyResult.verdict)}`}>
                        {displayStamp(verifyResult.verdict)}
                      </span>
                    </div>
                    {verifyResult.quote ? (
                      <p className="quote">&ldquo;{verifyResult.quote}&rdquo;</p>
                    ) : null}
                    <p>Signup cutoff: {verifyResult.signupCutoff}</p>
                    <p>Claim window: {verifyResult.claimWindow}</p>
                    <p>
                      Source:{" "}
                      <a
                        className="source-url"
                        href={verifyResult.sourceUrl}
                        target="_blank"
                        rel="noreferrer"
                      >
                        {verifyResult.sourceUrl}
                      </a>
                    </p>
                  </div>
                ) : null}
              </section>

              {maps.note && checkedBrands.length > 0 ? <p className="note">{maps.note}</p> : null}
            </>
          ) : (
            <AgentConsole
              origin={origin}
              birthdayParam={birthdayParam}
              city={plan.city}
              checkedIds={checked}
              verifyUrl={verifyUrl}
              verifyBusy={verifyBusy}
              verifyError={verifyError}
              verifyResult={verifyResult}
              onVerifyUrlChange={setVerifyUrl}
              onRunVerify={() => void runVerify()}
            />
          )}
        </div>

        {mode === "human" ? (
          <div className="sticky-bar">
            <div className="sticky-count">{stopsLabel(checkedBrands.length)}</div>
            <div className="sticky-actions">
              {maps.url ? (
                <a className="primary" href={maps.url} target="_blank" rel="noreferrer">
                  Route
                </a>
              ) : (
                <span className="disabled-action" title="Select at least one stop to open a route">
                  Route
                </span>
              )}
              <a href={receiptHref} target="_blank" rel="noreferrer">
                Receipt PNG
              </a>
              <a href={icsHref} aria-label="Download 30-day reminder calendar">
                .ics
              </a>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
