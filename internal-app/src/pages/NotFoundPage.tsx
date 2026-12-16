import * as React from "react";
import { Link, useLocation } from "react-router-dom";
import { LayoutDashboard } from "lucide-react";
import { Button } from "@/components/ui/button";
import { preloadRoute } from "@/lib/route-preload";

interface NotFoundPageProps {
  embedded?: boolean;
}

export function NotFoundPage(_props: NotFoundPageProps) {
  const location = useLocation();
  const wrongPath = `${location.pathname}${location.search || ""}`;

  React.useEffect(() => {
    const prev = document.title;
    document.title = "404 NOT FOUND — OSIS TARPAN ONE";
    return () => {
      document.title = prev;
    };
  }, []);

  return (
    <div className="flex min-h-[72vh] flex-col items-center justify-center px-4 py-14 text-center">
      <h1
        aria-label="404"
        className="m-0 flex items-baseline justify-center select-none font-black leading-none tracking-[-0.04em] text-[clamp(7.5rem,22vw,13rem)]"
      >
        <span className="text-[var(--ink)]">4</span>
        <span className="text-[var(--red)]">0</span>
        <span className="text-[var(--ink)]">4</span>
      </h1>

      <div
        aria-hidden="true"
        className="mt-3 h-2 w-24 rounded-full border-2 border-[var(--bd)] bg-[var(--yellow)] shadow-[2px_2px_0_var(--sh)]"
      />

      <h2 className="mt-5 text-xl sm:text-3xl font-black uppercase tracking-[0.24em] text-[var(--ink)]">
        NOT FOUND
      </h2>

      <p className="mt-3 max-w-md text-sm sm:text-base font-semibold leading-relaxed text-[var(--gray)]">
        Halaman{" "}
        <code className="rounded-md bg-[var(--paper-2)] px-2 py-0.5 font-mono text-xs sm:text-sm font-extrabold text-[var(--red)]">
          {wrongPath}
        </code>{" "}
        tidak ditemukan atau alamat URL-nya salah.
      </p>

      <Button
        asChild
        size="lg"
        className="mt-8 h-12 px-8 text-sm sm:text-base font-black"
      >
        <Link to="/" onMouseEnter={() => preloadRoute("/")}>
          <LayoutDashboard className="h-5 w-5" />
          <span>Balik ke Dashboard</span>
        </Link>
      </Button>
    </div>
  );
}
