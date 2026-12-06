/*
 * React access to the run store (D-017). Components read the whole state with
 * useRunState() and derive what they need with selectors; they act through the
 * store's commands from useRunStore().
 */
import { createContext, useContext, useSyncExternalStore, type ReactNode } from 'react';
import type { RunStore } from './runStore';
import type { RunState } from './types';

const RunStoreContext = createContext<RunStore | null>(null);

export function RunProvider({ store, children }: { store: RunStore; children: ReactNode }) {
  return <RunStoreContext.Provider value={store}>{children}</RunStoreContext.Provider>;
}

export function useRunStore(): RunStore {
  const store = useContext(RunStoreContext);
  if (!store) throw new Error('useRunStore must be used inside <RunProvider>');
  return store;
}

/** The current run state; re-renders only when the store's state object changes. */
export function useRunState(): RunState {
  const store = useRunStore();
  return useSyncExternalStore(store.subscribe, store.getState, store.getState);
}
