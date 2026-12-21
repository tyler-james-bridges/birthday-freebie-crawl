"use client";

import { useEffect, useMemo, useState } from "react";
import { displayStamp, stampTone } from "@/lib/labels";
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
  checkedIds,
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
  checkedIds: string[];
  verifyUrl: string;
  verifyBusy: boolean;
  verifyError: string | null;
  verifyResult: LiveVerifyResult | null;
  onVerifyUrlChange: (value: string) => void;
  onRunVerify: () => void;
}) {
  const liveOrigin = origin || "https://<origin>";
  const crawlPath = `/api/crawl?birthday=${encodeURIComponent(birthdayParam)}&city=${encodeURIComponent(city)}`;
  const receiptStops = checkedIds.join(",");
  const receiptPath = `/api/receipt?birthday=${encodeURIComponent(birthdayParam)}&city=${encodeURIComponent(city)}${
    receiptStops ? `&stops=${encodeURIComponent(receiptStops)}` : ""
  }`;
  const icsPath = `/api/ics?birthday=${encodeURIComponent(birthdayParam)}&city=${encodeURIComponent(city)}`;

  const agentPrompt = useMemo(() => {
    const lines = [
      `Read ${liveOrigin}/SKILL.md and plan my birthday crawl for ${birthdayParam} in ${city}.`,
    ];
    if (checkedIds.length > 0) {
      lines.push(`Checked stops: ${checkedIds.join(", ")}.`);
    }
    return lines.join("\n");
  }, [liveOrigin, birthdayParam, city, checkedIds]);

  const endpoints: EndpointRef[] = [
    {
      id: "health",
      label: "GET /api/health",
      description: "Service health JSON for uptime and qai checks.",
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
      description: "Short machine-readable index of this site.",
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
      description: "Live Firecrawl check for a public restaurant URL.",
      curl: `curl -sS -X POST "${liveOrigin}/api/verify" -H "Content-Type: application/json" -d '{"url":"https://joesfarmgrill.com"}'`,
    },
    {
      id: "ics",
      label: "GET /api/ics",
      description: "30-day signup reminder calendar file.",
      curl: `curl -sS "${liveOrigin}${icsPath}"`,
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
          One prompt, already filled with this origin, birthday, city, and any checked stops.
        </p>
        <pre className="prompt-box">{agentPrompt}</pre>
        <div className="copy-row">
          <button
            type="button"
            className="solid-btn"
            onClick={() => void copyText("prompt", agentPrompt)}
          >
            {copied === "prompt" ? "Copied" : "Copy prompt"}
          </button>
        </div>
      </section>

      <section className="agent-card">
        <h2>Live /api/crawl JSON</h2>
        <p className="agent-help">
          Structured plan for {birthdayParam} in {city}. Agents can quote this verbatim.
        </p>
        {crawlError ? <p className="note">{crawlError}</p> : <pre className="json-box">{crawlJson}</pre>}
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
        <h2>Tool and endpoint reference</h2>
        <p className="agent-help">Every machine-readable surface, with a 1-tap curl copy.</p>
        {endpoints.map((endpoint) => (
          <div className="endpoint" key={endpoint.id}>
            <div className="endpoint-name">{endpoint.label}</div>
            <p className="endpoint-desc">{endpoint.description}</p>
            <pre className="curl-box">{endpoint.curl}</pre>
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
        <h2>POST /api/verify tester</h2>
        <p className="agent-help">
          Paste a public restaurant URL. Private hosts and loopback addresses return HTTP 400.
        </p>
        <div className="verify-strip">
          <input
            className="agent-input"
            value={verifyUrl}
            onChange={(event) => onVerifyUrlChange(event.target.value)}
            placeholder="https://local-spot.example"
            inputMode="url"
            aria-label="Verify URL"
          />
          <button type="button" onClick={onRunVerify} disabled={verifyBusy}>
            {verifyBusy ? "Checking" : "Verify"}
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
            {verifyResult.quote ? <p className="quote">&ldquo;{verifyResult.quote}&rdquo;</p> : null}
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
