import { act, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderWithRun } from '../../../../test/renderWithRun';
import { flush, runUntilParked } from '../../../../test/runUntilParked';
import { ResultPanel } from '../ResultPanel';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

function finish(retry: boolean) {
  const view = renderWithRun(<ResultPanel />);
  runUntilParked(view.store);
  act(() => {
    if (retry) view.store.retry('agent_research');
    view.store.approve('agent_drafting', 1);
    view.store.answer('agent_scheduling', 'week_of_9_mar');
  });
  flush();
  return view;
}

describe('ResultPanel', () => {
  it('renders nothing before there is a result', () => {
    const { container } = renderWithRun(<ResultPanel />);
    expect(container).toBeEmptyDOMElement();
  });

  it('reads as a short brief: headline, summary, what each agent did, sources', () => {
    finish(true);
    expect(screen.getByRole('heading', { name: 'Northwind renewal is blocked on security sign-off.' })).toBeInTheDocument();
    expect(screen.getByText(/A follow-up went to Maya Chen/)).toBeInTheDocument();
    const terms = screen.getAllByRole('term').map((dt) => dt.textContent);
    expect(terms).toEqual(['Research', 'Drafting', 'Scheduling']);
    expect(screen.getByText('Hold placed — Tue 10 Mar, 14:00')).toBeInTheDocument();
    expect(within(screen.getByText('Sources').parentElement as HTMLElement).getAllByRole('listitem')).toHaveLength(4);
  });

  it('lists what the user decided', () => {
    finish(true);
    expect(within(screen.getByRole('region', { name: 'What you decided' })).getAllByRole('listitem').map((li) => li.textContent)).toEqual([
      'Research: retrying (attempt 2)',
      'Approved: Northwind renewal — security sign-off and next steps',
      'Answered: week_of_9_mar',
    ]);
  });

  it('leads a partial result with what is missing and a retry', () => {
    finish(false);
    expect(screen.getByText('Partial')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { level: 3, name: /^Partial result/ })).toBeNull(); // no duplicate headline
    expect(screen.getByText(/research agent failed \(Jira fetch timed out\)/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Try research again' })).toBeInTheDocument();
  });

  it('announces when the run has finished', () => {
    finish(true);
    expect(screen.getByText('The run finished. The result is ready.')).toHaveAttribute('aria-live', 'polite');
  });
});
