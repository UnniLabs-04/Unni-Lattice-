import type { WorkspaceBundle } from '@/types/transfer';

/**
 * Extension point for future replication backends.
 *
 * LATTICE is local-first by design: IndexedDB is the source of truth and the UI
 * never depends on a remote server. When a sync backend (cloud storage, CRDT
 * document syncing, or real-time collaboration) is added, it should implement
 * this interface and be registered once at startup with `registerSyncAdapter`.
 * Repositories emit change events through `notifyLocalChange` so an adapter can
 * observe mutations without the data layer knowing anything about the network.
 */

export interface SyncAdapter {
  readonly name: string;
  /** Called after the app boots and whenever a workspace is edited locally. */
  onLocalChange?(workspaceId: string): void | Promise<void>;
  /** Called when the user explicitly asks for a pull. Returns bundles to merge. */
  pull?(workspaceId: string): Promise<WorkspaceBundle[]>;
  /** Called when the user explicitly asks for a push. */
  push?(workspaceId: string): Promise<void>;
}

type ChangeListener = (workspaceId: string) => void;

const listeners = new Set<ChangeListener>();
let adapter: SyncAdapter | null = null;

export function registerSyncAdapter(next: SyncAdapter | null): void {
  adapter = next;
}

export function getSyncAdapter(): SyncAdapter | null {
  return adapter;
}

/** Subscribe to local mutations (used by the sync bus and future audit log). */
export function onLocalChange(listener: ChangeListener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function notifyLocalChange(workspaceId: string): void {
  for (const listener of listeners) {
    try {
      listener(workspaceId);
    } catch (error) {
      console.error('Sync listener failed', error);
    }
  }
  if (adapter?.onLocalChange) {
    void Promise.resolve(adapter.onLocalChange(workspaceId)).catch((error: unknown) => {
      console.warn('Sync adapter rejected a local change', error);
    });
  }
}
