import * as React from "react";
import { CalendarCheck, Clock, Layers, Network, Users } from "lucide-react";
import type { AgendaRingkas } from "@/api/agenda";
import type { SekbidRow } from "@/api/kalender";
import { cn } from "@/lib/utils";
import { getSekbidIcon } from "./agenda-helpers";

export interface AgendaSekbidRailProps {
  sekbidList: SekbidRow[];
  filterSekbid: number | null;
  onSelectSekbid: (sid: number | null) => void;
  onAfterSelect?: () => void;
}

export function AgendaSekbidRail({
  sekbidList,
  filterSekbid,
  onSelectSekbid,
  onAfterSelect,
}: AgendaSekbidRailProps) {
  const railRef = React.useRef<HTMLDivElement>(null);

  // Di mobile (carousel horizontal), geser pelan agar pil sekbid aktif terlihat
  React.useEffect(() => {
    const rail = railRef.current;
    if (!rail || rail.scrollWidth <= rail.clientWidth + 2) return;
    const activeBtn = rail.querySelector<HTMLElement>(".sekbid-rail-btn.active");
    if (!activeBtn) return;
    const targetLeft =
      activeBtn.offsetLeft - (rail.clientWidth - activeBtn.offsetWidth) / 2;
    rail.scrollTo({ left: Math.max(0, targetLeft), behavior: "smooth" });
  }, [filterSekbid, sekbidList.length]);

  return (
    <div className="sekbid-panel">
      <div className="sekbid-panel-head">
        <span className="inline-flex items-center gap-1.5">
          <Network className="h-3.5 w-3.5 text-[var(--red)]" strokeWidth={2.5} />
          <span>Pilih Sekbid</span>
        </span>
        <span className="sekbid-total-pill">{sekbidList.length || 0}</span>
      </div>

      <div ref={railRef} className="sekbid-rail">
        <button
          type="button"
          onClick={() => {
            onSelectSekbid(null);
            onAfterSelect?.();
          }}
          className={cn("sekbid-rail-btn", filterSekbid === null && "active")}
        >
          <span className="sekbid-rail-ico">
            <Layers className="h-3.5 w-3.5" strokeWidth={2.5} />
          </span>
          <span className="sekbid-rail-txt">
            <b>Semua Sekbid</b>
            <small>Gabungan semua divisi</small>
          </span>
          <span className="sekbid-rail-dot" aria-hidden="true" />
        </button>

        {sekbidList.map((s) => {
          const Icon = getSekbidIcon(s.nama);
          const active = filterSekbid === s.id;
          return (
            <button
              key={s.id}
              type="button"
              title={s.nama}
              onClick={() => {
                onSelectSekbid(active ? null : s.id);
                onAfterSelect?.();
              }}
              className={cn("sekbid-rail-btn", active && "active")}
            >
              <span className="sekbid-rail-ico">
                <Icon className="h-3.5 w-3.5" strokeWidth={2.4} />
              </span>
              <span className="sekbid-rail-txt">
                <b>{s.nama}</b>
                <small>{s.kategori || "Sekbid"}</small>
              </span>
              <span className="sekbid-rail-dot" aria-hidden="true" />
            </button>
          );
        })}
      </div>
    </div>
  );
}

export interface AgendaSidebarSummaryProps {
  ringkas: AgendaRingkas | null;
  filterSekbid: number | null;
  filterNama: string;
  blnLbl: string;
  sekbidList: SekbidRow[];
  onSelectSekbid: (sid: number | null) => void;
  onSwitchToMain: () => void;
}

export function AgendaSidebarSummary({
  ringkas,
  filterSekbid,
  filterNama,
  blnLbl,
  sekbidList,
  onSelectSekbid,
  onSwitchToMain,
}: AgendaSidebarSummaryProps) {
  const fmtStat = (v: number | undefined) =>
    ringkas ? (Number(v) || 0).toLocaleString("id-ID") : "…";

  return (
    <aside className="osis-side">
      {/* 4 Stat Card dari RPC sekbid_agenda_ringkas */}
      <div className="agenda-stat-grid">
        <div className="agenda-stat-card">
          <div className="agenda-stat-head">
            <span className="agenda-stat-ico blue">
              <CalendarCheck className="h-4 w-4" strokeWidth={2.4} />
            </span>
            <span className="lbl">Total Agenda</span>
          </div>
          <b>{fmtStat(ringkas?.total)}</b>
          <small>
            {filterSekbid || filterNama
              ? "sesuai filter aktif"
              : "semua catatan agenda"}
          </small>
        </div>

        <div className="agenda-stat-card">
          <div className="agenda-stat-head">
            <span className="agenda-stat-ico yellow">
              <Clock className="h-4 w-4" strokeWidth={2.4} />
            </span>
            <span className="lbl">Bulan Ini</span>
          </div>
          <b>{fmtStat(ringkas?.bulan_ini)}</b>
          <small>{blnLbl}</small>
        </div>

        <div className="agenda-stat-card">
          <div className="agenda-stat-head">
            <span className="agenda-stat-ico red">
              <Layers className="h-4 w-4" strokeWidth={2.4} />
            </span>
            <span className="lbl">Sekbid Terlibat</span>
          </div>
          <b>{fmtStat(ringkas?.n_sekbid)}</b>
          <small>divisi aktif</small>
        </div>

        <div className="agenda-stat-card">
          <div className="agenda-stat-head">
            <span className="agenda-stat-ico green">
              <Users className="h-4 w-4" strokeWidth={2.4} />
            </span>
            <span className="lbl">Pengunggah</span>
          </div>
          <b>{fmtStat(ringkas?.n_orang)}</b>
          <small>pengurus tercatat</small>
        </div>
      </div>

      {/* Panel Pilih Sekbid (Desktop di sidebar kanan; Mobile dipindah ke tab Timeline) */}
      <div className="hidden min-[960px]:block">
        <AgendaSekbidRail
          sekbidList={sekbidList}
          filterSekbid={filterSekbid}
          onSelectSekbid={onSelectSekbid}
          onAfterSelect={onSwitchToMain}
        />
      </div>
    </aside>
  );
}
