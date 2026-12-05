import * as React from "react";
import { cn } from "@/lib/utils";

const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.ComponentProps<"textarea">
>(({ className, ...props }, ref) => {
  return (
    <textarea
      className={cn(
        "flex min-h-[88px] w-full rounded-[14px] border-[2.5px] border-[var(--bd)] bg-[var(--surface)] px-3.5 py-2.5 text-sm font-semibold text-[var(--ink)] placeholder:text-[var(--gray)] placeholder:font-medium shadow-[2px_2px_0_var(--sh)] transition-shadow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--red)] focus-visible:shadow-[3px_3px_0_var(--sh)] disabled:cursor-not-allowed disabled:opacity-50",
        className,
      )}
      ref={ref}
      {...props}
    />
  );
});
Textarea.displayName = "Textarea";

export { Textarea };
