import { cn } from "@/lib/utils";

/**
 * Primitif blok shimmer Neo-Brutalism (.osis-skel di index.css).
 */
export function Skel({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn("osis-skel rounded-[10px]", className)}
    />
  );
}

/**
 * Skeleton penuh halaman saat React.lazy chunk sedang dimuat di dalam <AppShell />.
 * Sidebar & Header tetap diam (0 kedip), area konten tampil kerangka Neo-Brutalism.
 */
export function PageRouteSkeleton() {
  return (
    <div className="space-y-5" role="status" aria-label="Memuat halaman">
      {/* Hero Banner Skeleton */}
      <div className="overflow-hidden rounded-[22px] border-[3px] border-[var(--bd)] bg-[var(--surface)] shadow-[5px_5px_0_var(--sh)]">
        <div className="osis-stripe" aria-hidden="true" />
        <div className="flex items-center gap-4 px-4 py-4 sm:px-6 sm:py-5">
          <Skel className="h-14 w-14 sm:h-[60px] sm:w-[60px] shrink-0 rounded-[15px] border-2 border-[var(--line)]" />
          <div className="flex-1 space-y-2 min-w-0">
            <Skel className="h-3 w-24 rounded-full" />
            <Skel className="h-6 w-52 max-w-[75%]" />
            <Skel className="h-3.5 w-80 max-w-[92%]" />
            <div className="flex gap-2 pt-1">
              <Skel className="h-5 w-20 rounded-full" />
              <Skel className="h-5 w-24 rounded-full" />
            </div>
          </div>
        </div>
      </div>

      {/* 4 KPI Strip Skeleton */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            className="rounded-[18px] border-[2.5px] border-[var(--bd)] bg-[var(--surface)] p-4 shadow-[3.5px_3.5px_0_var(--sh)] space-y-3"
          >
            <div className="flex items-center justify-between">
              <Skel className="h-3 w-20 rounded-full" />
              <Skel className="h-7 w-7 rounded-[9px]" />
            </div>
            <Skel className="h-7 w-24" />
            <Skel className="h-3 w-28" />
          </div>
        ))}
      </div>

      {/* Main Content Skeleton */}
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="lg:col-span-8 rounded-[20px] border-[3px] border-[var(--bd)] bg-[var(--surface)] p-4 sm:p-5 shadow-[4px_4px_0_var(--sh)] space-y-3">
          <div className="flex items-center gap-2.5 border-b-2 border-[var(--line)] pb-3">
            <Skel className="h-7 w-7 rounded-[9px]" />
            <Skel className="h-4 w-40" />
          </div>
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="flex items-center gap-3 rounded-[14px] border-2 border-[var(--line)] bg-[var(--paper)] p-3"
            >
              <Skel className="h-10 w-10 shrink-0 rounded-[11px]" />
              <div className="flex-1 space-y-2">
                <Skel className="h-4 w-48 max-w-[70%]" />
                <Skel className="h-3 w-32 max-w-[50%]" />
              </div>
              <Skel className="h-6 w-20 rounded-full shrink-0" />
            </div>
          ))}
        </div>

        <div className="lg:col-span-4 rounded-[20px] border-[3px] border-[var(--bd)] bg-[var(--surface)] p-4 sm:p-5 shadow-[4px_4px_0_var(--sh)] space-y-3">
          <div className="flex items-center gap-2.5 border-b-2 border-[var(--line)] pb-3">
            <Skel className="h-7 w-7 rounded-[9px]" />
            <Skel className="h-4 w-32" />
          </div>
          {[0, 1, 2].map((i) => (
            <Skel key={i} className="h-12 w-full rounded-[12px]" />
          ))}
        </div>
      </div>
    </div>
  );
}

/**
 * Skeleton awal saat verifikasi sesi auth (RequireAuth).
 */
export function ShellBootSkeleton() {
  return (
    <div className="flex min-h-screen bg-[var(--paper)]">
      {/* Desktop Sidebar Skeleton */}
      <aside className="hidden lg:flex w-[280px] shrink-0 flex-col border-r-[3px] border-[var(--bd)] bg-[var(--surface)]">
        <div className="flex h-[76.4px] items-center gap-2.5 border-b-[2.5px] border-[var(--bd)] px-3.5">
          <Skel className="h-10 w-10 rounded-[12px]" />
          <div className="flex-1 space-y-1.5">
            <Skel className="h-4 w-32" />
            <Skel className="h-3 w-20 rounded-full" />
          </div>
        </div>
        <div className="p-3 space-y-2.5">
          <Skel className="h-9 w-full rounded-[11px]" />
          {[0, 1, 2, 3, 4, 5, 6].map((i) => (
            <Skel key={i} className="h-10 w-full rounded-[12px]" />
          ))}
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-16 lg:h-[76.4px] items-center justify-between border-b-[3px] border-[var(--bd)] bg-[var(--surface)] px-4 sm:px-5">
          <div className="flex items-center gap-3">
            <Skel className="h-6 w-6 rounded-[8px]" />
            <Skel className="h-6 w-36" />
          </div>
          <div className="flex items-center gap-2">
            <Skel className="hidden md:block h-9 w-20 rounded-full" />
            <Skel className="hidden md:block h-9 w-24 rounded-[12px]" />
            <Skel className="h-9 w-28 rounded-[12px]" />
            <Skel className="h-9 w-9 rounded-[12px]" />
          </div>
        </header>
        <main className="mx-auto w-full max-w-[1280px] flex-1 px-3.5 pt-4 sm:px-5 sm:pt-5">
          <PageRouteSkeleton />
        </main>
      </div>
    </div>
  );
}

/**
 * Skeleton daftar baris (Anggota, Keuangan, Uang Kas, Tabungan, Absensi, Program, Dashboard).
 */
