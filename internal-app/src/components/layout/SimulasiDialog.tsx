import * as React from "react";
import { FlaskConical, ShieldAlert } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { SIM_HAL_OSIS } from "@/types/auth";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

interface SimulasiDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function SimulasiDialog({ open, onOpenChange }: SimulasiDialogProps) {
  const { simulasi, isSimulasi, setSimulasi, clearSimulasi } = useAuth();
  const [mode, setMode] = React.useState<"readonly" | "custom">(
    simulasi?.mode || "readonly",
  );
  const [selected, setSelected] = React.useState<string[]>(
    simulasi?.halaman || [],
  );

  React.useEffect(() => {
    if (open) {
      setMode(simulasi?.mode || "readonly");
      setSelected(simulasi?.halaman || []);
    }
  }, [open, simulasi]);

  function toggleHalaman(key: string) {
    setSelected((prev) =>
      prev.includes(key) ? prev.filter((x) => x !== key) : [...prev, key],
    );
  }

  function handleTerapkan() {
    setSimulasi({
      aktif: true,
      mode,
      halaman: mode === "custom" ? selected : [],
    });
    toast.success(
      mode === "readonly"
        ? "Simulasi Pengurus Read-Only aktif."
        : `Simulasi Custom (${selected.length} hak) aktif.`,
    );
    onOpenChange(false);
  }

  function handleMatikan() {
    clearSimulasi();
    toast.success("Mode simulasi dimatikan. Kembali ke Super Admin.");
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <FlaskConical className="h-5 w-5 text-[var(--red)]" />
            <DialogTitle>Simulasi Hak Akses</DialogTitle>
          </div>
          <DialogDescription>
            Uji tampilan dan guard halaman sebagai pengurus biasa tanpa ganti
            akun. Hanya memengaruhi sesi tab browser ini.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setMode("readonly")}
              className={cn(
                "rounded-[16px] border-[2.5px] border-[var(--bd)] p-3 text-left transition-all cursor-pointer",
                mode === "readonly"
                  ? "bg-[var(--yellow)] text-[var(--on-yellow)] shadow-[3px_3px_0_var(--sh)]"
                  : "bg-[var(--paper-2)] text-[var(--ink)] hover:bg-[var(--surface)]",
              )}
            >
              <div className="text-sm font-extrabold">Read-Only</div>
              <div className="text-xs font-medium opacity-80">
                Pengurus tanpa hak tulis halaman apa pun.
              </div>
            </button>

            <button
              type="button"
              onClick={() => setMode("custom")}
              className={cn(
                "rounded-[16px] border-[2.5px] border-[var(--bd)] p-3 text-left transition-all cursor-pointer",
                mode === "custom"
                  ? "bg-[var(--yellow)] text-[var(--on-yellow)] shadow-[3px_3px_0_var(--sh)]"
                  : "bg-[var(--paper-2)] text-[var(--ink)] hover:bg-[var(--surface)]",
              )}
            >
              <div className="text-sm font-extrabold">Custom Hak</div>
              <div className="text-xs font-medium opacity-80">
                Pilih modul spesifik yang boleh dikelola.
              </div>
            </button>
          </div>

          {mode === "custom" && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold uppercase tracking-wider text-[var(--gray)]">
                  Hak Modul Internal ({selected.length} dipilih)
                </span>
                <button
                  type="button"
                  onClick={() => setSelected([])}
                  className="text-xs font-bold text-[var(--red)] hover:underline cursor-pointer"
                >
                  Reset pilihan
                </button>
              </div>
              <div className="flex flex-wrap gap-2 max-h-48 overflow-y-auto rounded-[16px] border-2 border-[var(--line)] bg-[var(--paper)] p-3">
                {SIM_HAL_OSIS.map(([key, label]) => {
                  const active = selected.includes(key);
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => toggleHalaman(key)}
                      className="cursor-pointer"
                    >
                      <Badge variant={active ? "default" : "outline"}>
                        {label}
                      </Badge>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {isSimulasi && (
            <div className="flex items-center gap-2 rounded-[14px] border-2 border-[var(--red)] bg-[var(--red)]/10 px-3 py-2 text-xs font-bold text-[var(--red)]">
              <ShieldAlert className="h-4 w-4 shrink-0" />
              <span>Simulasi sedang aktif di tab ini.</span>
            </div>
          )}
        </div>

        <DialogFooter>
          {isSimulasi && (
            <Button variant="outline" onClick={handleMatikan}>
              Matikan Simulasi
            </Button>
          )}
          <Button onClick={handleTerapkan}>Terapkan Simulasi</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
