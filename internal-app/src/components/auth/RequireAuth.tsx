import * as React from "react";
import { Navigate, useLocation } from "react-router-dom";
import { Lock } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { ShellBootSkeleton } from "@/components/osis/OsisSkeleton";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export function RequireAuth({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, loading } = useAuth();
  const location = useLocation();

  // Jika cache lokal sudah ada, langsung render 0ms sambil syncAuth revalidasi di background
  if (!isAuthenticated && loading) {
    return <ShellBootSkeleton />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return <>{children}</>;
}

export function RequireSuper({ children }: { children: React.ReactNode }) {
  const { isSuper, isSimulasi, clearSimulasi } = useAuth();

  if (!isSuper) {
    return (
      <div className="mx-auto max-w-lg py-10">
        <Card>
          <CardHeader className="items-center text-center">
            <div className="mb-2 flex h-14 w-14 items-center justify-center rounded-[16px] border-[2.5px] border-[var(--bd)] bg-[var(--red)] text-white shadow-[4px_4px_0_var(--sh)]">
              <Lock className="h-7 w-7" />
            </div>
            <CardTitle className="text-xl">Khusus Super Admin</CardTitle>
          </CardHeader>
          <CardContent className="text-center space-y-4">
            <p className="text-sm font-medium text-[var(--gray)]">
              Halaman ini hanya bisa diakses oleh akun dengan hak{" "}
              <span className="font-extrabold text-[var(--ink)]">
                Super Admin
              </span>
              .
            </p>
            {isSimulasi && (
              <Button variant="yellow" onClick={clearSimulasi}>
                Matikan Mode Simulasi
              </Button>
            )}
          </CardContent>
        </Card>
      </div>
    );
  }

  return <>{children}</>;
}
