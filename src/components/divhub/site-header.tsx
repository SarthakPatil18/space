import { Link } from "@tanstack/react-router";
import { Search } from "lucide-react";
import { ThemeMorphButton } from "@/components/transitions/theme-morph-button";
import { Logo } from "./logo";

const navLinks = [
  { to: "/", label: "Home" },
  { to: "/subjects", label: "Subjects" },
  { to: "/library", label: "Library" },
  { to: "/whats-new", label: "New" },
  { to: "/contribute", label: "Contribute" },
] as const;

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-30 border-b border-hairline bg-background/90 backdrop-blur-md">
      <div className="container-page flex h-14 sm:h-16 items-center justify-between gap-2 sm:gap-4 px-3 sm:px-6">
        <Link
          to="/"
          className="flex items-center gap-2 rounded-sm py-1 transition-opacity hover:opacity-85 shrink-0"
        >
          <Logo className="h-6 sm:h-8 md:h-10 w-auto text-ink" />
        </Link>

        <div className="flex min-w-0 flex-1 items-center justify-end gap-1">
          <nav
            aria-label="Main"
            className="no-scrollbar flex min-w-0 items-center gap-1 overflow-x-auto sm:gap-2"
          >
            {navLinks.map((link) => (
              <Link
                key={link.to}
                to={link.to}
                activeOptions={{ exact: link.to === "/" }}
                className={`shrink-0 rounded-full px-2 py-1 text-[11px] font-medium text-body transition-colors hover:bg-hairline-soft hover:text-ink data-[status=active]:text-ink sm:px-3.5 sm:py-1.5 sm:text-sm ${
                  link.to === "/" ? "hidden sm:inline-flex" : ""
                }`}
              >
                {link.label}
              </Link>
            ))}
          </nav>
          <div className="flex shrink-0 items-center border-l border-hairline pl-1 sm:pl-2">
            <Link
              to="/search"
              aria-label="Search"
              title="Search"
              className="inline-flex size-9 items-center justify-center rounded-full text-mute transition-colors hover:bg-hairline-soft hover:text-ink data-[status=active]:text-ink"
            >
              <Search className="size-4" aria-hidden="true" />
            </Link>
            <button
              type="button"
              aria-label="Keyboard shortcuts"
              title="Keyboard shortcuts (?)"
              onClick={() => window.dispatchEvent(new Event("space-shortcuts-open"))}
              className="inline-flex size-9 items-center justify-center rounded-full text-sm font-medium text-mute transition-colors hover:bg-hairline-soft hover:text-ink"
            >
              ?
            </button>
            <ThemeMorphButton className="rounded-full text-mute hover:bg-hairline-soft hover:text-ink" />
          </div>
        </div>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="mt-20 sm:mt-24 border-t border-hairline bg-card/40">
      <div className="container-page flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 py-8 sm:py-10 text-[13px] text-mute px-4 sm:px-6">
        <div className="space-y-1">
          <Link to="/" className="w-fit transition-opacity hover:opacity-85 block">
            <Logo className="h-5 sm:h-7 w-auto text-ink" />
          </Link>
          <p className="text-xs sm:text-[13px]">Every note. Every PYQ. Every file. One place.</p>
        </div>

        <div className="flex flex-wrap items-center gap-6 text-xs font-medium">
          <a
            href="mailto:space.mitaoe@gmail.com"
            className="text-mute hover:text-ink transition-colors"
          >
            space.mitaoe@gmail.com
          </a>
          <Link to="/library" className="text-mute hover:text-ink transition-colors">
            My Library
          </Link>
          <Link to="/whats-new" className="text-mute hover:text-ink transition-colors">
            What's new
          </Link>
          <Link to="/contribute" className="text-mute hover:text-ink transition-colors">
            Contribute
          </Link>
          <Link to="/privacy" className="text-mute hover:text-ink transition-colors">
            Privacy Policy
          </Link>
          <Link to="/terms" className="text-mute hover:text-ink transition-colors">
            Terms of Service
          </Link>
        </div>
      </div>
    </footer>
  );
}
