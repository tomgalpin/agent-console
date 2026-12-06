/**
 * The stability rule from D-008: while the user is pointing at or working in the
 * panel, the cards they can see don't move. Cards that arrive meanwhile are held
 * back (and counted for the "new" marker) until the user moves away or asks to see them.
 */
export function holdOrder(snapshot: string[] | null, current: string[]): { shown: string[]; held: string[] } {
  if (!snapshot) return { shown: current, held: [] };
  const known = new Set(snapshot);
  return {
    shown: current.filter((key) => known.has(key)),
    held: current.filter((key) => !known.has(key)),
  };
}
