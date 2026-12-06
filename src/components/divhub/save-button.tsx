import { Bookmark } from "lucide-react";
import { useLibrary } from "@/hooks/use-library";
import { cn } from "@/lib/utils";

export function SaveButton({
  resourceId,
  className,
  label = false,
}: {
  resourceId: string;
  className?: string;
  label?: boolean;
}) {
  const library = useLibrary();
  const saved = library.isSaved(resourceId);

  return (
    <button
      type="button"
      aria-pressed={saved}
      aria-label={saved ? "Remove from My Library" : "Save to My Library"}
      title={saved ? "Remove from My Library" : "Save to My Library"}
      onClick={() => library.toggleSaved(resourceId)}
      className={cn(
        "inline-flex items-center justify-center gap-1.5 rounded-lg border border-hairline bg-card text-ink transition-colors hover:bg-hairline-soft",
        label ? "h-8 px-2.5 text-xs font-medium sm:h-9 sm:px-3 sm:text-sm" : "size-8 sm:size-9",
        saved && "border-ink bg-ink text-background hover:bg-ink hover:opacity-90",
        className,
      )}
    >
      <Bookmark className={cn("size-4", saved && "fill-current")} aria-hidden="true" />
      {label ? <span>{saved ? "Saved" : "Save"}</span> : null}
    </button>
  );
}
