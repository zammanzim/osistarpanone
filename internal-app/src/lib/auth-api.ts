import type { AngkatanItem, OsisAkses, OsisUser } from "@/types/auth";
import { APP_CONFIG } from "./config";
import { supabase } from "./supabase";

const OSIS_SELECT =
  "id, username, nama, jabatan, foto, bio, angkatan, angkatan_id, auth_id, auth_email";

export function emailUntukOsis(row: Pick<OsisUser, "id" | "auth_email">): string {
  const tersimpan = String(row.auth_email || "").trim();
  if (tersimpan && tersimpan.includes("@")) return tersimpan;
  return emailKlaimOsis(row.id);
}

export function emailKlaimOsis(id: number): string {
  return `osis-${id}@${APP_CONFIG.AUTH_EMAIL_DOMAIN}`;
}

function normalizeOsisRow(row: Record<string, unknown> | null): OsisUser | null {
  if (!row || !row.id) return null;
  return {
    id: Number(row.id),
    username: String(row.username || ""),
    nama: String(row.nama || ""),
    jabatan: (row.jabatan as string | null) ?? null,
    foto: (row.foto as string | null) ?? null,
    bio: (row.bio as string | null) ?? null,
    angkatan: (row.angkatan as string | null) ?? null,
    angkatan_id: row.angkatan_id ? Number(row.angkatan_id) : null,
    auth_id: (row.auth_id as string | null) ?? null,
    auth_email: (row.auth_email as string | null) ?? null,
    mode: "osis",
  };
}

export interface OsisLoginLookup extends OsisUser {
  sudah_tertaut?: boolean;
}

export async function getOsisUser(
  username: string,
): Promise<OsisLoginLookup | null> {
  const { data: rpcData, error: rpcErr } = await supabase.rpc(
    "cari_osis_login",
    { p_username: username.trim() },
  );
  if (!rpcErr) {
    const raw = (rpcData as Record<string, unknown> | null) || null;
    const base = normalizeOsisRow(raw);
    if (!base) return null;
    return {
      ...base,
      sudah_tertaut:
        typeof raw?.sudah_tertaut === "boolean"
          ? raw.sudah_tertaut
          : Boolean(base.auth_id),
    };
  }
  if (
    !/cari_osis_login|PGRST202|42883|not found|does not exist/i.test(
      String(rpcErr.message || ""),
    )
  ) {
    throw rpcErr;
  }

  const { data, error } = await supabase
    .from("osis_users")
    .select(OSIS_SELECT)
    .eq("username", username.trim())
    .maybeSingle();
  if (error) throw error;
  const base = normalizeOsisRow((data as Record<string, unknown>) || null);
  return base ? { ...base, sudah_tertaut: Boolean(base.auth_id) } : null;
}

export async function getOsisUserById(id: number): Promise<OsisUser | null> {
  const { data, error } = await supabase
    .from("osis_users")
    .select(OSIS_SELECT)
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  return normalizeOsisRow((data as Record<string, unknown>) || null);
}

export async function getOsisUserByAuthId(
  authId: string,
): Promise<OsisUser | null> {
  if (!authId) return null;
  const { data, error } = await supabase
    .from("osis_users")
    .select(OSIS_SELECT)
    .eq("auth_id", authId)
    .maybeSingle();
  if (error) throw error;
  return normalizeOsisRow((data as Record<string, unknown>) || null);
}

export async function aksesSaya(userId: number): Promise<OsisAkses> {
  const { data, error } = await supabase.rpc("akses_saya", {
    p_user_id: userId,
  });
  if (error) throw error;
  const raw = (data || {}) as Partial<OsisAkses>;
  return {
    halaman: Array.isArray(raw.halaman) ? raw.halaman : [],
    sekbid_id: raw.sekbid_id ? Number(raw.sekbid_id) : null,
    sekbid_nama: raw.sekbid_nama || null,
    super: !!raw.super,
    angkatan_id: raw.angkatan_id ? Number(raw.angkatan_id) : null,
    angkatan: String(raw.angkatan || ""),
    lintas_angkatan: !!raw.lintas_angkatan,
  };
}

export async function getAngkatanList(): Promise<AngkatanItem[]> {
  const { data, error } = await supabase.rpc("angkatan_list");
  if (error) {
    if (
      /angkatan_list|PGRST202|42883|does not exist/i.test(
        String(error.message || ""),
      )
    ) {
      return [];
    }
    throw error;
  }
  if (data && typeof data === "object" && "error" in data) {
    const errVal = String((data as { error: unknown }).error);
    if (errVal === "ERR_NO_AUTH") return [];
    throw new Error(errVal);
  }
  return Array.isArray(data) ? (data as AngkatanItem[]) : [];
}

/**
 * Alur login khusus pengurus OSIS (identik dengan login.js):
 * - Cek baris osis_users lewat cari_osis_login
 * - Sign in pakai auth_email (fallback ke osis-<id>@domain)
 * - Self-heal / klaim mandiri via migrasi_link_auth bila belum tertaut
 * - Tolak akun non-OSIS dengan pesan jelas
 */
