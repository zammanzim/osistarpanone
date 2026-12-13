export interface MigrasiHandoffPayload {
  accessToken: string;
  refreshToken: string;
  next: string;
}

let pendingHandoff: MigrasiHandoffPayload | null = null;

function sanitizeNextPath(raw: string): string {
  const clean = raw.trim();
  if (!clean.startsWith("/") || clean.startsWith("//")) return "/";
  if (!/^\/[a-z0-9/_-]*$/i.test(clean)) return "/";
  if (clean === "/login" || clean === "/migrasi") return "/";
  return clean;
}

/**
 * Tangkap #at=<access_token>&rt=<refresh_token>[&next=/...] dari halaman
 * osistarpanone.my.id/osis/migrasi.html ke memori sementara (BUKAN localStorage),
 * lalu langsung hapus dari URL agar token tidak tertinggal di history/address bar.
 */
export function captureMigrasiHandoffFromLocation(): MigrasiHandoffPayload | null {
  if (typeof window === "undefined") return null;
  try {
    const rawHash = window.location.hash || "";
    if (!rawHash || (!rawHash.includes("at=") && !rawHash.includes("rt="))) {
      return pendingHandoff;
    }

    const stripped = rawHash.replace(/^#/, "");
    const parts = stripped.split("&").filter(Boolean);
    let at = "";
    let rt = "";
    let next = "/";
    let touched = false;
    const rest: string[] = [];

    for (const p of parts) {
      if (p.startsWith("at=")) {
        at = decodeURIComponent(p.slice("at=".length)).trim();
        touched = true;
      } else if (p.startsWith("rt=")) {
        rt = decodeURIComponent(p.slice("rt=".length)).trim();
        touched = true;
      } else if (p.startsWith("next=")) {
        next = sanitizeNextPath(decodeURIComponent(p.slice("next=".length)));
        touched = true;
      } else {
        rest.push(p);
      }
    }

    if (touched) {
      const nextHash = rest.length > 0 ? `#${rest.join("&")}` : "";
      const nextUrl = `${window.location.pathname}${window.location.search}${nextHash}`;
      window.history.replaceState(window.history.state, "", nextUrl);
    }

    if (at.length >= 20 && rt.length >= 6) {
      pendingHandoff = {
        accessToken: at,
        refreshToken: rt,
        next,
      };
    }
  } catch {
    // Abaikan error URL/history
  }
  return pendingHandoff;
}

export function getPendingMigrasiHandoff(): MigrasiHandoffPayload | null {
  return pendingHandoff;
}

export function clearPendingMigrasiHandoff(): void {
  pendingHandoff = null;
}
