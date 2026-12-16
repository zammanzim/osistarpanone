import { emailUntukOsis, getOsisUserById } from "@/lib/auth-api";
import { hapusMediaR2, uploadMediaR2 } from "@/lib/r2";
import { cekOk, supabase } from "@/lib/supabase";
import { formatRupiah } from "@/lib/utils";
import type { OsisUser } from "@/types/auth";
import { fetchAbsensiList } from "./absensi";
import { normalizeAgendaFotos, type AgendaRow } from "./agenda";
import { normalizeLampiran } from "./notulensi";
import { fetchTabunganList, nilaiTabungan } from "./tabungan";
import {
  fetchNamaSayaIdentities,
  fetchUangKasSetoran,
  normNama,
} from "./uang-kas";

export type ProfilUploadKind =
  | "agenda"
  | "poster"
  | "notulensi"
  | "informasi"
  | "keuangan";

export interface ProfilUploadItem {
  uid: string;
  id: number;
  kind: ProfilUploadKind;
  kindLabel: string;
  to: string;
  title: string;
  subtitle: string;
  description: string;
  dateLabel: string;
  createdAt: string;
  photos: string[];
}

export interface ProfilStatsSummary {
  tabunganSaldo: number;
  uangKasTotal: number;
  absensiHadir: number;
  absensiIzin: number;
  absensiSakit: number;
  absensiAlpha: number;
  absensiTotal: number;
  absensiPct: number | null;
}

export interface ProfilBundle {
  uploads: ProfilUploadItem[];
  stats: ProfilStatsSummary;
}

async function safe<T>(promise: PromiseLike<T>, fallback: T): Promise<T> {
  try {
    return await promise;
  } catch {
    return fallback;
  }
}

function isImagePath(path: string): boolean {
  const clean = path.split("?")[0].toLowerCase();
  return /\.(jpe?g|png|webp|gif|avif|heic|bmp)$/.test(clean);
}

