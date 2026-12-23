import { Keyboard } from "lucide-react";
import { OsisDetailDialog } from "@/components/osis/OsisDetailDialog";
import { Button } from "@/components/ui/button";

const SHORTCUT_GROUPS: Array<{
  title: string;
  items: Array<{ keys: string[]; label: string }>;
}> = [
  {
    title: "Buat & Unggah",
    items: [
      { keys: ["Shift", "F"], label: "Folder baru (atau Alt+N)" },
      { keys: ["Shift", "U"], label: "Unggah file" },
      { keys: ["Ctrl", "D"], label: "Duplikat item terpilih" },
    ],
  },
  {
    title: "Kelola & Clipboard",
    items: [
      { keys: ["F2"], label: "Ganti nama langsung (inline)" },
      { keys: ["Ctrl", "C"], label: "Salin item terpilih" },
      { keys: ["Ctrl", "X"], label: "Potong item terpilih" },
      { keys: ["Ctrl", "V"], label: "Tempel ke lokasi aktif" },
      { keys: ["Delete"], label: "Pindahkan ke Sampah" },
    ],
  },
  {
    title: "Navigasi & Seleksi",
    items: [
      { keys: ["Enter"], label: "Buka folder / pratinjau file" },
      { keys: ["Space"], label: "Pratinjau cepat file" },
      { keys: ["Backspace"], label: "Kembali ke folder sebelumnya" },
      { keys: ["Ctrl", "A"], label: "Pilih semua item" },
      { keys: ["↑", "↓"], label: "Geser pilihan (tahan Shift untuk rentang)" },
      { keys: ["/"], label: "Fokus pencarian (atau Ctrl+F)" },
      { keys: ["I"], label: "Buka / tutup panel detail" },
      { keys: ["Esc"], label: "Batal seleksi / kembali 1 level" },
    ],
  },
];

export interface DriveShortcutsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function DriveShortcutsDialog({
  open,
  onOpenChange,
}: DriveShortcutsDialogProps) {
  return (
    <OsisDetailDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Pintasan Keyboard"
      subtitle="Gunakan OSIS Drive lebih cepat seperti File Explorer & Google Drive"
      icon={Keyboard}
      iconTone="yellow"
      size="md"
      footer={
        <Button size="sm" onClick={() => onOpenChange(false)}>
          Mengerti
        </Button>
      }
    >
      <div className="space-y-4">
        {SHORTCUT_GROUPS.map((group) => (
          <div key={group.title} className="space-y-1.5">
            <div className="text-[10.5px] font-black uppercase tracking-[0.08em] text-[var(--gray)]">
              {group.title}
            </div>
            <div className="divide-y divide-[var(--line)] overflow-hidden rounded-[12px] border-2 border-[var(--bd)] bg-[var(--surface)]">
              {group.items.map((item) => (
                <div
                  key={item.label}
                  className="flex items-center justify-between gap-3 px-3 py-2 text-xs"
                >
                  <span className="font-semibold text-[var(--ink)]">
                    {item.label}
                  </span>
                  <span className="flex shrink-0 items-center gap-1">
                    {item.keys.map((k, idx) => (
                      <span key={k} className="inline-flex items-center gap-1">
                        {idx > 0 && (
                          <span className="text-[10px] font-bold text-[var(--gray)]">
                            +
                          </span>
                        )}
                        <kbd className="rounded-[6px] border-[1.5px] border-[var(--bd)] bg-[var(--paper-2)] px-1.5 py-0.5 font-mono text-[10.5px] font-black text-[var(--ink)] shadow-[0_1.5px_0_var(--sh)]">
                          {k}
                        </kbd>
                      </span>
                    ))}
                  </span>
                </div>
              ))}
            </div>
          </div>
        ))}
        <p className="text-[11px] font-semibold text-[var(--gray)]">
          Tips: Tarik & lepas file/folder langsung ke folder lain, breadcrumb,
          atau daftar di panel kiri untuk memindahkan dengan cepat.
        </p>
      </div>
    </OsisDetailDialog>
  );
}
