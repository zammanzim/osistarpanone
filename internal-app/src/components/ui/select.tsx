import * as React from "react";
import * as SelectPrimitive from "@radix-ui/react-select";
import { Check, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

interface SelectCloseGuard {
  triggerEl: HTMLButtonElement | null;
  dismissEvent: Event | null;
  suppressClickUntil: number;
}

const SelectCloseGuardContext =
  React.createContext<React.MutableRefObject<SelectCloseGuard> | null>(null);

const Select: React.FC<
  React.ComponentPropsWithoutRef<typeof SelectPrimitive.Root>
> = ({ children, ...props }) => {
  const guardRef = React.useRef<SelectCloseGuard>({
    triggerEl: null,
    dismissEvent: null,
    suppressClickUntil: 0,
  });

  return (
    <SelectCloseGuardContext.Provider value={guardRef}>
      <SelectPrimitive.Root {...props}>{children}</SelectPrimitive.Root>
    </SelectCloseGuardContext.Provider>
  );
};

const SelectGroup = SelectPrimitive.Group;
const SelectValue = SelectPrimitive.Value;

const SelectTrigger = React.forwardRef<
  React.ComponentRef<typeof SelectPrimitive.Trigger>,
  React.ComponentPropsWithoutRef<typeof SelectPrimitive.Trigger>
>(
  (
    { className, children, onPointerDown, onClick, onKeyDown, ...props },
    ref,
  ) => {
    const guardRef = React.useContext(SelectCloseGuardContext);

    const setMergedRef = React.useCallback(
      (node: HTMLButtonElement | null) => {
        if (guardRef) guardRef.current.triggerEl = node;
        if (typeof ref === "function") ref(node);
        else if (ref) ref.current = node;
      },
      [guardRef, ref],
    );

    return (
      <SelectPrimitive.Trigger
        ref={setMergedRef}
        onPointerDown={(e) => {
          onPointerDown?.(e);
          if (e.defaultPrevented || !guardRef) return;
          const isOpen = e.currentTarget.getAttribute("data-state") === "open";
          if (isOpen) {
            if (e.pointerType !== "mouse") {
              // Touch: DismissableLayer menutup Select di pointerdown,
              // tahan click berikutnya di trigger supaya tidak langsung reopen.
              guardRef.current.dismissEvent = e.nativeEvent;
              guardRef.current.suppressClickUntil = performance.now() + 650;
            } else {
              // Mouse: cegah Radix re-open saat DismissableLayer menutup.
              e.preventDefault();
            }
          } else if (e.nativeEvent !== guardRef.current.dismissEvent) {
            // Tap baru setelah tertutup — reset guard agar langsung bisa dibuka lagi.
            guardRef.current.dismissEvent = null;
            guardRef.current.suppressClickUntil = 0;
          }
        }}
        onClick={(e) => {
          if (
            guardRef &&
            performance.now() < guardRef.current.suppressClickUntil
          ) {
            guardRef.current.suppressClickUntil = 0;
            guardRef.current.dismissEvent = null;
            e.preventDefault();
            e.stopPropagation();
            return;
          }
          onClick?.(e);
        }}
        onKeyDown={(e) => {
          if (guardRef) {
            guardRef.current.suppressClickUntil = 0;
            guardRef.current.dismissEvent = null;
          }
          onKeyDown?.(e);
        }}
        className={cn(
          "flex h-10 w-full items-center justify-between gap-2.5 rounded-[12px] border-[2.5px] border-[var(--bd)] bg-[var(--paper)] px-3 py-2 text-[0.84rem] font-bold text-[var(--ink)] cursor-pointer outline-none transition-[background-color,box-shadow] duration-150 hover:bg-[var(--surface)] focus-visible:bg-[var(--surface)] focus-visible:shadow-[3px_3px_0_var(--red)] data-[state=open]:bg-[var(--surface)] data-[state=open]:shadow-[3px_3px_0_var(--sh)] disabled:cursor-not-allowed disabled:opacity-55 [&>span]:line-clamp-1 [&[data-state=open]_svg]:rotate-180",
          className,
        )}
        {...props}
      >
        {children}
        <SelectPrimitive.Icon asChild>
          <ChevronDown
            className="h-4 w-4 shrink-0 transition-transform duration-180"
            strokeWidth={2.5}
          />
        </SelectPrimitive.Icon>
      </SelectPrimitive.Trigger>
    );
  },
);
SelectTrigger.displayName = SelectPrimitive.Trigger.displayName;

const SelectContent = React.forwardRef<
  React.ComponentRef<typeof SelectPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof SelectPrimitive.Content>
>(
  (
    {
      className,
      children,
      position = "popper",
      sideOffset = 6,
      onPointerDownOutside,
      ...props
    },
    ref,
  ) => {
    const guardRef = React.useContext(SelectCloseGuardContext);

    return (
      <SelectPrimitive.Portal>
        <SelectPrimitive.Content
          ref={ref}
          position={position}
          sideOffset={sideOffset}
          data-osis-dd-portal="open"
          onPointerDownOutside={(e) => {
            onPointerDownOutside?.(e);
            if (e.defaultPrevented || !guardRef) return;
            const orig = e.detail?.originalEvent;
            if (!orig || orig.pointerType === "mouse") return;
            const trig = guardRef.current.triggerEl;
            if (!trig) return;
            const targetInTrig =
              orig.target instanceof Node && trig.contains(orig.target);
            const rect = trig.getBoundingClientRect();
            const pad = 8;
            const hitTrigRect =
              orig.clientX >= rect.left - pad &&
              orig.clientX <= rect.right + pad &&
              orig.clientY >= rect.top - pad &&
              orig.clientY <= rect.bottom + pad;
            if (targetInTrig || hitTrigRect) {
              guardRef.current.dismissEvent = orig;
              guardRef.current.suppressClickUntil = performance.now() + 650;
            }
          }}
          className={cn(
            "osis-radix-pop relative z-[260] max-h-[264px] min-w-[8rem] overflow-hidden rounded-[14px] border-[2.5px] border-[var(--bd)] bg-[var(--surface)] text-[var(--ink)] shadow-[5px_5px_0_var(--sh)]",
            className,
          )}
          {...props}
        >
          <SelectPrimitive.Viewport
            className={cn(
              "p-1.5 flex flex-col gap-0.5",
              position === "popper" &&
                "w-full min-w-[var(--radix-select-trigger-width)]",
            )}
          >
            {children}
          </SelectPrimitive.Viewport>
        </SelectPrimitive.Content>
      </SelectPrimitive.Portal>
    );
  },
);
SelectContent.displayName = SelectPrimitive.Content.displayName;

const SelectItem = React.forwardRef<
  React.ComponentRef<typeof SelectPrimitive.Item>,
  React.ComponentPropsWithoutRef<typeof SelectPrimitive.Item>
>(({ className, children, ...props }, ref) => (
  <SelectPrimitive.Item
    ref={ref}
    className={cn(
      "relative flex w-full cursor-pointer select-none items-center justify-between gap-2 rounded-[9px] px-2.5 py-2 pr-8 text-[0.83rem] font-semibold text-[var(--ink)] outline-none transition-colors focus:bg-[var(--paper-2)] data-[state=checked]:bg-[var(--yellow)] data-[state=checked]:font-extrabold data-[state=checked]:text-[var(--on-yellow)] data-[disabled]:pointer-events-none data-[disabled]:opacity-45",
      className,
    )}
    {...props}
  >
    <SelectPrimitive.ItemText>{children}</SelectPrimitive.ItemText>
    <span className="absolute right-2.5 flex h-4 w-4 items-center justify-center">
      <SelectPrimitive.ItemIndicator>
        <Check className="h-3.5 w-3.5" strokeWidth={3} />
      </SelectPrimitive.ItemIndicator>
    </span>
  </SelectPrimitive.Item>
));
SelectItem.displayName = SelectPrimitive.Item.displayName;

export {
  Select,
  SelectGroup,
  SelectValue,
  SelectTrigger,
  SelectContent,
  SelectItem,
};
