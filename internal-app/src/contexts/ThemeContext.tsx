import * as React from "react";

export type Theme = "light" | "dark";
export type ThemeMode = "light" | "dark" | "system";
export type ThemePreset =
  | "classic"
  | "ocean"
  | "emerald"
  | "violet"
  | "sunset"
  | "sakura"
  | "mono";
export type BgPattern = "dots" | "grid" | "halftone" | "minimal" | "plain";
export type UiRadius = "sharp" | "normal" | "round";
export type UiFontScale = "sm" | "md" | "lg";

export interface ThemePrefs {
  mode: ThemeMode;
  preset: ThemePreset;
  pattern: BgPattern;
  glow: boolean;
  radius: UiRadius;
  fontScale: UiFontScale;
  reduceMotion: boolean;
}

export const DEFAULT_THEME_PREFS: ThemePrefs = {
  mode: "light",
  preset: "classic",
  pattern: "dots",
  glow: true,
  radius: "normal",
  fontScale: "md",
  reduceMotion: false,
};

export interface ThemePresetMeta {
  id: ThemePreset;
  name: string;
  tagline: string;
  primary: string;
  accent: string;
  darkPrimary: string;
}

export const THEME_PRESETS: readonly ThemePresetMeta[] = [
  {
    id: "classic",
    name: "OSIS Classic",
    tagline: "Merah & kuning resmi Tarpan One",
    primary: "#e11d2e",
    accent: "#ffd11a",
    darkPrimary: "#f03042",
  },
  {
    id: "ocean",
    name: "Ocean Cobalt",
    tagline: "Biru elektrik tegas + aksen langit",
    primary: "#2563eb",
    accent: "#38bdf8",
    darkPrimary: "#3b82f6",
  },
  {
    id: "emerald",
    name: "Emerald Forest",
    tagline: "Hijau zamrud segar + lime cerah",
    primary: "#059669",
    accent: "#bef264",
    darkPrimary: "#10b981",
  },
  {
    id: "violet",
    name: "Royal Violet",
    tagline: "Ungu modern berkarakter + emas",
    primary: "#7c3aed",
    accent: "#ffd11a",
    darkPrimary: "#9333ea",
  },
  {
    id: "sunset",
    name: "Sunset Orange",
    tagline: "Oranye terakota hangat + kuning",
    primary: "#ea580c",
    accent: "#fde047",
    darkPrimary: "#f97316",
  },
  {
    id: "sakura",
    name: "Sakura Rose",
    tagline: "Magenta ceria + kuning lembut",
    primary: "#db2777",
    accent: "#fde047",
    darkPrimary: "#ec4899",
  },
  {
    id: "mono",
    name: "Monochrome Ink",
    tagline: "Hitam-putih Neo-Brutalism murni",
    primary: "#18181b",
    accent: "#facc15",
    darkPrimary: "#52525b",
  },
];

export interface BgPatternMeta {
  id: BgPattern;
  name: string;
  desc: string;
}

export const BG_PATTERNS: readonly BgPatternMeta[] = [
  {
    id: "dots",
    name: "Dot-Grid Tegas",
    desc: "Titik matriks crisp khas Neo-Brutalism",
  },
  {
    id: "grid",
    name: "Grid Buku Kotak",
    desc: "Garis kotak ala buku catatan & blueprint",
  },
  {
    id: "halftone",
    name: "Halftone Komik",
    desc: "Dot selang-seling ala cetak poster",
  },
  {
    id: "minimal",
    name: "Dot Halus",
    desc: "Titik tipis yang kalem & minimalis",
  },
  {
    id: "plain",
    name: "Polos Bersih",
    desc: "Tanpa pola titik atau garis",
  },
];

const LEGACY_THEME_KEY = "osis_theme";
const PREFS_STORAGE_KEY = "osis_theme_prefs_v1";

const VALID_MODES: readonly ThemeMode[] = ["light", "dark", "system"];
const VALID_PRESETS = new Set<string>(THEME_PRESETS.map((p) => p.id));
const VALID_PATTERNS = new Set<string>(BG_PATTERNS.map((p) => p.id));
const VALID_RADII: readonly UiRadius[] = ["sharp", "normal", "round"];
const VALID_FONTS: readonly UiFontScale[] = ["sm", "md", "lg"];

