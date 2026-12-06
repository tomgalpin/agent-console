import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderWithRun } from '../../../../test/renderWithRun';
import { flush, runUntilParked } from '../../../../test/runUntilParked';
import { NeedsYouPanel } from '../../NeedsYouPanel/NeedsYouPanel';

beforeEach(() => vi.useFakeTimers({ shouldAdvanceTime: true }));
afterEach(() => vi.useRealTimers());

const user = () => userEvent.setup({ delay: null, advanceTimers: vi.advanceTimersByTime });
const card = () => screen.getByRole('article', { name: 'Research couldn’t finish' });

describe('ProblemCard', () => {
  it('says what failed, what it costs, and what happened', async () => {
    const { store } = renderWithRun(<NeedsYouPanel />);
    runUntilParked(store);
    expect(within(card()).getByText('Failed — Jira fetch timed out after 3 attempts')).toBeInTheDocument();
    expect(within(card()).getByText('Without it, the result will be partial.')).toBeInTheDocument();
    await user().click(within(card()).getByRole('button', { name: 'What happened' }));
    expect(within(card()).getByText('Error: jira.search timed out after 30s')).toBeInTheDocument();
  });

  it('retries from the card: it leaves at once and the agent finishes (D6a)', async () => {
    const { store } = renderWithRun(<NeedsYouPanel />);
    runUntilParked(store);
    await user().click(within(card()).getByRole('button', { name: 'Try again' }));
    expect(screen.queryByRole('article', { name: 'Research couldn’t finish' })).toBeNull();
    flush();
    expect(store.getState().agents.agent_research?.state).toBe('done');
  });
});
