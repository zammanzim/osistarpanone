import * as React from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Loader2,
  LogIn,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { getOsisUserByAuthId } from "@/lib/auth-api";
import { APP_CONFIG } from "@/lib/config";
import {
  captureMigrasiHandoffFromLocation,
  clearPendingMigrasiHandoff,
  getPendingMigrasiHandoff,
  type MigrasiHandoffPayload,
} from "@/lib/migrasi-handoff";
import { supabase } from "@/lib/supabase";
import { Button } from "@/components/ui/button";

type MigrasiState =
  | { status: "processing" }
  | { status: "success"; nama: string }
  | { status: "error"; title: string; message: string; isNonOsis?: boolean };

// Deduplikasi eksekusi StrictMode agar setSession tidak terpanggil dua kali
let activeMigrationPromise: Promise<{
  ok: boolean;
  nama?: string;
  next?: string;
  title?: string;
  message?: string;
  isNonOsis?: boolean;
}> | null = null;

async function runSessionHandoff(payload: MigrasiHandoffPayload) {
  const { error: setErr } = await supabase.auth.setSession({
    access_token: payload.accessToken,
    refresh_token: payload.refreshToken,
  });

  if (setErr) {
    // Mungkin token handoff sudah pernah dipakai tapi browser ini sudah punya sesi valid
    const { data: existing } = await supabase.auth.getSession();
    if (existing.session?.user?.id) {
      const existingRow = await getOsisUserByAuthId(existing.session.user.id);
      if (existingRow) {
        return {
          ok: true,
          nama: existingRow.nama || existingRow.username,
          next: payload.next || "/",
        };
      }
    }
    return {
      ok: false,
      title: "Sesi Lama Sudah Kedaluwarsa",
      message:
        "Link pindah akun sudah tidak berlaku atau pernah dipakai. Tenang — kamu tinggal masuk manual pakai username & password OSIS kamu.",
    };
  }

  const { data: sessData } = await supabase.auth.getSession();
  const authUid = sessData.session?.user?.id;
  if (!authUid) {
    return {
      ok: false,
      title: "Gagal Memindahkan Sesi",
      message:
        "Sesi akun belum terbaca. Silakan login manual pakai username & password OSIS kamu.",
    };
  }

  const osisRow = await getOsisUserByAuthId(authUid);
  if (!osisRow) {
    await supabase.auth.signOut({ scope: "local" }).catch(() => {});
    return {
      ok: false,
      isNonOsis: true,
      title: "Khusus Pengurus OSIS",
      message:
        "Akun yang kamu pakai di web lama bukan akun pengurus OSIS. Portal internal ini khusus untuk pengurus OSIS aktif.",
    };
  }

  return {
    ok: true,
    nama: osisRow.nama || osisRow.username,
    next: payload.next || "/",
  };
}

