import { useEffect, useRef } from 'react';

/**
 * When the right column swaps panels (Needs you → Result, D-026), the element the
 * user was on is removed and the browser drops focus to <body>: a keyboard or
 * screen reader user loses their place. On mount, this moves focus to the new
 * panel's heading, but only if focus was lost. If the user is anywhere real
 * (typing a request, on an agent row), they are left alone.
 *
 * The heading needs tabIndex={-1} so it can take focus without joining the tab order.
 * `enabled` is read once, at mount: pass false where mounting isn't a swap (first page load).
 */
export function useClaimLostFocus<T extends HTMLElement>(enabled = true) {
  const ref = useRef<T>(null);
  const enabledAtMount = useRef(enabled);
  useEffect(() => {
    if (!enabledAtMount.current) return;
    const active = document.activeElement;
    if (active === null || active === document.body) {
      // preventScroll: nothing on the page jumps on its own (D-008).
      ref.current?.focus({ preventScroll: true });
    }
  }, []);
  return ref;
}
