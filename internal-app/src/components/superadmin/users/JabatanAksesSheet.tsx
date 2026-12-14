import * as React from "react";
import {
  Check,
  FolderOpen,
  Loader2,
  Save,
  ShieldCheck,
  SlidersHorizontal,
  Users,
} from "lucide-react";
import type { SekbidRow } from "@/api/kalender";
import {
  PERMISSION_DEFS,
  type PermissionDef,
  type SuperAdminUserRow,
} from "@/api/superadmin";
import { normJabatanKey, type JabatanAksesMap } from "@/types/auth";
import { OsisSheet } from "@/components/osis/OsisSheet";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { PERM_GROUPS, PERM_LABEL_MAP } from "./superadmin-users-helpers";

export interface JabatanAksesSheetProps {
  open: boolean;
  initialKey: string;
  sekbidList: SekbidRow[];
  allUsers: SuperAdminUserRow[];
  jabatanRules: JabatanAksesMap;
  isPending: boolean;
  onClose: () => void;
  onSave: (params: { jabatan: string; label: string; halaman: string[] }) => void;
}

interface TargetOption {
  key: string;
  label: string;
  kategori: "BPH" | "SEKBID" | "UMUM";
}

export function JabatanAksesSheet({
  open,
  initialKey,
  sekbidList,
  allUsers,
  jabatanRules,
  isPending,
  onClose,
  onSave,
}: JabatanAksesSheetProps) {
  const options = React.useMemo<TargetOption[]>(() => {
    const seen = new Set<string>();
    const list: TargetOption[] = [];

    for (const s of sekbidList) {
      const key = normJabatanKey(s.nama);
      if (!key || seen.has(key)) continue;
      seen.add(key);
      const katRaw = String(s.kategori || "").toUpperCase();
      list.push({
        key,
        label: s.nama,
        kategori: katRaw === "BPH" ? "BPH" : "SEKBID",
      });
    }

    // Sertakan aturan ekstra di DB yang tidak ada di daftar sekbid (mis. aturan umum "sekbid")
    for (const rawKey of Object.keys(jabatanRules)) {
      const key = normJabatanKey(rawKey);
      if (!key || seen.has(key)) continue;
      seen.add(key);
      list.push({
        key,
        label:
          key === "sekbid"
            ? 'Semua Jabatan "Sekbid ..."'
            : rawKey.replace(/\b\w/g, (c) => c.toUpperCase()),
        kategori: "UMUM",
      });
    }
    return list;
  }, [sekbidList, jabatanRules]);

  const [selectedKey, setSelectedKey] = React.useState("");
  const [draftSet, setDraftSet] = React.useState<Set<string>>(new Set());
  const [clearedAll, setClearedAll] = React.useState(false);

  // Inisialisasi target sekbid hanya saat sheet baru dibuka
  React.useEffect(() => {
    if (!open) return;
    const wanted = normJabatanKey(initialKey);
    const matched =
      options.find((o) => o.key === wanted)?.key ||
      options[0]?.key ||
      "sekretaris";
    setSelectedKey(matched);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialKey]);

  // Sinkron draft saat sekbid berubah atau aturan baru tersimpan dari DB
  React.useEffect(() => {
    if (!open || !selectedKey) return;
    const curVisible = (jabatanRules[selectedKey] || []).filter((k) =>
      PERM_LABEL_MAP.has(k),
    );
    setDraftSet(new Set(curVisible));
    setClearedAll(false);
  }, [open, selectedKey, jabatanRules]);

  const activeOption = React.useMemo(
    () =>
      options.find((o) => o.key === selectedKey) || {
        key: selectedKey,
        label: selectedKey || "Sekbid",
        kategori: "SEKBID" as const,
      },
    [options, selectedKey],
  );

  // Sinkron draft ketika user ganti sekbid yang dipilih
  function selectTarget(key: string) {
    setSelectedKey(key);
    const curVisible = (jabatanRules[key] || []).filter((k) =>
      PERM_LABEL_MAP.has(k),
    );
    setDraftSet(new Set(curVisible));
    setClearedAll(false);
  }

  const savedRaw = React.useMemo(
    () => jabatanRules[selectedKey] || [],
    [jabatanRules, selectedKey],
  );
  const savedVisible = React.useMemo(
    () => savedRaw.filter((k) => PERM_LABEL_MAP.has(k)),
    [savedRaw],
  );
  const savedHidden = React.useMemo(
    () => savedRaw.filter((k) => !PERM_LABEL_MAP.has(k)),
    [savedRaw],
  );

  const dirty = React.useMemo(() => {
    if (clearedAll && savedHidden.length > 0 && draftSet.size === 0) return true;
    if (draftSet.size !== savedVisible.length) return true;
    for (const k of savedVisible) {
      if (!draftSet.has(k)) return true;
    }
    return false;
  }, [draftSet, savedVisible, savedHidden.length, clearedAll]);

  // Hitung berapa pengurus yang terdampak oleh aturan sekbid/jabatan ini
  const affectedCount = React.useMemo(() => {
    if (!selectedKey) return 0;
    return allUsers.filter((u) => {
      if (u.is_super) return false;
      const jNorm = normJabatanKey(u.jabatan);
      const sNorm = normJabatanKey(u.sekbid_nama);
      if (selectedKey === "sekbid") return jNorm.includes("sekbid");
      return jNorm === selectedKey || sNorm === selectedKey;
    }).length;
  }, [allUsers, selectedKey]);

  function togglePerm(key: string) {
    setClearedAll(false);
    setDraftSet((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  function toggleGroup(groupId: PermissionDef["group"]) {
    setClearedAll(false);
    const keys = PERMISSION_DEFS.filter((p) => p.group === groupId).map(
      (p) => p.key,
    );
    setDraftSet((prev) => {
      const allOn = keys.every((k) => prev.has(k));
      const next = new Set(prev);
      for (const k of keys) {
        if (allOn) next.delete(k);
        else next.add(k);
      }
      return next;
    });
  }

  function handleSave() {
    if (!selectedKey || isPending) return;
    const finalKeys =
      clearedAll && draftSet.size === 0
        ? []
        : Array.from(new Set([...draftSet, ...savedHidden])).sort();
    onSave({
      jabatan: selectedKey,
      label: activeOption.label,
      halaman: finalKeys,
    });
  }

  const bphOpts = options.filter((o) => o.kategori === "BPH");
  const sekbidOpts = options.filter((o) => o.kategori === "SEKBID");
  const umumOpts = options.filter((o) => o.kategori === "UMUM");

  function renderPill(opt: TargetOption) {
    const active = opt.key === selectedKey;
    const cnt = (jabatanRules[opt.key] || []).filter((k) =>
      PERM_LABEL_MAP.has(k),
    ).length;
    return (
      <button
        key={opt.key}
        type="button"
        onClick={() => selectTarget(opt.key)}
        className={cn(
          "inline-flex items-center gap-1.5 rounded-[10px] border-2 px-2.5 py-1.5 text-xs font-black transition-all cursor-pointer",
          active
            ? "border-[var(--bd)] bg-[var(--inv-bg)] text-[var(--yellow)] shadow-[2px_2px_0_var(--red)]"
            : "border-[var(--bd)] bg-[var(--surface)] text-[var(--ink)] hover:bg-[var(--yellow)] hover:text-[var(--on-yellow)]",
        )}
      >
        <span>{opt.label}</span>
        <span
          className={cn(
            "rounded px-1.5 py-0.2 text-[10px] font-black tabular",
            active
              ? "bg-[var(--yellow)] text-[var(--on-yellow)]"
              : cnt > 0
                ? "bg-[var(--tone-purple-bg)] text-[var(--tone-purple-fg)]"
                : "bg-[var(--paper-2)] text-[var(--gray)]",
          )}
        >
          {cnt}
        </span>
      </button>
    );
  }

  return (
    <OsisSheet
      open={open}
      onOpenChange={(o) => !o && !isPending && onClose()}
      title="Akses Otomatis per Sekbid & BPH"
      subtitle="Atur modul apa saja yang otomatis terbuka sesuai jabatan / sekbid pengurus."
      icon={SlidersHorizontal}
      iconTone="ink"
      size="wide"
      onSubmitShortcut={handleSave}
      footer={
        <div className="flex w-full flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-extrabold text-[var(--gray)]">
            <span>
              Target: <b className="text-[var(--ink)]">{activeOption.label}</b>
            </span>
            {dirty && (
              <span className="rounded-full border border-[var(--bd)] bg-[var(--tone-amber-bg)] px-2 py-0.5 text-[10.5px] font-black text-[var(--tone-amber-fg)]">
                Belum disimpan
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isPending}
              onClick={onClose}
            >
              Tutup
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={isPending || !dirty}
              onClick={handleSave}
            >
              {isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              <span>
                Simpan {activeOption.label} ({draftSet.size})
              </span>
            </Button>
          </div>
        </div>
      }
    >
      <div className="osis-fstack">
        {/* Pilihan Sekbid / BPH */}
        <div className="osis-fsec space-y-2.5">
          <div className="osis-fsec-head">
            <span className="osis-fsec-lbl">
              <FolderOpen className="h-4 w-4 text-[var(--red)]" />
              <span>Pilih BPH / Sekbid</span>
            </span>
            <span className="text-[11px] font-bold text-[var(--gray)]">
              Angka = jumlah modul otomatis
            </span>
          </div>

          {bphOpts.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-[10px] font-black uppercase tracking-[0.08em] text-[var(--gray)]">
                Inti / BPH
              </div>
              <div className="flex flex-wrap gap-1.5">{bphOpts.map(renderPill)}</div>
            </div>
          )}

          {sekbidOpts.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-[10px] font-black uppercase tracking-[0.08em] text-[var(--gray)]">
                Seksi Bidang
              </div>
              <div className="flex flex-wrap gap-1.5">
                {sekbidOpts.map(renderPill)}
              </div>
            </div>
          )}

          {umumOpts.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-[10px] font-black uppercase tracking-[0.08em] text-[var(--gray)]">
                Aturan Umum Tambahan
              </div>
              <div className="flex flex-wrap gap-1.5">{umumOpts.map(renderPill)}</div>
            </div>
          )}
        </div>

        {/* Info Dampak & Aksi Cepat */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-[14px] border-2 border-[var(--bd)] bg-[var(--tone-purple-bg)] px-3.5 py-2.5 text-xs font-bold text-[var(--tone-purple-fg)]">
          <div className="flex items-center gap-2 min-w-0">
            <Users className="h-4 w-4 shrink-0" />
            <span>
              Aturan <b>{activeOption.label}</b> otomatis aktif untuk{" "}
              <b className="underline">{affectedCount} akun pengurus</b>{" "}
              (selain Super Admin).
            </span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                setClearedAll(false);
                setDraftSet(new Set(PERMISSION_DEFS.map((p) => p.key)));
              }}
              className="rounded-full border border-[var(--bd)] bg-[var(--surface)] px-2.5 py-0.5 text-[10.5px] font-extrabold text-[var(--ink)] hover:bg-[var(--yellow)] hover:text-[var(--on-yellow)] cursor-pointer"
            >
              Pilih Semua
            </button>
            <button
              type="button"
              onClick={() => {
                setClearedAll(true);
                setDraftSet(new Set());
              }}
              className="rounded-full border border-[var(--bd)] bg-[var(--surface)] px-2.5 py-0.5 text-[10.5px] font-extrabold text-[var(--red)] hover:bg-[var(--tone-red-bg)] cursor-pointer"
            >
              Kosongkan
            </button>
          </div>
        </div>

        {/* Ringkasan Modul Terpilih */}
        <div className="rounded-[14px] border-2 border-[var(--bd)] bg-[var(--paper)] p-3 space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-black text-[var(--ink)]">
            <ShieldCheck className="h-4 w-4 text-[var(--tone-purple-fg)]" />
            <span>
              Akses Otomatis {activeOption.label} ({draftSet.size} modul)
            </span>
          </div>
          {draftSet.size === 0 ? (
            <p className="text-[11.5px] font-semibold text-[var(--gray)]">
              Tidak ada akses modul otomatis — pengurus {activeOption.label}{" "}
              hanya mendapat akses dari centangan manual per akun.
            </p>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {PERMISSION_DEFS.filter((p) => draftSet.has(p.key)).map((p) => (
                <span
                  key={p.key}
                  className="rounded-lg border-[1.5px] border-[var(--bd)] bg-[var(--tone-purple-bg)] px-2 py-0.5 text-[10.5px] font-black text-[var(--tone-purple-fg)]"
                >
                  {p.label}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Grouped Toggle Cards */}
        <div className="osis-fstack">
          {PERM_GROUPS.map((grp) => {
            const items = PERMISSION_DEFS.filter((p) => p.group === grp.id);
            const selectedCount = items.filter((p) => draftSet.has(p.key)).length;
            const allSelected = selectedCount === items.length;
            return (
              <div key={grp.id} className="osis-fsec">
                <div className="osis-fsec-head">
                  <div className="flex items-center gap-2">
                    <span
                      className={cn(
                        "rounded-full border border-[var(--bd)] px-2.5 py-0.5 text-[10.5px] font-black uppercase tracking-[0.04em]",
                        grp.tone,
                      )}
                    >
                      {grp.label}
                    </span>
                    <span className="text-[11px] font-extrabold text-[var(--gray)] tabular">
                      {selectedCount}/{items.length} aktif
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleGroup(grp.id)}
                    className="text-[11px] font-black text-[var(--red)] hover:underline cursor-pointer"
                  >
                    {allSelected ? "Lepas semua" : "Pilih semua"}
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {items.map((perm) => {
                    const on = draftSet.has(perm.key);
                    return (
                      <button
                        key={perm.key}
                        type="button"
                        onClick={() => togglePerm(perm.key)}
                        className={cn(
                          "flex items-center justify-between gap-2 rounded-[12px] border-2 px-3 py-2 text-left transition-all cursor-pointer",
                          on
                            ? "border-[var(--bd)] bg-[var(--tone-purple-bg)] shadow-[2px_2px_0_var(--sh)]"
                            : "border-[var(--line)] bg-[var(--surface)] hover:border-[var(--bd)]",
                        )}
                      >
                        <div className="min-w-0">
                          <div className="truncate text-xs font-black text-[var(--ink)]">
                            {perm.label}
                          </div>
                          <div className="line-clamp-2 text-[10.5px] font-semibold leading-snug text-[var(--gray)]">
                            {perm.desc}
                          </div>
                        </div>
                        <span
                          className={cn(
                            "flex h-5 w-5 shrink-0 items-center justify-center rounded-[6px] border-2 transition-colors",
                            on
                              ? "border-[var(--bd)] bg-[#7c3aed] text-white"
                              : "border-[var(--bd)] bg-[var(--surface)] text-transparent",
                          )}
                        >
                          <Check className="h-3 w-3" strokeWidth={3} />
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </OsisSheet>
  );
}
