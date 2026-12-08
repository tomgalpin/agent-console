import { act } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderWithRun } from '../../../../test/renderWithRun';
import { flush, runUntilParked } from '../../../../test/runUntilParked';
import { NeedsYouPanel } from '../NeedsYouPanel';

// Count each card's renders through the Card it draws, by the card's accessible name.
const renders = new Map<string, number>();
vi.mock('../../../../components/Card/Card', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../../components/Card/Card')>();
  const Counted: typeof actual.Card = (props) => {
    const name = String(props['aria-label'] ?? '');
    renders.set(name, (renders.get(name) ?? 0) + 1);
    return actual.Card(props);
  };
  return { ...actual, Card: Counted };
});

beforeEach(() => {
  vi.useFakeTimers();
  renders.clear();
});
afterEach(() => vi.useRealTimers());

describe('NeedsYouPanel re-renders (D-035)', () => {
  it('leaves other agents’ cards alone while one agent’s events stream in', () => {
    const { store } = renderWithRun(<NeedsYouPanel />);
    runUntilParked(store);
    const before = new Map(renders);

    act(() => store.retry('agent_research')); // research works again: a stream of its own events
    flush();

    for (const name of ['Send this email? From Drafting', 'Which week should I target for the Northwind call? From Scheduling']) {
      expect(before.get(name)).toBeGreaterThan(0);
      expect(renders.get(name)).toBe(before.get(name));
    }
  });
});
