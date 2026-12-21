import { useState } from "react";
import { displayStamp, stampTone } from "@/lib/labels";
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

export function VerifyFeedback({ check }: { check: Check }) {
  if (check.status === "error") return <div className="note">{check.message}</div>;
  if (check.status !== "success") return null;
  const { result } = check;
  return (
    <div className="note">
      <div className="verify-verdict">
        <strong>{result.offer}</strong>
        <span className={`badge badge-${stampTone(result.verdict)}`}>
          {displayStamp(result.verdict)}
        </span>
        <span className="firecrawl-caption">Verified live with Firecrawl</span>
      </div>
      {result.quote && result.quote !== result.offer ? (
        <p className="quote">&quot;{result.quote}&quot;</p>
      ) : null}
    </div>
  );
}
