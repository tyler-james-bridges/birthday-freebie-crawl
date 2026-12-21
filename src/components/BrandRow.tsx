"use client";

import { useEffect, useRef } from "react";
import { useLiveVerify, VerifyFeedback } from "@/components/LiveVerify";
import { formatVerifiedStamp } from "@/lib/birthday";
import { displayStamp, isSelectableStop, localityLine, stampTone } from "@/lib/labels";
import type { ClassifiedBrand } from "@/lib/types";

export function BrandRow({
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
  const tone = stampTone(brand.stamp);
  const selectable = isSelectableStop(brand.bucket);
  const { check, busy, run } = useLiveVerify();
  const verifyButton = useRef<HTMLButtonElement>(null);
  const feedback = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (check.status !== "success" && check.status !== "error") return;
    const bounds = verifyButton.current?.getBoundingClientRect();
    if (bounds && bounds.bottom > 0 && bounds.top < window.innerHeight) {
      feedback.current?.scrollIntoView({ block: "nearest" });
    }
  }, [check]);

  return (
    <div className="row">
      <div
        className="row-main"
        role="button"
        tabIndex={0}
        aria-expanded={expanded}
        onClick={onToggleExpand}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            onToggleExpand();
          }
        }}
      >
        {selectable ? (
          <button
            type="button"
            className="check"
            role="checkbox"
            aria-checked={checked}
            aria-label={`${checked ? "Remove" : "Add"} ${brand.name}`}
            onClick={(event) => {
              event.stopPropagation();
              onToggleCheck();
            }}
          >
            <span className="check-face">
              {checked ? (
                <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
                  <path
                    d="M3 7.2 5.6 10 11 4"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              ) : null}
            </span>
          </button>
        ) : (
          <span className={`dot${brand.bucket === "notActuallyFree" ? " bad" : ""}`} aria-hidden="true" />
        )}
        <div className="row-copy">
          <div className={`brand${selectable ? "" : " muted"}`}>{brand.name}</div>
          <div className="offer">{brand.offer}</div>
          <div className="meta">{localityLine(brand.locality, brand.local)}</div>
        </div>
        <span className={`badge badge-${tone}`}>{displayStamp(brand.stamp)}</span>
        <span className={`chevron${expanded ? " open" : ""}`} aria-hidden="true">
          ›
        </span>
      </div>
      {expanded ? (
        <div className="expand">
          <p className="quote">&ldquo;{brand.quote}&rdquo;</p>
          <p>Signup: {brand.signupCutoffLabel}</p>
          <p>
            {brand.sourceType === "official" ? "Official" : "Tracker"} ·{" "}
            <span className="mono">{formatVerifiedStamp(brand.verifiedAt)}</span>
          </p>
          <p>
            <a className="source-url" href={brand.sourceUrl} target="_blank" rel="noreferrer">
              {brand.sourceUrl}
            </a>
          </p>
          <button
            ref={verifyButton}
            type="button"
            className="verify-mini"
            onClick={() => void run(brand.sourceUrl)}
            disabled={busy}
          >
            {busy ? "Checking" : "Live verify"}
          </button>
          <div ref={feedback} role="status" aria-busy={busy} className="verify-feedback">
            <VerifyFeedback check={check} />
          </div>
        </div>
      ) : null}
    </div>
  );
}
