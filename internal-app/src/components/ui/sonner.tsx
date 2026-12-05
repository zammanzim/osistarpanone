import { Toaster as Sonner, type ToasterProps } from "sonner";

export function Toaster(props: ToasterProps) {
  return (
    <Sonner
      position="bottom-center"
      toastOptions={{
        unstyled: false,
        classNames: {
          toast:
            "!rounded-[16px] !border-[2.5px] !border-[var(--bd)] !bg-[var(--surface)] !text-[var(--ink)] !shadow-[4px_4px_0_var(--sh)] !font-bold !font-sans",
          title: "!font-extrabold !text-sm",
          description: "!text-xs !text-[var(--gray)] !font-semibold",
          error: "!bg-[var(--red)] !text-white !border-[var(--bd)]",
          success: "!bg-[var(--green-bg)] !text-[var(--green)] !border-[var(--green)]",
        },
      }}
      {...props}
    />
  );
}