function fmtTanggalMini(raw: string | null | undefined): string {
  if (!raw) return "";
  try {
    return new Date(raw).toLocaleDateString("id-ID", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  } catch {
    return String(raw).slice(0, 10);
  }
}

function sortTimestampOf(item: { createdAt: string; dateLabel: string }): number {
  const t = new Date(item.createdAt).getTime();
  return Number.isNaN(t) ? 0 : t;
}

export async function fetchProfilBundle(params: {
  userId: number;
  userNama?: string | null;
  userUsername?: string | null;
  angkatanId: number | null;
  isSimulasi?: boolean;
}): Promise<ProfilBundle> {
  const { userId, userNama, userUsername, angkatanId, isSimulasi } = params;
  const namaTrim = (userNama || "").trim();

  const [
    identities,
    agendaById,
    agendaByNama,
    posterById,
    posterByNama,
    notulensiRows,
    informasiRows,
    kasRows,
    tabunganRows,
    uangKasRows,
    absensiRes,
  ] = await Promise.all([
    safe(
      fetchNamaSayaIdentities({
        userId,
        userNama,
        userUsername,
        angkatanId,
        isSimulasi,
      }),
      [],
    ),
    safe(
      (() => {
        let q = supabase
          .from("sekbid_agenda")
          .select(
            "id, sekbid_id, judul, deskripsi, tanggal, lokasi, status, fotos, pengunggah, created_at, angkatan_id",
          )
          .eq("created_by", userId)
          .order("created_at", { ascending: false })
          .range(0, 39);
        if (angkatanId && angkatanId > 0) q = q.eq("angkatan_id", angkatanId);
        return q.then((r) => (r.data || []) as AgendaRow[]);
      })(),
      [],
    ),
    namaTrim
      ? safe(
          (() => {
            let q = supabase
              .from("sekbid_agenda")
              .select(
                "id, sekbid_id, judul, deskripsi, tanggal, lokasi, status, fotos, pengunggah, created_at, angkatan_id",
              )
              .eq("pengunggah", namaTrim)
              .order("created_at", { ascending: false })
              .range(0, 39);
            if (angkatanId && angkatanId > 0) q = q.eq("angkatan_id", angkatanId);
            return q.then((r) => (r.data || []) as AgendaRow[]);
          })(),
          [],
        )
      : Promise.resolve([] as AgendaRow[]),
    safe(
      (() => {
        let q = supabase
          .from("poster")
          .select("id, judul, caption, foto, pengunggah, created_at, angkatan_id")
          .eq("created_by", userId)
          .order("created_at", { ascending: false })
          .range(0, 39);
        if (angkatanId && angkatanId > 0) q = q.eq("angkatan_id", angkatanId);
        return q.then(
          (r) =>
            (r.data || []) as Array<{
              id: number;
              judul: string | null;
              caption: string | null;
              foto: string;
              pengunggah: string | null;
              created_at: string;
            }>,
        );
      })(),
      [],
    ),
    namaTrim
      ? safe(
          (() => {
            let q = supabase
              .from("poster")
              .select("id, judul, caption, foto, pengunggah, created_at, angkatan_id")
              .eq("pengunggah", namaTrim)
              .order("created_at", { ascending: false })
              .range(0, 39);
            if (angkatanId && angkatanId > 0) q = q.eq("angkatan_id", angkatanId);
            return q.then(
              (r) =>
                (r.data || []) as Array<{
                  id: number;
                  judul: string | null;
                  caption: string | null;
                  foto: string;
                  pengunggah: string | null;
                  created_at: string;
                }>,
            );
          })(),
          [],
        )
      : Promise.resolve([]),
    safe(
      (() => {
        let q = supabase
          .from("rapat_notulensi")
          .select(
            "id, judul, tanggal, lokasi, divisi, isi_pembahasan, lampiran, created_at, angkatan_id",
          )
          .eq("created_by", userId)
          .order("created_at", { ascending: false })
          .range(0, 29);
        if (angkatanId && angkatanId > 0) q = q.eq("angkatan_id", angkatanId);
        return q.then(
          (r) =>
            (r.data || []) as Array<{
              id: number;
              judul: string;
              tanggal: string;
              lokasi: string;
              divisi: string;
              isi_pembahasan: string;
              lampiran: unknown;
              created_at: string;
            }>,
        );
      })(),
      [],
    ),
    safe(
      (() => {
        let q = supabase
          .from("informasi")
          .select(
            "id, judul, subjudul, pembuka, tanggal, tempat, created_at, angkatan_id",
          )
          .eq("created_by", userId)
          .order("created_at", { ascending: false })
          .range(0, 29);
        if (angkatanId && angkatanId > 0) q = q.eq("angkatan_id", angkatanId);
        return q.then(
          (r) =>
            (r.data || []) as Array<{
              id: number;
              judul: string;
              subjudul: string | null;
              pembuka: string | null;
              tanggal: string | null;
              tempat: string | null;
              created_at: string;
            }>,
        );
      })(),
      [],
    ),
    safe(
      (() => {
        let q = supabase
          .from("osis_kas")
          .select(
            "id, jenis, tanggal, keterangan, kategori, nominal, catatan, bukti_path, created_at, angkatan_id",
          )
          .eq("created_by", userId)
          .is("uang_kas_setoran_id", null)
          .order("created_at", { ascending: false })
          .range(0, 29);
        if (angkatanId && angkatanId > 0) q = q.eq("angkatan_id", angkatanId);
        return q.then(
          (r) =>
            (r.data || []) as Array<{
              id: number;
              jenis: string;
              tanggal: string;
              keterangan: string;
              kategori: string | null;
              nominal: number;
              catatan: string | null;
              bukti_path: string | null;
              created_at: string;
            }>,
        );
      })(),
      [],
    ),
    safe(fetchTabunganList(angkatanId), []),
    safe(fetchUangKasSetoran(angkatanId), []),
    safe(fetchAbsensiList("rutin", angkatanId), {
      rows: [],
      belumMigrasi: false,
    }),
  ]);

  // 1. Gabung & dedup semua aksi upload terakhir user
  const uploads: ProfilUploadItem[] = [];

  const seenAgenda = new Set<number>();
  for (const ag of [...agendaById, ...agendaByNama]) {
    if (seenAgenda.has(ag.id)) continue;
    seenAgenda.add(ag.id);
    const fotos = normalizeAgendaFotos(ag.fotos).map((f) => f.path);
    uploads.push({
      uid: `agenda-${ag.id}`,
      id: ag.id,
      kind: "agenda",
      kindLabel: "Agenda",
      to: "/agenda",
      title: ag.judul || "Agenda OSIS",
      subtitle: [ag.lokasi, fmtTanggalMini(ag.tanggal || ag.created_at)]
        .filter(Boolean)
        .join(" · "),
      description: ag.deskripsi || "",
      dateLabel: fmtTanggalMini(ag.tanggal || ag.created_at),
      createdAt: ag.created_at || ag.tanggal || "",
      photos: fotos,
    });
  }

  const seenPoster = new Set<number>();
  for (const p of [...posterById, ...posterByNama]) {
    if (seenPoster.has(p.id)) continue;
    seenPoster.add(p.id);
    uploads.push({
      uid: `poster-${p.id}`,
      id: p.id,
      kind: "poster",
      kindLabel: "Poster",
      to: "/poster",
      title: p.judul || "Poster OSIS",
      subtitle: fmtTanggalMini(p.created_at),
      description: p.caption || "",
      dateLabel: fmtTanggalMini(p.created_at),
      createdAt: p.created_at || "",
      photos: p.foto ? [p.foto] : [],
    });
  }

  for (const n of notulensiRows) {
    const imgs = normalizeLampiran(n.lampiran)
      .map((l) => l.path)
      .filter((p) => Boolean(p) && isImagePath(p));
    uploads.push({
      uid: `notulensi-${n.id}`,
      id: n.id,
      kind: "notulensi",
      kindLabel: "Notulen",
      to: `/notulensi/${n.id}`,
      title: n.judul || "Notulensi Rapat",
      subtitle: [n.divisi || n.lokasi, fmtTanggalMini(n.tanggal || n.created_at)]
        .filter(Boolean)
        .join(" · "),
      description: n.isi_pembahasan || "",
      dateLabel: fmtTanggalMini(n.tanggal || n.created_at),
      createdAt: n.created_at || n.tanggal || "",
      photos: imgs,
    });
  }

  for (const inf of informasiRows) {
    uploads.push({
      uid: `informasi-${inf.id}`,
      id: inf.id,
      kind: "informasi",
      kindLabel: "Info",
      to: `/informasi/${inf.id}`,
      title: inf.judul || "Informasi OSIS",
      subtitle: [inf.subjudul || inf.tempat, fmtTanggalMini(inf.created_at)]
        .filter(Boolean)
        .join(" · "),
      description: inf.pembuka || "",
      dateLabel: fmtTanggalMini(inf.created_at),
      createdAt: inf.created_at || "",
      photos: [],
    });
  }

  for (const k of kasRows) {
    const isMasuk = k.jenis === "masuk";
    uploads.push({
      uid: `keuangan-${k.id}`,
      id: k.id,
      kind: "keuangan",
      kindLabel: isMasuk ? "Kas Masuk" : "Kas Keluar",
      to: "/keuangan",
      title: k.keterangan || "Catatan Keuangan",
      subtitle: [
        `${isMasuk ? "+" : "-"}${formatRupiah(Number(k.nominal) || 0)}`,
        k.kategori,
        fmtTanggalMini(k.tanggal || k.created_at),
      ]
        .filter(Boolean)
        .join(" · "),
      description: k.catatan || "",
      dateLabel: fmtTanggalMini(k.tanggal || k.created_at),
      createdAt: k.created_at || k.tanggal || "",
      photos: k.bukti_path && isImagePath(k.bukti_path) ? [k.bukti_path] : [],
    });
  }

  uploads.sort((a, b) => sortTimestampOf(b) - sortTimestampOf(a));

  // 2. Hitung statistik pribadi (cocokkan semua variasi nama user)
  const idSet = new Set<string>(
    [...identities, userNama, userUsername]
      .map((x) => normNama(x))
      .filter(Boolean),
  );
  const isMe = (n: string | null | undefined) => {
    const key = normNama(n);
    return Boolean(key && idSet.has(key));
  };

  let tabunganSaldo = 0;
  for (const row of tabunganRows) {
    if (isMe(row.nama)) {
      tabunganSaldo += nilaiTabungan(row);
    }
  }

  let uangKasTotal = 0;
  for (const row of uangKasRows) {
    if (isMe(row.nama)) {
      uangKasTotal += Number(row.nominal) || 0;
    }
  }

  let absensiHadir = 0;
  let absensiIzin = 0;
  let absensiSakit = 0;
  let absensiAlpha = 0;
  for (const row of absensiRes.rows || []) {
    if (!isMe(row.nama)) continue;
    const st = String(row.status || "").toLowerCase();
    if (st === "hadir") absensiHadir++;
    else if (st === "izin") absensiIzin++;
    else if (st === "sakit") absensiSakit++;
    else if (st === "alpha" || st === "alpa") absensiAlpha++;
  }
  const absensiTotal = absensiHadir + absensiIzin + absensiSakit + absensiAlpha;
  const absensiPct =
    absensiTotal > 0 ? Math.round((absensiHadir / absensiTotal) * 100) : null;

  return {
    uploads,
    stats: {
      tabunganSaldo,
      uangKasTotal,
      absensiHadir,
      absensiIzin,
      absensiSakit,
      absensiAlpha,
      absensiTotal,
      absensiPct,
    },
  };
}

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

  // Hanya hapus file upload pribadi di folder profil/ (jangan hapus foto dari tabel pengurus/anggota)
  if (
    params.fotoLama &&
    params.fotoLama !== fotoBaru &&
    params.fotoLama.replace(/^\/+/, "").startsWith("profil/")
  ) {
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
