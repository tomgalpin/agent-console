import { act } from '@testing-library/react';
import { vi } from 'vitest';
import type { RunStore } from '../state/runStore';

/** Start a run and let the mock stream until everything waits on the user. */
export function runUntilParked(store: RunStore) {
  act(() => store.start('task'));
  flush();
}

/**
 * Let the mock finish whatever it can without the user. Two passes: a card that left
 * during the first finishes its (instant, in tests) exit on the next animation frame.
 */
export function flush() {
  act(() => vi.runAllTimers());
  act(() => vi.runAllTimers());
}

/** Let leaving cards finish: Motion completes an exit on a promise, so this needs an async tick. */
export async function settleExits() {
  await act(async () => {
    vi.runAllTimers();
  });
}
