import * as React from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { modeAkses, userKeyOf } from "@/lib/aktivitas";
import { getDeviceId, supabase } from "@/lib/supabase";
import { fmtWaktuRelatif } from "@/lib/utils";

export interface VisitorRow {
  device_id: string;
  jumlah: number;
  name?: string | null;
  user_key?: string | null;
  label?: string | null;
  tipe?: string | null;
  user_agent?: string | null;
  resolusi?: string | null;
  masuk?: string | null;
  last_seen?: string | null;
  halaman?: string | null;
  mode?: string | null;
}

export interface AktivitasLogRow {
  id?: number;
  nama?: string | null;
  aksi?: string | null;
  halaman?: string | null;
  detail?: string | null;
  mode?: string | null;
  created_at?: string | null;
}

function wibDateKey(date: Date | string | null | undefined): string {
  if (!date) return "";
  try {
    const d = typeof date === "string" ? new Date(date) : date;
    if (Number.isNaN(d.getTime())) return "";
    return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(d);
  } catch {
    return "";
  }
}

function isOnlineRow(r: VisitorRow): boolean {
  if (!r.last_seen) return false;
  const diff = Date.now() - new Date(r.last_seen).getTime();
  return diff >= 0 && diff < 3 * 60 * 1000;
}

function detectDeviceInfo(): { label: string; tipe: string; ua: string; resolusi: string } {
  const ua = navigator.userAgent || "";
  let label = "Perangkat";
  let tipe = "desktop";
  if (/iPhone/i.test(ua)) {
    label = "iPhone";
    tipe = "mobile";
  } else if (/iPad/i.test(ua)) {
    label = "iPad";
    tipe = "tablet";
  } else if (/Android/i.test(ua)) {
    tipe = /Mobile/i.test(ua) ? "mobile" : "tablet";
    const m = ua.match(/Android[\s\d.]*;\s*([^;)]+?)\s*(?:Build\/|\))/i);
    if (m && m[1].trim() && m[1].trim().toLowerCase() !== "k") {
      label = m[1].trim().slice(0, 32);
    } else {
      label = "Android";
    }
  } else if (/Windows/i.test(ua)) {
    label = /Edg\//i.test(ua) ? "Windows · Edge" : /Firefox/i.test(ua) ? "Windows · Firefox" : "Windows · Chrome";
  } else if (/Mac OS/i.test(ua)) {
    label = "macOS";
  } else if (/Linux/i.test(ua)) {
    label = "Linux";
  }
  const resolusi = `${window.screen?.width || 0}x${window.screen?.height || 0}`;
  return { label, tipe, ua: ua.slice(0, 220), resolusi };
}

export async function fetchVisitors(): Promise<VisitorRow[]> {
  const { data, error } = await supabase
    .from("visitor")
    .select("device_id, jumlah, name, user_key, label, tipe, user_agent, resolusi, masuk, last_seen, halaman, mode");
  if (!error) return (data || []) as VisitorRow[];
  const fb = await supabase
    .from("visitor")
    .select("device_id, jumlah, name, label, tipe, user_agent, resolusi, masuk, last_seen");
  if (fb.error) throw fb.error;
  return (fb.data || []) as VisitorRow[];
}

export function useVisitorTracker() {
  const { user } = useAuth();
  const recordedRef = React.useRef("");

  React.useEffect(() => {
    const sig = user ? `${user.mode}:${user.id}:${user.nama}` : "anon";
    if (recordedRef.current === sig) return;
    recordedRef.current = sig;

    const info = detectDeviceInfo();
    const nama = user ? user.nama || user.username || "" : "";
    const uKey = userKeyOf(user);
    void supabase
      .rpc("tambah_visitor_unik", {
        p_key: getDeviceId(),
        p_label: info.label,
        p_tipe: info.tipe,
        p_ua: info.ua,
        p_resolusi: info.resolusi,
        p_name: nama,
        p_user_key: uKey,
        p_mode: modeAkses(),
      })
      .then(
        () => {},
        () => {},
      );
  }, [user]);

  const query = useQuery<VisitorRow[]>({
    queryKey: ["visitor"],
    queryFn: fetchVisitors,
    staleTime: 60_000,
  });

  const rows = query.data || [];
  const todayKey = wibDateKey(new Date());
  const todayCount = React.useMemo(
    () => rows.filter((r) => wibDateKey(r.last_seen) === todayKey).length,
    [rows, todayKey],
  );

  return { rows, todayCount, refetch: query.refetch, isLoading: query.isLoading };
}

