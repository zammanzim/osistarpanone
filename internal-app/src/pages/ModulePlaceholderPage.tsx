import { Link } from "react-router-dom";
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  FileCode2,
  GraduationCap,
  Hammer,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import type { MenuItemDef } from "@/lib/menu";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export function ModulePlaceholderPage({ mod }: { mod: MenuItemDef }) {
  const { bisa, isSuper, angkatanAktifObj } = useAuth();
  const Icon = mod.icon;

  const canManage = mod.superOnly
    ? isSuper
    : mod.permission
      ? bisa(mod.permission)
      : true;

  return (
    <div className="mx-auto max-w-2xl space-y-5 py-4">
      <Card>
        <CardHeader className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex h-12 w-12 items-center justify-center rounded-[16px] border-[2.5px] border-[var(--bd)] bg-[var(--yellow)] text-[var(--on-yellow)] shadow-[3px_3px_0_var(--sh)]">
              <Icon className="h-6 w-6" />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="default">Target Fase {mod.phase}</Badge>
              {canManage ? (
                <Badge variant="green">
                  <CheckCircle2 className="h-3 w-3" />
                  Bisa Kelola
                </Badge>
              ) : (
                <Badge variant="secondary">
                  <Eye className="h-3 w-3" />
                  Read-Only
                </Badge>
              )}
            </div>
          </div>

          <div className="space-y-1">
            <CardTitle className="text-2xl font-black">{mod.label}</CardTitle>
            <CardDescription>{mod.description}</CardDescription>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-[16px] border-2 border-[var(--line)] bg-[var(--paper)] p-3.5">
              <div className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[var(--gray)]">
                <FileCode2 className="h-3.5 w-3.5" />
                <span>Referensi Legacy</span>
              </div>
              <div className="mt-1 font-mono text-xs font-bold text-[var(--ink)]">
                {mod.legacyFile}
              </div>
            </div>

            <div className="rounded-[16px] border-2 border-[var(--line)] bg-[var(--paper)] p-3.5">
              <div className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[var(--gray)]">
                <GraduationCap className="h-3.5 w-3.5" />
                <span>Scope Angkatan</span>
              </div>
              <div className="mt-1 text-xs font-extrabold text-[var(--ink)]">
                {angkatanAktifObj?.nama || "Default User"}
              </div>
            </div>
          </div>

          <div className="flex items-start gap-3 rounded-[16px] border-2 border-dashed border-[var(--bd)] bg-[var(--paper-2)] p-4">
            <Hammer className="mt-0.5 h-5 w-5 shrink-0 text-[var(--red)]" />
            <div className="space-y-1 text-xs font-semibold text-[var(--ink)]">
              <p className="font-extrabold">
                Route &amp; guard RBAC modul ini sudah siap.
              </p>
              <p className="text-[var(--gray)]">
                Implementasi fitur dan query TanStack Query untuk{" "}
                <span className="font-bold text-[var(--ink)]">{mod.label}</span>{" "}
                akan di-port pada Fase {mod.phase}.
              </p>
            </div>
          </div>

          <div className="pt-1">
            <Button variant="outline" asChild>
              <Link to="/">
                <ArrowLeft className="h-4 w-4" />
                <span>Kembali ke Dashboard</span>
              </Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
