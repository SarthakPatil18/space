import { createFileRoute, Link } from "@tanstack/react-router";
import { Check } from "lucide-react";
import { SiteFooter, SiteHeader } from "@/components/divhub/site-header";
import { Breadcrumbs } from "@/components/divhub/ui-bits";
import { UploadForm } from "@/components/divhub/upload-form";

export const Route = createFileRoute("/contribute")({
  head: () => ({
    meta: [
      { title: "Contribute — SPACE" },
      {
        name: "description",
        content:
          "Share notes, PYQs, syllabus documents and study files with every student in your division.",
      },
      { property: "og:title", content: "Contribute to SPACE" },
      {
        property: "og:description",
        content:
          "Your notes can save someone an entire night. Help build the shared resource library.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ContributePage,
});

const steps = [
  {
    title: "Upload",
    description: "Choose the subject, category, and year, then drop the files.",
  },
  {
    title: "Inbox",
    description: "The SPACE inbox receives the file as soon as the upload finishes.",
  },
  {
    title: "Publish",
    description: "An admin checks it. Approved files appear in the public library.",
  },
];

const guidelines = [
  "Put the subject, semester, and section in the file name.",
  "Send a readable full-page scan or the original PDF.",
  "Name it clearly, like DBMS Unit 3 Notes.pdf.",
  "Remove roll numbers, signatures, and other personal details.",
];

const mailtoHref =
  "mailto:space.mitaoe@gmail.com" +
  "?subject=" +
  encodeURIComponent("Contribution for SPACE") +
  "&body=" +
  encodeURIComponent(
    "Subject:\nSemester:\nSection:\nCategory (Notes / PYQs / Practicals / Assignments / Syllabus / Reference / Other):\n\nWhat am I sharing:\n",
  );

function ContributePage() {
  return (
    <div className="min-h-screen flex flex-col bg-background">
      <SiteHeader />
      <main className="container-page flex-1 py-10 sm:py-14">
        <div className="mx-auto max-w-3xl">
          <Breadcrumbs items={[{ label: "Home", to: "/" }, { label: "Contribute" }]} />

          <p className="eyebrow mt-6">Contribute</p>
          <h1 className="heading-lg mt-1">Help keep Space complete.</h1>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-body">
            Share notes, PYQs, or files from your semester. Each upload is emailed to the SPACE
            inbox and stays private until an admin publishes it.
          </p>

          <section aria-labelledby="upload-heading" className="mt-8">
            <h2 id="upload-heading" className="sr-only">
              Upload a resource
            </h2>
            <UploadForm />
          </section>

          <section aria-labelledby="how-heading" className="mt-10">
            <h2 id="how-heading" className="text-sm font-semibold text-ink">
              How a file gets in
            </h2>
            <ol className="mt-3 border-t border-hairline">
              {steps.map((step, index) => (
                <li
                  key={step.title}
                  className="grid grid-cols-[2.25rem_1fr] gap-3 border-b border-hairline py-3"
                >
                  <span className="pt-0.5 font-mono text-xs text-mute">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <p className="text-sm leading-relaxed text-body">
                    <span className="font-medium text-ink">{step.title}. </span>
                    {step.description}
                  </p>
                </li>
              ))}
            </ol>
          </section>

          <section aria-labelledby="before-heading" className="mt-8">
            <h2 id="before-heading" className="text-sm font-semibold text-ink">
              Before you upload
            </h2>
            <ul className="mt-3 grid gap-2 sm:grid-cols-2">
              {guidelines.map((guideline) => (
                <li
                  key={guideline}
                  className="flex items-start gap-2 text-sm leading-relaxed text-body"
                >
                  <Check className="mt-0.5 size-3.5 shrink-0 text-ink" aria-hidden="true" />
                  <span>{guideline}</span>
                </li>
              ))}
            </ul>
            <p className="mt-4 text-sm leading-relaxed text-body">
              Upload not working?{" "}
              <a
                href={mailtoHref}
                className="font-medium text-ink underline underline-offset-4 transition-opacity hover:opacity-80"
              >
                Email the files to space.mitaoe@gmail.com
              </a>
              . The{" "}
              <Link
                to="/terms"
                className="font-medium text-ink underline underline-offset-4 transition-opacity hover:opacity-80"
              >
                contribution guidelines
              </Link>{" "}
              still apply. Say if you want credit.
            </p>
          </section>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
