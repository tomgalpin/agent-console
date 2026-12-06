/*
 * Row ↔ card linking: pointing at (or focusing) an agent's row highlights its card
 * in Needs you, and the other way round. Interface-only state, so it lives here and
 * not in the run store.
 */
import { createContext, useContext, useEffect, useMemo, useState, type Dispatch, type FocusEvent, type ReactNode, type SetStateAction } from 'react';

interface LinkValue {
  linkedId: string | null;
  setLinked: Dispatch<SetStateAction<string | null>>;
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

/**
 * A card that leaves while pointed at or focused never gets its pointer-leave or blur,
 * so it clears its own link as it goes. Otherwise the row stays highlighted for a card
 * that no longer exists. Only its own link: another one set since is left alone.
 */
export function useUnlinkOnUnmount(agentId: string) {
  const { setLinked } = useLink();
  useEffect(() => () => setLinked((current) => (current === agentId ? null : current)), [agentId, setLinked]);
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
