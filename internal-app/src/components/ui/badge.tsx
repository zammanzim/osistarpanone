import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-full border-2 border-[var(--bd)] px-2.5 py-0.5 text-[10.5px] font-black uppercase tracking-[0.04em] shadow-[1.5px_1.5px_0_var(--sh)] transition-colors",
  {
    variants: {
      variant: {
        default: "bg-[var(--red)] text-white",
        yellow: "bg-[var(--yellow)] text-[var(--on-yellow)]",
        green: "bg-[var(--tone-green-bg)] text-[var(--tone-green-fg)]",
        secondary: "bg-[var(--paper-2)] text-[var(--ink)]",
        outline: "bg-[var(--surface)] text-[var(--ink)]",
        dark: "bg-[var(--inv-bg)] text-[var(--yellow)]",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return <div className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { Badge, badgeVariants };
