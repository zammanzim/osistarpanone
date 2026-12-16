import * as React from "react";

/**
 * Kerangka Bento Skeleton Neo-Brutalism saat chunk halaman lazy sedang dimuat
 * di dalam <PublicShell /> (header & bottom nav tetap anteng tanpa kedip).
 */
export function PublicPageSkeleton() {
  return (
    <div
      className="wrap pub-skel-wrap"
      role="status"
      aria-live="polite"
      aria-label="Memuat halaman"
    >
      {/* Hero Banner Skeleton */}
      <div className="pub-skel-hero">
        <div className="pub-skel-stripe" aria-hidden="true" />
        <div className="pub-skel-hero-body">
          <div className="pub-skel pub-skel-icon" aria-hidden="true" />
          <div className="pub-skel-hero-lines">
            <div className="pub-skel pub-skel-pill-sm" aria-hidden="true" />
            <div className="pub-skel pub-skel-title" aria-hidden="true" />
            <div className="pub-skel pub-skel-sub" aria-hidden="true" />
          </div>
        </div>
      </div>

      {/* Filter / Chips Strip Skeleton */}
      <div className="pub-skel-chips" aria-hidden="true">
        <div className="pub-skel pub-skel-chip" style={{ width: 86 }} />
        <div className="pub-skel pub-skel-chip" style={{ width: 108 }} />
        <div className="pub-skel pub-skel-chip" style={{ width: 92 }} />
        <div className="pub-skel pub-skel-chip" style={{ width: 78 }} />
      </div>

      {/* Bento Content Cards Skeleton */}
      <div className="pub-skel-grid" aria-hidden="true">
        {[0, 1, 2].map((idx) => (
          <div key={idx} className="pub-skel-card">
            <div className="pub-skel pub-skel-cover" />
            <div className="pub-skel-card-body">
              <div className="pub-skel pub-skel-tag" />
              <div className="pub-skel pub-skel-line-lg" />
              <div className="pub-skel pub-skel-line-md" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Kerangka halaman standalone (/login, /changelog, /polling, /pengaturan)
 * saat lazy chunk dimuat.
 */
export function StandalonePageSkeleton() {
  return (
    <div className="pub-skel-standalone" role="status" aria-label="Memuat halaman">
      <div className="pub-skel-topnav" aria-hidden="true">
        <div className="pub-skel-topnav-left">
          <div className="pub-skel" style={{ width: 38, height: 38, borderRadius: 11 }} />
          <div className="pub-skel" style={{ width: 132, height: 18, borderRadius: 8 }} />
        </div>
        <div className="pub-skel-topnav-right">
          <div className="pub-skel" style={{ width: 78, height: 34, borderRadius: 999 }} />
          <div className="pub-skel" style={{ width: 36, height: 36, borderRadius: 11 }} />
        </div>
      </div>
      <PublicPageSkeleton />
    </div>
  );
}

/**
 * Kartu Brand Neo-Brutalism untuk transisi / redirect penuh (mis. Hasil Wawancara).
 */
export function BrandStatusCard({
  title = "OSIS TARPAN ONE",
  subtitle,
  action,
}: {
  title?: string;
  subtitle: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="pub-brand-stage" role="status" aria-live="polite">
      <div className="pub-brand-card">
        <div className="pub-skel-stripe" aria-hidden="true" />
        <div className="pub-brand-card-body">
          <div className="pub-brand-logo">
            <img src="/logo.png" alt="Logo OSIS TARPAN ONE" width={46} height={46} />
          </div>
          <p className="pub-brand-title">{title}</p>
          <div className="pub-brand-track" aria-hidden="true">
            <div className="pub-brand-bar" />
          </div>
          <p className="pub-brand-sub">{subtitle}</p>
          {action ? <div className="pub-brand-action">{action}</div> : null}
        </div>
      </div>
    </div>
  );
}
