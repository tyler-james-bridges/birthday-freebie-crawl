"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { AgentConsole } from "@/components/AgentConsole";
import { BrandRow } from "@/components/BrandRow";
import { useLiveVerify, VerifyFeedback } from "@/components/LiveVerify";
import { Memberships, persistMergedQueryMemberships, useMemberships } from "@/components/Memberships";
import { birthdayFromIsoDay, currentDay, daysInMonth, formatBirthdayParam } from "@/lib/birthday";
import { mapsQueryForBrand } from "@/lib/city";
import { buildCrawlPlan, selectedStops } from "@/lib/crawl";
import { hydrateCrawlQuery, type CrawlQueryInput } from "@/lib/crawl-query";
import { buildEnrollPrompt } from "@/lib/enroll";
import { formatBirthdayShort } from "@/lib/labels";
import { buildMapsRoute } from "@/lib/maps";
import { mergeMemberships } from "@/lib/memberships";
import type { AppMode, ClassifiedBrand } from "@/lib/types";

type FilterTab = "all" | "walkIn" | "member" | "join" | "notActuallyFree";
const TABS: Array<{ id: FilterTab; label: string }> = [
  { id: "all", label: "All" },
  { id: "walkIn", label: "Walk-in" },
  { id: "member", label: "My apps" },
  { id: "join", label: "Sign up" },
  { id: "notActuallyFree", label: "Not free" },
];
const NO_MEMBERSHIPS: string[] = [];
const SAMPLE_APPS = ["starbucks", "dutch-bros", "chick-fil-a", "sephora"];
const EXAMPLE_CHECKS = [
  { label: "joesfarmgrill.com", url: "https://joesfarmgrill.com" },
  { label: "dutchbros.com/rewards", url: "https://www.dutchbros.com/rewards" },
];

function subscribeNoop(): () => void {
  return () => {};
}

