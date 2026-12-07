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
        "inline-flex items-center justify-center gap-1.5 rounded-lg border border-hairline bg-card text-ink transition-[transform,background-color,color,border-color] duration-150 ease-[var(--ease-out)] hover:bg-hairline-soft active:scale-[0.97] motion-reduce:transform-none",
        label ? "h-8 px-2.5 text-xs font-medium sm:h-9 sm:px-3 sm:text-sm" : "size-8 sm:size-9",
        saved && "border-ink bg-ink text-background hover:bg-ink hover:opacity-90",
        className,
      )}
    >
      <Bookmark
        className={cn("save-icon size-4", saved ? "scale-100 fill-current" : "scale-[0.92]")}
        aria-hidden="true"
      />
      {label ? (
        <span className="relative inline-grid">
          <span className={cn("col-start-1 row-start-1", saved && "invisible")}>Save</span>
          <span className={cn("col-start-1 row-start-1", !saved && "invisible")}>Saved</span>
        </span>
      ) : null}
    </button>
  );
}
