import * as React from "react";
import {
  Archive,
  ChevronUp,
  Globe,
  GraduationCap,
  Loader2,
  Plus,
  SlidersHorizontal,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { OsisSheet } from "@/components/osis/OsisSheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { SettingDraft } from "./absensi-manager-helpers";

export interface AbsensiSettingSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  angkatanLabel: string;
  savingSetting: boolean;
  settingDraft: SettingDraft | null;
  setSettingDraft: React.Dispatch<React.SetStateAction<SettingDraft | null>>;
  settingAddInput: string;
  setSettingAddInput: React.Dispatch<React.SetStateAction<string>>;
  rosterCountMapAll: Map<number, number>;
  periodeSemua: Array<{ tahun: number }>;
  angkatanYears: number[];
  onAddSettingYear: () => void;
  onSaveSetting: () => void;
}

export function AbsensiSettingSheet({
  open,
  onOpenChange,
  angkatanLabel,
  savingSetting,
  settingDraft,
  setSettingDraft,
  settingAddInput,
  setSettingAddInput,
  rosterCountMapAll,
  periodeSemua,
  angkatanYears,
  onAddSettingYear,
  onSaveSetting,
}: AbsensiSettingSheetProps) {
  return (
    <OsisSheet
      open={open}
      onOpenChange={onOpenChange}
      size="wide"
      title="Tahun Aktif Absensi"
      subtitle={`Atur tahun roster yang aktif untuk absensi angkatan ini (${angkatanLabel}).`}
      icon={SlidersHorizontal}
      iconTone="amber"
      badge="Atur"
      badgeTone="edit"
      onSubmitShortcut={onSaveSetting}
      footer={
        <>
          <Button
            type="button"
            variant="outline"
            disabled={savingSetting}
            onClick={() => onOpenChange(false)}
          >
            Batal
          </Button>
          <Button type="button" disabled={savingSetting} onClick={onSaveSetting}>
            {savingSetting && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>Simpan Pengaturan</span>
          </Button>
        </>
      }
    >
      {settingDraft && (
        <div className="osis-fcols">
          {/* Left: Angkatan Config */}
          <div className="osis-fsec">
            <div className="osis-fsec-head">
              <span className="osis-fsec-lbl">
                <GraduationCap className="h-4 w-4 text-[var(--red)]" />
                <span>Tahun Aktif Angkatan Ini</span>
              </span>
              <span className="osis-fsec-tag">Angkatan</span>
              <p className="osis-fsec-desc">
                Pilih tahun roster yang tampil di tab periode, Absen Langsung,
                dan Tambah Data.
              </p>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {settingDraft.tahunList.map((y) => {
                const checked = settingDraft.tahunAktif.includes(y);
                const cnt = rosterCountMapAll.get(y) || 0;
                return (
                  <button
                    key={y}
                    type="button"
                    onClick={() => {
                      setSettingDraft((prev) => {
                        if (!prev) return prev;
                        const nextAktif = checked
                          ? prev.tahunAktif.filter((x) => x !== y)
                          : [...prev.tahunAktif, y].sort((a, b) => a - b);
                        let nextDef = prev.tahunDefault;
                        if (!checked && nextDef == null) nextDef = y;
                        if (nextDef != null && !nextAktif.includes(nextDef)) {
                          nextDef = nextAktif[0] ?? null;
                        }
                        return {
                          ...prev,
                          tahunAktif: nextAktif,
                          tahunDefault: nextDef,
                        };
                      });
                    }}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-[10px] border-2 px-2.5 py-1.5 text-xs font-extrabold cursor-pointer",
                      checked
                        ? "border-[var(--bd)] bg-[var(--red)] text-white shadow-[2px_2px_0_var(--sh)]"
                        : "border-[var(--line)] bg-[var(--surface)] text-[var(--ink)]",
                    )}
                  >
                    <span>{y}</span>
                    {cnt > 0 && (
                      <span className="text-[10px] opacity-80">({cnt})</span>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="flex gap-2">
              <Input
                type="number"
                min={2000}
                max={2100}
                value={settingAddInput}
                onChange={(e) => setSettingAddInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    onAddSettingYear();
                  }
                }}
                placeholder="Tambah tahun (mis. 2028)"
                className="h-9"
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onAddSettingYear}
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Tambah</span>
              </Button>
            </div>

            <div className="space-y-1">
              <Label>Tahun Default Saat Halaman Dibuka</Label>
              <Select
                value={
                  settingDraft.tahunDefault != null
                    ? String(settingDraft.tahunDefault)
                    : "__auto__"
                }
                onValueChange={(v) => {
                  const val = v === "__auto__" ? null : parseInt(v, 10);
                  setSettingDraft((prev) =>
                    prev
                      ? {
                          ...prev,
                          tahunDefault: val,
                          tahunAktif:
                            val != null && !prev.tahunAktif.includes(val)
                              ? [...prev.tahunAktif, val].sort((a, b) => a - b)
                              : prev.tahunAktif,
                        }
                      : prev,
                  );
                }}
              >
                <SelectTrigger className="h-9">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__auto__">
                    Otomatis (mengikuti urutan)
                  </SelectItem>
                  {settingDraft.tahunAktif.map((y) => (
                    <SelectItem key={y} value={String(y)}>
                      {y}
                      {rosterCountMapAll.get(y)
                        ? ` (${rosterCountMapAll.get(y)} org)`
                        : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Right: Global Periode Master */}
          <div className="osis-fsec">
            <div className="osis-fsec-head">
              <span className="osis-fsec-lbl">
                <Globe className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                <span>Periode Aktif Global (Master DB)</span>
              </span>
              <span className="osis-fsec-tag">Bawaan</span>
              <p className="osis-fsec-desc">
                Menentukan status aktif bawaan di tabel periode apabila angkatan
                belum memiliki pengaturan khusus.
              </p>
            </div>

            {(() => {
              const allGlobal = [
                ...new Set([
                  ...periodeSemua.map((p) => p.tahun),
                  ...settingDraft.tahunList,
                ]),
              ].sort((a, b) => a - b);
              const visible = allGlobal.filter(
                (y) =>
                  settingDraft.showArsip ||
                  y >= 2024 ||
                  settingDraft.periodeAktif.includes(y) ||
                  settingDraft.addedYears.includes(y) ||
                  angkatanYears.includes(y),
              );
              const hiddenCnt = allGlobal.length - visible.length;
              return (
                <div className="flex flex-wrap gap-1.5">
                  {visible.map((y) => {
                    const checked = settingDraft.periodeAktif.includes(y);
                    return (
                      <button
                        key={y}
                        type="button"
                        onClick={() => {
                          setSettingDraft((prev) => {
                            if (!prev) return prev;
                            const next = checked
                              ? prev.periodeAktif.filter((x) => x !== y)
                              : [...prev.periodeAktif, y].sort((a, b) => a - b);
                            return { ...prev, periodeAktif: next };
                          });
                        }}
                        className={cn(
                          "inline-flex items-center gap-1 rounded-[10px] border-2 px-2.5 py-1.5 text-xs font-extrabold cursor-pointer",
                          checked
                            ? "border-[var(--bd)] bg-[var(--yellow)] text-[var(--on-yellow)] shadow-[2px_2px_0_var(--sh)]"
                            : "border-[var(--line)] bg-[var(--surface)] text-[var(--ink)]",
                        )}
                      >
                        <span>{y}</span>
                      </button>
                    );
                  })}

                  {(hiddenCnt > 0 || settingDraft.showArsip) && (
                    <button
                      type="button"
                      onClick={() =>
                        setSettingDraft((prev) =>
                          prev ? { ...prev, showArsip: !prev.showArsip } : prev,
                        )
                      }
                      className="inline-flex items-center gap-1 rounded-[10px] border-2 border-[var(--line)] bg-[var(--surface)] px-2.5 py-1.5 text-xs font-bold text-[var(--gray)] hover:border-[var(--bd)] cursor-pointer"
                    >
                      {settingDraft.showArsip ? (
                        <>
                          <ChevronUp className="h-3.5 w-3.5" />
                          <span>Sembunyikan arsip</span>
                        </>
                      ) : (
                        <>
                          <Archive className="h-3.5 w-3.5" />
                          <span>{hiddenCnt} arsip lama</span>
                        </>
                      )}
                    </button>
                  )}
                </div>
              );
            })()}
          </div>
        </div>
      )}
    </OsisSheet>
  );
}
