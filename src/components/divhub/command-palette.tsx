import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { CornerDownLeft, Search } from "lucide-react";
import { CATEGORY_META, searchQuery, subjectsQuery, getUnit, type Category } from "@/lib/divhub";

type Item = {
  id: string;
  label: string;
  hint: string;
  to: string;
  params?: Record<string, string>;
  search?: Record<string, string>;
};

const QUICK: Item[] = [
  { id: "home", label: "Home", hint: "Go to", to: "/" },
  { id: "subjects", label: "Subjects", hint: "Go to", to: "/subjects" },
  { id: "library", label: "My Library", hint: "Go to", to: "/library" },
  { id: "new", label: "What's new", hint: "Go to", to: "/whats-new" },
  { id: "search", label: "Search", hint: "Go to", to: "/search" },
  { id: "contribute", label: "Contribute", hint: "Go to", to: "/contribute" },
];

function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return (
    target.tagName === "INPUT" ||
    target.tagName === "TEXTAREA" ||
    target.tagName === "SELECT" ||
    target.isContentEditable
  );
}

function Highlight({ text, query }: { text: string; query: string }) {
  const needle = query.trim();
  if (!needle) return <>{text}</>;
  const index = text.toLowerCase().indexOf(needle.toLowerCase());
  if (index < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, index)}
      <mark className="rounded-sm bg-link-soft text-ink">
        {text.slice(index, index + needle.length)}
      </mark>
      {text.slice(index + needle.length)}
    </>
  );
}

export function CommandPalette() {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [debounced, setDebounced] = useState("");
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const subjects = useQuery(subjectsQuery());
  const results = useQuery(searchQuery(debounced));

  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(query.trim()), 180);
    return () => window.clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        if (!open && isTyping(event.target)) return;
        event.preventDefault();
        setOpen((value) => !value);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    setQuery("");
    setDebounced("");
    setActive(0);
    const timer = window.setTimeout(() => inputRef.current?.focus(), 0);
    return () => window.clearTimeout(timer);
  }, [open]);

  const items = useMemo(() => {
    const term = debounced.toLowerCase();
    if (!term) return QUICK;

    const subjectItems: Item[] = (subjects.data ?? [])
      .filter(
        (subject) =>
          subject.name.toLowerCase().includes(term) || subject.code.toLowerCase().includes(term),
      )
      .map((subject) => ({
        id: `subject-${subject.id}`,
        label: subject.name,
        hint: subject.code,
        to: "/subjects/$subjectId",
        params: { subjectId: subject.id },
      }));

    const searchedSubjects = results.data?.subjects ?? [];
    for (const subject of searchedSubjects) {
      if (subjectItems.some((item) => item.id === `subject-${subject.id}`)) continue;
      subjectItems.push({
        id: `subject-${subject.id}`,
        label: subject.name,
        hint: subject.code,
        to: "/subjects/$subjectId",
        params: { subjectId: subject.id },
      });
    }

    const resourceItems: Item[] = (results.data?.resources ?? []).map((resource) => {
      const unit = getUnit(resource);
      const category = CATEGORY_META[resource.category as Category]?.label ?? resource.category;
      const subjectName =
        resource.subjects && "name" in resource.subjects ? resource.subjects.name : "Resource";
      return {
        id: `resource-${resource.id}`,
        label: resource.title,
        hint: [subjectName, category, unit ? `Unit ${unit}` : null].filter(Boolean).join(" · "),
        to: "/resources/$resourceId",
        params: { resourceId: resource.id },
      };
    });

    const pages = QUICK.filter((item) => item.label.toLowerCase().includes(term));
    return [...pages, ...subjectItems, ...resourceItems].slice(0, 20);
  }, [debounced, results.data, subjects.data]);

  useEffect(() => {
    setActive(0);
  }, [debounced]);

  function go(item: Item | undefined) {
    if (!item) return;
    setOpen(false);
    void navigate({
      to: item.to as never,
      params: item.params as never,
      search: item.search as never,
    });
  }

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-start justify-center bg-black/50 px-4 pt-[12vh] backdrop-blur-sm"
      onClick={() => setOpen(false)}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Command palette"
        className="w-full max-w-xl overflow-hidden rounded-2xl border border-hairline bg-card shadow-float"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-center gap-2 border-b border-hairline px-3">
          <Search className="size-4 text-mute" aria-hidden="true" />
          <input
            ref={inputRef}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search subjects, notes, units…"
            aria-label="Search SPACE"
            className="h-12 w-full bg-transparent text-sm text-ink outline-none placeholder:text-faint"
            onKeyDown={(event) => {
              if (event.key === "Escape") {
                event.preventDefault();
                setOpen(false);
              } else if (event.key === "ArrowDown") {
                event.preventDefault();
                setActive((current) => Math.min(items.length - 1, current + 1));
              } else if (event.key === "ArrowUp") {
                event.preventDefault();
                setActive((current) => Math.max(0, current - 1));
              } else if (event.key === "Enter") {
                event.preventDefault();
                go(items[active]);
              }
            }}
          />
          <kbd className="hidden rounded-md border border-hairline px-1.5 py-0.5 font-mono text-[10px] text-mute sm:block">
            esc
          </kbd>
        </div>
        <ul role="listbox" className="max-h-[50vh] overflow-y-auto p-2">
          {results.isFetching && debounced ? (
            <li className="px-3 py-6 text-center text-sm text-mute">Searching…</li>
          ) : items.length === 0 ? (
            <li className="px-3 py-8 text-center">
              <p className="text-sm font-medium text-ink">No matches</p>
              <p className="mt-1 text-xs text-mute">
                Try a subject, a unit, or part of a file name.
              </p>
            </li>
          ) : (
            items.map((item, index) => (
              <li key={item.id}>
                <button
                  type="button"
                  role="option"
                  aria-selected={index === active}
                  className={`flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left ${
                    index === active ? "bg-hairline-soft" : "hover:bg-hairline-soft/70"
                  }`}
                  onMouseEnter={() => setActive(index)}
                  onClick={() => go(item)}
                >
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium text-ink">
                      <Highlight text={item.label} query={debounced} />
                    </span>
                    <span className="block truncate text-xs text-mute">{item.hint}</span>
                  </span>
                  {index === active ? (
                    <CornerDownLeft className="size-3.5 shrink-0 text-mute" aria-hidden="true" />
                  ) : null}
                </button>
              </li>
            ))
          )}
        </ul>
      </div>
    </div>
  );
}
