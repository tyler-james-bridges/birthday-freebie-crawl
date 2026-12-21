import { useEffect, useRef, useState } from "react";
import { knownMemberships, mergeMemberships, programs } from "@/lib/memberships";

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

export function persistMemberships(next: string[]): boolean {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    return true;
  } catch {
    return false;
  }
}

export function persistMergedQueryMemberships(queryMemberIds: readonly string[]): boolean {
  return persistMemberships(mergeMemberships(readMemberships(), queryMemberIds));
}

export function useMemberships() {
  const [ids, setIds] = useState(readMemberships);
  const [temporary, setTemporary] = useState(false);

  function save(next: string[]) {
    setIds(next);
    setTemporary(!persistMemberships(next));
  }

  return { ids, temporary, save };
}

export function mergedMemberships(saved: readonly string[], queryMemberIds: readonly string[]): string[] {
  return mergeMemberships(saved, queryMemberIds);
}

export function Memberships({
  memberIds,
  temporary,
  onToggle,
  onClear,
  open,
  onClose,
}: {
  memberIds: string[];
  temporary: boolean;
  onToggle: (id: string) => void;
  onClear: () => void;
  open: boolean;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const count = memberIds.length;

  useEffect(() => {
    const node = dialog.current;
    if (!node) return;
    if (open) {
      if (!node.open) node.showModal();
      return;
    }
    if (node.open) node.close();
  }, [open]);

  return (
    <dialog
      ref={dialog}
      className="member-picker"
      aria-labelledby="members-title"
      aria-describedby="members-help"
      onClose={onClose}
    >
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
  );
}
