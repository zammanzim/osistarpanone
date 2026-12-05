import * as React from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Bell,
  CalendarCheck,
  CalendarDays,
  ChevronRight,
  ClipboardCheck,
  ClipboardList,
  Coins,
  Crown,
  ExternalLink,
  FileText,
  FolderOpen,
  KeyRound,
  Megaphone,
  MessageSquare,
  Music,
  PiggyBank,
  Rocket,
  Send,
  ShieldCheck,
  Users,
  Wallet,
  Zap,
} from "lucide-react";
import { fetchDashboardBundle } from "@/api/dashboard";
import { useAuth } from "@/contexts/AuthContext";
import { APP_CONFIG } from "@/lib/config";
import { getFoto } from "@/lib/r2";
import { cn, formatRupiah, initialsName } from "@/lib/utils";
import {
  OsisGoPill,
  OsisPanel,
  OsisStatCard,
} from "@/components/osis/OsisKit";
import { ListRowsSkeleton } from "@/components/osis/OsisSkeleton";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";

function toYmd(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function fromYmd(s: string): Date {
  const [y, m, d] = String(s || "").slice(0, 10).split("-").map(Number);
  return y && m && d ? new Date(y, m - 1, d, 12, 0, 0) : new Date();
}

function shiftYmd(ymd: string, delta: number): string {
  const d = fromYmd(ymd);
  d.setDate(d.getDate() + delta);
  return toYmd(d);
}

function diffDays(target: string, from: string): number {
  return Math.round(
    (fromYmd(target).getTime() - fromYmd(from).getTime()) / 86400000,
  );
}

function fmtShortDate(iso: string | null | undefined): string {
  if (!iso) return "-";
  try {
    return new Date(iso).toLocaleDateString("id-ID", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  } catch {
    return iso;
  }
}

export function DashboardPage() {
  const {
    user,
    akses,
    angkatanAktif,
    angkatanAktifObj,
    isSuper,
    isLintasAngkatan,
    bisa,
  } = useAuth();

  const [now, setNow] = React.useState(() => new Date());
  const [rapatTab, setRapatTab] = React.useState<"agenda" | "notulensi">(
    "agenda",
  );
  const [inboxTab, setInboxTab] = React.useState<"aspirasi" | "lagu">(
    "aspirasi",
  );

  React.useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(t);
  }, []);

  const { data, isLoading } = useQuery({
    queryKey: ["dashboard", user?.id, angkatanAktif],
    queryFn: () =>
      fetchDashboardBundle({
        userId: user!.id,
        angkatanId: angkatanAktif,
      }),
    enabled: Boolean(user?.id),
  });

  const today = toYmd(now);
  const besok = shiftYmd(today, 1);
  const batas7 = shiftYmd(today, 7);

  const jakartaDate = React.useMemo(
    () =>
      now.toLocaleDateString("id-ID", {
        timeZone: "Asia/Jakarta",
        weekday: "long",
        day: "numeric",
        month: "short",
        year: "numeric",
      }),
    [now],
  );
  const jakartaTime = React.useMemo(
    () =>
      now
        .toLocaleTimeString("id-ID", {
          timeZone: "Asia/Jakarta",
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        })
        .replace(/\./g, ":"),
    [now],
  );

  const sekbidMap = React.useMemo(() => {
    const map: Record<string, string> = {};
    for (const s of data?.sekbid || []) map[String(s.id)] = s.nama;
    return map;
  }, [data?.sekbid]);

  const quickLinks = React.useMemo(() => {
    const candidates = [
      { key: "kalender", to: "/kalender", label: "Kalender", icon: CalendarCheck },
      { key: "informasi", to: "/informasi", label: "Broadcast Info", icon: Megaphone },
      { key: "absensi", to: "/absensi", label: "Absensi", icon: ClipboardCheck },
      { key: "keuangan", to: "/keuangan", label: "Keuangan", icon: Wallet },
      { key: "uang-kas", to: "/uang-kas", label: "Uang Kas", icon: Coins },
      { key: "tabungan", to: "/tabungan", label: "Tabungan", icon: PiggyBank },
      { key: "agenda", to: "/agenda", label: "Agenda Sekbid", icon: CalendarDays },
      { key: "program", to: "/program-bulanan", label: "Program Kerja", icon: Rocket },
      { key: "anggota", to: "/anggota", label: "Anggota", icon: Users },
      { key: "notulensi", to: "/notulensi", label: "Notulensi", icon: ClipboardList },
      { key: "dokumen", to: "/dokumen", label: "Dokumen", icon: FolderOpen },
      { key: "super", to: "/users", label: "Akun & Akses", icon: KeyRound },
      { key: "super", to: "/notifikasi", label: "Push Notif", icon: Send },
    ];

    const allow = (key: string) => {
      if (isSuper) return true;
      if (key === "super") return false;
      if (
        (key === "agenda" || key === "kalender" || key === "program") &&
        Boolean(akses?.sekbid_id)
      ) {
        return true;
      }
      return bisa(key);
    };

    const picked = candidates.filter((c) => allow(c.key));
    if (picked.length < 5) {
      for (const fallback of candidates) {
        if (fallback.key === "super") continue;
        if (!picked.some((p) => p.to === fallback.to)) picked.push(fallback);
        if (picked.length >= 6) break;
      }
    }
    return picked.slice(0, 8);
  }, [isSuper, akses?.sekbid_id, bisa]);

  const personal = React.useMemo(() => {
    const names = new Set<string>();
    if (user?.nama) names.add(user.nama.trim().toLowerCase());
    if (data?.anggotaSayaNama) {
      names.add(data.anggotaSayaNama.trim().toLowerCase());
    }
    const isMine = (n: string | null | undefined) =>
      Boolean(n && names.has(n.trim().toLowerCase()));

    const tabMine = (data?.tabungan || []).filter((r) => isMine(r.nama));
    const tabSaldo = tabMine.reduce((acc, r) => {
      const val = Number(r.nominal) || 0;
      return acc + (r.jenis === "keluar" ? -val : val);
    }, 0);
    const nSetor = tabMine.filter((r) => r.jenis !== "keluar").length;

    const absAll = data?.absensi || [];
    const uniqueDates = new Set(
      absAll.map((r) => String(r.tanggal || "")).filter(Boolean),
    );
    const totalHari = uniqueDates.size;
    const missMap = new Map<string, string>();
    for (const r of absAll) {
      if (isMine(r.nama) && r.tanggal && r.status && r.status !== "hadir") {
        missMap.set(r.tanggal, r.status);
      }
    }
    const misses = [...missMap.values()];
    const nIzin = misses.filter((s) => s === "izin").length;
    const nSakit = misses.filter((s) => s === "sakit").length;
    const nAlpha = misses.filter((s) => s === "alpha").length;
    const nHadir = Math.max(0, totalHari - misses.length);
    const pct = totalHari > 0 ? Math.round((nHadir / totalHari) * 100) : 100;

    return {
      tabSaldo,
      nSetor,
      totalHari,
      nHadir,
      pct,
      nIzin,
      nSakit,
      nAlpha,
    };
  }, [data, user?.nama]);

  const kalenderBanner = React.useMemo(() => {
    const sidSaya = akses?.sekbid_id || null;
    const isBph =
      isSuper ||
      isLintasAngkatan ||
      bisa("kalender") ||
      /^(ketua|wakil|sekretaris|bendahara|humas|pembina)\b/i.test(
        String(user?.jabatan || ""),
      );

    const relevant = (sbId: number | null) => {
      if (isBph || !sidSaya || !sbId) return true;
      return Number(sbId) === Number(sidSaya);
    };

    const items: Array<{
      id: string;
      to: string;
      judul: string;
      mulai: string;
      akhir: string;
      jam: string;
      sekbid: string;
      lokasi: string;
    }> = [];

    for (const k of data?.kalender || []) {
      if (k.selesai || !relevant(k.sekbid_id)) continue;
      const m = String(k.tanggal || "").slice(0, 10);
      if (!m) continue;
      const sRaw = k.tgl_selesai ? String(k.tgl_selesai).slice(0, 10) : "";
      items.push({
        id: `k-${k.id}`,
        to: `/kalender?id=${k.id}`,
        judul: k.judul,
        mulai: m,
        akhir: sRaw && sRaw >= m ? sRaw : m,
        jam: k.jam_mulai
          ? k.jam_selesai
            ? `${k.jam_mulai}–${k.jam_selesai}`
            : k.jam_mulai
          : "",
        sekbid: k.sekbid_id ? sekbidMap[String(k.sekbid_id)] || "Sekbid" : "Umum OSIS",
        lokasi: k.lokasi || "",
      });
    }

    for (const p of data?.program || []) {
      if (
        p.status === "selesai" ||
        p.status === "batal" ||
        !relevant(p.sekbid_id)
      ) {
        continue;
      }
      const m = String(p.tgl_mulai || p.tgl_selesai || "").slice(0, 10);
      if (!m) continue;
      const sRaw = p.tgl_selesai ? String(p.tgl_selesai).slice(0, 10) : "";
      items.push({
        id: `p-${p.id}`,
        to: `/kalender?tgl=${m}`,
        judul: p.nama,
        mulai: m,
        akhir: sRaw && sRaw >= m ? sRaw : m,
        jam: p.tipe === "bulanan" ? "Prog. Bulanan" : "Prog. Tahunan",
        sekbid: p.sekbid_id ? sekbidMap[String(p.sekbid_id)] || "Sekbid" : "OSIS",
        lokasi: p.lokasi || "",
      });
    }

    const hariIni = items
      .filter((it) => today >= it.mulai && today <= it.akhir)
      .slice(0, 3);
    const mendatang = items
      .filter((it) => it.mulai >= besok && it.mulai <= batas7)
      .sort((a, b) => a.mulai.localeCompare(b.mulai))
      .slice(0, 3);

    return { hariIni, mendatang };
  }, [
    data,
    akses,
    isSuper,
    isLintasAngkatan,
    bisa,
    user?.jabatan,
    sekbidMap,
    today,
    besok,
    batas7,
  ]);

  const stats = React.useMemo(() => {
    const agenda = data?.agenda || [];
    const totalAgenda = data?.agendaRingkas?.total ?? agenda.length;
    const blnIni = today.slice(0, 7);
    const agendaBulan =
      data?.agendaRingkas?.bulan_ini ??
      agenda.filter((a) => String(a.tanggal || "").slice(0, 7) === blnIni).length;

    const kas = data?.kas || [];
    const masuk =
      data?.kasRingkas?.masuk ??
      kas
        .filter((t) => t.jenis === "masuk")
        .reduce((a, t) => a + (Number(t.nominal) || 0), 0);
    const keluar =
      data?.kasRingkas?.keluar ??
      kas
        .filter((t) => t.jenis === "keluar")
        .reduce((a, t) => a + (Number(t.nominal) || 0), 0);
    const nTrans = data?.kasRingkas?.n ?? kas.length;

    const tab = data?.tabungan || [];
    const totalTab = tab.reduce((acc, r) => {
      const n = Number(r.nominal) || 0;
      return acc + (r.jenis === "keluar" ? -n : n);
    }, 0);
    const penabung = new Set(
      tab.map((r) => String(r.nama || "").trim().toLowerCase()).filter(Boolean),
    ).size;

    const anggota = data?.anggota || [];
    const thAktif = (data?.periode || [])
      .filter((p) => p.aktif)
      .map((p) => Number(p.tahun))
      .filter(Number.isFinite);
    const cocokAktif = thAktif.length
      ? anggota.filter((a) => thAktif.includes(Number(a.tahun)))
      : [];
    const nAnggota = cocokAktif.length || anggota.length;

    const prog = data?.program || [];
    const progSummary = {
      total: prog.length,
      berjalan: prog.filter((p) => p.status === "berjalan").length,
      selesai: prog.filter((p) => p.status === "selesai").length,
      rencana: prog.filter((p) => p.status === "rencana").length,
    };

    return {
      totalAgenda,
      agendaBulan,
      saldoKas: masuk - keluar,
      masuk,
      keluar,
      nTrans,
      totalTab,
      penabung,
      nAnggota,
      progSummary,
    };
  }, [data, today]);

  const sapaan = (user?.nama || user?.username || "OSIS").split(" ")[0];

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* ===== TOP BENTO 7fr : 5fr — HERO + PERSONAL YELLOW BENTO ===== */}
      <div className="grid gap-4 lg:grid-cols-12 items-stretch">
        {/* Left 7 cols: OSIS Signature Hero */}
        <section className="osis-hero-surface flex flex-col justify-between lg:col-span-7">
          <div>
            <div className="osis-stripe" aria-hidden="true" />
            <div className="flex flex-wrap items-center gap-4 px-4 py-4 sm:px-6 sm:py-5">
              <Avatar className="h-14 w-14 sm:h-[62px] sm:w-[62px] shrink-0 rounded-[16px] border-[3px] border-[var(--bd)] shadow-[3px_3px_0_var(--sh)]">
                {user?.foto && (
                  <AvatarImage src={getFoto(user.foto)} alt={user.nama} />
                )}
                <AvatarFallback className="rounded-[13px] text-lg font-black">
                  {initialsName(user?.nama)}
                </AvatarFallback>
              </Avatar>

              <div className="min-w-0 flex-1">
                <h2 className="truncate text-xl sm:text-2xl font-black tracking-[-0.025em]">
                  Halo, {sapaan}!
                </h2>
                <p className="mt-0.5 line-clamp-2 text-xs font-semibold text-[var(--gray)]">
                  {user?.bio ||
                    "Berikut ringkasan aktivitas & performa OSIS saat ini."}
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  <Badge variant="default">
                    {user?.jabatan || "Pengurus OSIS"}
                  </Badge>
                  {angkatanAktifObj?.nama && (
                    <Badge variant="secondary">{angkatanAktifObj.nama}</Badge>
                  )}
                  <span className="text-xs font-extrabold text-[var(--gray)]">
                    @{user?.username}
                  </span>
                </div>
              </div>

              {/* Boxed WIB Clock (.osis-clock) */}
              <div className="w-full sm:w-auto flex sm:flex-col items-center sm:items-end justify-between rounded-[13px] border-2 border-[var(--bd)] bg-[var(--paper-2)] px-3 py-2 shadow-[2.5px_2.5px_0_var(--sh)]">
                <span className="text-[11px] font-extrabold text-[var(--gray)]">
                  {jakartaDate}
                </span>
                <div className="tabular flex items-baseline gap-1 text-lg font-black text-[var(--red)] leading-tight">
                  <span>{jakartaTime}</span>
                  <span className="text-[10px] font-black text-[var(--ink)]">
                    WIB
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Hero Footer: Hak Kendali + Pintasan Cepat */}
          <div className="border-t-2 border-dashed border-[var(--line)] bg-[var(--paper)]/75 px-4 py-3 sm:px-6 space-y-2.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1 text-[11px] font-black uppercase tracking-wider text-[var(--ink)]">
                <ShieldCheck className="h-3.5 w-3.5 text-[var(--red)]" />
                Kendali:
              </span>
              {isSuper ? (
                <Badge variant="dark">
                  <Crown className="h-3 w-3" />
                  Super Admin · Semua Kendali
                </Badge>
              ) : akses && akses.halaman.length > 0 ? (
                akses.halaman.slice(0, 6).map((h) => (
                  <Badge key={h} variant="green">
                    {h}
                  </Badge>
                ))
              ) : (
                <span className="text-[11px] font-bold text-[var(--gray)]">
                  Mode baca (pengurus)
                </span>
              )}
              {!isSuper && akses?.sekbid_nama && (
                <span className="text-[11px] font-bold text-[var(--gray)]">
                  · {akses.sekbid_nama}
                </span>
              )}
            </div>

            <div className="flex flex-wrap gap-1.5 border-t border-dashed border-[var(--line)] pt-2.5">
              {quickLinks.map((q) => {
                const Icon = q.icon;
                return (
                  <Link
                    key={q.to}
                    to={q.to}
                    className="inline-flex items-center gap-1.5 rounded-[11px] border-2 border-[var(--bd)] bg-[var(--surface)] px-2.5 py-1.5 text-xs font-extrabold text-[var(--ink)] shadow-[2.5px_2.5px_0_var(--sh)] transition-all hover:-translate-x-0.5 hover:-translate-y-0.5 hover:bg-[var(--yellow)] hover:text-[var(--on-yellow)] hover:shadow-[3.5px_3.5px_0_var(--sh)]"
                  >
                    <Icon className="h-3.5 w-3.5 text-[var(--red)]" />
                    <span>{q.label}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        </section>

        {/* Right 5 cols: Solid Yellow Personal Bento (.personal-bento) */}
        <section className="flex flex-col justify-between gap-3 rounded-[22px] border-[3px] border-[var(--bd)] bg-[var(--yellow)] p-4 sm:p-5 text-[var(--on-yellow)] shadow-[5px_5px_0_var(--sh)] lg:col-span-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-black uppercase tracking-[0.06em]">
              Ringkasan Pribadi
            </span>
            <span className="max-w-[170px] truncate rounded-full border-2 border-[var(--bd)] bg-[var(--surface)] px-2.5 py-0.5 text-[11px] font-black text-[var(--ink)]">
              {user?.nama || `@${user?.username}`}
            </span>
          </div>

          <div className="grid flex-1 gap-2.5 sm:grid-cols-2">
            <Link
              to="/tabungan"
              className="flex flex-col justify-between gap-2.5 rounded-[16px] border-[2.5px] border-[var(--bd)] bg-[var(--surface)] p-3.5 text-[var(--ink)] shadow-[3px_3px_0_var(--sh)] nb-interactive-sm"
            >
              <div className="flex items-center justify-between">
                <span className="flex h-9 w-9 items-center justify-center rounded-[10px] border-2 border-[var(--bd)] bg-[var(--paper-2)] text-[var(--red)]">
                  <PiggyBank className="h-4 w-4" />
                </span>
                <ChevronRight className="h-4 w-4 text-[var(--gray)]" />
              </div>
              <div>
                <div className="text-[10.5px] font-black uppercase tracking-wider text-[var(--gray)]">
                  Tabungan Saya
                </div>
                <div className="tabular mt-0.5 text-xl font-black break-words">
                  {formatRupiah(personal.tabSaldo)}
                </div>
                <div className="mt-1 text-[11px] font-bold text-[var(--gray)]">
                  {personal.nSetor
                    ? `${personal.nSetor}x setoran tercatat`
                    : "Belum ada setoran"}
                </div>
              </div>
            </Link>

            <Link
              to="/absensi"
              className="flex flex-col justify-between gap-2.5 rounded-[16px] border-[2.5px] border-[var(--bd)] bg-[var(--surface)] p-3.5 text-[var(--ink)] shadow-[3px_3px_0_var(--sh)] nb-interactive-sm"
            >
              <div className="flex items-center justify-between gap-1">
                <span className="flex h-9 w-9 items-center justify-center rounded-[10px] border-2 border-[var(--bd)] bg-[var(--paper-2)] text-[var(--red)]">
                  <ClipboardCheck className="h-4 w-4" />
                </span>
                <span
                  className={cn(
                    "tabular rounded-full border-[1.5px] border-[var(--bd)] px-2 py-0.5 text-[10.5px] font-black",
                    personal.pct >= 80
                      ? "bg-[var(--tone-green-bg)] text-[var(--tone-green-fg)]"
                      : "bg-[var(--tone-red-bg)] text-[var(--tone-red-fg)]",
                  )}
                >
                  {personal.pct}%
                </span>
              </div>
              <div>
                <div className="text-[10.5px] font-black uppercase tracking-wider text-[var(--gray)]">
                  Kehadiran Saya
                </div>
                <div className="tabular mt-0.5 text-xl font-black">
                  {personal.totalHari
                    ? `${personal.nHadir}/${personal.totalHari} Hari`
                    : "100% Aman"}
                </div>
                <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full border-[1.5px] border-[var(--bd)] bg-[var(--paper-2)]">
                  <div
                    className={cn(
                      "h-full transition-all",
                      personal.pct >= 80
                        ? "bg-[var(--green)]"
                        : "bg-[var(--red)]",
                    )}
                    style={{ width: `${personal.pct}%` }}
                  />
                </div>
                <div className="mt-1 text-[11px] font-bold text-[var(--gray)] truncate">
                  {personal.nIzin + personal.nSakit + personal.nAlpha === 0
                    ? "Nihil absen · Mantap!"
                    : [
                        personal.nIzin ? `${personal.nIzin} izin` : "",
                        personal.nSakit ? `${personal.nSakit} sakit` : "",
                        personal.nAlpha ? `${personal.nAlpha} alpha` : "",
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                </div>
              </div>
            </Link>
          </div>
        </section>
      </div>

      {/* ===== BANNER PENGINGAT KALENDER OSIS ===== */}
      <OsisPanel
        title="Pengingat Kalender OSIS"
        subtitle="Pantauan jadwal hari ini & persiapan 7 hari ke depan"
        icon={Bell}
        iconTone="yellow"
        action={<OsisGoPill to="/kalender">Buka Kalender →</OsisGoPill>}
      >
        {isLoading ? (
          <ListRowsSkeleton rows={2} compact />
        ) : kalenderBanner.hariIni.length === 0 &&
          kalenderBanner.mendatang.length === 0 ? (
          <div className="rounded-[14px] border-2 border-dashed border-[var(--line)] p-4 text-center text-xs font-bold text-[var(--gray)]">
            Belum ada jadwal atau pengingat dalam 7 hari ke depan.
          </div>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            <div className="rounded-[16px] border-2 border-[var(--bd)] bg-[var(--yellow)]/18 p-3 space-y-2">
              <div className="flex items-center justify-between text-xs font-black uppercase">
                <span className="inline-flex items-center gap-1 text-[var(--red)]">
                  <Zap className="h-3.5 w-3.5" />
                  Hari Ini
                </span>
                <Badge variant="default">
                  {kalenderBanner.hariIni.length}
                </Badge>
              </div>
              {kalenderBanner.hariIni.length === 0 ? (
                <p className="text-xs font-semibold text-[var(--gray)]">
                  Tidak ada jadwal khusus hari ini.
                </p>
              ) : (
                kalenderBanner.hariIni.map((it) => (
                  <Link
                    key={it.id}
                    to={it.to}
                    className="flex items-center justify-between gap-2 rounded-[12px] border-2 border-[var(--bd)] bg-[var(--surface)] px-3 py-2 text-xs shadow-[2px_2px_0_var(--sh)] nb-interactive-sm"
                  >
                    <div className="min-w-0">
                      <div className="truncate font-black">{it.judul}</div>
                      <div className="truncate text-[11px] font-semibold text-[var(--gray)]">
                        {it.sekbid}
                        {it.lokasi ? ` · ${it.lokasi}` : ""}
                      </div>
                    </div>
                    <Badge variant="yellow" className="shrink-0">
                      {it.jam || "Hari ini"}
                    </Badge>
                  </Link>
                ))
              )}
            </div>

            <div className="rounded-[16px] border-2 border-[var(--bd)] bg-[var(--paper)] p-3 space-y-2">
              <div className="flex items-center justify-between text-xs font-black uppercase">
                <span>Besok &amp; 7 Hari ke Depan</span>
                <Badge variant="secondary">
                  {kalenderBanner.mendatang.length}
                </Badge>
              </div>
              {kalenderBanner.mendatang.length === 0 ? (
                <p className="text-xs font-semibold text-[var(--gray)]">
                  Belum ada agenda mendesak minggu ini.
                </p>
              ) : (
                kalenderBanner.mendatang.map((it) => {
                  const d = diffDays(it.mulai, today);
                  return (
                    <Link
                      key={it.id}
                      to={it.to}
                      className="flex items-center justify-between gap-2 rounded-[12px] border-2 border-[var(--bd)] bg-[var(--surface)] px-3 py-2 text-xs shadow-[2px_2px_0_var(--sh)] nb-interactive-sm"
                    >
                      <div className="min-w-0">
                        <div className="truncate font-black">{it.judul}</div>
                        <div className="truncate text-[11px] font-semibold text-[var(--gray)]">
                          {it.sekbid}
                          {it.lokasi ? ` · ${it.lokasi}` : ""}
                        </div>
                      </div>
                      <Badge
                        variant={d === 1 ? "default" : "outline"}
                        className="shrink-0"
                      >
                        {d === 1 ? "Besok" : `H-${d}`}
                      </Badge>
                    </Link>
                  );
                })
              )}
            </div>
          </div>
        )}
      </OsisPanel>

      {/* ===== 4 STAT CARDS UTAMA (.dash-stats) ===== */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <OsisStatCard
          to="/agenda"
          label="Total Agenda"
          value={stats.totalAgenda.toLocaleString("id-ID")}
          sub={
            stats.agendaBulan
              ? `${stats.agendaBulan} bulan ini`
              : "belum ada bulan ini"
          }
          icon={CalendarDays}
          tone="red"
        />
        <OsisStatCard
          to="/keuangan"
          label="Saldo Kas OSIS"
          value={formatRupiah(stats.saldoKas)}
          sub={
            stats.nTrans
              ? `${stats.nTrans} transaksi tercatat`
              : "belum ada transaksi"
          }
          icon={Wallet}
          tone="green"
          surface="mint"
          valueClassName="text-[var(--green)]"
        />
        <OsisStatCard
          to="/tabungan"
          label="Total Tabungan"
          value={formatRupiah(stats.totalTab)}
          sub={
            stats.penabung
              ? `${stats.penabung} pengurus menabung`
              : "belum ada data"
          }
          icon={PiggyBank}
          tone="yellow"
        />
        <OsisStatCard
          to="/anggota"
          label="Pengurus Aktif"
          value={stats.nAnggota}
          sub={angkatanAktifObj?.nama || "Roster aktif"}
          icon={Users}
          tone="blue"
        />
      </div>

      {/* ===== BENTO GRID 12 KOLOM ===== */}
      <div className="grid gap-4 lg:grid-cols-12 items-stretch">
        {/* Informasi Internal — Amber Gradient Panel */}
        <OsisPanel
          title="Informasi Internal"
          icon={Megaphone}
          iconTone="red"
          variant="amber"
          className="lg:col-span-6"
          action={<OsisGoPill to="/informasi">Semua →</OsisGoPill>}
        >
          {(data?.informasi || []).length === 0 ? (
            <p className="py-6 text-center text-xs font-bold text-[var(--gray)]">
              Belum ada broadcast informasi.
            </p>
          ) : (
            <div className="space-y-2.5">
              {(data?.informasi || []).slice(0, 4).map((inf) => (
                <Link
                  key={inf.id}
                  to={`/informasi?id=${inf.id}`}
                  className="block rounded-[14px] border-2 border-[var(--bd)] bg-[var(--surface)] px-3.5 py-2.5 shadow-[2.5px_2.5px_0_var(--sh)] nb-interactive-sm"
                >
                  <div className="flex items-center justify-between gap-2 text-[10.5px] font-black">
                    <span className="uppercase text-[var(--red)]">
                      {inf.tanggal ? "Berjadwal" : "Pengumuman"}
                    </span>
                    <span className="text-[var(--gray)]">
                      {fmtShortDate(inf.created_at)}
                    </span>
                  </div>
                  <div className="mt-0.5 truncate text-sm font-black">
                    {inf.judul}
                  </div>
                  {(inf.tanggal || inf.tempat) && (
                    <div className="mt-1 truncate text-[11px] font-bold text-[var(--gray)]">
                      {[inf.tanggal, inf.tempat].filter(Boolean).join(" · ")}
                    </div>
                  )}
                </Link>
              ))}
            </div>
          )}
        </OsisPanel>

        {/* Kas Terbaru + Mini Masuk/Keluar Bar (.kas-mini-bar) */}
        <OsisPanel
          title="Kas & Keuangan"
          icon={Wallet}
          iconTone="green"
          className="lg:col-span-6"
          action={<OsisGoPill to="/keuangan">Keuangan →</OsisGoPill>}
        >
          <div className="grid grid-cols-2 gap-2 mb-3">
            <div className="rounded-[12px] border-2 border-[var(--bd)] bg-[var(--tone-green-bg)] px-3 py-2">
              <span className="block text-[10px] font-black uppercase tracking-wider text-[var(--gray)]">
                Total Masuk
              </span>
              <b className="tabular text-sm font-black text-[var(--tone-green-fg)]">
                {formatRupiah(stats.masuk)}
              </b>
            </div>
            <div className="rounded-[12px] border-2 border-[var(--bd)] bg-[var(--tone-red-bg)] px-3 py-2">
              <span className="block text-[10px] font-black uppercase tracking-wider text-[var(--gray)]">
                Total Keluar
              </span>
              <b className="tabular text-sm font-black text-[var(--tone-red-fg)]">
                {formatRupiah(stats.keluar)}
              </b>
            </div>
          </div>

          {(data?.kas || []).length === 0 ? (
            <p className="py-4 text-center text-xs font-bold text-[var(--gray)]">
              Belum ada transaksi kas.
            </p>
          ) : (
            <div className="divide-y divide-dashed divide-[var(--line)]">
              {(data?.kas || []).slice(0, 5).map((k) => {
                const isMasuk = k.jenis === "masuk";
                return (
                  <div
                    key={k.id}
                    className="flex items-center justify-between gap-2.5 py-2 first:pt-0 last:pb-0"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={cn(
                          "flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] border-2 border-[var(--bd)]",
                          isMasuk
                            ? "bg-[var(--tone-green-bg)] text-[var(--tone-green-fg)]"
                            : "bg-[var(--tone-red-bg)] text-[var(--tone-red-fg)]",
                        )}
                      >
                        {isMasuk ? (
                          <ArrowDownLeft className="h-4 w-4" />
                        ) : (
                          <ArrowUpRight className="h-4 w-4" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <div className="truncate text-xs font-black">
                          {k.keterangan}
                        </div>
                        <div className="text-[11px] font-semibold text-[var(--gray)]">
                          {fmtShortDate(k.tanggal)}
                          {k.kategori ? ` · ${k.kategori}` : ""}
                        </div>
                      </div>
                    </div>
                    <span
                      className={cn(
                        "tabular shrink-0 text-xs font-black",
                        isMasuk ? "text-[var(--green)]" : "text-[var(--red)]",
                      )}
                    >
                      {isMasuk ? "+" : "-"}
                      {formatRupiah(k.nominal)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </OsisPanel>

        {/* Program Kerja Progress (.prog-summary + bars) */}
        <OsisPanel
          title="Progres Program Kerja"
          icon={Rocket}
          iconTone="yellow"
          className="lg:col-span-5"
          action={<OsisGoPill to="/program-bulanan">Proker →</OsisGoPill>}
        >
          <div className="grid grid-cols-4 gap-1.5 mb-3">
            {[
              { lbl: "Total", val: stats.progSummary.total },
              { lbl: "Jalan", val: stats.progSummary.berjalan },
              { lbl: "Selesai", val: stats.progSummary.selesai },
              { lbl: "Rencana", val: stats.progSummary.rencana },
            ].map((b) => (
              <div
                key={b.lbl}
                className="rounded-[11px] border-2 border-[var(--bd)] bg-[var(--paper-2)] px-1.5 py-2 text-center"
              >
                <b className="tabular block text-base font-black leading-none">
                  {b.val}
                </b>
                <span className="text-[9.5px] font-black uppercase text-[var(--gray)]">
                  {b.lbl}
                </span>
              </div>
            ))}
          </div>

          {(data?.program || []).length === 0 ? (
            <p className="py-4 text-center text-xs font-bold text-[var(--gray)]">
              Belum ada program kerja tercatat.
            </p>
          ) : (
            <div className="divide-y divide-dashed divide-[var(--line)]">
              {(data?.program || []).slice(0, 4).map((p) => (
                <div key={p.id} className="py-2 first:pt-0 last:pb-0 space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="truncate font-black">{p.nama}</span>
                    <span className="tabular shrink-0 font-black text-[var(--red)]">
                      {p.progress || 0}%
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full border-[1.5px] border-[var(--bd)] bg-[var(--paper-2)]">
                    <div
                      className={cn(
                        "h-full",
                        (p.progress || 0) >= 100
                          ? "bg-[var(--green)]"
                          : "bg-[var(--yellow)]",
                      )}
                      style={{
                        width: `${Math.min(100, Math.max(0, Number(p.progress || 0)))}%`,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </OsisPanel>

        {/* Agenda & Notulensi Tabbed */}
        <OsisPanel
          title={rapatTab === "agenda" ? "Agenda Sekbid" : "Notulensi Rapat"}
          icon={rapatTab === "agenda" ? CalendarDays : ClipboardList}
          iconTone="blue"
          className="lg:col-span-7"
          action={
            <div className="flex items-center gap-2">
              <div className="inline-flex rounded-full border-2 border-[var(--bd)] bg-[var(--paper-2)] p-0.5">
                <button
                  type="button"
                  onClick={() => setRapatTab("agenda")}
                  className={cn(
                    "rounded-full px-2.5 py-0.5 text-[11px] font-black cursor-pointer",
                    rapatTab === "agenda"
                      ? "bg-[var(--inv-bg)] text-white"
                      : "text-[var(--gray)]",
                  )}
                >
                  Agenda
                </button>
                <button
                  type="button"
                  onClick={() => setRapatTab("notulensi")}
                  className={cn(
                    "rounded-full px-2.5 py-0.5 text-[11px] font-black cursor-pointer",
                    rapatTab === "notulensi"
                      ? "bg-[var(--inv-bg)] text-white"
                      : "text-[var(--gray)]",
                  )}
                >
                  Notulensi
                </button>
              </div>
              <OsisGoPill to={rapatTab === "agenda" ? "/agenda" : "/notulensi"}>
                Semua →
              </OsisGoPill>
            </div>
          }
        >
          {rapatTab === "agenda" ? (
            (data?.agenda || []).length === 0 ? (
              <p className="py-5 text-center text-xs font-bold text-[var(--gray)]">
                Belum ada agenda tercatat.
              </p>
            ) : (
              <div className="divide-y divide-dashed divide-[var(--line)]">
                {(data?.agenda || []).slice(0, 5).map((a) => (
                  <Link
                    key={a.id}
                    to="/agenda"
                    className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0 group"
                  >
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] border-2 border-[var(--bd)] bg-[var(--paper-2)] text-[var(--red)]">
                      <CalendarDays className="h-4 w-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-xs sm:text-sm font-black group-hover:text-[var(--red)]">
                        {a.judul}
                      </div>
                      <div className="truncate text-[11px] font-bold text-[var(--gray)]">
                        {sekbidMap[String(a.sekbid_id)] || "Sekbid"} ·{" "}
                        {fmtShortDate(a.tanggal)}
                      </div>
                    </div>
                    <ChevronRight className="h-4 w-4 shrink-0 text-[var(--gray)]" />
                  </Link>
                ))}
              </div>
            )
          ) : (data?.notulensi || []).length === 0 ? (
            <p className="py-5 text-center text-xs font-bold text-[var(--gray)]">
              Belum ada notulensi rapat.
            </p>
          ) : (
            <div className="divide-y divide-dashed divide-[var(--line)]">
              {(data?.notulensi || []).slice(0, 5).map((n) => (
                <Link
                  key={n.id}
                  to="/notulensi"
                  className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0 group"
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] border-2 border-[var(--bd)] bg-[var(--paper-2)] text-[var(--red)]">
                    <ClipboardList className="h-4 w-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-xs sm:text-sm font-black group-hover:text-[var(--red)]">
                      {n.judul}
                    </div>
                    <div className="truncate text-[11px] font-bold text-[var(--gray)]">
                      {fmtShortDate(n.tanggal)}
                      {n.lokasi ? ` · ${n.lokasi}` : ""}
                    </div>
                  </div>
                  <ChevronRight className="h-4 w-4 shrink-0 text-[var(--gray)]" />
                </Link>
              ))}
            </div>
          )}
        </OsisPanel>

        {/* Kotak Masuk Publik: Aspirasi & Lagu */}
        <OsisPanel
          title="Kotak Masuk Publik"
          icon={inboxTab === "aspirasi" ? MessageSquare : Music}
          iconTone="purple"
          className="lg:col-span-7"
          action={
            <div className="flex items-center gap-2">
              <div className="inline-flex rounded-full border-2 border-[var(--bd)] bg-[var(--paper-2)] p-0.5">
                <button
                  type="button"
                  onClick={() => setInboxTab("aspirasi")}
                  className={cn(
                    "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-black cursor-pointer",
                    inboxTab === "aspirasi"
                      ? "bg-[var(--inv-bg)] text-white"
                      : "text-[var(--gray)]",
                  )}
                >
                  Aspirasi
                  <span className="rounded-full bg-[var(--red)] px-1.5 text-[9.5px] text-white">
                    {data?.aspirasi.length || 0}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setInboxTab("lagu")}
                  className={cn(
                    "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-black cursor-pointer",
                    inboxTab === "lagu"
                      ? "bg-[var(--inv-bg)] text-white"
                      : "text-[var(--gray)]",
                  )}
                >
                  Lagu
                  <span className="rounded-full bg-[var(--red)] px-1.5 text-[9.5px] text-white">
                    {data?.lagu.length || 0}
                  </span>
                </button>
              </div>
              <OsisGoPill
                href={`${APP_CONFIG.PUBLIC_SITE_URL}/#/${inboxTab === "aspirasi" ? "aspirasi" : "musik"}`}
              >
                <span>Publik</span>
                <ExternalLink className="h-3 w-3" />
              </OsisGoPill>
            </div>
          }
        >
          {inboxTab === "aspirasi" ? (
            (data?.aspirasi || []).length === 0 ? (
              <p className="py-5 text-center text-xs font-bold text-[var(--gray)]">
                Belum ada aspirasi masuk.
              </p>
            ) : (
              <div className="space-y-2">
                {(data?.aspirasi || []).slice(0, 4).map((asp) => (
                  <div
                    key={asp.id}
                    className="rounded-[13px] border-2 border-[var(--bd)] bg-[var(--paper)] px-3 py-2 space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px] font-black">
                      <span>
                        {asp.nama || "Anonim"}
                        {asp.kelas ? ` · ${asp.kelas}` : ""}
                      </span>
                      <Badge
                        variant={asp.balasan ? "green" : "yellow"}
                        className="text-[9px]"
                      >
                        {asp.balasan ? "Dibalas" : "Baru"}
                      </Badge>
                    </div>
                    <p className="line-clamp-2 text-xs font-medium text-[var(--gray)]">
                      {asp.isi}
                    </p>
                  </div>
                ))}
              </div>
            )
          ) : (data?.lagu || []).length === 0 ? (
            <p className="py-5 text-center text-xs font-bold text-[var(--gray)]">
              Belum ada request lagu.
            </p>
          ) : (
            <div className="space-y-2">
              {(data?.lagu || []).slice(0, 4).map((lg) => (
                <div
                  key={lg.id}
                  className="flex items-center justify-between gap-2 rounded-[13px] border-2 border-[var(--bd)] bg-[var(--paper)] px-3 py-2"
                >
                  <div className="min-w-0">
                    <div className="truncate text-xs font-black">
                      {lg.judul}
                    </div>
                    <div className="truncate text-[11px] font-semibold text-[var(--gray)]">
                      {lg.penyanyi || "-"}
                      {lg.nama ? ` · req: ${lg.nama}` : ""}
                    </div>
                  </div>
                  <Badge variant={lg.selesai ? "green" : "secondary"}>
                    {lg.selesai ? "Diputar" : "Antre"}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </OsisPanel>

        {/* Dokumen Terbaru */}
        <OsisPanel
          title="Dokumen Terbaru"
          icon={FileText}
          iconTone="blue"
          className="lg:col-span-5"
          action={<OsisGoPill to="/dokumen">Arsip →</OsisGoPill>}
        >
          {(data?.dokumen || []).length === 0 ? (
            <p className="py-5 text-center text-xs font-bold text-[var(--gray)]">
              Belum ada dokumen tersimpan.
            </p>
          ) : (
            <div className="space-y-2">
              {(data?.dokumen || []).slice(0, 4).map((doc) => (
                <Link
                  key={doc.id}
                  to="/dokumen"
                  className="flex items-center justify-between gap-2 rounded-[13px] border-2 border-[var(--bd)] bg-[var(--paper)] px-3 py-2.5 shadow-[2px_2px_0_var(--sh)] nb-interactive-sm"
                >
                  <div className="min-w-0">
                    <div className="truncate text-xs font-black">{doc.nama}</div>
                    <div className="text-[11px] font-bold text-[var(--gray)]">
                      {doc.kategori || doc.file_type || "Dokumen"} ·{" "}
                      {fmtShortDate(doc.created_at)}
                    </div>
                  </div>
                  <ChevronRight className="h-4 w-4 shrink-0 text-[var(--gray)]" />
                </Link>
              ))}
            </div>
          )}
        </OsisPanel>
      </div>
    </div>
  );
}
