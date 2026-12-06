import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderWithRun } from '../../../../test/renderWithRun';
import { flush, runUntilParked, settleExits } from '../../../../test/runUntilParked';
import { NeedsYouPanel } from '../../NeedsYouPanel/NeedsYouPanel';

beforeEach(() => vi.useFakeTimers({ shouldAdvanceTime: true }));
afterEach(() => vi.useRealTimers());

const user = () => userEvent.setup({ delay: null, advanceTimers: vi.advanceTimersByTime });
const card = () => screen.getByRole('article', { name: /^Which week/ });

function setup() {
  const view = renderWithRun(<NeedsYouPanel />);
  runUntilParked(view.store);
  return view;
}

describe('QuestionCard', () => {
  it('shows the question, its context and the options', () => {
    setup();
    expect(within(card()).getByRole('heading', { name: 'Which week should I target for the Northwind call?' })).toBeInTheDocument();
    expect(within(card()).getByText(/calendar is external/)).toBeInTheDocument();
    expect(within(within(card()).getByRole('group', { name: 'Answers' })).getAllByRole('button').map((b) => b.querySelector('span')?.textContent)).toEqual([
      'Week of 9 Mar',
      'Week of 16 Mar',
      'Ask Maya to pick',
    ]);
  });

  it('answers with an option, locks the choice, and the agent resumes (D5)', async () => {
    const { store } = setup();
    await user().click(within(card()).getByRole('button', { name: /Week of 16 Mar/ }));
    expect(within(card()).getByRole('button', { name: /Week of 16 Mar/ })).toHaveAttribute('aria-pressed', 'true');
    expect(within(card()).getByRole('button', { name: /Week of 9 Mar/ })).toBeDisabled();
    expect(within(card()).getByRole('status')).toHaveTextContent('You chose: Week of 16 Mar. Scheduling is carrying on…');
    flush();
    await settleExits();
    expect(screen.queryByRole('article', { name: /^Which week/ })).toBeNull();
    expect(store.getState().agents.agent_scheduling?.statusLine).toBe('Hold placed — Tue 17 Mar, 15:00');
  });

  it('accepts an answer in the user’s own words', async () => {
    const { store } = setup();
    const send = within(card()).getByRole('button', { name: 'Send' });
    expect(send).toBeDisabled();
    await user().type(within(card()).getByRole('textbox', { name: 'Or answer in your own words' }), 'Thursday afternoons only');
    await user().click(send);
    flush();
    expect(store.getState().agents.agent_scheduling?.steps.some((s) => s.detail.includes('Thursday afternoons only'))).toBe(true);
  });

  it('only pauses its own agent: the email can be sent while the question is open (D5)', async () => {
    const { store } = setup();
    await user().click(screen.getByRole('button', { name: 'Send email' }));
    flush();
    expect(store.getState().agents.agent_drafting?.state).toBe('done');
    expect(card()).toBeInTheDocument();
  });
});
