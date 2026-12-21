"use client";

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

  return (
    <div className="line">
      <div className={`line-main${selectable ? "" : " no-check"}`}>
        {selectable ? (
          <button
            type="button"
            className="check"
            role="checkbox"
            aria-checked={checked}
            aria-label={`${checked ? "Remove" : "Add"} ${brand.name}`}
            onClick={onToggleCheck}
          >
            {checked ? <span className="check-mark">✓</span> : null}
          </button>
        ) : null}
        <div className="item-copy">
          <div className="item-name">{brand.name}</div>
          <div className="item-offer">{brand.offer}</div>
          <div className="item-meta">{localityLine(brand.locality, brand.local)}</div>
        </div>
        <div className="item-actions">
          <span className={`stamp stamp-${tone}`}>{displayStamp(brand.stamp)}</span>
          <button
            type="button"
            className="details-btn"
            aria-expanded={expanded}
            onClick={onToggleExpand}
          >
            {expanded ? "Hide" : "Details"} {expanded ? "▴" : "▾"}
          </button>
        </div>
      </div>
      {expanded ? (
        <div className={`expand${selectable ? "" : " no-check"}`}>
          <p className="quote">&ldquo;{brand.quote}&rdquo;</p>
          <p>Signup cutoff: {brand.signupCutoffLabel}</p>
          <p>Claim window: {brand.claimWindow}</p>
          <p>
            Source:{" "}
            <a className="source-url" href={brand.sourceUrl} target="_blank" rel="noreferrer">
              {brand.sourceUrl}
            </a>
          </p>
          <p>
            {brand.sourceType === "official" ? "Official" : "Tracker"} ·{" "}
            <span className="mono">{formatVerifiedStamp(brand.verifiedAt)}</span>
          </p>
        </div>
      ) : null}
    </div>
  );
}
