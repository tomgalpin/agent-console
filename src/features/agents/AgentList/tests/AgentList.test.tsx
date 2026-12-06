import { act, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderWithRun } from '../../../../test/renderWithRun';
import { AgentList } from '../AgentList';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

const rows = () => screen.queryAllByRole('article');

describe('AgentList', () => {
  it('shows an empty state before a run', () => {
    renderWithRun(<AgentList />);
    expect(rows()).toHaveLength(0);
    expect(screen.getByText(/Once you start, the plan appears here/)).toBeInTheDocument();
  });

  it('renders exactly one row per planned agent, in plan order (D1)', () => {
    const { store } = renderWithRun(<AgentList />);
    act(() => store.start('task'));
    expect(rows().map((row) => row.getAttribute('aria-label'))).toEqual(['Research', 'Drafting', 'Scheduling']);
    expect(screen.getByText('3 working on this')).toBeInTheDocument();
  });

  it('updates rows in place: same elements, no duplicates, as events stream in (D2)', () => {
    const { store } = renderWithRun(<AgentList />);
    act(() => store.start('task'));
    const before = rows();
    act(() => vi.runAllTimers());
    const after = rows();
    expect(after).toHaveLength(3);
    after.forEach((row, i) => expect(row).toBe(before[i]));
    expect(within(after[0] as HTMLElement).getByText(/Jira fetch timed out/)).toBeInTheDocument();
  });

  it('retries a failed agent from its row, through to done (D6a)', () => {
    const { store } = renderWithRun(<AgentList />);
    act(() => store.start('task'));
    act(() => vi.runAllTimers());
    const research = screen.getByRole('article', { name: 'Research' });
    act(() => within(research).getByRole('button', { name: 'Try again' }).click());
    expect(within(research).getByText('Starting attempt 2…')).toBeInTheDocument();
    act(() => vi.runAllTimers());
    expect(within(research).getByText('Done — 4 sources, 1 summary')).toBeInTheDocument();
    expect(within(research).getByText('Attempt 2')).toBeInTheDocument();
  });

  it('keeps a trace open and in seq order while new steps arrive (D3)', () => {
    const { store } = renderWithRun(<AgentList />);
    act(() => store.start('task'));
    const research = screen.getByRole('article', { name: 'Research' });
    act(() => within(research).getByRole('button', { name: /Show steps/ }).click());
    act(() => vi.runAllTimers());
    const steps = within(research)
      .getAllByRole('listitem')
      .map((li) => li.textContent);
    // The Jira search (seq 8) is delivered after the Slack read (seq 9), but is listed before it.
    expect(steps).toEqual([
      'Searched Slack #northwind-renewal — 42 messages since 12 Feb',
      "Searched Jira NW-2291 'Renewal blockers' — 3 open issues",
      'Read Slack thread (18 Feb) — Maya flags the 12% uplift',
      'Read Jira NW-2291 — blocked on security review sign-off',
    ]);
  });
});
