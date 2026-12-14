import type { Dispatch, ReactNode, SetStateAction } from "react";
import {
  Dices,
  Eye,
  EyeOff,
  GraduationCap,
  Loader2,
  Pencil,
  Save,
  UserCog,
  UserPlus,
} from "lucide-react";
import type { SuperAdminUserRow } from "@/api/superadmin";
import {
  OsisDropdown,
  type OsisDropdownOption,
} from "@/components/osis/OsisDropdown";
import { OsisSheet } from "@/components/osis/OsisSheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  generateTempPassword,
  type UserFormState,
} from "./superadmin-users-helpers";

export interface UserFormSheetProps {
  open: boolean;
  editingUser: SuperAdminUserRow | null;
  form: UserFormState;
  onFormChange: Dispatch<SetStateAction<UserFormState>>;
  showPw: boolean;
  onShowPwChange: Dispatch<SetStateAction<boolean>>;
  hasSekbidOptions: boolean;
  jabatanOptions: OsisDropdownOption[];
  angkatanFormOptions: OsisDropdownOption[];
  isPending: boolean;
  onClose: () => void;
  onSave: () => void;
  draftBanner?: ReactNode;
}

export function UserFormSheet({
  open,
  editingUser,
  form,
  onFormChange,
  showPw,
  onShowPwChange,
  hasSekbidOptions,
  jabatanOptions,
  angkatanFormOptions,
  isPending,
  onClose,
  onSave,
  draftBanner,
}: UserFormSheetProps) {
  const canEditPassword = !editingUser || !editingUser.tertaut;

  return (
    <OsisSheet
      open={open}
      onOpenChange={(o) => !o && !isPending && onClose()}
      title={editingUser ? "Edit Akun OSIS" : "Tambah Akun OSIS"}
      subtitle="Atur username login, nama lengkap, jabatan (sekbid otomatis), angkatan, dan password awal."
      icon={editingUser ? Pencil : UserPlus}
      iconTone="red"
      size="wide"
      onSubmitShortcut={() => {
        if (!isPending) onSave();
      }}
      footer={
        <>
          <Button
            type="button"
            variant="outline"
            disabled={isPending}
            onClick={onClose}
          >
            Batal
          </Button>
          <Button type="button" disabled={isPending} onClick={onSave}>
            {isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            <span>{editingUser ? "Simpan Perubahan" : "Buat Akun"}</span>
          </Button>
        </>
      }
    >
      {draftBanner && <div className="mb-3">{draftBanner}</div>}
      <div className="osis-fcols">
        <div className="osis-fsec">
          <div className="osis-fsec-head">
            <span className="osis-fsec-lbl">
              <UserCog className="h-3.5 w-3.5 text-[var(--red)]" />
              <span>Akun &amp; Identitas</span>
            </span>
            <span className="osis-fsec-tag">Wajib</span>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="saUsername">Username Login</Label>
            <Input
              id="saUsername"
              value={form.username}
              onChange={(e) =>
                onFormChange((f) => ({ ...f, username: e.target.value }))
              }
              placeholder="3-30 karakter: huruf, angka, titik, _ atau -"
              maxLength={30}
              autoComplete="off"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="saNama">Nama Lengkap</Label>
            <Input
              id="saNama"
              value={form.nama}
              onChange={(e) =>
                onFormChange((f) => ({ ...f, nama: e.target.value }))
              }
              placeholder="cth: Asep Muhammad"
              maxLength={80}
            />
          </div>

          {canEditPassword ? (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="saPassword">
                  {editingUser
                    ? "Password Awal Baru (opsional)"
                    : "Password Awal (min. 6, buat login pertama)"}
                </Label>
                <button
                  type="button"
                  onClick={() => {
                    const pw = generateTempPassword();
                    onFormChange((f) => ({ ...f, password: pw }));
                    onShowPwChange(true);
                  }}
                  className="inline-flex items-center gap-1 text-[11px] font-black text-[var(--red)] hover:underline cursor-pointer"
                >
                  <Dices className="h-3 w-3" />
                  Generate Acak
                </button>
              </div>
              <div className="relative">
                <Input
                  id="saPassword"
                  type={showPw ? "text" : "password"}
                  value={form.password}
                  onChange={(e) =>
                    onFormChange((f) => ({ ...f, password: e.target.value }))
                  }
                  placeholder={
                    editingUser
                      ? "Kosongkan kalau tidak diubah"
                      : "Minimal 6 karakter (boleh kosong)"
                  }
                  maxLength={100}
                  className="pr-10"
                />
                <button
                  type="button"
                  aria-label={
                    showPw ? "Sembunyikan password" : "Lihat password"
                  }
                  onClick={() => onShowPwChange((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--gray)] hover:text-[var(--ink)] cursor-pointer"
                >
                  {showPw ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>
          ) : (
            <div className="rounded-[12px] border-2 border-[var(--bd)] bg-[var(--tone-blue-bg)] p-3 text-xs font-bold text-[var(--tone-blue-fg)]">
              Akun ini sudah tertaut ke Supabase Auth — password diubah langsung
              oleh pemilik akun melalui halaman Profil.
            </div>
          )}
        </div>

        <div className="osis-fsec">
          <div className="osis-fsec-head">
            <span className="osis-fsec-lbl">
              <GraduationCap className="h-3.5 w-3.5 text-[var(--red)]" />
              <span>Jabatan &amp; Angkatan</span>
            </span>
            <span className="osis-fsec-tag">Organisasi</span>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="saJabatan">
              Jabatan / Seksi Bidang (sekbid otomatis)
            </Label>
            {hasSekbidOptions ? (
              <OsisDropdown
                id="saJabatan"
                value={form.jabatan}
                onChange={(v) => onFormChange((f) => ({ ...f, jabatan: v }))}
                options={jabatanOptions}
              />
            ) : (
              <Input
                id="saJabatan"
                value={form.jabatan}
                onChange={(e) =>
                  onFormChange((f) => ({ ...f, jabatan: e.target.value }))
                }
                placeholder="cth: Ketua Sekbid 1 / Bendahara / Pembina"
                maxLength={80}
              />
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="saAngkatan">Angkatan / Periode</Label>
            <OsisDropdown
              id="saAngkatan"
              value={form.angkatan_id}
              onChange={(v) => onFormChange((f) => ({ ...f, angkatan_id: v }))}
              options={angkatanFormOptions}
            />
          </div>

          <div className="rounded-[12px] border-2 border-dashed border-[var(--line)] bg-[var(--paper-2)] p-3 text-[11.5px] font-semibold leading-relaxed text-[var(--gray)]">
            Setelah akun dibuat, klik tombol{" "}
            <b className="text-[var(--ink)]">Atur Akses</b> di kartu pengurus
            untuk menerapkan preset role (BPH, Sekretaris, Bendahara, Pubdok,
            dll) dalam 1 klik.
          </div>
        </div>
      </div>
    </OsisSheet>
  );
}
