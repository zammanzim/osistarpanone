import { Ban, CheckCircle2, Clock, Play } from "lucide-react";
import { PROGRAM_STATUS_LABEL } from "@/api/program";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { clampProg, normalizeStatus } from "./program-helpers";

export function StatusBadge({
  status,
}: {
  status: string | null | undefined;
}) {
  const st = normalizeStatus(status);
  const label = PROGRAM_STATUS_LABEL[st] || st;

  if (st === "berjalan") {
    return (
      <Badge
        variant="outline"
        className="border-[var(--bd)] bg-[var(--tone-blue-bg)] text-[var(--tone-blue-fg)]"
      >
        <Play className="h-3 w-3" />
        <span>{label}</span>
      </Badge>
    );
  }
  if (st === "selesai") {
    return (
      <Badge variant="green">
        <CheckCircle2 className="h-3 w-3" />
        <span>{label}</span>
      </Badge>
    );
  }
  if (st === "batal") {
    return (
      <Badge variant="default">
        <Ban className="h-3 w-3" />
        <span>{label}</span>
      </Badge>
    );
  }
  return (
    <Badge variant="yellow">
      <Clock className="h-3 w-3" />
      <span>{label}</span>
    </Badge>
  );
}

export function ProgressBar({
  value,
  status,
  size = "sm",
}: {
  value: number;
  status?: string | null;
  size?: "sm" | "md";
}) {
  const v = clampProg(value);
  const done = v >= 100 || status === "selesai";
  const cancelled = status === "batal";

  return (
    <div
      className={cn(
        "w-full overflow-hidden rounded-[8px] border-2 border-[var(--bd)] bg-[var(--paper-2)] shadow-[1.5px_1.5px_0_var(--sh)]",
        size === "md" ? "h-4" : "h-2.5",
      )}
    >
      <div
        className={cn(
          "h-full transition-all duration-300",
          cancelled
            ? "bg-[var(--gray)]/60"
            : done
              ? "bg-[var(--green)]"
              : status === "berjalan"
                ? "bg-[var(--tone-blue-fg)]"
                : "bg-[var(--red)]",
        )}
        style={{ width: `${v}%` }}
      />
    </div>
  );
}