export async function loginOsisWithUsername(
  usernameInput: string,
  password: string,
): Promise<{ user: OsisUser; akses: OsisAkses }> {
  const username = usernameInput.trim();
  if (!username) throw new Error("Username diisi dulu yaa.");
  if (!password) throw new Error("Password diisi dulu yaa.");

  const row = await getOsisUser(username);
  if (!row) {
    throw new Error(
      "Akun OSIS tidak ditemukan. Portal ini khusus pengurus OSIS aktif.",
    );
  }

  const email = emailUntukOsis(row);
  const emailKlaim = emailKlaimOsis(row.id);
  const sudahTertaut = Boolean(row.auth_id || row.sudah_tertaut);
  let verifiedUser: OsisUser | null = null;

  // 1) Coba signIn normal
  let signInRes = await supabase.auth.signInWithPassword({ email, password });

  // 1b) Fallback ke email klaim bila auth_email belum tersinkron
  if (signInRes.error && email !== emailKlaim) {
    const fallbackRes = await supabase.auth.signInWithPassword({
      email: emailKlaim,
      password,
    });
    if (!fallbackRes.error) signInRes = fallbackRes;
  }

  if (!signInRes.error && signInRes.data.session) {
    const sesi = signInRes.data.session;
    const uid = sesi.user.id;
    const mailSesi = String(sesi.user.email || "").toLowerCase();

    let tertautKeSesi = Boolean(row.auth_id && row.auth_id === uid);
    if (!tertautKeSesi && !row.auth_id) {
      // cari_osis_login ringkas tidak mengirim auth_id ke anon; verifikasi via sesi authenticated
      const authedRow = await getOsisUserByAuthId(uid);
      if (authedRow && authedRow.id === row.id) {
        tertautKeSesi = true;
        verifiedUser = authedRow;
      }
    }

    if (!tertautKeSesi) {
      if (mailSesi === emailKlaim.toLowerCase()) {
        const { data: hasil, error: eLink } = await supabase.rpc(
          "migrasi_link_auth",
          {
            p_username: username,
            p_password: password,
            p_email: emailKlaim,
          },
        );
        if (eLink || hasil !== "OK") {
          await supabase.auth.signOut({ scope: "local" }).catch(() => {});
          if (hasil === "ERR_SUDAH") {
            throw new Error(
              "Kamu masuk pakai akun duplikat. Pakai password aslimu, atau hubungi admin.",
            );
          }
          throw new Error(
            "Akun login belum tertaut ke data OSIS. Hubungi admin untuk reset.",
          );
        }
      } else {
        await supabase.auth.signOut({ scope: "local" }).catch(() => {});
        throw new Error(
          "Akun login belum tertaut ke data OSIS. Hubungi admin untuk reset.",
        );
      }
    }
  } else {
    // Baris sudah tertaut auth_id => password salah
    if (sudahTertaut) {
      throw new Error("Password salah, coba lagi!");
    }

    // 2) Belum termigrasi: klaim mandiri
    const su = await supabase.auth.signUp({ email: emailKlaim, password });
    const sudahAda =
      !!su.error &&
      /already|registered|exists|duplicate/i.test(su.error.message || "");
    if (su.error && !sudahAda) {
      if (
        /at least|too short|minimum|password.*length|length.*password/i.test(
          su.error.message || "",
        )
      ) {
        throw new Error(
          "Password lamamu terlalu pendek untuk sistem baru. Hubungi admin untuk reset.",
        );
      }
      throw new Error("Gagal mengaktifkan akun. Hubungi admin.");
    }
    if (sudahAda) {
      throw new Error("Password salah, coba lagi!");
    }

    if (!su.data.session) {
      const s2 = await supabase.auth.signInWithPassword({
        email: emailKlaim,
        password,
      });
      if (s2.error || !s2.data.session) {
        throw new Error("Gagal mengaktifkan akun. Hubungi admin.");
      }
    }

    const { data: hasil, error: eLink } = await supabase.rpc(
      "migrasi_link_auth",
      {
        p_username: username,
        p_password: password,
        p_email: emailKlaim,
      },
    );
    if (eLink || hasil !== "OK") {
      await supabase.auth.signOut({ scope: "local" }).catch(() => {});
      throw new Error("Password salah, coba lagi!");
    }
  }

  const fresh = verifiedUser || (await getOsisUserById(row.id));
  if (!fresh) {
    await supabase.auth.signOut({ scope: "local" }).catch(() => {});
    throw new Error("Akun tidak terdaftar sebagai OSIS.");
  }

  const akses = await aksesSaya(fresh.id);
  const mergedUser: OsisUser = {
    ...fresh,
    angkatan_id: akses.angkatan_id ?? fresh.angkatan_id,
    angkatan: akses.angkatan || fresh.angkatan,
    lintas_angkatan: akses.lintas_angkatan,
  };

  return { user: mergedUser, akses };
}
