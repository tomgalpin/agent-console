import '@testing-library/jest-dom/vitest';
import { cleanup, configure } from '@testing-library/react';
import { MotionGlobalConfig } from 'motion';
import { afterEach, vi } from 'vitest';

// Every render runs in StrictMode, as main.tsx does in development: effects mount,
// unmount and mount again. This is what catches dev-only bugs like the edit sheet
// closing itself as it opened (D-032).
configure({ reactStrictMode: true });

// Cards appear and leave instantly in tests; the animations are checked by eye.
MotionGlobalConfig.skipAnimations = true;

// jsdom has no modal <dialog>. This is just enough of one: open, close and the close event.
if (typeof HTMLDialogElement !== 'undefined' && !HTMLDialogElement.prototype.showModal) {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    if (!this.hasAttribute('open')) return;
    this.removeAttribute('open');
    // Browsers fire `close` in a later task, not during close(); match that.
    queueMicrotask(() => this.dispatchEvent(new Event('close')));
  };
}

afterEach(() => {
  cleanup();
  localStorage.clear();
  delete document.documentElement.dataset.theme;
  vi.restoreAllMocks();
});
