import { useEffect, useState } from "react";

const SHORTCUTS = [
  ["⌘K or Ctrl K", "Open the command palette"],
  ["↑ ↓", "Move through palette results"],
  ["Enter", "Open the selected result"],
  ["Esc", "Close the palette, or leave focus mode"],
  ["?", "Show these shortcuts"],
] as const;

function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return (
    target.tagName === "INPUT" ||
    target.tagName === "TEXTAREA" ||
    target.tagName === "SELECT" ||
    target.isContentEditable
  );
}

export function ShortcutCard() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "?" && !event.metaKey && !event.ctrlKey && !event.altKey) {
        if (isTyping(event.target)) return;
        event.preventDefault();
        setOpen((value) => !value);
      }
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    const openCard = () => setOpen(true);
    window.addEventListener("space-shortcuts-open", openCard);
    return () => window.removeEventListener("space-shortcuts-open", openCard);
  }, []);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
      <button
        type="button"
        className="absolute inset-0 bg-black/40"
        aria-label="Close keyboard shortcuts"
        onClick={() => setOpen(false)}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="shortcut-title"
        className="relative w-full max-w-sm rounded-xl border border-hairline bg-card p-4 shadow-float"
      >
        <h2 id="shortcut-title" className="text-sm font-semibold text-ink">
          Keyboard shortcuts
        </h2>
        <dl className="mt-3 space-y-2">
          {SHORTCUTS.map(([keys, description]) => (
            <div key={keys} className="flex items-baseline justify-between gap-4 text-sm">
              <dt className="font-medium text-ink">{keys}</dt>
              <dd className="text-right text-mute">{description}</dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}
