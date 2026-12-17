import { useCallback, useEffect, useState } from 'react';
import { loadWorkspaceSnapshot, type WorkspaceSnapshot } from '@/database/repositories';
import type { ID } from '@/types/models';

/**
 * Loads every entity of a workspace plus derived aggregates used by the
 * dashboard and search. Returns a `reload` function that feature pages call
 * after mutations.
 */
export function useWorkspaceData(workspaceId: ID | undefined) {
  const [snapshot, setSnapshot] = useState<WorkspaceSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const reload = useCallback(async () => {
    if (!workspaceId) {
      setSnapshot(null);
      setLoading(false);
      return;
    }
    try {
      const data = await loadWorkspaceSnapshot(workspaceId);
      setSnapshot(data);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err : new Error(String(err)));
    } finally {
      setLoading(false);
    }
  }, [workspaceId]);

  useEffect(() => {
    setLoading(true);
    void reload();
  }, [reload]);

  return { snapshot, loading, error, reload };
}