export function sanitizeThemePrefs(
  parsed: Partial<ThemePrefs> | null | undefined,
  base: ThemePrefs = DEFAULT_THEME_PREFS,
): ThemePrefs {
  if (!parsed || typeof parsed !== "object") return { ...base };
  return {
    mode: VALID_MODES.includes(parsed.mode as ThemeMode)
      ? (parsed.mode as ThemeMode)
      : base.mode,
    preset: VALID_PRESETS.has(String(parsed.preset))
      ? (parsed.preset as ThemePreset)
      : base.preset,
    pattern: VALID_PATTERNS.has(String(parsed.pattern))
      ? (parsed.pattern as BgPattern)
      : base.pattern,
    glow: typeof parsed.glow === "boolean" ? parsed.glow : base.glow,
    radius: VALID_RADII.includes(parsed.radius as UiRadius)
      ? (parsed.radius as UiRadius)
      : base.radius,
    fontScale: VALID_FONTS.includes(parsed.fontScale as UiFontScale)
      ? (parsed.fontScale as UiFontScale)
      : base.fontScale,
    reduceMotion:
      typeof parsed.reduceMotion === "boolean"
        ? parsed.reduceMotion
        : base.reduceMotion,
  };
}

function readStoredPrefs(): ThemePrefs {
  try {
    const raw = localStorage.getItem(PREFS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<ThemePrefs>;
      return sanitizeThemePrefs(parsed, DEFAULT_THEME_PREFS);
    }
    const legacy = localStorage.getItem(LEGACY_THEME_KEY);
    if (legacy === "dark") {
      return { ...DEFAULT_THEME_PREFS, mode: "dark" };
    }
  } catch {
    // Fallback default
  }
  return { ...DEFAULT_THEME_PREFS };
}

function getSystemDark(): boolean {
  try {
    return window.matchMedia("(prefers-color-scheme: dark)").matches;
  } catch {
    return false;
  }
}

function resolveIsDark(mode: ThemeMode, systemDark: boolean): boolean {
  if (mode === "dark") return true;
  if (mode === "light") return false;
  return systemDark;
}

function applyThemeToDom(prefs: ThemePrefs, isDark: boolean) {
  const root = document.documentElement;
  if (isDark) {
    root.setAttribute("data-theme", "dark");
    root.classList.add("dark");
  } else {
    root.removeAttribute("data-theme");
    root.classList.remove("dark");
  }

  if (prefs.preset === "classic") {
    root.removeAttribute("data-theme-preset");
  } else {
    root.setAttribute("data-theme-preset", prefs.preset);
  }

  root.setAttribute("data-bg-pattern", prefs.pattern);
  root.setAttribute("data-bg-glow", prefs.glow ? "on" : "off");

  if (prefs.radius === "normal") {
    root.removeAttribute("data-ui-radius");
  } else {
    root.setAttribute("data-ui-radius", prefs.radius);
  }

  if (prefs.fontScale === "md") {
    root.removeAttribute("data-ui-font");
  } else {
    root.setAttribute("data-ui-font", prefs.fontScale);
  }

  if (prefs.reduceMotion) {
    root.setAttribute("data-reduce-motion", "1");
  } else {
    root.removeAttribute("data-reduce-motion");
  }

  // Update browser/TWA status bar color
  try {
    const meta = document.querySelector<HTMLMetaElement>(
      'meta[name="theme-color"]',
    );
    if (meta) {
      if (isDark) {
        meta.content = "#111012";
      } else {
        const presetMeta = THEME_PRESETS.find((p) => p.id === prefs.preset);
        meta.content = presetMeta ? presetMeta.primary : "#e11d2e";
      }
    }
  } catch {
    // Abaikan
  }
}

