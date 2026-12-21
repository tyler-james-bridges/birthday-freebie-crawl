"use client";

import { useEffect, useRef } from "react";
import { useLiveVerify, VerifyFeedback } from "@/components/LiveVerify";
import { formatVerifiedStamp } from "@/lib/birthday";
import { displayStamp, isSelectableStop, localityLine, signupSurfaceCue, stampTone } from "@/lib/labels";
import type { ClassifiedBrand } from "@/lib/types";

export function BrandRow({
  brand,
  checked,
  expanded,
  onToggleCheck,
  onToggleMembership,
  onToggleExpand,
}: {
  brand: ClassifiedBrand;
  checked: boolean;
  expanded: boolean;
  onToggleCheck: () => void;
  onToggleMembership: () => void;
  onToggleExpand: () => void;
}) {
  const tone = stampTone(brand.stamp);
  const selectable = isSelectableStop(brand.bucket);
  const signupCue = signupSurfaceCue(brand.signupSurface);
  const showSignupCue =
    expanded &&
    !brand.isMember &&
    Boolean(signupCue) &&
    (brand.bucket === "join" || (brand.bucket === "check" && Boolean(brand.welcomeOffer)));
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
      <div className="row-heading">
        {selectable ? (
          <button
            type="button"
            className="check"
            role="checkbox"
            aria-checked={checked}
            aria-label={`${checked ? "Remove" : "Add"} ${brand.name}`}
            onClick={onToggleCheck}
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
        <button
          id={`offer-${brand.id}`}
          className="row-main"
          type="button"
          aria-expanded={expanded}
          onClick={onToggleExpand}
        >
          <span className="brand">{brand.name}</span>
          <span className={`badge badge-${tone}`}>{displayStamp(brand.stamp)}</span>
          <span className={`chevron${expanded ? " open" : ""}`} aria-hidden="true">
            <svg width="14" height="14" viewBox="0 0 16 16" fill="none">
              <path
                d="M6 3.25 10.75 8 6 12.75"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </span>
          <span className="offer">{brand.offer}</span>
          <span className="guidance">{brand.guidance}</span>
          {!brand.isMember && brand.welcomeOffer ? (
            <span className="guidance"><strong>Welcome offer</strong> · {brand.welcomeOffer}</span>
          ) : null}
          {brand.local ? <span className="meta">{localityLine(brand.locality, brand.local)}</span> : null}
        </button>
      </div>
      {brand.signupUrl && !brand.isMember && (brand.bucket === "join" || brand.welcomeOffer || expanded) ? (
        <a className="signup-link" href={brand.signupUrl} target="_blank" rel="noreferrer">
          Get {brand.name} app
          <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
            <path
              d="M3.5 8.5 8.5 3.5M4.6 3.5h3.9v3.9"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </a>
      ) : null}
      {!expanded && !brand.isMember && (brand.bucket === "join" || Boolean(brand.welcomeOffer)) ? (
        <button type="button" className="have-app" onClick={onToggleMembership}>
          I have this app
        </button>
      ) : null}
      {expanded ? (
        <div className="expand">
          {brand.bucket !== "walkIn" ? (
            <button type="button" className="membership-toggle" onClick={onToggleMembership}>
              {brand.isMember ? "Remove app" : "I have this app"}
            </button>
          ) : null}
          <p className="quote">{brand.quote}</p>
          <p>Signup: {brand.signupCutoffLabel}</p>
          {showSignupCue ? <p className="signup-surface">{signupCue}</p> : null}
          <p>Redeem: {brand.claimWindow}</p>
          <p>
            {brand.sourceType === "official" ? "Official" : "Tracker"} ·{" "}
            <span className="mono">{formatVerifiedStamp(brand.verifiedAt)}</span>
          </p>
          <p>
            <a className="source-url" href={brand.sourceUrl} target="_blank" rel="noreferrer">
              {brand.sourceType === "official" ? "Official offer" : "Offer source"}
            </a>
            {brand.ruleUrl && brand.ruleUrl !== brand.sourceUrl ? (
              <a className="source-url" href={brand.ruleUrl} target="_blank" rel="noreferrer">Reward terms</a>
            ) : null}
          </p>
          <button
            ref={verifyButton}
            type="button"
            className="verify-mini"
            onClick={() => void run(brand.sourceUrl)}
            disabled={busy}
          >
            {busy ? "Checking" : "Verify live with Firecrawl"}
          </button>
          <div ref={feedback} role="status" aria-busy={busy} className="verify-feedback">
            <VerifyFeedback check={check} />
          </div>
        </div>
      ) : null}
    </div>
  );
}
