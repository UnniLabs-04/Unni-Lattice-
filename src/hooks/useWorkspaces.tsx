import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { seedFirstLaunch } from '@/database/seed';
import { workspacesRepo } from '@/database/repositories';
import type { ID, Workspace } from '@/types/models';
import { usePreferences } from './usePreferences';

interface WorkspacesContextValue {
  workspaces: Workspace[];
  loading: boolean;
  error: Error | null;
  activeWorkspaceId: ID | null;
  activeWorkspace: Workspace | null;
  setActiveWorkspace: (id: ID) => void;
  refresh: () => Promise<void>;
  createWorkspace: (input: { name: string; description?: string; icon?: string }) => Promise<Workspace>;
  renameWorkspace: (id: ID, patch: { name?: string; description?: string; icon?: string }) => Promise<void>;
  deleteWorkspace: (id: ID) => Promise<void>;
}

const WorkspacesContext = createContext<WorkspacesContextValue | null>(null);

export function WorkspacesProvider({ children }: { children: ReactNode }) {
  const { preferences, ready: prefsReady, update: updatePrefs } = usePreferences();
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);
  const [activeId, setActiveId] = useState<ID | null>(null);

  const refresh = useCallback(async () => {
    try {
      const list = await workspacesRepo.list();
      setWorkspaces(list);
      setError(null);
      return;
    } catch (err) {
      setError(err instanceof Error ? err : new Error(String(err)));
    }
  }, []);

  // First boot: load workspaces (seeding a sample workspace the very first time).
  useEffect(() => {
    if (!prefsReady) return;
    let alive = true;
    (async () => {
      try {
        let list = await workspacesRepo.list();
        if (list.length === 0) {
          const count = await workspacesRepo.countAll();
          if (count === 0) {
            await seedFirstLaunch();
            list = await workspacesRepo.list();
          }
        }
        if (!alive) return;
        setWorkspaces(list);
        const preferred = list.find((w) => w.id === preferences.lastWorkspaceId);
        setActiveId(preferred?.id ?? list[0]?.id ?? null);
      } catch (err) {
        if (alive) setError(err instanceof Error ? err : new Error(String(err)));
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
    // Only run once when preferences are ready.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prefsReady]);

  const setActiveWorkspace = useCallback(
    (id: ID) => {
      setActiveId(id);
      void updatePrefs({ lastWorkspaceId: id });
    },
    [updatePrefs],
  );

  const createWorkspace = useCallback(
    async (input: { name: string; description?: string; icon?: string }) => {
      const workspace = await workspacesRepo.create(input);
      await refresh();
      setActiveWorkspace(workspace.id);
      return workspace;
    },
    [refresh, setActiveWorkspace],
  );

  const renameWorkspace = useCallback(
    async (id: ID, patch: { name?: string; description?: string; icon?: string }) => {
      const updated = await workspacesRepo.update(id, patch);
      setWorkspaces((prev) => prev.map((w) => (w.id === id ? updated : w)));
    },
    [],
  );

  const deleteWorkspace = useCallback(
    async (id: ID) => {
      await workspacesRepo.remove(id);
      const list = await workspacesRepo.list();
      setWorkspaces(list);
      if (activeId === id) {
        const next = list[0]?.id ?? null;
        setActiveId(next);
        void updatePrefs({ lastWorkspaceId: next });
      }
    },
    [activeId, updatePrefs],
  );

  // Keep the workspace list in sync when other providers mutate updatedAt.
  useEffect(() => {
    const handler = () => {
      void refresh();
    };
    window.addEventListener('lattice:workspaces-changed', handler);
    return () => window.removeEventListener('lattice:workspaces-changed', handler);
  }, [refresh]);

  const activeWorkspace = useMemo(
    () => workspaces.find((w) => w.id === activeId) ?? null,
    [workspaces, activeId],
  );

  const value = useMemo<WorkspacesContextValue>(
    () => ({
      workspaces,
      loading,
      error,
      activeWorkspaceId: activeId,
      activeWorkspace,
      setActiveWorkspace,
      refresh,
      createWorkspace,
      renameWorkspace,
      deleteWorkspace,
    }),
    [
      workspaces,
      loading,
      error,
      activeId,
      activeWorkspace,
      setActiveWorkspace,
      refresh,
      createWorkspace,
      renameWorkspace,
      deleteWorkspace,
    ],
  );

  return <WorkspacesContext.Provider value={value}>{children}</WorkspacesContext.Provider>;
}

export function useWorkspaces(): WorkspacesContextValue {
  const ctx = useContext(WorkspacesContext);
  if (!ctx) throw new Error('useWorkspaces must be used inside <WorkspacesProvider>');
  return ctx;
}

/** Broadcast helper so deep components can ask the list to refetch. */
export function emitWorkspacesChanged(): void {
  window.dispatchEvent(new Event('lattice:workspaces-changed'));
}
