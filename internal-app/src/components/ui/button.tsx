import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[14px] text-sm font-bold tracking-wide cursor-pointer select-none transition-[transform,box-shadow,background-color,color] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--red)] focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default:
          "bg-[var(--red)] text-white border-[2.5px] border-[var(--bd)] shadow-[3px_3px_0_var(--sh)] nb-interactive-sm hover:bg-[var(--red-dark)]",
        yellow:
          "bg-[var(--yellow)] text-[var(--on-yellow)] border-[2.5px] border-[var(--bd)] shadow-[3px_3px_0_var(--sh)] nb-interactive-sm",
        outline:
          "bg-[var(--surface)] text-[var(--ink)] border-[2.5px] border-[var(--bd)] shadow-[3px_3px_0_var(--sh)] nb-interactive-sm hover:bg-[var(--paper-2)]",
        secondary:
          "bg-[var(--paper-2)] text-[var(--ink)] border-[2px] border-[var(--bd)] hover:bg-[var(--line)]",
        ghost:
          "bg-transparent text-[var(--ink)] border-2 border-transparent hover:bg-[var(--paper-2)] hover:border-[var(--line)]",
        destructive:
          "bg-[var(--red-deep)] text-white border-[2.5px] border-[var(--bd)] shadow-[3px_3px_0_var(--sh)] nb-interactive-sm",
        dark:
          "bg-[var(--inv-bg)] text-[var(--inv-fg)] border-[2.5px] border-[var(--bd)] shadow-[3px_3px_0_var(--sh)] nb-interactive-sm",
      },
      size: {
        default: "h-10 px-4 py-2",
        sm: "h-9 rounded-[11px] px-3.5 text-xs",
        lg: "h-12 rounded-[16px] px-6 text-base",
        icon: "h-10 w-10",
        "icon-sm": "h-9 w-9 rounded-[11px]",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  },
);
Button.displayName = "Button";

export { Button, buttonVariants };
