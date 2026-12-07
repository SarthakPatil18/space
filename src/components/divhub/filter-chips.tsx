import { cn } from "@/lib/utils";

export function FilterChips({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-1.5">
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={selected}
            onClick={() => onChange(option.value)}
            className={cn(
              "chip-press h-8 rounded-full px-3 text-xs font-medium",
              selected
                ? "bg-ink text-background"
                : "border border-hairline bg-card text-ink hover:bg-hairline-soft",
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
