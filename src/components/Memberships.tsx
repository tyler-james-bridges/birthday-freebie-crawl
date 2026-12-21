import { useRef, useState } from "react";
import { knownMemberships, programs } from "@/lib/memberships";

const STORAGE_KEY = "birthday-crawl.memberships.v1";

function readMemberships(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const saved: unknown = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "[]");
    return knownMemberships(saved);
  } catch {
    return [];
  }
}

export function useMemberships() {
  const [ids, setIds] = useState(readMemberships);
  const [temporary, setTemporary] = useState(false);

  function save(next: string[]) {
    setIds(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      setTemporary(false);
    } catch {
      setTemporary(true);
    }
  }

  return { ids, temporary, save };
}

export function Memberships({
  memberIds,
  temporary,
  onToggle,
  onClear,
}: {
  memberIds: string[];
  temporary: boolean;
  onToggle: (id: string) => void;
  onClear: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const count = memberIds.length;

  return (
    <>
      <button
        type="button"
        className="member-trigger"
        aria-haspopup="dialog"
        aria-labelledby="members-label"
        aria-describedby="members-summary"
        onClick={() => dialog.current?.showModal()}
      >
        <svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor"
          strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="2" y="4" width="20" height="16" rx="3" />
          <circle cx="8" cy="10" r="2" />
          <path d="M5 16c0-3 6-3 6 0M15 10h4M15 14h3" />
        </svg>
        <span>
          <strong id="members-label">Apps I already have</strong>
          <span id="members-summary">
            {count ? `${count} selected${temporary ? " for this visit" : ""}` : "Choose the restaurant apps you already have"}
          </span>
        </span>
        <span className="member-action">{count ? "Edit" : "Select"}</span>
      </button>
      <dialog ref={dialog} className="member-picker" aria-labelledby="members-title"
        aria-describedby="members-help">
        <header>
          <h2 id="members-title">Apps I already have</h2>
          <p id="members-help">Pick the restaurant rewards apps you already have. You’ll choose route stops separately.</p>
        </header>
        <div className="programs">
          {programs.map(({ id, name }) => (
            <label key={id}>
              <input type="checkbox" checked={memberIds.includes(id)} onChange={() => onToggle(id)} />
              {name}
            </label>
          ))}
        </div>
        <footer>
          <p>
            {temporary ? "Storage is unavailable. Choices last until you reload." : "Saved in this browser."}{" "}
            Your calendar and agent prompt include your selections.
          </p>
          <button type="button" className="ghost-btn" disabled={!count} onClick={onClear}>Clear all</button>
          <span aria-live="polite">{count} selected</span>
          <button type="button" className="matcha-btn" onClick={() => dialog.current?.close()}>Done</button>
        </footer>
      </dialog>
    </>
  );
}
