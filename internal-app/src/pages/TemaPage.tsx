import * as React from "react";
import {
  Check,
  Eye,
  Grid2x2,
  Monitor,
  Moon,
  Palette,
  PiggyBank,
  RotateCcw,
  Shuffle,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Type,
  Zap,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { usePreferences } from "@/contexts/PreferencesContext";
import {
  BG_PATTERNS,
  DEFAULT_THEME_PREFS,
  THEME_PRESETS,
  useTheme,
  type BgPattern,
  type ThemeMode,
  type UiFontScale,
  type UiRadius,
} from "@/contexts/ThemeContext";
import { getFoto } from "@/lib/r2";
import { cn, initialsName } from "@/lib/utils";
import { OsisHero, OsisPanel } from "@/components/osis/OsisKit";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";

function patternPreviewStyle(
  pattern: BgPattern,
  isDark: boolean,
): React.CSSProperties {
  if (pattern === "plain") {
    return { backgroundImage: "none" };
  }
  if (pattern === "grid") {
    const dot = isDark ? "rgba(255, 209, 26, 0.34)" : "rgba(26, 19, 20, 0.28)";
    const line = isDark
      ? "rgba(255, 244, 224, 0.1)"
      : "rgba(26, 19, 20, 0.09)";
    return {
      backgroundImage: `radial-gradient(circle, ${dot} 1.4px, transparent 1.4px), linear-gradient(to right, ${line} 1px, transparent 1px), linear-gradient(to bottom, ${line} 1px, transparent 1px)`,
      backgroundSize: "18px 18px",
      backgroundPosition: "-1px -1px, 0 0, 0 0",
    };
  }
  if (pattern === "halftone") {
    const dot1 = isDark
      ? "rgba(255, 244, 224, 0.24)"
      : "rgba(26, 19, 20, 0.22)";
    const dot2 = isDark ? "rgba(255, 209, 26, 0.22)" : "rgba(26, 19, 20, 0.14)";
    return {
      backgroundImage: `radial-gradient(circle, ${dot1} 2px, transparent 2px), radial-gradient(circle, ${dot2} 1.3px, transparent 1.3px)`,
      backgroundSize: "18px 18px",
      backgroundPosition: "0 0, 9px 9px",
    };
  }
  if (pattern === "minimal") {
    const dot = isDark
      ? "rgba(255, 244, 224, 0.14)"
      : "rgba(26, 19, 20, 0.14)";
    return {
      backgroundImage: `radial-gradient(circle, ${dot} 1px, transparent 1px)`,
      backgroundSize: "14px 14px",
    };
  }
  // dots (default)
  const dot = isDark ? "rgba(255, 244, 224, 0.24)" : "rgba(26, 19, 20, 0.22)";
  return {
    backgroundImage: `radial-gradient(circle, ${dot} 1.6px, transparent 1.6px)`,
    backgroundSize: "15px 15px",
  };
}

const MODE_OPTIONS: ReadonlyArray<{
  id: ThemeMode;
  label: string;
  desc: string;
  icon: typeof Sun;
}> = [
  {
    id: "light",
    label: "Terang",
    desc: "Kertas krem hangat & tegas",
    icon: Sun,
  },
  {
    id: "dark",
    label: "Gelap",
    desc: "Charcoal nyaman di malam hari",
    icon: Moon,
  },
  {
    id: "system",
    label: "Ikuti Sistem",
    desc: "Otomatis ikut tema HP / PC",
    icon: Monitor,
  },
];

const RADIUS_OPTIONS: ReadonlyArray<{
  id: UiRadius;
  label: string;
  desc: string;
  boxRadius: string;
}> = [
  { id: "sharp", label: "Tajam", desc: "Kotak retro 9px", boxRadius: "4px" },
  { id: "normal", label: "Normal", desc: "Bento khas 22px", boxRadius: "10px" },
  { id: "round", label: "Bulat", desc: "Lebih lembut 28px", boxRadius: "16px" },
];

const FONT_OPTIONS: ReadonlyArray<{
  id: UiFontScale;
  label: string;
  desc: string;
  sampleClass: string;
}> = [
  { id: "sm", label: "Ringkas", desc: "Muat lebih banyak", sampleClass: "text-sm" },
  { id: "md", label: "Normal", desc: "Standar nyaman", sampleClass: "text-base" },
  { id: "lg", label: "Besar", desc: "Lebih lega dibaca", sampleClass: "text-lg" },
];

export function TemaPage() {
  const { user, isSimulasi } = useAuth();
  const { isDark, prefs, updatePrefs, resetPrefs } = useTheme();
  const { isSaving, lastSyncedAt } = usePreferences();

  const isDefault =
    prefs.mode === DEFAULT_THEME_PREFS.mode &&
    prefs.preset === DEFAULT_THEME_PREFS.preset &&
    prefs.pattern === DEFAULT_THEME_PREFS.pattern &&
    prefs.glow === DEFAULT_THEME_PREFS.glow &&
    prefs.radius === DEFAULT_THEME_PREFS.radius &&
    prefs.fontScale === DEFAULT_THEME_PREFS.fontScale &&
    prefs.reduceMotion === DEFAULT_THEME_PREFS.reduceMotion;

  const activePresetMeta =
    THEME_PRESETS.find((p) => p.id === prefs.preset) || THEME_PRESETS[0];
  const activePatternMeta =
    BG_PATTERNS.find((p) => p.id === prefs.pattern) || BG_PATTERNS[0];

  function handleReset() {
    resetPrefs();
    toast.success("Tema dikembalikan ke bawaan OSIS Classic.");
  }

  function handleRandomize() {
    const otherPresets = THEME_PRESETS.filter((p) => p.id !== prefs.preset);
    const nextPreset =
      otherPresets[Math.floor(Math.random() * otherPresets.length)] ||
      THEME_PRESETS[0];
    const nextPattern =
      BG_PATTERNS[Math.floor(Math.random() * (BG_PATTERNS.length - 1))] ||
      BG_PATTERNS[0];
    updatePrefs({
      preset: nextPreset.id,
      pattern: nextPattern.id,
      glow: true,
    });
    toast.success(`Gaya dicoba: ${nextPreset.name} · ${nextPattern.name}`);
  }

  return (
    <div className="w-full max-w-full min-w-0 space-y-6 pb-6">
      <OsisHero
        icon={Palette}
        iconTone="yellow"
        kicker="Kustomisasi Tampilan"
        title="Tema & Tampilan"
        subtitle="Atur mode terang/gelap, palet warna aksen, pola background kanvas, hingga gaya kenyamanan UI khusus di perangkat ini."
        rightSlot={
          <>
            <Button
              type="button"
              variant="yellow"
              size="sm"
              onClick={handleRandomize}
            >
              <Shuffle className="h-3.5 w-3.5" />
              <span>Acak Gaya</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleReset}
              disabled={isDefault}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset Bawaan</span>
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-start min-w-0">
        {/* KOLOM KIRI: KONTROL PENGATURAN */}
        <div className="space-y-5 lg:col-span-7 min-w-0">
          {/* 1. MODE TAMPILAN */}
          <OsisPanel
            title="Mode Tampilan"
            subtitle="Pilih terang, gelap, atau ikuti pengaturan otomatis perangkatmu"
            icon={isDark ? Moon : Sun}
            iconTone={isDark ? "purple" : "yellow"}
          >
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 p-4 sm:p-5 min-w-0">
              {MODE_OPTIONS.map((opt) => {
                const Icon = opt.icon;
                const active = prefs.mode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => updatePrefs({ mode: opt.id })}
                    className={cn(
                      "group relative flex min-w-0 flex-col gap-3 rounded-[16px] border-[2.5px] p-3.5 text-left transition-all cursor-pointer",
                      active
                        ? "border-[var(--bd)] bg-[var(--yellow)] text-[var(--on-yellow)] shadow-[4px_4px_0_var(--sh)] -translate-x-0.5 -translate-y-0.5"
                        : "border-[var(--line)] bg-[var(--paper)] text-[var(--ink)] hover:border-[var(--bd)] hover:bg-[var(--paper-2)]",
                    )}
                  >
                    {/* Ilustrasi Mini Mode */}
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex h-11 w-16 overflow-hidden rounded-[10px] border-2 border-[var(--bd)] shadow-[2px_2px_0_var(--sh)]">
                        {opt.id === "light" && (
                          <div className="flex h-full w-full flex-col justify-between bg-[#fffdfa] p-1.5">
                            <div className="h-1.5 w-8 rounded-full bg-[#1a1314]" />
                            <div className="flex gap-1">
                              <div className="h-2.5 flex-1 rounded bg-[#e11d2e]" />
                              <div className="h-2.5 w-4 rounded bg-[#ffd11a]" />
                            </div>
                          </div>
                        )}
                        {opt.id === "dark" && (
                          <div className="flex h-full w-full flex-col justify-between bg-[#141216] p-1.5">
                            <div className="h-1.5 w-8 rounded-full bg-[#f4efe9]" />
                            <div className="flex gap-1">
                              <div className="h-2.5 flex-1 rounded bg-[#f03042]" />
                              <div className="h-2.5 w-4 rounded bg-[#ffd11a]" />
                            </div>
                          </div>
                        )}
                        {opt.id === "system" && (
                          <>
                            <div className="flex h-full w-1/2 flex-col justify-between bg-[#fffdfa] p-1">
                              <div className="h-1.5 w-4 rounded-full bg-[#1a1314]" />
                              <div className="h-2 w-full rounded bg-[#e11d2e]" />
                            </div>
                            <div className="flex h-full w-1/2 flex-col justify-between bg-[#141216] p-1">
                              <div className="h-1.5 w-4 rounded-full bg-[#f4efe9]" />
                              <div className="h-2 w-full rounded bg-[#ffd11a]" />
                            </div>
                          </>
                        )}
                      </div>

                      <span
                        className={cn(
                          "grid h-6 w-6 shrink-0 place-items-center rounded-full border-2 border-[var(--bd)]",
                          active
                            ? "bg-[var(--inv-bg)] text-[var(--yellow)]"
                            : "bg-[var(--surface)] text-transparent",
                        )}
                      >
                        <Check className="h-3.5 w-3.5" strokeWidth={3} />
                      </span>
                    </div>

                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-sm font-black">
                        <Icon className="h-3.5 w-3.5 shrink-0" strokeWidth={2.6} />
                        <span className="truncate">{opt.label}</span>
                      </div>
                      <p
                        className={cn(
                          "mt-0.5 text-[11px] font-semibold leading-snug",
                          active
                            ? "text-[var(--on-yellow)]/80"
                            : "text-[var(--gray)]",
                        )}
                      >
                        {opt.desc}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </OsisPanel>

          {/* 2. PRESET WARNA AKSEN */}
          <OsisPanel
            title="Preset Warna Aksen"
            subtitle="Ganti palet utama tombol, highlight & ambient glow — tetap Neo-Brutalism"
            icon={Palette}
            iconTone="red"
            action={
              <Badge variant="yellow" className="shrink-0">
                {activePresetMeta.name}
              </Badge>
            }
          >
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 p-4 sm:p-5 min-w-0">
              {THEME_PRESETS.map((preset) => {
                const active = prefs.preset === preset.id;
                const swatchPrimary = isDark
                  ? preset.darkPrimary
                  : preset.primary;

                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => updatePrefs({ preset: preset.id })}
                    className={cn(
                      "group flex min-w-0 items-center justify-between gap-3 rounded-[16px] border-[2.5px] p-3 text-left transition-all cursor-pointer",
                      active
                        ? "border-[var(--bd)] bg-[var(--surface)] shadow-[4px_4px_0_var(--sh)] -translate-x-0.5 -translate-y-0.5 ring-2 ring-[var(--red)] ring-offset-2 ring-offset-[var(--surface)]"
                        : "border-[var(--line)] bg-[var(--paper)] hover:border-[var(--bd)] hover:bg-[var(--paper-2)]",
                    )}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {/* Dual Color Swatch */}
                      <div className="relative flex h-10 w-12 shrink-0 items-center">
                        <span
                          className="h-8 w-8 rounded-full border-2 border-[var(--bd)] shadow-[2px_2px_0_var(--sh)]"
                          style={{ backgroundColor: swatchPrimary }}
                        />
                        <span
                          className="-ml-3 h-7 w-7 rounded-full border-2 border-[var(--bd)] shadow-[1.5px_1.5px_0_var(--sh)]"
                          style={{ backgroundColor: preset.accent }}
                        />
                      </div>

                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate text-sm font-black text-[var(--ink)]">
                            {preset.name}
                          </span>
                          {preset.id === "classic" && (
                            <span className="shrink-0 rounded-full border border-[var(--bd)] bg-[var(--paper-2)] px-1.5 py-0.5 text-[9px] font-black uppercase leading-none text-[var(--gray)]">
                              Default
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 truncate text-[11px] font-semibold text-[var(--gray)]">
                          {preset.tagline}
                        </p>
                      </div>
                    </div>

                    <span
                      className={cn(
                        "grid h-6 w-6 shrink-0 place-items-center rounded-full border-2 border-[var(--bd)]",
                        active
                          ? "bg-[var(--red)] text-white"
                          : "bg-[var(--paper-2)] text-transparent",
                      )}
                    >
                      <Check className="h-3.5 w-3.5" strokeWidth={3} />
                    </span>
                  </button>
                );
              })}
            </div>
          </OsisPanel>

          {/* 3. POLA BACKGROUND & AMBIENT GLOW */}
          <OsisPanel
            title="Pola Background & Glow"
            subtitle="Ubah tekstur kanvas belakang halaman dan nyalakan aura sudut OSIS"
            icon={Grid2x2}
            iconTone="blue"
            action={
              <Badge variant="outline" className="shrink-0">
                {activePatternMeta.name}
              </Badge>
            }
          >
            <div className="space-y-4 p-4 sm:p-5 min-w-0">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 min-w-0">
                {BG_PATTERNS.map((pat) => {
                  const active = prefs.pattern === pat.id;
                  return (
                    <button
                      key={pat.id}
                      type="button"
                      onClick={() => updatePrefs({ pattern: pat.id })}
                      className={cn(
                        "group flex min-w-0 flex-col overflow-hidden rounded-[15px] border-[2.5px] text-left transition-all cursor-pointer",
                        active
                          ? "border-[var(--bd)] bg-[var(--surface)] shadow-[4px_4px_0_var(--sh)] -translate-x-0.5 -translate-y-0.5"
                          : "border-[var(--line)] bg-[var(--paper)] hover:border-[var(--bd)]",
                      )}
                    >
                      {/* Live CSS Pattern Swatch */}
                      <div
                        className="relative h-16 w-full border-b-2 border-[var(--bd)] bg-[var(--paper)]"
                        style={patternPreviewStyle(pat.id, isDark)}
                      >
                        {prefs.glow && (
                          <div
                            className="absolute inset-0 pointer-events-none"
                            style={{
                              backgroundImage:
                                "radial-gradient(circle at 88% 15%, var(--glow-1) 0%, transparent 65%), radial-gradient(circle at 12% 88%, var(--glow-2) 0%, transparent 65%)",
                            }}
                          />
                        )}
                        {active && (
                          <span className="absolute right-2 top-2 grid h-5 w-5 place-items-center rounded-full border-2 border-[var(--bd)] bg-[var(--yellow)] text-[var(--on-yellow)] shadow-[1.5px_1.5px_0_var(--sh)]">
                            <Check className="h-3 w-3" strokeWidth={3} />
                          </span>
                        )}
                      </div>

                      <div className="p-2.5 min-w-0">
                        <div className="truncate text-xs font-black text-[var(--ink)]">
                          {pat.name}
                        </div>
                        <p className="mt-0.5 line-clamp-2 text-[10.5px] font-semibold leading-snug text-[var(--gray)]">
                          {pat.desc}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Toggle Ambient Glow */}
              <label className="flex items-center justify-between gap-3 rounded-[15px] border-2 border-[var(--bd)] bg-[var(--paper)] px-4 py-3 shadow-[2.5px_2.5px_0_var(--sh)] cursor-pointer">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border-2 border-[var(--bd)] bg-[var(--tone-amber-bg)] text-[var(--tone-amber-fg)]">
                    <Sparkles className="h-4 w-4" strokeWidth={2.5} />
                  </span>
                  <div className="min-w-0">
                    <div className="truncate text-xs sm:text-sm font-black text-[var(--ink)]">
                      Ambient Corner Glow
                    </div>
                    <p className="truncate text-[11px] font-semibold text-[var(--gray)]">
                      Aura warna halus di sudut layar mengikuti preset aktif
                    </p>
                  </div>
                </div>
                <Switch
                  checked={prefs.glow}
                  onCheckedChange={(checked) => updatePrefs({ glow: checked })}
                />
              </label>
            </div>
          </OsisPanel>

          {/* 4. GAYA & KENYAMANAN UI */}
          <OsisPanel
            title="Gaya & Kenyamanan UI"
            subtitle="Sesuaikan bentuk sudut kartu, ukuran huruf, dan animasi"
            icon={SlidersHorizontal}
            iconTone="green"
          >
            <div className="space-y-5 p-4 sm:p-5 min-w-0">
              {/* Sudut Kartu */}
              <div className="space-y-2 min-w-0">
                <div className="text-[11px] font-black uppercase tracking-[0.09em] text-[var(--gray)]">
                  Sudut Kartu (Border Radius)
                </div>
                <div className="grid grid-cols-3 gap-2.5 min-w-0">
                  {RADIUS_OPTIONS.map((opt) => {
                    const active = prefs.radius === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => updatePrefs({ radius: opt.id })}
                        className={cn(
                          "flex min-w-0 flex-col items-center gap-2 rounded-[14px] border-2 p-3 text-center transition-all cursor-pointer",
                          active
                            ? "border-[var(--bd)] bg-[var(--yellow)] text-[var(--on-yellow)] shadow-[3px_3px_0_var(--sh)]"
                            : "border-[var(--line)] bg-[var(--paper)] text-[var(--ink)] hover:border-[var(--bd)]",
                        )}
                      >
                        <span
                          className={cn(
                            "h-7 w-10 border-[2.5px] border-[var(--bd)]",
                            active ? "bg-[var(--surface)]" : "bg-[var(--paper-2)]",
                          )}
                          style={{ borderRadius: opt.boxRadius }}
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-black">{opt.label}</div>
                          <div
                            className={cn(
                              "text-[10px] font-semibold truncate",
                              active
                                ? "text-[var(--on-yellow)]/75"
                                : "text-[var(--gray)]",
                            )}
                          >
                            {opt.desc}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Ukuran Teks */}
              <div className="space-y-2 min-w-0">
                <div className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-[0.09em] text-[var(--gray)]">
                  <Type className="h-3.5 w-3.5" />
                  <span>Ukuran Teks Global</span>
                </div>
                <div className="grid grid-cols-3 gap-2.5 min-w-0">
                  {FONT_OPTIONS.map((opt) => {
                    const active = prefs.fontScale === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => updatePrefs({ fontScale: opt.id })}
                        className={cn(
                          "flex min-w-0 flex-col items-center gap-1 rounded-[14px] border-2 p-3 text-center transition-all cursor-pointer",
                          active
                            ? "border-[var(--bd)] bg-[var(--inv-bg)] text-[var(--yellow)] shadow-[3px_3px_0_var(--sh)]"
                            : "border-[var(--line)] bg-[var(--paper)] text-[var(--ink)] hover:border-[var(--bd)]",
                        )}
                      >
                        <span className={cn("font-black leading-none", opt.sampleClass)}>
                          Aa
                        </span>
                        <div className="mt-1 text-xs font-black">{opt.label}</div>
                        <div
                          className={cn(
                            "text-[10px] font-semibold truncate",
                            active ? "text-[var(--inv-fg)]/75" : "text-[var(--gray)]",
                          )}
                        >
                          {opt.desc}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Reduce Motion */}
              <label className="flex items-center justify-between gap-3 rounded-[15px] border-2 border-[var(--bd)] bg-[var(--paper)] px-4 py-3 shadow-[2.5px_2.5px_0_var(--sh)] cursor-pointer">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border-2 border-[var(--bd)] bg-[var(--tone-purple-bg)] text-[var(--tone-purple-fg)]">
                    <Zap className="h-4 w-4" strokeWidth={2.5} />
                  </span>
                  <div className="min-w-0">
                    <div className="truncate text-xs sm:text-sm font-black text-[var(--ink)]">
                      Kurangi Animasi (Reduce Motion)
                    </div>
                    <p className="truncate text-[11px] font-semibold text-[var(--gray)]">
                      Matikan transisi &amp; efek gerak buat kenyamanan mata / hemat baterai
                    </p>
                  </div>
                </div>
                <Switch
                  checked={prefs.reduceMotion}
                  onCheckedChange={(checked) =>
                    updatePrefs({ reduceMotion: checked })
                  }
                />
              </label>
            </div>
          </OsisPanel>
        </div>

        {/* KOLOM KANAN: LIVE PREVIEW STICKY */}
        <div className="space-y-4 lg:col-span-5 lg:sticky lg:top-[92px] min-w-0">
          <div className="overflow-hidden rounded-[22px] border-[3px] border-[var(--bd)] bg-[var(--surface)] shadow-[5px_5px_0_var(--sh)] min-w-0">
            <div className="osis-stripe" aria-hidden="true" />
            <div className="flex items-center justify-between gap-2 border-b-2 border-[var(--line)] px-4 py-3">
              <div className="flex items-center gap-2 min-w-0">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[9px] border-2 border-[var(--bd)] bg-[var(--yellow)] text-[var(--on-yellow)] shadow-[1.5px_1.5px_0_var(--sh)]">
                  <Eye className="h-3.5 w-3.5" strokeWidth={2.6} />
                </span>
                <div className="min-w-0">
                  <h3 className="truncate text-xs font-black uppercase tracking-[0.06em]">
                    Pratinjau Langsung
                  </h3>
                  <p className="truncate text-[10.5px] font-semibold text-[var(--gray)]">
                    Perubahan langsung diterapkan ke seluruh aplikasi
                  </p>
                </div>
              </div>
              <Badge variant="default" className="shrink-0">
                Live
              </Badge>
            </div>

            {/* Mini Canvas Preview */}
            <div
              className="relative space-y-3.5 p-4 sm:p-5 bg-[var(--paper)] min-w-0"
              style={patternPreviewStyle(prefs.pattern, isDark)}
            >
              {prefs.glow && (
                <div
                  className="pointer-events-none absolute inset-0"
                  style={{
                    backgroundImage:
                      "radial-gradient(circle at 90% 10%, var(--glow-1) 0%, transparent 55%), radial-gradient(circle at 8% 92%, var(--glow-2) 0%, transparent 55%)",
                  }}
                />
              )}

              {/* Mock Header Chip */}
              <div className="relative flex items-center justify-between gap-2 rounded-[16px] border-2 border-[var(--bd)] bg-[var(--surface)] p-3 shadow-[3px_3px_0_var(--sh)]">
                <div className="flex items-center gap-2.5 min-w-0">
                  <Avatar className="h-9 w-9 shrink-0 border-2 border-[var(--bd)]">
                    {user?.foto && (
                      <AvatarImage src={getFoto(user.foto)} alt={user.nama} />
                    )}
                    <AvatarFallback className="text-xs font-black">
                      {initialsName(user?.nama)}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0">
                    <div className="truncate text-xs font-black text-[var(--ink)]">
                      {user?.nama || "Pengurus OSIS"}
                    </div>
                    <div className="truncate text-[10.5px] font-bold text-[var(--gray)]">
                      {user?.jabatan || "OSIS Tarpan One"}
                    </div>
                  </div>
                </div>
                <span className="shrink-0 rounded-full border-2 border-[var(--bd)] bg-[var(--yellow)] px-2.5 py-0.5 text-[10px] font-black text-[var(--on-yellow)]">
                  {activePresetMeta.name}
                </span>
              </div>

              {/* Mock Bento Card */}
              <div className="relative overflow-hidden rounded-[18px] border-[2.5px] border-[var(--bd)] bg-[var(--surface)] shadow-[4px_4px_0_var(--sh)]">
                <div className="h-1.5 w-full border-b-2 border-[var(--bd)] bg-[var(--red)]" />
                <div className="space-y-3 p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] border-2 border-[var(--bd)] bg-[var(--yellow)] text-[var(--on-yellow)]">
                        <PiggyBank className="h-4 w-4" strokeWidth={2.5} />
                      </span>
                      <div className="min-w-0">
                        <div className="text-[9.5px] font-black uppercase tracking-wider text-[var(--gray)]">
                          Contoh Kartu
                        </div>
                        <div className="truncate text-xs font-black text-[var(--ink)]">
                          Progres Program Kerja
                        </div>
                      </div>
                    </div>
                    <span className="tabular text-sm font-black text-[var(--red)]">
                      82%
                    </span>
                  </div>

                  <div className="h-2.5 w-full overflow-hidden rounded-full border-2 border-[var(--bd)] bg-[var(--paper-2)]">
                    <div
                      className="h-full bg-[var(--red)] transition-all"
                      style={{ width: "82%" }}
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-0.5">
                    <span className="inline-flex items-center rounded-[10px] border-2 border-[var(--bd)] bg-[var(--red)] px-3 py-1 text-[11px] font-black text-white shadow-[2px_2px_0_var(--sh)]">
                      Tombol Utama
                    </span>
                    <span className="inline-flex items-center rounded-[10px] border-2 border-[var(--bd)] bg-[var(--yellow)] px-3 py-1 text-[11px] font-black text-[var(--on-yellow)] shadow-[2px_2px_0_var(--sh)]">
                      Aksen
                    </span>
                    <span className="inline-flex items-center rounded-[10px] border-2 border-[var(--bd)] bg-[var(--paper-2)] px-2.5 py-1 text-[11px] font-extrabold text-[var(--ink)]">
                      Sekunder
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Ringkasan Konfigurasi Aktif */}
            <div className="border-t-2 border-dashed border-[var(--line)] bg-[var(--surface)] p-4 space-y-3">
              <div className="grid grid-cols-2 gap-2 text-[11px]">
                <div className="rounded-[10px] border border-[var(--line)] bg-[var(--paper)] px-2.5 py-1.5">
                  <div className="text-[9.5px] font-black uppercase text-[var(--gray)]">
                    Mode
                  </div>
                  <div className="font-black text-[var(--ink)]">
                    {prefs.mode === "system"
                      ? `Sistem (${isDark ? "Gelap" : "Terang"})`
                      : prefs.mode === "dark"
                        ? "Gelap"
                        : "Terang"}
                  </div>
                </div>
                <div className="rounded-[10px] border border-[var(--line)] bg-[var(--paper)] px-2.5 py-1.5">
                  <div className="text-[9.5px] font-black uppercase text-[var(--gray)]">
                    Preset
                  </div>
                  <div className="truncate font-black text-[var(--ink)]">
                    {activePresetMeta.name}
                  </div>
                </div>
                <div className="rounded-[10px] border border-[var(--line)] bg-[var(--paper)] px-2.5 py-1.5">
                  <div className="text-[9.5px] font-black uppercase text-[var(--gray)]">
                    Kanvas
                  </div>
                  <div className="truncate font-black text-[var(--ink)]">
                    {activePatternMeta.name} · Glow {prefs.glow ? "ON" : "OFF"}
                  </div>
                </div>
                <div className="rounded-[10px] border border-[var(--line)] bg-[var(--paper)] px-2.5 py-1.5">
                  <div className="text-[9.5px] font-black uppercase text-[var(--gray)]">
                    Gaya UI
                  </div>
                  <div className="truncate font-black text-[var(--ink)]">
                    {RADIUS_OPTIONS.find((r) => r.id === prefs.radius)?.label} ·{" "}
                    {FONT_OPTIONS.find((f) => f.id === prefs.fontScale)?.label}
                  </div>
                </div>
              </div>

              <p className="text-[11px] font-semibold text-[var(--gray)]">
                {isSimulasi
                  ? "Mode Uji aktif — perubahan tema hanya berlaku sementara di perangkat ini."
                  : isSaving
                    ? "Menyimpan preferensi ke akunmu..."
                    : lastSyncedAt
                      ? "Tersinkron otomatis ke akunmu — ikut terbawa saat login di HP/perangkat lain."
                      : "Semua pengaturan disimpan ke akun & perangkat ini tanpa kedip saat reload."}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
