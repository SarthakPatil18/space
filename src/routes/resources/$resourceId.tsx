import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { SiteFooter, SiteHeader } from "@/components/divhub/site-header";
import { Breadcrumbs } from "@/components/divhub/ui-bits";
import { PdfViewerModal, type ModalResource } from "@/components/divhub/pdf-viewer-modal";
import { SaveButton } from "@/components/divhub/save-button";
import { ShareActions } from "@/components/divhub/share-panel";
import { CATEGORY_META, getUnit, isCategory, prefetchResourceUrl } from "@/lib/divhub";
import { prefetchPdfJs } from "@/components/divhub/pdf-document";
import type { ResourceWithSubject } from "@/components/divhub/resource-row";

export const Route = createFileRoute("/resources/$resourceId")({
  loader: async ({ params }) => {
    const { data, error } = await supabase
      .from("resources")
      .select("*, subjects(id, name, code)")
      .eq("id", params.resourceId)
      .maybeSingle();
    if (error || !data) throw notFound();
    return { resource: data as ResourceWithSubject };
  },
  head: ({ loaderData }) => {
    const title = loaderData?.resource.title ?? "Resource";
    const subject = loaderData?.resource.subjects?.name;
    const description = subject ? `${title} · ${subject}` : title;
    return {
      meta: [
        { title: `${title} — SPACE` },
        { name: "description", content: description },
        { property: "og:title", content: `${title} — SPACE` },
        { property: "og:description", content: description },
        { property: "og:type", content: "article" },
      ],
    };
  },
  component: ResourcePage,
  notFoundComponent: ResourceMissing,
});

function ResourcePage() {
  const { resource } = Route.useLoaderData();
  const [open, setOpen] = useState(true);
  const unit = getUnit(resource);
  const categoryLabel = CATEGORY_META[resource.category]?.label ?? resource.category;
  const modalResource: ModalResource = resource;

  useEffect(() => {
    prefetchResourceUrl(resource);
    prefetchPdfJs();
  }, [resource]);

  return (
    <div className="min-h-screen">
      <SiteHeader />
      <main className="container-page py-10">
        <Breadcrumbs
          items={[
            { label: "Home", to: "/" },
            resource.subjects
              ? {
                  label: resource.subjects.name,
                  to: "/subjects/$subjectId",
                  params: { subjectId: resource.subjects.id },
                }
              : { label: "Subjects", to: "/subjects" },
            { label: resource.title },
          ]}
        />
        <p className="eyebrow mt-6">{categoryLabel}</p>
        <h1 className="heading-lg mt-1 max-w-3xl">{resource.title}</h1>
        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-mute">
          {resource.subjects ? (
            <Link
              to="/subjects/$subjectId/$category"
              params={{
                subjectId: resource.subjects.id,
                category: isCategory(resource.category) ? resource.category : "notes",
              }}
              className="font-semibold text-ink hover:underline"
            >
              {resource.subjects.name}
            </Link>
          ) : null}
          {unit ? (
            <span className="rounded-md border border-hairline px-2 py-0.5 text-ink">
              Unit {unit}
            </span>
          ) : null}
          <span className="rounded-md border border-hairline px-2 py-0.5 text-ink">
            {categoryLabel}
          </span>
        </div>
        {resource.description ? (
          <p className="mt-4 max-w-2xl text-sm text-body">{resource.description}</p>
        ) : null}
        <div className="mt-6 flex flex-wrap items-center gap-2">
          <button type="button" className="btn-primary-sm" onClick={() => setOpen(true)}>
            Open
          </button>
          <SaveButton resourceId={resource.id} label />
          <ShareActions resourceId={resource.id} title={resource.title} />
        </div>
      </main>
      <SiteFooter />
      {open ? <PdfViewerModal resource={modalResource} onClose={() => setOpen(false)} /> : null}
    </div>
  );
}

function ResourceMissing() {
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <main className="container-page flex flex-1 flex-col items-start justify-center py-16">
        <p className="eyebrow">Missing</p>
        <h1 className="heading-lg mt-1">This file is no longer available</h1>
        <p className="mt-2 max-w-md text-sm text-body">
          The link is valid, but the file has been removed from the library.
        </p>
        <Link to="/subjects" className="btn-primary-sm mt-6">
          Browse subjects
        </Link>
      </main>
    </div>
  );
}