interface VisitorPopupProps {
  open: boolean;
  onClose: () => void;
  rows: VisitorRow[];
}

export function VisitorPopup({ open, onClose, rows }: VisitorPopupProps) {
  const queryClient = useQueryClient();
  const [vtab, setVtab] = React.useState<"hari" | "total" | "aktivitas">("hari");
  const [vmode, setVmode] = React.useState<"semua" | "app" | "browser">("semua");

  const aktivitasQuery = useQuery<AktivitasLogRow[]>({
    queryKey: ["visitor_aktivitas"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("aktivitas_list", {
        p_limit: 30,
        p_offset: 0,
      });
      if (error) throw error;
      return (Array.isArray(data) ? data : []) as AktivitasLogRow[];
    },
    enabled: open && vtab === "aktivitas",
    staleTime: 30_000,
  });

  // Realtime subscribe hanya selama popup terbuka
  React.useEffect(() => {
    if (!open) return;
    const ch = supabase
      .channel("visitor-live")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "visitor" },
        () => {
          void queryClient.invalidateQueries({ queryKey: ["visitor"] });
        },
      )
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "aktivitas" },
        () => {
          void queryClient.invalidateQueries({ queryKey: ["visitor_aktivitas"] });
        },
      )
      .subscribe();

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      void supabase.removeChannel(ch);
    };
  }, [open, onClose, queryClient]);

  const todayKey = wibDateKey(new Date());
  const stats = React.useMemo(() => {
    let total = 0;
    const rowsHari: VisitorRow[] = [];
    let online = 0;
    let app = 0;
    let browser = 0;
    for (const r of rows) {
      total += Number(r.jumlah) || 0;
      const isToday = wibDateKey(r.last_seen) === todayKey;
      if (isToday) {
        rowsHari.push(r);
        if (r.mode === "app") app += 1;
        else browser += 1;
      }
      if (isOnlineRow(r)) online += 1;
    }
    return { total, rowsHari, unik: rows.length, online, app, browser };
  }, [rows, todayKey]);

  const filteredVisitors = React.useMemo(() => {
    const base = vtab === "hari" ? stats.rowsHari : rows;
    const byMode = base.filter((r) => {
      if (vmode === "semua") return true;
      return vmode === "app" ? r.mode === "app" : r.mode !== "app";
    });
    return [...byMode].sort((a, b) => {
      if (vtab === "total") return (Number(b.jumlah) || 0) - (Number(a.jumlah) || 0);
      return (
        new Date(b.last_seen || 0).getTime() - new Date(a.last_seen || 0).getTime()
      );
    });
  }, [rows, stats.rowsHari, vtab, vmode]);

  if (!open) return null;

  return (
    <div
      className="visitor-overlay open"
      id="visitorOverlay"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="visitor-popup">
        <div className="visitor-pop-head">
          <h3>
            <i className="fa-solid fa-chart-line" /> Pengunjung Web
          </h3>
          <button
            className="struktur-close"
            id="tutupVisitor"
            type="button"
            onClick={onClose}
            aria-label="Tutup"
          >
            &times;
          </button>
        </div>

        <div className="visitor-stats">
          <div className="vstat-card">
            <b id="vstatTotal">{stats.total.toLocaleString("id-ID")}</b>
            <span>Total Kunjungan</span>
          </div>
          <div className="vstat-card">
            <b id="vstatHari">{stats.rowsHari.length.toLocaleString("id-ID")}</b>
            <span>Hari Ini</span>
          </div>
          <div className="vstat-card">
            <b id="vstatUnik">{stats.unik.toLocaleString("id-ID")}</b>
            <span>Perangkat Unik</span>
          </div>
          <div className="vstat-card online">
            <b id="vstatOnline">{stats.online.toLocaleString("id-ID")}</b>
            <span>Online</span>
          </div>
          <div className="vstat-card app">
            <b id="vstatApp">{stats.app.toLocaleString("id-ID")}</b>
            <span>Pakai App</span>
          </div>
          <div className="vstat-card browser">
            <b id="vstatBrowser">{stats.browser.toLocaleString("id-ID")}</b>
            <span>Browser</span>
          </div>
        </div>

        <div className="vmode-filter-wrap">
          {(["semua", "app", "browser"] as const).map((m) => (
            <button
              key={m}
              type="button"
              className={`vmode-filter${vmode === m ? " active" : ""}`}
              data-vmode={m}
              onClick={() => setVmode(m)}
            >
              {m === "semua" ? "Semua" : m === "app" ? "App" : "Browser"}{" "}
              <span>
                (
                {m === "semua"
                  ? stats.rowsHari.length
                  : m === "app"
                    ? stats.app
                    : stats.browser}
                )
              </span>
            </button>
          ))}
        </div>

        <div className="visitor-list-head">
          <h4>
            {vtab === "hari"
              ? "Aktif Hari Ini"
              : vtab === "total"
                ? "Kunjungan Terbanyak"
                : "Aktivitas Terbaru"}
          </h4>
          <div className="vtab-wrap">
            {(
              [
                ["hari", "Hari Ini"],
                ["total", "Terbanyak"],
                ["aktivitas", "Aktivitas"],
              ] as const
            ).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                className={`vtab${vtab === k ? " active" : ""}`}
                data-vtab={k}
                onClick={() => setVtab(k)}
              >
                {lbl}
              </button>
            ))}
          </div>
        </div>

        <div className="visitor-list" id="visitorList">
          {vtab === "aktivitas" ? (
            aktivitasQuery.isLoading ? (
              <div className="loading-block">
                <div className="spinner" /> Memuat aktivitas...
              </div>
            ) : (aktivitasQuery.data || []).length === 0 ? (
              <div className="pesan-empty">Belum ada aktivitas tercatat.</div>
            ) : (
              (aktivitasQuery.data || []).map((a, i) => (
                <div className="aitem" key={a.id || i}>
                  <div className="vitem-main">
                    <b>{a.nama || "Pengunjung"}</b>
                    <span>
                      {a.aksi || "aksi"} · {a.halaman || "-"}
                      {a.detail ? ` — ${a.detail}` : ""}
                    </span>
                  </div>
                  <small>{fmtWaktuRelatif(a.created_at)}</small>
                </div>
              ))
            )
          ) : filteredVisitors.length === 0 ? (
            <div className="pesan-empty">Belum ada pengunjung di filter ini.</div>
          ) : (
            filteredVisitors.slice(0, 60).map((r) => {
              const on = isOnlineRow(r);
              return (
                <div className="vitem" key={r.device_id}>
                  <div className="vitem-main">
                    <b>
                      {on && (
                        <span
                          className="v-online-dot"
                          title="Sedang online"
                          style={{
                            display: "inline-block",
                            width: 8,
                            height: 8,
                            borderRadius: "50%",
                            background: "var(--green)",
                            marginRight: 6,
                          }}
                        />
                      )}
                      {r.name || r.label || "Pengunjung"}
                    </b>
                    <span>
                      {r.halaman ? `di ${r.halaman} · ` : ""}
                      {r.mode === "app" ? "App" : "Browser"} · {fmtWaktuRelatif(r.last_seen)}
                    </span>
                  </div>
                  <span className="vitem-count">{r.jumlah || 1}x</span>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
