/*
 * Row ↔ card linking: pointing at (or focusing) an agent's row highlights its card
 * in Needs you, and the other way round. Interface-only state, so it lives here and
 * not in the run store.
 */
import { createContext, useContext, useMemo, useState, type FocusEvent, type ReactNode } from 'react';

interface LinkValue {
  linkedId: string | null;
  setLinked: (agentId: string | null) => void;
}

const LinkContext = createContext<LinkValue>({ linkedId: null, setLinked: () => {} });

export function LinkProvider({ children }: { children: ReactNode }) {
  const [linkedId, setLinked] = useState<string | null>(null);
  const value = useMemo(() => ({ linkedId, setLinked }), [linkedId]);
  return <LinkContext.Provider value={value}>{children}</LinkContext.Provider>;
}

export function useLink() {
  return useContext(LinkContext);
}

/** Event handlers that link an element to its agent while pointed at or focused. */
export function linkHandlers(agentId: string, setLinked: (agentId: string | null) => void) {
  return {
    onPointerEnter: () => setLinked(agentId),
    onPointerLeave: () => setLinked(null),
    onFocus: () => setLinked(agentId),
    onBlur: (event: FocusEvent<HTMLElement>) => {
      // Moving focus between controls inside the same card keeps the link.
      if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setLinked(null);
    },
  };
}
