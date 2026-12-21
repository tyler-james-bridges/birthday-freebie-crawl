import { useEffect, useRef, useState } from "react";
import { displayStamp, firecrawlResultLabel, stampTone } from "@/lib/labels";
import type { LiveVerifyResult } from "@/lib/types";

type Check =
  | { status: "idle" | "pending" }
  | { status: "success"; result: LiveVerifyResult }
  | { status: "error"; message: string };

export function useLiveVerify() {
  const [check, setCheck] = useState<Check>({ status: "idle" });

  async function run(url: string) {
    const pending: Check = { status: "pending" };
    setCheck(pending);
    let outcome: Check;
    try {
      const response = await fetch("/api/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url }),
      });
      const data = (await response.json()) as LiveVerifyResult & { error?: string };
      outcome = response.ok
        ? { status: "success", result: data }
        : { status: "error", message: data.error || "Verification failed." };
    } catch {
      outcome = { status: "error", message: "Verification failed." };
    }
    setCheck((current) => current === pending ? outcome : current);
  }

  return { check, run, busy: check.status === "pending", clear: () => setCheck({ status: "idle" }) };
}

function sourceHost(url: string): string {
  try {
    return new URL(url).host.replace(/^www\./, "");
  } catch {
    return url;
  }
}

export function VerifyFeedback({ check }: { check: Check }) {
  const resultRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (check.status !== "success" && check.status !== "error") return;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    resultRef.current?.scrollIntoView({
      behavior: reduceMotion ? "auto" : "smooth",
      block: "nearest",
    });
  }, [check]);

  if (check.status === "error") {
    return (
      <div ref={resultRef} className="verify-result note">
        {check.message}
      </div>
    );
  }
  if (check.status !== "success") return null;
  const { result } = check;
  return (
    <div ref={resultRef} className="verify-result note">
      <div className="verify-verdict">
        <strong>{result.offer}</strong>
        <span className={`badge badge-${stampTone(result.verdict)}`}>
          {displayStamp(result.verdict)}
        </span>
        <span className="firecrawl-caption">{firecrawlResultLabel(result.cached)}</span>
      </div>
      {result.quote && result.quote !== result.offer ? (
        <p className="quote">&quot;{result.quote}&quot;</p>
      ) : null}
      {result.sourceUrl ? (
        <a className="source-url" href={result.sourceUrl} target="_blank" rel="noreferrer">
          {sourceHost(result.sourceUrl)}
        </a>
      ) : null}
    </div>
  );
}
