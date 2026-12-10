import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  fetchInternalSidebar,
  readCachedGlobalSidebar,
  saveInternalSidebar,
  type InternalSidebarResponse,
} from "@/api/sidebar";
import { useAuth } from "@/contexts/AuthContext";
import { aktivitasCatat } from "@/lib/aktivitas";
import {
  findResolvedModuleByPath,
  resolveSidebarConfig,
  type GlobalSidebarConfig,
  type ResolvedSidebarData,
  type ResolvedSidebarItem,
} from "@/lib/sidebar-config";

const SIDEBAR_QUERY_KEY = ["internal-sidebar-config"] as const;

interface SidebarConfigContextValue {
  resolved: ResolvedSidebarData;
  isLoading: boolean;
  isSaving: boolean;
  updatedAt: string | null;
  migrationMissing: boolean;
  saveConfig: (next: GlobalSidebarConfig) => Promise<void>;
  resetConfig: () => Promise<void>;
  findModule: (pathname: string) => ResolvedSidebarItem | undefined;
}

const SidebarConfigContext =
  React.createContext<SidebarConfigContextValue | null>(null);

export function SidebarConfigProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const queryClient = useQueryClient();
  const { userAsli } = useAuth();
  const uid = userAsli?.id ?? null;

  const cachedInitial = React.useMemo(() => readCachedGlobalSidebar(), []);

  const query = useQuery<InternalSidebarResponse>({
    queryKey: [...SIDEBAR_QUERY_KEY, uid],
    queryFn: () => fetchInternalSidebar(uid!),
    enabled: Boolean(uid),
    staleTime: 2 * 60_000,
    placeholderData: cachedInitial ?? undefined,
  });

  const activeData = query.data ?? cachedInitial;

  const resolved = React.useMemo<ResolvedSidebarData>(
    () => resolveSidebarConfig(activeData?.config ?? null),
    [activeData?.config],
  );

  const saveMutation = useMutation({
    mutationFn: (next: GlobalSidebarConfig | null) => {
      if (!uid) throw new Error("Login dulu sebagai pengurus OSIS.");
      return saveInternalSidebar(uid, next);
    },
    onSuccess: (saved, next) => {
      queryClient.setQueryData<InternalSidebarResponse>(
        [...SIDEBAR_QUERY_KEY, uid],
        saved,
      );
      void aktivitasCatat(
        "ubah_sidebar_menu",
        "Sidebar",
        next
          ? `${next.groups.length} grup · ${next.items.length} menu`
          : "Reset bawaan",
        userAsli,
      );
    },
  });

  const saveConfig = React.useCallback(
    async (next: GlobalSidebarConfig) => {
      await saveMutation.mutateAsync(next);
    },
    [saveMutation],
  );

  const resetConfig = React.useCallback(async () => {
    await saveMutation.mutateAsync(null);
  }, [saveMutation]);

  const findModule = React.useCallback(
    (pathname: string) => findResolvedModuleByPath(resolved.allItems, pathname),
    [resolved.allItems],
  );

  const value = React.useMemo<SidebarConfigContextValue>(
    () => ({
      resolved,
      isLoading: query.isLoading && !cachedInitial,
      isSaving: saveMutation.isPending,
      updatedAt: activeData?.updated_at ?? null,
      migrationMissing: Boolean(query.data?.migrationMissing),
      saveConfig,
      resetConfig,
      findModule,
    }),
    [
      resolved,
      query.isLoading,
      query.data?.migrationMissing,
      cachedInitial,
      saveMutation.isPending,
      activeData?.updated_at,
      saveConfig,
      resetConfig,
      findModule,
    ],
  );

  return (
    <SidebarConfigContext.Provider value={value}>
      {children}
    </SidebarConfigContext.Provider>
  );
}

export function useSidebarConfig(): SidebarConfigContextValue {
  const ctx = React.useContext(SidebarConfigContext);
  if (!ctx) {
    throw new Error(
      "useSidebarConfig harus dipakai di dalam SidebarConfigProvider.",
    );
  }
  return ctx;
}
