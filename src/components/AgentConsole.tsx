"use client";

import { useEffect, useState } from "react";
import { displayStamp, firecrawlResultLabel, stampTone } from "@/lib/labels";
import type { LiveVerifyResult } from "@/lib/types";

interface EndpointRef {
  id: string;
  label: string;
  description: string;
  curl: string;
}

export function AgentConsole({
  origin,
  birthdayParam,
  city,
  agentPrompt,
  enrollPrompt,
  crawlPath,
  receiptPath,
  icsUrl,
  verifyUrl,
  verifyBusy,
  verifyError,
  verifyResult,
  onVerifyUrlChange,
  onRunVerify,
}: {
  origin: string;
  birthdayParam: string;
  city: string;
  agentPrompt: string;
  enrollPrompt: string;
  crawlPath: string;
  receiptPath: string;
  icsUrl: string;
  verifyUrl: string;
  verifyBusy: boolean;
  verifyError: string | null;
  verifyResult: LiveVerifyResult | null;
  onVerifyUrlChange: (value: string) => void;
  onRunVerify: () => void;
}) {
  const liveOrigin = origin || "https://<origin>";
  const endpoints: EndpointRef[] = [
    {
      id: "health",
      label: "GET /api/health",
      description: "Service status and the number of brands in the registry.",
      curl: `curl -sS "${liveOrigin}/api/health"`,
    },
    {
      id: "skill",
      label: "GET /SKILL.md",
      description: "Agent skill file with crawl rules and endpoint usage.",
      curl: `curl -sS "${liveOrigin}/SKILL.md"`,
    },
    {
      id: "llms",
      label: "GET /llms.txt",
      description: "Short index of the endpoints on this site.",
      curl: `curl -sS "${liveOrigin}/llms.txt"`,
    },
    {
      id: "crawl",
      label: "GET /api/crawl",
      description: "Structured crawl plan for the current birthday and city.",
      curl: `curl -sS "${liveOrigin}${crawlPath}"`,
    },
    {
      id: "verify",
      label: "POST /api/verify",
      description: "Live scrape via Firecrawl for a public restaurant URL.",
      curl: `curl -sS -X POST "${liveOrigin}/api/verify" -H "Content-Type: application/json" -d '{"url":"https://joesfarmgrill.com"}'`,
    },
    {
      id: "ics",
      label: "GET /api/ics",
      description: "Calendar reminder at least 30 days before your birthday.",
      curl: `curl -sS "${icsUrl}"`,
    },
    {
      id: "receipt",
      label: "GET /api/receipt",
      description: "Haul receipt PNG for the current birthday, city, and checked stops.",
      curl: `curl -sS "${liveOrigin}${receiptPath}" --output birthday-haul-receipt.png`,
    },
  ];

  const [copied, setCopied] = useState<string | null>(null);
  const [crawlResult, setCrawlResult] = useState<{
    path: string;
    json: string;
    error: string | null;
  } | null>(null);
  const crawlJson =
    crawlResult?.path === crawlPath ? crawlResult.json : "Loading live /api/crawl…";
  const crawlError = crawlResult?.path === crawlPath ? crawlResult.error : null;

  useEffect(() => {
    const controller = new AbortController();

    void fetch(crawlPath, { signal: controller.signal })
      .then(async (response) => {
        const data: unknown = await response.json();
        if (!response.ok) {
          const message =
            data && typeof data === "object" && "error" in data
              ? String((data as { error: unknown }).error)
              : "Could not load /api/crawl.";
          throw new Error(message);
        }
        setCrawlResult({
          path: crawlPath,
          json: JSON.stringify(data, null, 2),
          error: null,
        });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setCrawlResult({
          path: crawlPath,
          json: "",
          error: error instanceof Error ? error.message : "Could not load /api/crawl.",
        });
      });

    return () => controller.abort();
  }, [crawlPath]);

  async function copyText(id: string, value: string) {
    await navigator.clipboard.writeText(value);
    setCopied(id);
    window.setTimeout(() => {
      setCopied((current) => (current === id ? null : current));
    }, 1500);
  }

  return (
    <div className="agent-stack">
      <section className="agent-card">
        <h2>Hand this to Grok Bot, Claude, or Cursor</h2>
        <p className="agent-help">
          The prompt includes your birthday, city, restaurant apps you already have, and checked stops.
        </p>
        <pre className="code-dark">{agentPrompt}</pre>
        <div className="copy-row">
          <button
            type="button"
            className="matcha-btn"
            onClick={() => void copyText("prompt", agentPrompt)}
          >
            {copied === "prompt" ? "Copied" : "Copy prompt"}
          </button>
        </div>
      </section>

      <section className="agent-card">
        <h2>Auto-enroll missing web apps</h2>
        <p className="agent-help">
          Copy a prompt for your own agent. It confirms the brand list first, pauses on SMS or captcha, and returns a pre-checked My apps link.
        </p>
        <pre className="code-dark">{enrollPrompt}</pre>
        <div className="copy-row">
          <button
            type="button"
            className="matcha-btn"
            onClick={() => void copyText("enroll", enrollPrompt)}
          >
            {copied === "enroll" ? "Copied" : "Copy enroll prompt"}
          </button>
        </div>
      </section>

      <section className="agent-card">
        <h2>Live /api/crawl JSON</h2>
        <p className="agent-help">
          Structured plan for {birthdayParam} in {city}. Confirm the reward in your account before going.
        </p>
        {crawlError ? <p className="note">{crawlError}</p> : <pre className="code-dark">{crawlJson}</pre>}
        <div className="copy-row">
          <button
            type="button"
            className="ghost-btn"
            disabled={!crawlResult || crawlResult.path !== crawlPath || Boolean(crawlError)}
            onClick={() => void copyText("json", crawlJson)}
          >
            {copied === "json" ? "Copied" : "Copy JSON"}
          </button>
        </div>
      </section>

      <section className="agent-card">
        <h2>Endpoints</h2>
        <p className="agent-help">Each endpoint, with a curl command you can copy.</p>
        {endpoints.map((endpoint) => (
          <div className="endpoint" key={endpoint.id}>
            <div className="endpoint-name">{endpoint.label}</div>
            <p className="endpoint-desc">{endpoint.description}</p>
            <pre className="code-light">{endpoint.curl}</pre>
            <div className="copy-row">
              <button
                type="button"
                className="ghost-btn"
                onClick={() => void copyText(endpoint.id, endpoint.curl)}
              >
                {copied === endpoint.id ? "Copied" : "Copy curl"}
              </button>
            </div>
          </div>
        ))}
      </section>

      <section className="agent-card">
        <div className="local-head">
          <h2>Check a public URL</h2>
          <span className="firecrawl-tag">Firecrawl</span>
        </div>
        <p className="agent-help">
          Live scrape via Firecrawl. Paste a public restaurant URL. Private hosts and loopback addresses return HTTP 400.
        </p>
        <div className="local-row">
          <input
            value={verifyUrl}
            onChange={(event) => onVerifyUrlChange(event.target.value)}
            placeholder="https://local-spot.example"
            inputMode="url"
            aria-label="Verify URL"
          />
          <button type="button" className="verify-mini" onClick={onRunVerify} disabled={verifyBusy}>
            {verifyBusy ? "Checking" : "Verify"}
          </button>
        </div>
        {verifyError ? <p className="note">{verifyError}</p> : null}
        {verifyResult ? (
          <div className="live-result">
            <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
              <strong>{verifyResult.offer}</strong>
              <span className={`badge badge-${stampTone(verifyResult.verdict)}`}>
                {displayStamp(verifyResult.verdict)}
              </span>
            </div>
            <p className="firecrawl-caption">{firecrawlResultLabel(verifyResult.cached)}</p>
            {verifyResult.quote ? <p className="quote">&quot;{verifyResult.quote}&quot;</p> : null}
            <p>Signup cutoff: {verifyResult.signupCutoff}</p>
            <p>Claim window: {verifyResult.claimWindow}</p>
            <p>
              Source:{" "}
              <a className="source-url" href={verifyResult.sourceUrl} target="_blank" rel="noreferrer">
                {verifyResult.sourceUrl}
              </a>
            </p>
          </div>
        ) : null}
      </section>
    </div>
  );
}
