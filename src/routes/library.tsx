import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState, startTransition, ViewTransition } from "react";
import { useQuery } from "@tanstack/react-query";
import { SiteFooter, SiteHeader } from "@/components/divhub/site-header";
import { ResourceRow, type ResourceWithSubject } from "@/components/divhub/resource-row";
import { Breadcrumbs, EmptyState, ErrorState, SkeletonRows } from "@/components/divhub/ui-bits";
import { FilterChips } from "@/components/divhub/filter-chips";
import { CATEGORY_META, resourcesByIdsQuery, type Category } from "@/lib/divhub";
import { removeSaved } from "@/lib/library";
import { useLibrary } from "@/hooks/use-library";

export const Route = createFileRoute("/library")({
  head: () => ({
    meta: [
      { title: "My Library — SPACE" },
      {
        name: "description",
        content: "Saved and recently viewed notes, PYQs, and files on this device.",
      },
      { property: "og:title", content: "My Library — SPACE" },
    ],
  }),
  component: LibraryPage,
});

function LibraryPage() {
  const { saved, recent } = useLibrary();
  const [subjectId, setSubjectId] = useState("all");
  const [category, setCategory] = useState<"all" | Category>("all");
  const recentIds = recent.map((entry) => entry.id);
  const libraryIds = useMemo(() => [...new Set([...saved, ...recentIds])], [recentIds, saved]);
  const libraryQuery = useQuery(resourcesByIdsQuery(libraryIds));

  const savedResources = useMemo(() => {
    const rows = (libraryQuery.data ?? []) as ResourceWithSubject[];
    const byId = new Map(rows.map((row) => [row.id, row]));
    return saved
      .map((id) => byId.get(id) ?? null)
      .filter((row): row is ResourceWithSubject | null => true)
      .filter((row) => {
        if (!row) return true;
        if (subjectId !== "all" && row.subject_id !== subjectId) return false;
        if (category !== "all" && row.category !== category) return false;
        return true;
      });
  }, [category, libraryQuery.data, saved, subjectId]);

  const subjects = useMemo(() => {
    const rows = (libraryQuery.data ?? []) as ResourceWithSubject[];
    const map = new Map<string, string>();
    for (const row of rows) {
      if (row.subjects) map.set(row.subjects.id, row.subjects.name);
    }
    return [...map.entries()];
  }, [libraryQuery.data]);

  const recentResources = useMemo(() => {
    const rows = (libraryQuery.data ?? []) as ResourceWithSubject[];
    const byId = new Map(rows.map((row) => [row.id, row]));
    return recent
      .map((entry) => byId.get(entry.id))
      .filter((row): row is ResourceWithSubject => Boolean(row))
      .slice(0, 6);
  }, [libraryQuery.data, recent]);

  return (
    <div className="min-h-screen">
      <SiteHeader />
      <main className="container-page py-10">
        <Breadcrumbs items={[{ label: "Home", to: "/" }, { label: "My Library" }]} />
        <p className="eyebrow mt-6">On this device</p>
        <h1 className="heading-lg mt-1">My Library</h1>
        <p className="mt-2 max-w-xl text-sm text-body">
          Saved files stay in this browser. No account needed.
        </p>

        <div className="mt-6 flex flex-wrap gap-2">
          <select
            aria-label="Filter by subject"
            value={subjectId}
            onChange={(event) => startTransition(() => setSubjectId(event.target.value))}
            className="h-9 rounded-lg border border-hairline bg-card px-3 text-sm text-ink"
          >
            <option value="all">All subjects</option>
            {subjects.map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
          <FilterChips
            label="Filter by type"
            value={category}
            options={[
              { value: "all", label: "All types" },
              ...Object.entries(CATEGORY_META).map(([key, meta]) => ({
                value: key,
                label: meta.label,
              })),
            ]}
            onChange={(value) => startTransition(() => setCategory(value as "all" | Category))}
          />
        </div>

        <section className="mt-8" aria-labelledby="saved-heading">
          <h2 id="saved-heading" className="text-sm font-semibold text-ink">
            Saved
          </h2>
          <div className="mt-3 space-y-2">
            {saved.length === 0 ? (
              <EmptyState
                title="Nothing saved yet"
                description="Use Save on a note or PYQ. It will show up here next time you visit."
                action={
                  <Link to="/subjects" className="btn-ghost-sm">
                    Browse subjects
                  </Link>
                }
              />
            ) : libraryQuery.isPending ? (
              <SkeletonRows count={3} />
            ) : libraryQuery.isError ? (
              <ErrorState onRetry={() => void libraryQuery.refetch()} />
            ) : savedResources.length === 0 ? (
              <EmptyState title="No saved files match" description="Try another subject or type." />
            ) : (
              savedResources.map((resource) =>
                resource ? (
                  <ViewTransition
                    key={resource.id}
                    name={`saved-${resource.id}`}
                    default="space-row"
                  >
                    <div>
                      <ResourceRow resource={resource} showSubject showCategory />
                    </div>
                  </ViewTransition>
                ) : null,
              )
            )}
            {libraryQuery.isSuccess
              ? saved
                  .filter((id) => !(libraryQuery.data ?? []).some((row) => row.id === id))
                  .filter(() => subjectId === "all" && category === "all")
                  .map((id) => (
                    <div
                      key={id}
                      className="hairline-card flex items-center justify-between gap-3 px-4 py-3"
                    >
                      <p className="text-sm text-mute">This file is no longer available.</p>
                      <button
                        type="button"
                        className="btn-ghost-sm"
                        onClick={() => removeSaved(id)}
                      >
                        Remove
                      </button>
                    </div>
                  ))
              : null}
          </div>
        </section>

        <section className="mt-12" aria-labelledby="recent-heading">
          <h2 id="recent-heading" className="text-sm font-semibold text-ink">
            Recently viewed
          </h2>
          <div className="mt-3 space-y-2">
            {recent.length === 0 ? (
              <EmptyState
                title="No recent files"
                description="Files you open will be listed here."
              />
            ) : libraryQuery.isPending ? (
              <SkeletonRows count={2} />
            ) : libraryQuery.isError ? (
              <ErrorState onRetry={() => void libraryQuery.refetch()} />
            ) : recentResources.length === 0 ? (
              <EmptyState
                title="Those files are gone"
                description="The files you opened recently are no longer in the library."
              />
            ) : (
              recentResources.map((resource) => (
                <ResourceRow key={resource.id} resource={resource} showSubject showCategory />
              ))
            )}
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