export function MigrasiPage() {
  const { isAuthenticated, loading, refreshAuth } = useAuth();
  const navigate = useNavigate();
  const [state, setState] = React.useState<MigrasiState>({
    status: "processing",
  });

  React.useEffect(() => {
    let alive = true;
    const payload =
      getPendingMigrasiHandoff() || captureMigrasiHandoffFromLocation();

    if (!payload) {
      if (loading) return;
      navigate(isAuthenticated ? "/" : "/login", { replace: true });
      return;
    }

    if (!activeMigrationPromise) {
      activeMigrationPromise = runSessionHandoff(payload).finally(() => {
        clearPendingMigrasiHandoff();
        window.setTimeout(() => {
          activeMigrationPromise = null;
        }, 1500);
      });
    }

    void activeMigrationPromise.then(async (res) => {
      if (!alive) return;
      if (!res.ok) {
        setState({
          status: "error",
          title: res.title || "Gagal Pindah Akun",
          message:
            res.message ||
            "Silakan login manual pakai username & password OSIS kamu.",
          isNonOsis: res.isNonOsis,
        });
        return;
      }

      await refreshAuth();
      if (!alive) return;

      const nama = res.nama || "Pengurus OSIS";
      setState({ status: "success", nama });
      toast.success(`Selamat datang di aplikasi baru, ${nama}!`);

      window.setTimeout(() => {
        if (alive) {
          navigate(res.next || "/", { replace: true });
        }
      }, 650);
    });

    return () => {
      alive = false;
    };
  }, [isAuthenticated, loading, navigate, refreshAuth]);

  return (
    <div className="flex min-h-dvh items-center justify-center bg-[var(--paper)] px-4 py-8 text-[var(--ink)]">
      <div className="w-full max-w-[440px] overflow-hidden rounded-[22px] border-[3px] border-[var(--bd)] bg-[var(--surface)] shadow-[6px_6px_0_var(--sh)]">
        <div
          className="h-[8px] border-b-[2.5px] border-[var(--bd)]"
          style={{
            background:
              "repeating-linear-gradient(-45deg, var(--red) 0 12px, var(--inv-bg) 12px 24px, var(--yellow) 24px 36px, var(--inv-bg) 36px 48px)",
          }}
          aria-hidden="true"
        />

        <div className="flex flex-col items-center p-6 text-center sm:p-7">
          {state.status === "processing" && (
            <>
              <span className="mb-4 flex h-14 w-14 items-center justify-center rounded-[16px] border-[2.5px] border-[var(--bd)] bg-[var(--yellow)] text-[var(--on-yellow)] shadow-[3px_3px_0_var(--sh)]">
                <Loader2 className="h-7 w-7 animate-spin" strokeWidth={2.5} />
              </span>
              <span className="inline-flex items-center gap-1 text-[11px] font-black uppercase tracking-[0.1em] text-[var(--red)]">
                <Sparkles className="h-3.5 w-3.5" />
                Auto-Login Migrasi
              </span>
              <h1 className="mt-1 text-xl font-black tracking-[-0.02em]">
                Menyiapkan Akun Kamu...
              </h1>
              <p className="mt-1.5 text-xs font-semibold leading-relaxed text-[var(--gray)]">
                Memindahkan sesi pengurus OSIS dari web lama ke aplikasi baru.
                Tunggu sebentar ya.
              </p>
            </>
          )}

          {state.status === "success" && (
            <>
              <span className="mb-4 flex h-14 w-14 items-center justify-center rounded-[16px] border-[2.5px] border-[var(--bd)] bg-[var(--tone-green-bg)] text-[var(--tone-green-fg)] shadow-[3px_3px_0_var(--sh)]">
                <CheckCircle2 className="h-7 w-7" strokeWidth={2.5} />
              </span>
              <span className="text-[11px] font-black uppercase tracking-[0.1em] text-[var(--green)]">
                Berhasil Masuk
              </span>
              <h1 className="mt-1 text-xl font-black tracking-[-0.02em]">
                Halo, {state.nama}!
              </h1>
              <p className="mt-1.5 text-xs font-semibold leading-relaxed text-[var(--gray)]">
                Akun kamu sudah aktif di OSIS TARPAN ONE versi baru. Mengarahkan
                ke dashboard...
              </p>
            </>
          )}

          {state.status === "error" && (
            <>
              <span className="mb-4 flex h-14 w-14 items-center justify-center rounded-[16px] border-[2.5px] border-[var(--bd)] bg-[var(--tone-red-bg)] text-[var(--tone-red-fg)] shadow-[3px_3px_0_var(--sh)]">
                <AlertCircle className="h-7 w-7" strokeWidth={2.5} />
              </span>
              <h1 className="text-xl font-black tracking-[-0.02em]">
                {state.title}
              </h1>
              <p className="mt-1.5 text-xs font-semibold leading-relaxed text-[var(--gray)]">
                {state.message}
              </p>

              <div className="mt-5 flex w-full flex-col gap-2">
                {!state.isNonOsis && (
                  <Button asChild size="lg" className="min-h-[44px] w-full font-black">
                    <Link to="/login" replace>
                      <LogIn className="h-4 w-4" strokeWidth={2.5} />
                      <span>Masuk Manual</span>
                    </Link>
                  </Button>
                )}
                <a
                  href={APP_CONFIG.PUBLIC_SITE_URL}
                  className="inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-[12px] border-2 border-[var(--bd)] bg-[var(--paper-2)] px-4 text-xs font-extrabold text-[var(--ink)] shadow-[2px_2px_0_var(--sh)] transition-transform active:translate-x-[1px] active:translate-y-[1px] active:shadow-none"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>Kembali ke Beranda Publik</span>
                </a>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
