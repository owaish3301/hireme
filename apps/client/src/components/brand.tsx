import { cn } from "@repo/ui/lib/utils";

export const STAGES = ["Applied", "Screen", "Interview", "Offer"] as const;

/** The hireme signature: a row of pipeline stages, filled up to `reached`. */
export function StageTrack({
  reached,
  missing,
  className,
}: {
  reached: number;
  missing?: number;
  className?: string;
}) {
  return (
    <ol className={cn("flex flex-wrap items-center gap-x-2 gap-y-2", className)}>
      {STAGES.map((stage, i) => {
        const done = i < reached;
        const current = i === reached - 1;
        const gone = i === missing;
        return (
          <li key={stage} className="flex items-center gap-2">
            {i > 0 && (
              <span
                aria-hidden
                className={cn("hidden h-px w-4 sm:block",done ? "bg-moss/50" : "bg-ink/10", gone && "border-t border-dashed border-ink/25 bg-transparent")}
              />
            )}
            <span
              className={cn(
                "flex items-center gap-1.5 text-xs",
                current ? "font-medium text-ink" : done ? "text-ink-2" : "text-ink-3",
                gone && "text-ink-3 line-through decoration-ink/30",
              )}
            >
              <span
                aria-hidden
                className={cn(
                  "size-1.5 rounded-full",
                  done ? "bg-moss" : "bg-ink/15",
                  current && "ring-3 ring-moss/15",
                  gone && "border border-dashed border-ink/40 bg-transparent",
                )}
              />
              {stage}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2 text-ink", className)}>
      <span aria-hidden className="flex size-6 items-center justify-center rounded-md bg-ink">
        <span className="size-1.5 rounded-full bg-paper" />
      </span>
      <span className="text-[17px] font-semibold tracking-tight">hireme</span>
    </span>
  );
}
