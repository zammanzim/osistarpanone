import * as React from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { useOverlayBackClose } from "@/hooks/useOverlayBackClose";
import { cn } from "@/lib/utils";

function Dialog({
  open,
  onOpenChange,
  ...props
}: React.ComponentPropsWithoutRef<typeof DialogPrimitive.Root>) {
  useOverlayBackClose(
    Boolean(open),
    () => onOpenChange?.(false),
    Boolean(onOpenChange),
  );
  return <DialogPrimitive.Root open={open} onOpenChange={onOpenChange} {...props} />;
}
const DialogTrigger = DialogPrimitive.Trigger;
const DialogPortal = DialogPrimitive.Portal;
const DialogClose = DialogPrimitive.Close;

const DialogOverlay = React.forwardRef<
  React.ComponentRef<typeof DialogPrimitive.Overlay>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Overlay>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Overlay
    ref={ref}
    className={cn(
      "osis-dialog-overlay fixed inset-0 z-[120] bg-[rgba(15,10,11,0.68)]",
      className,
    )}
    {...props}
  />
));
DialogOverlay.displayName = DialogPrimitive.Overlay.displayName;

interface DialogContentProps
  extends React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content> {
  /** Render konten langsung tanpa padding/close otomatis (untuk modal dgn header/body/footer pinned). */
  raw?: boolean;
}

const DialogContent = React.forwardRef<
  React.ComponentRef<typeof DialogPrimitive.Content>,
  DialogContentProps
>(({ className, children, raw = false, onPointerDownOutside, onInteractOutside, onEscapeKeyDown, ...props }, ref) => (
  <DialogPortal>
    <DialogOverlay />
    <DialogPrimitive.Content
      ref={ref}
      onEscapeKeyDown={(e) => {
        if (
          document.querySelector(
            '[data-osis-ctx-menu="open"], [data-osis-dd-portal="open"], [data-osis-dp-portal="open"], [data-radix-select-viewport]',
          )
        ) {
          e.preventDefault();
          return;
        }
        onEscapeKeyDown?.(e);
      }}
      onPointerDownOutside={(e) => {
        const tgt = e.target as Element | null;
        if (tgt?.closest?.("[data-osis-ctx-menu], [data-osis-dp-portal], [data-osis-dd-portal]")) {
          e.preventDefault();
          return;
        }
        onPointerDownOutside?.(e);
      }}
      onInteractOutside={(e) => {
        const tgt = e.target as Element | null;
        if (tgt?.closest?.("[data-osis-ctx-menu], [data-osis-dp-portal], [data-osis-dd-portal]")) {
          e.preventDefault();
          return;
        }
        onInteractOutside?.(e);
      }}
      className={cn(
        "osis-dialog-content fixed left-1/2 top-1/2 z-[120] flex flex-col w-[calc(100%-1.5rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-[22px] border-[3px] border-[var(--bd)] bg-[var(--surface)] text-[var(--ink)] shadow-[6px_6px_0_var(--sh)]",
        "before:block before:shrink-0 before:h-[7px] before:w-full before:border-b-[2.5px] before:border-[var(--bd)] before:bg-[repeating-linear-gradient(-45deg,var(--red)_0_12px,var(--inv-bg)_12px_24px,var(--yellow)_24px_36px,var(--inv-bg)_36px_48px)]",
        "p-0",
        className,
      )}
      {...props}
    >
      {raw ? (
        <div className="flex min-h-0 min-w-0 flex-1 flex-col max-h-[calc(90dvh-10px)] overflow-hidden">
          {children}
        </div>
      ) : (
        <div className="relative flex min-w-0 flex-col gap-4 p-4 sm:p-5 max-h-[calc(90dvh-10px)] overflow-y-auto overflow-x-hidden">
          <DialogPrimitive.Close
            aria-label="Tutup"
            className="absolute right-4 top-4 sm:right-5 sm:top-5 z-10 inline-flex h-[34px] w-[34px] items-center justify-center rounded-[10px] border-2 border-[var(--bd)] bg-[var(--paper-2)] text-[var(--ink)] shadow-[2px_2px_0_var(--sh)] transition-all duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5 hover:bg-[var(--red)] hover:text-white active:translate-x-0.5 active:translate-y-0.5 active:shadow-none cursor-pointer"
          >
            <X className="h-4 w-4" strokeWidth={2.5} />
          </DialogPrimitive.Close>
          {children}
        </div>
      )}
    </DialogPrimitive.Content>
  </DialogPortal>
));
DialogContent.displayName = DialogPrimitive.Content.displayName;

const DialogHeader = ({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) => (
  <div
    className={cn("flex flex-col gap-1 text-left pr-10", className)}
    {...props}
  />
);
DialogHeader.displayName = "DialogHeader";

const DialogFooter = ({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) => (
  <div
    className={cn(
      "flex flex-col-reverse sm:flex-row sm:justify-end gap-2 border-t-2 border-dashed border-[var(--line)] pt-3.5 mt-1",
      className,
    )}
    {...props}
  />
);
DialogFooter.displayName = "DialogFooter";

const DialogTitle = React.forwardRef<
  React.ComponentRef<typeof DialogPrimitive.Title>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Title>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Title
    ref={ref}
    className={cn(
      "text-lg font-black leading-tight tracking-tight text-[var(--ink)]",
      className,
    )}
    {...props}
  />
));
DialogTitle.displayName = DialogPrimitive.Title.displayName;

const DialogDescription = React.forwardRef<
  React.ComponentRef<typeof DialogPrimitive.Description>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Description>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Description
    ref={ref}
    className={cn("text-xs sm:text-sm text-[var(--gray)] font-semibold", className)}
    {...props}
  />
));
DialogDescription.displayName = DialogPrimitive.Description.displayName;

export {
  Dialog,
  DialogPortal,
  DialogOverlay,
  DialogClose,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogFooter,
  DialogTitle,
  DialogDescription,
};