export function ListRowsSkeleton({
  rows = 5,
  compact = false,
  className,
}: {
  rows?: number;
  compact?: boolean;
  className?: string;
}) {
  return (
    <div
      className={cn("space-y-2.5", className)}
      role="status"
      aria-label="Memuat daftar data"
    >
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          className={cn(
            "flex items-center gap-3 rounded-[15px] border-2 border-[var(--line)] bg-[var(--paper)]",
            compact ? "p-2.5" : "p-3.5",
          )}
        >
          <Skel
            className={cn(
              "shrink-0 rounded-[11px]",
              compact ? "h-8 w-8" : "h-10 w-10",
            )}
          />
          <div className="flex-1 min-w-0 space-y-2">
            <Skel className={cn("h-4", i % 2 === 0 ? "w-[62%]" : "w-[48%]")} />
            <Skel className={cn("h-3", i % 2 === 0 ? "w-[40%]" : "w-[55%]")} />
          </div>
          <div className="hidden sm:flex items-center gap-2 shrink-0">
            <Skel className="h-6 w-20 rounded-full" />
            {!compact && <Skel className="h-8 w-8 rounded-[10px]" />}
          </div>
        </div>
      ))}
    </div>
  );
}

/**
 * Skeleton grid kartu visual (Agenda, Poster, Anggota Grid, Informasi).
 */
export function CardGridSkeleton({
  count = 6,
  cols = 3,
  mediaAspect = "video",
  className,
}: {
  count?: number;
  cols?: 1 | 2 | 3;
  mediaAspect?: "none" | "video" | "poster";
  className?: string;
}) {
  const gridCls =
    cols === 1
      ? "grid-cols-1"
      : cols === 2
        ? "grid-cols-1 sm:grid-cols-2"
        : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3";

  return (
    <div
      className={cn("grid gap-3.5", gridCls, className)}
      role="status"
      aria-label="Memuat kartu"
    >
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="overflow-hidden rounded-[18px] border-[2.5px] border-[var(--bd)] bg-[var(--surface)] shadow-[4px_4px_0_var(--sh)]"
        >
          {mediaAspect !== "none" && (
            <Skel
              className={cn(
                "w-full rounded-none border-b-2 border-[var(--line)]",
                mediaAspect === "poster" ? "aspect-[3/4]" : "aspect-[16/10]",
              )}
            />
          )}
          <div className="p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <Skel className="h-5 w-20 rounded-full" />
              <Skel className="h-4 w-16 rounded-full" />
            </div>
            <Skel className="h-5 w-[82%]" />
            <Skel className="h-3.5 w-[94%]" />
            <Skel className="h-3.5 w-[64%]" />
            <div className="flex items-center justify-between pt-2 border-t border-dashed border-[var(--line)]">
              <Skel className="h-3.5 w-24" />
              <Skel className="h-7 w-16 rounded-[10px]" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

/**
 * Skeleton grid kalender 7 kolom (KalenderPage).
 */
export function CalendarGridSkeleton() {
  return (
    <div className="grid gap-4 lg:grid-cols-12" role="status" aria-label="Memuat kalender">
      <div className="lg:col-span-8 rounded-[20px] border-[3px] border-[var(--bd)] bg-[var(--surface)] p-4 sm:p-5 shadow-[4px_4px_0_var(--sh)] space-y-3">
        <div className="flex items-center justify-between gap-2">
          <Skel className="h-7 w-40" />
          <div className="flex gap-1.5">
            <Skel className="h-8 w-8 rounded-[10px]" />
            <Skel className="h-8 w-16 rounded-[10px]" />
            <Skel className="h-8 w-8 rounded-[10px]" />
          </div>
        </div>
        <div className="grid grid-cols-7 gap-1.5">
          {Array.from({ length: 7 }).map((_, i) => (
            <Skel key={`h-${i}`} className="h-6 rounded-[8px]" />
          ))}
          {Array.from({ length: 35 }).map((_, i) => (
            <Skel key={`c-${i}`} className="h-14 sm:h-20 rounded-[12px]" />
          ))}
        </div>
      </div>

      <div className="lg:col-span-4 rounded-[20px] border-[3px] border-[var(--bd)] bg-[var(--surface)] p-4 sm:p-5 shadow-[4px_4px_0_var(--sh)] space-y-3">
        <div className="flex items-center gap-2 border-b-2 border-[var(--line)] pb-3">
          <Skel className="h-7 w-7 rounded-[9px]" />
          <Skel className="h-4 w-36" />
        </div>
        <ListRowsSkeleton rows={3} compact />
      </div>
    </div>
  );
}

/**
 * Skeleton kartu baca detail broadcast Informasi.
 */
export function BroadcastDetailSkeleton() {
  return (
    <div
      className="mx-auto max-w-2xl overflow-hidden rounded-[22px] border-[3px] border-[var(--bd)] bg-[var(--surface)] shadow-[6px_6px_0_var(--sh)]"
      role="status"
      aria-label="Memuat detail informasi"
    >
      <div className="osis-stripe" aria-hidden="true" />
      <div className="p-6 space-y-4">
        <div className="flex items-center gap-3">
          <Skel className="h-12 w-12 rounded-[14px]" />
          <div className="flex-1 space-y-2">
            <Skel className="h-3 w-28 rounded-full" />
            <Skel className="h-6 w-64 max-w-[85%]" />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          <Skel className="h-14 rounded-[12px]" />
          <Skel className="h-14 rounded-[12px]" />
        </div>
        <div className="space-y-2 pt-2">
          <Skel className="h-4 w-full" />
          <Skel className="h-4 w-[92%]" />
          <Skel className="h-4 w-[80%]" />
          <Skel className="h-4 w-[65%]" />
        </div>
      </div>
    </div>
  );
}