function subscribeDay(refresh: () => void) {
  const timer = window.setInterval(refresh, 60_000);
  document.addEventListener("visibilitychange", refresh);
  return () => {
    window.clearInterval(timer);
    document.removeEventListener("visibilitychange", refresh);
  };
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

function activeMemberIds(
  origin: string,
  queryActive: boolean,
  saved: string[],
  queryIds: readonly string[],
): string[] {
  if (!origin) return NO_MEMBERSHIPS;
  if (!queryActive) return saved;
  return mergeMemberships(saved, queryIds);
}

function offerGroup(brand: ClassifiedBrand) {
  return brand.bucket === "check" && brand.welcomeOffer ? "welcome" : brand.bucket;
}

function matchesTab(brand: ClassifiedBrand, tab: FilterTab): boolean {
  if (tab === "member") return brand.isMember;
  if (tab === "join") return brand.bucket === "join" || offerGroup(brand) === "welcome";
  return tab === "all" || brand.bucket === tab;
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

function CaretIcon() {
  return (
    <svg className="chip-caret" width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
      <path
        d="M3 4.6 6 8.1 9 4.6"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function CrawlApp({
  initialDay,
  initialQuery = {},
}: {
  initialDay: string;
  initialQuery?: CrawlQueryInput;
}) {
  const hydrated = hydrateCrawlQuery(initialQuery, [], birthdayFromIsoDay(initialDay));
  const today = useSyncExternalStore(subscribeDay, currentDay, () => initialDay);
  const [mode, setMode] = useState<AppMode>("human");
  const [month, setMonth] = useState(hydrated.birthday.month);
  const [day, setDay] = useState(hydrated.birthday.day);
  const [city, setCity] = useState(hydrated.city);
  const [editingCity, setEditingCity] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [tab, setTab] = useState<FilterTab>("all");
  const [checked, setChecked] = useState<string[]>([]);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [verifyUrl, setVerifyUrl] = useState("");
  const { check, busy, run, clear: clearSpotCheck } = useLiveVerify();
  const [membershipNote, setMembershipNote] = useState("");
  const origin = useSyncExternalStore(subscribeNoop, getOriginSnapshot, getServerOriginSnapshot);
  const isMobile = useSyncExternalStore(subscribeMobile, getMobileSnapshot, getServerMobileSnapshot);
  const memberships = useMemberships();
  const [queryMembersActive, setQueryMembersActive] = useState(hydrated.queryMemberIds.length > 0);
  const memberIds = activeMemberIds(
    origin,
    queryMembersActive,
    memberships.ids,
    hydrated.queryMemberIds,
  );

  const queryMemberKey = hydrated.queryMemberIds.join(",");
  useEffect(() => {
    if (!queryMemberKey) return;
    persistMergedQueryMemberships(queryMemberKey.split(","));
  }, [queryMemberKey]);

  const maxDay = daysInMonth(2024, month);
  const safeDay = Math.min(day, maxDay);
  const dateValue = `${month === 2 && safeDay === 29 ? "2024" : today.slice(0, 4)}-${String(month).padStart(2, "0")}-${String(safeDay).padStart(2, "0")}`;

  const plan = useMemo(
    () => buildCrawlPlan({
      birthday: { month, day: safeDay },
      city,
      origin,
      now: new Date(`${today}T12:00:00-07:00`),
      memberIds,
    }),
    [month, safeDay, city, origin, today, memberIds],
  );

  const visibleBrands = plan.brands.filter((brand) => matchesTab(brand, tab));
  const checkedBrands = selectedStops(plan, checked);
  const maps = buildMapsRoute(
    checkedBrands.map((brand) => ({
      name: brand.name,
      query: mapsQueryForBrand(brand, plan.city),
    })),
    { mobile: isMobile },
  );

  const birthdayParam = formatBirthdayParam({ month, day: safeDay });
  const checkedIds = checkedBrands.map((brand) => brand.id);
  const receiptMembers = checkedBrands.filter((brand) => brand.isMember).map((brand) => brand.id);
  const crawl = new URLSearchParams({ birthday: birthdayParam, city: plan.city });
  const receipt = new URLSearchParams(crawl);
  if (checkedIds.length) receipt.set("stops", checkedIds.join(","));
  if (receiptMembers.length) receipt.set("members", receiptMembers.join(","));
  const receiptPath = `/api/receipt?${receipt}`;
  const visibleMembers = plan.brands.filter((brand) => brand.isMember).map((brand) => brand.id);
  if (visibleMembers.length) crawl.set("members", visibleMembers.join(","));
  const agentPrompt = [
    `Read ${origin || "https://<origin>"}/SKILL.md and plan my birthday crawl for ${birthdayParam} in ${plan.city}.`,
    visibleMembers.length && `Restaurant apps I already have (members=${visibleMembers.join(",")}). Check each reward before adding stops.`,
    checkedIds.length && `Checked stops: ${checkedIds.join(", ")}.`,
    maps.url && `Use this route for my selected stops: ${maps.url}`,
    maps.note,
  ].filter(Boolean).join("\n");
  const enrollPrompt = buildEnrollPrompt({
    origin,
    birthday: birthdayParam,
    city: plan.city,
    memberIds: visibleMembers,
    enrollable: plan.enrollableWebBrands,
  });

  function updateMemberships(next: string[]) {
    memberships.save(next);
    setQueryMembersActive(false);
    setChecked((current) => current.filter((id) => !memberIds.includes(id) || next.includes(id)));
  }

  function toggleMembership(id: string) {
    const adding = !memberIds.includes(id);
    const name = plan.brands.find((brand) => brand.id === id)?.name ?? "App";
    updateMemberships(adding ? [...memberIds, id] : memberIds.filter((item) => item !== id));
    setMembershipNote(adding ? `${name} added to your birthday crawl` : `${name} removed from My apps`);
  }

  function trySampleApps() {
    memberships.save(SAMPLE_APPS);
    setQueryMembersActive(false);
    setChecked(SAMPLE_APPS);
    setTab("all");
    setMembershipNote("Sample route ready with Starbucks, Dutch Bros, Chick-fil-A, and Sephora.");
  }

  function toggleCheck(id: string) {
    setChecked((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
    );
  }

  function renderGroup(bucket: ReturnType<typeof offerGroup>, title: string, help?: string) {
    const brands = visibleBrands.filter((brand) => offerGroup(brand) === bucket);
    if (brands.length === 0) return null;
    return (
      <section className="section">
        <div className={`section-head${bucket === "notActuallyFree" ? " bad" : ""}`}>
          <h2>{title}</h2>
          <span>{brands.length}</span>
        </div>
        {help ? <p className="section-help">{help}</p> : null}
        <div className="group">
          {brands.map((brand) => (
            <BrandRow
              key={brand.id}
              brand={brand}
              checked={checkedIds.includes(brand.id)}
              expanded={expanded === brand.id}
              onToggleCheck={() => toggleCheck(brand.id)}
              onToggleMembership={() => {
                toggleMembership(brand.id);
                setTab("all");
                requestAnimationFrame(() => document.getElementById(`offer-${brand.id}`)?.focus());
              }}
              onToggleExpand={() =>
                setExpanded((current) => (current === brand.id ? null : brand.id))
              }
            />
          ))}
        </div>
      </section>
    );
  }

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="app-header-top">
          <h1 className="app-title">Birthday Crawl</h1>
          <div className="seg" role="group" aria-label="Human or Agent mode">
            <button type="button" aria-pressed={mode === "human"} onClick={() => setMode("human")}>
              Human
            </button>
            <button type="button" aria-pressed={mode === "agent"} onClick={() => setMode("agent")}>
              <TerminalIcon /> Agent
            </button>
          </div>
        </div>
        <p className="app-sub">
          Real birthday freebies for your date and city. No app-only surprises at the register.
        </p>
      </header>

      <div className="chip-row">
        <div className="chip-pills">
          <label className={`chip${plan.daysUntilBirthday === 0 ? " is-today" : ""}`}>
            {plan.daysUntilBirthday === 0 ? <span className="chip-today-dot" aria-hidden="true" /> : <CalendarIcon />}
            <span>{formatBirthdayShort(month, safeDay)}</span>
            <CaretIcon />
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
            <button
              type="button"
              className="chip chip-city"
              aria-label={`Change city, currently ${plan.city}. Works for any US city.`}
              onClick={() => setEditingCity(true)}
            >
              <PinIcon />
              <span>{plan.city}</span>
              <CaretIcon />
            </button>
          )}
          <button
            type="button"
            className={`chip chip-apps${memberIds.length > 0 ? " is-active" : ""}`}
            aria-haspopup="dialog"
            aria-expanded={pickerOpen}
            onClick={() => setPickerOpen(true)}
          >
            {memberIds.length > 0 ? <span className="chip-apps-dot" aria-hidden="true" /> : null}
            {memberIds.length > 0 ? `My apps · ${memberIds.length}` : "My apps"}
          </button>
        </div>
        <span className="summary-pill">
          {plan.daysUntilBirthday === 0
            ? "Today"
            : plan.daysUntilBirthday === 1
              ? "Tomorrow"
              : `In ${plan.daysUntilBirthday} days`}
          {" · "}
          {plan.walkIn.length} walk-in · {visibleMembers.length} {visibleMembers.length === 1 ? "app" : "apps"}
        </span>
      </div>

      <Memberships
        memberIds={memberIds}
        temporary={memberships.temporary}
        onToggle={toggleMembership}
        onClear={() => updateMemberships([])}
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
      />

      {mode === "human" ? (
        <>
          <div className="filters" role="group" aria-label="Offer filters">
            {TABS.map((item) => (
              <button
                key={item.id}
                type="button"
                aria-pressed={tab === item.id}
                onClick={() => setTab(item.id)}
              >
                {item.label} {plan.brands.filter((brand) => matchesTab(brand, item.id)).length}
              </button>
            ))}
          </div>

          {memberIds.length === 0 && plan.walkIn.length === 0 ? (
            <div className="empty-route">
              <p>No walk-in stops in this city. Pick your apps or try a sample route.</p>
              <div className="empty-route-actions">
                <button type="button" className="pick-apps" onClick={() => setPickerOpen(true)}>
                  Pick your apps
                </button>
                <button type="button" className="pick-apps is-primary" onClick={trySampleApps}>
                  Try sample apps
                </button>
              </div>
            </div>
          ) : memberIds.length === 0 ? (
            <div className="apps-nudge">
              <p>Already have Starbucks, Chick-fil-A, or Dutch Bros?</p>
              <button type="button" className="pick-apps" onClick={() => setPickerOpen(true)}>
                Pick your apps
              </button>
            </div>
          ) : null}

          <p className="sr-only" aria-live="polite">
            {membershipNote}
          </p>

          {renderGroup("walkIn", "Walk in with ID")}
          {renderGroup("member", "Apps you already have", "Check the restaurant app for the reward before adding a stop.")}
          {renderGroup("join", "Sign up today")}
          {renderGroup("welcome", "Welcome offers", "These signup perks are separate from birthday rewards. Check when each one loads.")}
          {renderGroup("check", "Check with the brand", "Birthday signup timing is unconfirmed. Check before you go.")}
          {renderGroup("missed", "Advance signup required")}
          {renderGroup("notActuallyFree", "Not free")}

          {visibleBrands.length === 0 ? (
            tab === "member" && memberIds.length === 0 ? (
              <div className="apps-empty">
                <p className="note">No restaurant apps selected yet.</p>
                <button type="button" className="select-apps" onClick={() => setPickerOpen(true)}>
                  Select apps
                </button>
              </div>
            ) : (
              <p className="note">No offers match this filter.</p>
            )
          ) : null}

          <section className="local-card">
            <div className="local-head">
              <h2>Live URL check</h2>
              <span className="firecrawl-tag">Firecrawl</span>
            </div>
            <p className="firecrawl-caption">Scraped live with Firecrawl</p>
            <div className="local-row">
              <input
                value={verifyUrl}
                onChange={(event) => setVerifyUrl(event.target.value)}
                placeholder="https://local-spot.example"
                inputMode="url"
                aria-label="Local spot URL"
              />
              <button type="button" className="verify-mini" onClick={() => void run(verifyUrl)} disabled={busy}>
                {busy ? "Checking" : "Check"}
              </button>
            </div>
            <div className="example-urls">
              {EXAMPLE_CHECKS.map((example) => (
                <button
                  key={example.url}
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setVerifyUrl(example.url);
                    void run(example.url);
                  }}
                >
                  {example.label}
                </button>
              ))}
            </div>
            <VerifyFeedback check={check} />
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
            <a className="dock-btn" href={receiptPath} target="_blank" rel="noreferrer">
              <ReceiptIcon />
              Receipt
            </a>
            <a className="dock-btn" href={plan.icsUrl} aria-label="Download calendar reminder">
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
          agentPrompt={agentPrompt}
          enrollPrompt={enrollPrompt}
          crawlPath={`/api/crawl?${crawl}`}
          receiptPath={receiptPath}
          icsUrl={plan.icsUrl}
          verifyUrl={verifyUrl}
          verifyBusy={busy}
          verifyError={check.status === "error" ? check.message : null}
          verifyResult={check.status === "success" ? check.result : null}
          onVerifyUrlChange={setVerifyUrl}
          onRunVerify={() => void run(verifyUrl)}
        />
      )}
    </div>
  );
}
