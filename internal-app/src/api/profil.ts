import { emailUntukOsis, getOsisUserById } from "@/lib/auth-api";
import { hapusMediaR2, uploadMediaR2 } from "@/lib/r2";
import { cekOk, supabase } from "@/lib/supabase";
import type { OsisUser } from "@/types/auth";

export async function updateOsisProfil(params: {
  userId: number;
  nama: string;
  bio: string;
  fotoLama: string;
  fotoDihapus: boolean;
  pendingFile: File | null;
}): Promise<{ nama: string; bio: string; foto: string }> {
  let fotoBaru = params.fotoDihapus ? "" : params.fotoLama;
  let uploadedPath = "";

  if (params.pendingFile) {
    const ext = (params.pendingFile.name.split(".").pop() || "jpg").toLowerCase();
    const path = `profil/profil-${params.userId}-${Date.now()}.${ext}`;
    await uploadMediaR2(params.pendingFile, path);
    uploadedPath = path;
    fotoBaru = path;
  }

  try {
    const { data, error } = await supabase.rpc("update_osis_profil", {
      p_user_id: params.userId,
      p_nama: params.nama.trim(),
      p_bio: params.bio.trim(),
      p_foto: fotoBaru,
    });
    if (error) throw error;
    cekOk(data);
  } catch (err) {
    if (uploadedPath) {
      await hapusMediaR2(uploadedPath).catch(() => {});
    }
    throw err;
  }

  if (params.fotoLama && params.fotoLama !== fotoBaru) {
    await hapusMediaR2(params.fotoLama).catch(() => {});
  }

  return { nama: params.nama.trim(), bio: params.bio.trim(), foto: fotoBaru };
}

export async function gantiOsisUsername(
  userId: number,
  username: string,
): Promise<void> {
  const { data, error } = await supabase.rpc("ganti_osis_username", {
    p_user_id: userId,
    p_username: username.trim(),
  });
  if (error) throw error;
  cekOk(data);
}

export async function gantiOsisPassword(
  user: OsisUser,
  oldPassword: string,
  newPassword: string,
): Promise<void> {
  let email = emailUntukOsis(user);
  if (!user.auth_email) {
    const fresh = await getOsisUserById(user.id).catch(() => null);
    if (fresh?.auth_email) email = fresh.auth_email;
  }

  const cek = await supabase.auth.signInWithPassword({
    email,
    password: oldPassword,
  });
  if (cek.error) {
    throw new Error("Password lama salah.");
  }

  const { error } = await supabase.auth.updateUser({ password: newPassword });
  if (error) throw error;
}
