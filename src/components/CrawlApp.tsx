"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import { AgentConsole } from "@/components/AgentConsole";
import { BrandRow } from "@/components/BrandRow";
import { DEFAULT_BIRTHDAY, DEFAULT_CITY, daysInMonth, formatBirthdayParam } from "@/lib/birthday";
import { mapsQueryForBrand } from "@/lib/city";
import { buildCrawlPlan, defaultReceiptStops } from "@/lib/crawl";
import {
  countdownPill,
  displayStamp,
  formatBirthdayShort,
  isSelectableStop,
  stampTone,
} from "@/lib/labels";
import { buildMapsRoute } from "@/lib/maps";
import type { AppMode, ClassifiedBrand, FilterTab, LiveVerifyResult } from "@/lib/types";

const TABS: Array<{ id: FilterTab; label: string }> = [
  { id: "all", label: "All" },
  { id: "walkIn", label: "Walk-in" },
  { id: "appRequired", label: "App" },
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

function TerminalIcon({ size = 12 }: { size?: number }) {
  return (
    <svg className="term-icon" width={size} height={size} viewBox="0 0 14 14" aria-hidden="true">
      <path
        d="M2.4 3.4 6.1 7 2.4 10.6"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M7.4 10.6h4.2" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

function ListIcon() {
  return (
    <svg className="list-icon" width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
      <path
        d="M2 3h8M2 6h8M2 9h5.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    </svg>
  );
}

function CalendarIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
      <rect x="1.5" y="2.5" width="11" height="10" rx="2" fill="none" stroke="currentColor" strokeWidth="1.4" />
      <path d="M1.5 5.5h11M4.5 1.5v2M9.5 1.5v2" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

function ReceiptIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true">
      <path
        d="M4.4 2.4h9.2c.6 0 1 .4 1 1v12.1l-1.7-1.15-1.7 1.15-1.7-1.15-1.7 1.15-1.7-1.15-1.7 1.15V3.4c0-.6.4-1 1-1Z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M6.4 6.4h5.2M6.4 9h5.2M6.4 11.6h3.4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

function CalendarDockIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true">
      <rect
        x="2.4"
        y="3.6"
        width="13.2"
        height="12"
        rx="2"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M6 2.2v2.8M12 2.2v2.8M2.4 7.4h13.2"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function RouteIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true">
      <path
        d="M5 13 13 5M7.2 5H13v5.8"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function PinIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
      <path
        d="M7 12.2S2.8 8.4 2.8 5.6a4.2 4.2 0 1 1 8.4 0c0 2.8-4.2 6.6-4.2 6.6Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
      />
      <circle cx="7" cy="5.6" r="1.3" fill="currentColor" />
    </svg>
  );
}

export function CrawlApp() {
  const [mode, setMode] = useState<AppMode>("human");
  const [month, setMonth] = useState(DEFAULT_BIRTHDAY.month);
  const [day, setDay] = useState(DEFAULT_BIRTHDAY.day);
  const [city, setCity] = useState(DEFAULT_CITY);
  const [editingCity, setEditingCity] = useState(false);
  const [tab, setTab] = useState<FilterTab>("all");
  const [checked, setChecked] = useState<string[]>([]);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [verifyUrl, setVerifyUrl] = useState("");
  const [verifyBusy, setVerifyBusy] = useState(false);
  const [verifyError, setVerifyError] = useState<string | null>(null);
  const [verifyResult, setVerifyResult] = useState<LiveVerifyResult | null>(null);
  const [copied, setCopied] = useState(false);
  const origin = useSyncExternalStore(subscribeNoop, getOriginSnapshot, getServerOriginSnapshot);
  const isMobile = useSyncExternalStore(subscribeMobile, getMobileSnapshot, getServerMobileSnapshot);

  const maxDay = daysInMonth(2024, month);
  const safeDay = Math.min(day, maxDay);
  const dateValue = `2026-${String(month).padStart(2, "0")}-${String(safeDay).padStart(2, "0")}`;

  const plan = useMemo(
    () => buildCrawlPlan({ birthday: { month, day: safeDay }, city, origin }),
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
  const agentPrompt = `Read ${origin || "https://<origin>"}/SKILL.md and plan my birthday crawl for ${birthdayParam} in ${plan.city}.`;

  const walkInBrands = visibleBrands.filter((brand) => brand.bucket === "walkIn");
  const memberBrands = visibleBrands.filter((brand) => brand.bucket === "member");
  const missedBrands = visibleBrands.filter((brand) => brand.bucket === "missed");
  const notFreeBrands = visibleBrands.filter((brand) => brand.bucket === "notActuallyFree");
  const tabCounts: Record<FilterTab, number> = {
    all: plan.brands.length,
    walkIn: plan.walkIn.length,
    appRequired: plan.member.length,
    missed: plan.missed.length,
    notFree: plan.notActuallyFree.length,
  };

  function toggleCheck(id: string) {
    setChecked((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
    );
  }

  function clearSpotCheck() {
    setVerifyError(null);
    setVerifyResult(null);
  }

  async function runVerify(url = verifyUrl) {
    setVerifyBusy(true);
    setVerifyError(null);
    setVerifyResult(null);
    try {
      const response = await fetch("/api/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url }),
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

  function renderGroup(title: string, brands: ClassifiedBrand[], tone: "plain" | "bad" = "plain") {
    if (brands.length === 0) return null;
    return (
      <section className="section">
        <div className={`section-head${tone === "bad" ? " bad" : ""}`}>
          <span>
            {title}
            {tone === "bad" ? ` (${brands.length})` : ""}
          </span>
          {tone === "plain" ? <span>{brands.length}</span> : null}
        </div>
        <div className="group">
          {brands.map((brand) => (
            <BrandRow
              key={brand.id}
              brand={brand}
              checked={checked.includes(brand.id)}
              expanded={expanded === brand.id}
              verifyBusy={verifyBusy}
              onToggleCheck={() => toggleCheck(brand.id)}
              onToggleExpand={() =>
                setExpanded((current) => (current === brand.id ? null : brand.id))
              }
              onLiveVerify={() => {
                setVerifyUrl(brand.sourceUrl);
                void runVerify(brand.sourceUrl);
              }}
            />
          ))}
        </div>
      </section>
    );
  }

  return (
    <div className="app-shell">
      <header className="app-header">
        <div>
          <h1 className="app-title">Birthday Crawl</h1>
          <div className="count-pill">{countdownPill(plan.daysUntilBirthday, month, safeDay)}</div>
        </div>
        <div className="seg" role="group" aria-label="Human or Agent mode">
          <button type="button" aria-pressed={mode === "human"} onClick={() => setMode("human")}>
            Human
          </button>
          <button type="button" aria-pressed={mode === "agent"} onClick={() => setMode("agent")}>
            <TerminalIcon /> Agent
          </button>
        </div>
      </header>

      <div className="chip-row">
        <label className="chip">
          <CalendarIcon />
          <span>{formatBirthdayShort(month, safeDay)}</span>
          <input
            className="chip-date"
            type="date"
            aria-label="Birthday"
            value={dateValue}
            onChange={(event) => {
              const parts = event.target.value.split("-").map(Number);
              const nextMonth = parts[1];
              const nextDay = parts[2];
              if (!nextMonth || !nextDay) return;
              setMonth(nextMonth);
              setDay(Math.min(nextDay, daysInMonth(2024, nextMonth)));
              clearSpotCheck();
            }}
          />
        </label>
        {editingCity ? (
          <label className="chip">
            <PinIcon />
            <input
              className="chip-edit"
              aria-label="City"
              value={city}
              autoFocus
              onChange={(event) => {
                setCity(event.target.value);
                clearSpotCheck();
              }}
              onBlur={() => setEditingCity(false)}
              onKeyDown={(event) => {
                if (event.key === "Enter") setEditingCity(false);
              }}
            />
          </label>
        ) : (
          <button type="button" className="chip" onClick={() => setEditingCity(true)}>
            <PinIcon />
            <span>{plan.city}</span>
          </button>
        )}
        <span className="summary-pill">
          <ListIcon />
          {plan.walkIn.length} walk-in · {plan.member.length} app
        </span>
      </div>

      {mode === "human" ? (
        <>
          <div
            className="hand-bar"
            role="button"
            tabIndex={0}
            onClick={() => setMode("agent")}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                setMode("agent");
              }
            }}
          >
            <div className="hand-main">
              <span className="hand-icon">
                <TerminalIcon size={14} />
              </span>
              <span className="hand-copy">
                <span className="hand-title">Hand to Agent</span>
                <span className="hand-sub mono">/SKILL.md</span>
              </span>
            </div>
            <button
              type="button"
              className="copy-pill"
              onClick={(event) => {
                event.stopPropagation();
                void copyPrompt();
              }}
            >
              {copied ? "Copied" : "Copy"}
            </button>
          </div>

          <div className="filters" role="tablist" aria-label="Offer filters">
            {TABS.map((item) => (
              <button
                key={item.id}
                type="button"
                aria-pressed={tab === item.id}
                onClick={() => setTab(item.id)}
              >
                {item.label} {tabCounts[item.id]}
              </button>
            ))}
          </div>

          {renderGroup("Walk in with ID", walkInBrands)}
          {renderGroup("If you already have the app", memberBrands)}
          {renderGroup("Missed this year", missedBrands)}
          {renderGroup("Skip — not actually free", notFreeBrands, "bad")}

          {visibleBrands.length === 0 ? <p className="note">No offers match this filter.</p> : null}

          <section className="local-card">
            <h2>Check a local URL</h2>
            <div className="local-row">
              <input
                value={verifyUrl}
                onChange={(event) => setVerifyUrl(event.target.value)}
                placeholder="https://local-spot.example"
                inputMode="url"
                aria-label="Local spot URL"
              />
              <button type="button" className="verify-mini" onClick={() => void runVerify()} disabled={verifyBusy}>
                {verifyBusy ? "Checking" : "Check"}
              </button>
            </div>
            {verifyError ? <p className="note">{verifyError}</p> : null}
            {verifyResult ? (
              <div className="note">
                <strong>{verifyResult.offer}</strong>{" "}
                <span className={`badge badge-${stampTone(verifyResult.verdict)}`}>
                  {displayStamp(verifyResult.verdict)}
                </span>
                {verifyResult.quote ? <p className="quote">&ldquo;{verifyResult.quote}&rdquo;</p> : null}
              </div>
            ) : null}
          </section>

          {maps.note && checkedBrands.length > 0 ? <p className="note">{maps.note}</p> : null}

          <div className="dock-fade" />
          <div className="dock">
            {maps.url ? (
              <a className="route-btn" href={maps.url} target="_blank" rel="noreferrer">
                <RouteIcon />
                Route · {checkedBrands.length} {checkedBrands.length === 1 ? "stop" : "stops"}
              </a>
            ) : (
              <span className="route-btn disabled">
                <RouteIcon />
                Route · 0 stops
              </span>
            )}
            <a className="dock-btn" href={receiptHref} target="_blank" rel="noreferrer">
              <ReceiptIcon />
              Receipt
            </a>
            <a className="dock-btn" href={icsHref} aria-label="Download calendar reminder">
              <CalendarDockIcon />
              Calendar
            </a>
          </div>
        </>
      ) : (
        <AgentConsole
          origin={origin}
          birthdayParam={birthdayParam}
          city={plan.city}
          checkedIds={checkedBrands.map((brand) => brand.id)}
          verifyUrl={verifyUrl}
          verifyBusy={verifyBusy}
          verifyError={verifyError}
          verifyResult={verifyResult}
          onVerifyUrlChange={setVerifyUrl}
          onRunVerify={() => void runVerify()}
        />
      )}
    </div>
  );
}