interface ThemeContextValue {
  theme: Theme;
  isDark: boolean;
  prefs: ThemePrefs;
  setTheme: (theme: Theme) => void;
  toggleTheme: () => void;
  updatePrefs: (patch: Partial<ThemePrefs>) => void;
  resetPrefs: () => void;
  /** Terapkan tema yang ditarik dari DB tanpa memicu simpan balik ke DB */
  hydratePrefsFromDb: (remote: Partial<ThemePrefs>) => void;
  /** Dengarkan perubahan tema dari aksi user untuk auto-sync ke DB */
  subscribeUserThemeChange: (
    listener: (next: ThemePrefs) => void,
  ) => () => void;
}

const ThemeContext = React.createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [prefs, setPrefs] = React.useState<ThemePrefs>(readStoredPrefs);
  const [systemDark, setSystemDark] = React.useState<boolean>(getSystemDark);
  const listenersRef = React.useRef<Set<(next: ThemePrefs) => void>>(new Set());

  const notifyUserChange = React.useCallback((next: ThemePrefs) => {
    for (const fn of listenersRef.current) {
      try {
        fn(next);
      } catch {
        // Abaikan error listener
      }
    }
  }, []);

  React.useEffect(() => {
    try {
      const mq = window.matchMedia("(prefers-color-scheme: dark)");
      const onChange = (e: MediaQueryListEvent) => setSystemDark(e.matches);
      setSystemDark(mq.matches);
      mq.addEventListener("change", onChange);
      return () => mq.removeEventListener("change", onChange);
    } catch {
      return undefined;
    }
  }, []);

  const isDark = resolveIsDark(prefs.mode, systemDark);
  const theme: Theme = isDark ? "dark" : "light";

  React.useEffect(() => {
    applyThemeToDom(prefs, isDark);
    try {
      localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(prefs));
      localStorage.setItem(LEGACY_THEME_KEY, isDark ? "dark" : "light");
    } catch {
      // Abaikan bila storage penuh/diblokir
    }
  }, [prefs, isDark]);

  const setTheme = React.useCallback(
    (next: Theme) => {
      setPrefs((prev) => {
        const updated: ThemePrefs = { ...prev, mode: next };
        notifyUserChange(updated);
        return updated;
      });
    },
    [notifyUserChange],
  );

  const toggleTheme = React.useCallback(() => {
    setPrefs((prev) => {
      const currentlyDark = resolveIsDark(prev.mode, getSystemDark());
      const updated: ThemePrefs = {
        ...prev,
        mode: currentlyDark ? "light" : "dark",
      };
      notifyUserChange(updated);
      return updated;
    });
  }, [notifyUserChange]);

  const updatePrefs = React.useCallback(
    (patch: Partial<ThemePrefs>) => {
      setPrefs((prev) => {
        const updated = sanitizeThemePrefs(patch, prev);
        notifyUserChange(updated);
        return updated;
      });
    },
    [notifyUserChange],
  );

  const resetPrefs = React.useCallback(() => {
    const fresh = { ...DEFAULT_THEME_PREFS };
    setPrefs(fresh);
    notifyUserChange(fresh);
  }, [notifyUserChange]);

  const hydratePrefsFromDb = React.useCallback(
    (remote: Partial<ThemePrefs>) => {
      if (!remote || Object.keys(remote).length === 0) return;
      setPrefs((prev) => sanitizeThemePrefs(remote, prev));
    },
    [],
  );

  const subscribeUserThemeChange = React.useCallback(
    (listener: (next: ThemePrefs) => void) => {
      listenersRef.current.add(listener);
      return () => {
        listenersRef.current.delete(listener);
      };
    },
    [],
  );

  const value = React.useMemo<ThemeContextValue>(
    () => ({
      theme,
      isDark,
      prefs,
      setTheme,
      toggleTheme,
      updatePrefs,
      resetPrefs,
      hydratePrefsFromDb,
      subscribeUserThemeChange,
    }),
    [
      theme,
      isDark,
      prefs,
      setTheme,
      toggleTheme,
      updatePrefs,
      resetPrefs,
      hydratePrefsFromDb,
      subscribeUserThemeChange,
    ],
  );

  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const ctx = React.useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme harus dipakai di dalam ThemeProvider.");
  return ctx;
}
