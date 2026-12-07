import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState, startTransition, ViewTransition } from "react";
import { useQuery } from "@tanstack/react-query";
import { SiteFooter, SiteHeader } from "@/components/divhub/site-header";
import { Breadcrumbs, EmptyState, ErrorState, SkeletonRows } from "@/components/divhub/ui-bits";
import { FilterChips } from "@/components/divhub/filter-chips";
import {
  CATEGORY_META,
  activityQuery,
  formatDate,
  subjectsQuery,
  type Category,
} from "@/lib/divhub";
import type { ResourceWithSubject } from "@/components/divhub/resource-row";

export const Route = createFileRoute("/whats-new")({
  loader: async ({ context }) => {
    await Promise.all([
      context.queryClient.prefetchQuery(activityQuery()),
      context.queryClient.prefetchQuery(subjectsQuery()),
    ]);
  },
  head: () => ({
    meta: [
      { title: "What's new — SPACE" },
      {
        name: "description",
        content: "Notes and PYQs added or updated recently.",
      },
      { property: "og:title", content: "What's new — SPACE" },
    ],
  }),
  component: WhatsNewPage,
});

type Kind = "all" | "new" | "updated";

function kindOf(resource: { created_at: string; updated_at: string }): "new" | "updated" {
  const created = new Date(resource.created_at).getTime();
  const updated = new Date(resource.updated_at).getTime();
  if (Number.isFinite(created) && Number.isFinite(updated) && updated - created > 60_000) {
    return "updated";
  }
  return "new";
}

function stamp(resource: { created_at: string; updated_at: string }) {
  return kindOf(resource) === "updated" ? resource.updated_at : resource.created_at;
}

function WhatsNewPage() {
  const activity = useQuery(activityQuery());
  const subjects = useQuery(subjectsQuery());
  const [subjectId, setSubjectId] = useState("all");
  const [category, setCategory] = useState<"all" | Category>("all");
  const [kind, setKind] = useState<Kind>("all");

  const rows = useMemo(() => {
    const list = ((activity.data ?? []) as ResourceWithSubject[]).filter((resource) => {
      if (subjectId !== "all" && resource.subject_id !== subjectId) return false;
      if (category !== "all" && resource.category !== category) return false;
      if (kind !== "all" && kindOf(resource) !== kind) return false;
      return true;
    });
    return list.sort((a, b) => new Date(stamp(b)).getTime() - new Date(stamp(a)).getTime());
  }, [activity.data, category, kind, subjectId]);

  return (
    <div className="min-h-screen">
      <SiteHeader />
      <main className="container-page py-10">
        <Breadcrumbs items={[{ label: "Home", to: "/" }, { label: "What's new" }]} />
        <p className="eyebrow mt-6">Library</p>
        <h1 className="heading-lg mt-1">What's new</h1>
        <p className="mt-2 max-w-xl text-sm text-body">
          Files added to the public library, and files that were updated after they were uploaded.
        </p>

        <div className="mt-6 flex flex-col gap-3">
          <FilterChips
            label="Filter by update"
            value={kind}
            options={[
              { value: "all", label: "All" },
              { value: "new", label: "New" },
              { value: "updated", label: "Updated" },
            ]}
            onChange={(value) => startTransition(() => setKind(value as Kind))}
          />
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter by subject"
              value={subjectId}
              onChange={(event) => startTransition(() => setSubjectId(event.target.value))}
              className="h-9 rounded-lg border border-hairline bg-card px-3 text-sm text-ink"
            >
              <option value="all">All subjects</option>
              {(subjects.data ?? []).map((subject) => (
                <option key={subject.id} value={subject.id}>
                  {subject.name}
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
        </div>

        <div className="mt-6 space-y-2">
          {activity.isPending ? (
            <SkeletonRows count={5} />
          ) : activity.isError ? (
            <ErrorState onRetry={() => void activity.refetch()} />
          ) : rows.length === 0 ? (
            <EmptyState
              title="Nothing new in this view"
              description="New uploads and updates will show up here."
            />
          ) : (
            rows.map((resource) => {
              const status = kindOf(resource);
              return (
                <ViewTransition key={resource.id} name={`new-${resource.id}`} default="space-row">
                  <div>
                    <Link
                      to="/resources/$resourceId"
                      params={{ resourceId: resource.id }}
                      className="hairline-card flex flex-col gap-2 px-4 py-3 transition-colors hover:bg-hairline-soft/60 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <span className="min-w-0">
                        <span className="block truncate text-[15px] font-medium text-ink">
                          {resource.title}
                        </span>
                        <span className="mt-1 block text-xs text-mute">
                          {resource.subjects?.name ?? "Subject"} ·{" "}
                          {CATEGORY_META[resource.category]?.label ?? resource.category}
                        </span>
                      </span>
                      <span className="flex shrink-0 items-center gap-2 text-xs">
                        <span
                          className={`rounded-md px-2 py-0.5 font-semibold ${
                            status === "new"
                              ? "bg-ink text-background"
                              : "border border-hairline text-ink"
                          }`}
                        >
                          {status === "new" ? "New" : "Updated"}
                        </span>
                        <time dateTime={stamp(resource)} className="text-mute">
                          {formatDate(stamp(resource))}
                        </time>
                      </span>
                    </Link>
                  </div>
                </ViewTransition>
              );
            })
          )}
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
