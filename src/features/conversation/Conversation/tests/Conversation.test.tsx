import { act, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { REPLY_DELAY_MS } from '../../../../state/runStore';
import { renderWithRun } from '../../../../test/renderWithRun';
import { runUntilParked } from '../../../../test/runUntilParked';
import { Conversation } from '../Conversation';

beforeEach(() => vi.useFakeTimers({ shouldAdvanceTime: true }));
afterEach(() => vi.useRealTimers());

const user = () => userEvent.setup({ delay: null, advanceTimers: vi.advanceTimersByTime });
const reply = () => act(() => vi.advanceTimersByTime(REPLY_DELAY_MS));

function parked() {
  const view = renderWithRun(<Conversation />);
  runUntilParked(view.store);
  return view;
}

describe('Conversation (D-034)', () => {
  it('is not there before a run', () => {
    const { container } = renderWithRun(<Conversation />);
    expect(container).toBeEmptyDOMElement();
  });

  it('says where its answers come from, and offers starting points', () => {
    parked();
    const section = screen.getByRole('region', { name: 'Ask the orchestrator' });
    expect(section).toHaveTextContent('Answers come from this run’s events');
    expect(within(screen.getByRole('group', { name: 'Suggestions' })).getAllByRole('button')).toHaveLength(3);
  });

  it('sends a typed message, shows that a reply is coming, then the reply', async () => {
    parked();
    const input = screen.getByLabelText('Message the orchestrator');
    await user().type(input, 'what is drafting doing?{Enter}');
    expect(input).toHaveValue('');
    const log = screen.getByRole('log', { name: 'Conversation' });
    expect(within(log).getByText('what is drafting doing?')).toBeInTheDocument();
    expect(within(log).getByLabelText('The orchestrator is replying')).toBeInTheDocument();

    reply();
    expect(within(log).queryByLabelText('The orchestrator is replying')).toBeNull();
    expect(within(log).getByText(/^Drafting: Waiting for your approval\./)).toBeInTheDocument();
  });

  it('sends a suggestion with one click, and the suggestions make way for the conversation', async () => {
    parked();
    await user().click(screen.getByRole('button', { name: 'What needs me?' }));
    reply();
    expect(screen.queryByRole('group', { name: 'Suggestions' })).toBeNull();
    expect(screen.getByText(/^3 things need you/)).toBeInTheDocument();
  });

  it('cannot send an empty message', () => {
    parked();
    expect(screen.getByRole('button', { name: 'Send' })).toBeDisabled();
  });

  it('retries research when asked, like the button', async () => {
    const { store } = parked();
    await user().type(screen.getByLabelText('Message the orchestrator'), 'retry research{Enter}');
    reply();
    expect(screen.getByText('Retrying research. Attempt 2 is starting.')).toBeInTheDocument();
    expect(store.getState().handled.at(-1)).toMatchObject({ kind: 'retried', agentId: 'agent_research' });
  });
});
