import { act, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';
import { fakeSystemTheme } from './test/matchMedia';
import { renderWithRun } from './test/renderWithRun';
import { flush, settleExits } from './test/runUntilParked';

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true }) /* user-event hangs on a fully frozen clock; the mock's 320ms ticks don't fire on their own in a fast test */;
  fakeSystemTheme(false);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const user = () => userEvent.setup({ delay: null, advanceTimers: vi.advanceTimersByTime });

describe('App (M3)', () => {
  it('opens ready for a request, with both columns and their empty states', () => {
    renderWithRun(<App />);
    expect(document.body).toHaveFocus(); // no focus grab on first load
    expect(screen.getByRole('banner')).not.toHaveTextContent('Running');
    expect(screen.getByRole('textbox', { name: 'What should the agents do?' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Agents' })).toBeInTheDocument();
    expect(screen.getByRole('complementary', { name: 'Nothing needs you' })).toBeInTheDocument();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
  });

  it('runs a request: plan rows appear, then the run waits on the user', async () => {
    renderWithRun(<App />);
    await user().click(screen.getByRole('button', { name: 'Start' }));
    expect(screen.getAllByRole('article')).toHaveLength(3);
    act(() => vi.runAllTimers());
    expect(screen.getByRole('banner')).toHaveTextContent('Running · 3 waiting on you');
    expect(screen.getByRole('button', { name: 'Cancel run' })).toBeInTheDocument();
  });

  it('cancels a run and offers a new request', async () => {
    const { store } = renderWithRun(<App />);
    await user().click(screen.getByRole('button', { name: 'Start' }));
    await user().click(screen.getByRole('button', { name: 'Cancel run' }));
    expect(screen.getByRole('banner')).toHaveTextContent('Cancelled');
    act(() => vi.runAllTimers());
    expect(store.getState().status).toBe('cancelled');
    await user().click(screen.getByRole('button', { name: 'New request' }));
    expect(screen.getByRole('textbox')).toBeInTheDocument();
    expect(screen.queryAllByRole('article')).toHaveLength(0);
  });

  it('retries research from its row and the header count drops', async () => {
    renderWithRun(<App />);
    await user().click(screen.getByRole('button', { name: 'Start' }));
    act(() => vi.runAllTimers());
    await user().click(within(screen.getByRole('article', { name: 'Research' })).getByRole('button', { name: 'Try again' }));
    expect(screen.getByRole('banner')).toHaveTextContent('Running · 2 waiting on you');
  });

  it('completes the whole run from the interface: retry, approve, answer', async () => {
    renderWithRun(<App />);
    await user().click(screen.getByRole('button', { name: 'Start' }));
    flush();
    await user().click(within(screen.getByRole('article', { name: 'Research couldn’t finish' })).getByRole('button', { name: 'Try again' }));
    await user().click(screen.getByRole('button', { name: 'Send email' }));
    await user().click(screen.getByRole('button', { name: /Week of 9 Mar/ }));
    flush();
    await settleExits();
    await settleExits();
    expect(screen.getByRole('banner')).toHaveTextContent('Finished');
    // D-002: the panel has become the Result, with what the user decided under it.
    expect(screen.getByRole('complementary', { name: 'Result' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Northwind renewal is blocked on security sign-off.' })).toBeInTheDocument();
    expect(within(screen.getByRole('region', { name: 'What you decided' })).getAllByRole('listitem')).toHaveLength(3);
    for (const name of ['Research', 'Drafting', 'Scheduling']) {
      expect(within(screen.getByRole('region', { name: 'Agents' })).getByRole('article', { name })).not.toHaveClass('card--attention');
    }
  });

  it('shows a partial result when research is never retried, then updates it after a retry (D6b, R7)', async () => {
    renderWithRun(<App />);
    await user().click(screen.getByRole('button', { name: 'Start' }));
    flush();
    await user().click(screen.getByRole('button', { name: 'Send email' }));
    await user().click(screen.getByRole('button', { name: /Week of 9 Mar/ }));
    flush();
    await settleExits();

    const result = () => screen.getByRole('complementary', { name: 'Result' });
    // The answer button left with the panel; focus lands on the Result, not the page body.
    expect(within(result()).getByRole('heading', { name: 'Result', level: 2 })).toHaveFocus();
    expect(within(result()).getByText('Partial')).toBeInTheDocument();
    expect(within(result()).getByText(/research agent failed/)).toBeInTheDocument();
    expect(screen.getByRole('banner')).toHaveTextContent('Finished with a partial result');
    expect(screen.queryByRole('article', { name: 'Research couldn’t finish' })).toBeNull();

    await user().click(within(result()).getByRole('button', { name: 'Try research again' }));
    expect(within(result()).getByText('Updating…')).toBeInTheDocument();
    expect(within(result()).getByText('Research is trying again.')).toBeInTheDocument();

    flush();
    await settleExits();
    expect(within(result()).getByText('Updated after retry')).toBeInTheDocument();
    expect(within(result()).queryByText('Partial')).toBeNull();
    expect(within(result()).getByText('Northwind renewal — status')).toBeInTheDocument();
    expect(screen.getByRole('banner')).toHaveTextContent('Finished');
    expect(screen.getByRole('banner')).not.toHaveTextContent('partial');
  });

  it('keeps the result apart from the agents’ progress', async () => {
    renderWithRun(<App />);
    await user().click(screen.getByRole('button', { name: 'Start' }));
    flush();
    await user().click(within(screen.getByRole('article', { name: 'Research couldn’t finish' })).getByRole('button', { name: 'Try again' }));
    await user().click(screen.getByRole('button', { name: 'Send email' }));
    await user().click(screen.getByRole('button', { name: /Week of 9 Mar/ }));
    flush();
    await settleExits();
    const agents = screen.getByRole('region', { name: 'Agents' });
    expect(within(agents).queryByText(/Northwind renewal is blocked/)).toBeNull();
    expect(within(screen.getByRole('complementary', { name: 'Result' })).getByRole('article', { name: 'Result' })).toBeInTheDocument();
  });

  it('keeps keyboard focus in the panel as handled cards leave (D-031)', async () => {
    renderWithRun(<App />);
    await user().click(screen.getByRole('button', { name: 'Start' }));
    flush();
    const card = (name: RegExp | string) => screen.getByRole('article', { name });

    // Approve: the button is swapped for "Approved…", so focus moves to the card.
    await user().click(screen.getByRole('button', { name: 'Send email' }));
    expect(card(/Send this email\?/)).toHaveFocus();

    // The agent moves on and the card leaves: focus moves to the card now in its place.
    flush();
    await settleExits();
    expect(card(/^Which week/)).toHaveFocus();

    // Retrying the last card: focus moves to the card above it.
    await user().click(within(card('Research couldn’t finish')).getByRole('button', { name: 'Try again' }));
    await settleExits();
    expect(card(/^Which week/)).toHaveFocus();
  });

  it('does not pull focus back after the user clicks elsewhere', async () => {
    renderWithRun(<App />);
    await user().click(screen.getByRole('button', { name: 'Start' }));
    flush();
    await user().click(screen.getByRole('button', { name: 'Send email' }));
    await user().click(document.body);
    flush();
    await settleExits();
    expect(document.body).toHaveFocus();
  });

  it('talks with the orchestrator mid-run, and retries from the conversation (D-034)', async () => {
    renderWithRun(<App />);
    await user().click(screen.getByRole('button', { name: 'Start' }));
    flush();
    const chat = screen.getByRole('region', { name: 'Ask the orchestrator' });
    await user().type(within(chat).getByLabelText('Message the orchestrator'), 'retry research{Enter}');
    flush();
    expect(within(chat).getByText('Retrying research. Attempt 2 is starting.')).toBeInTheDocument();
    // The same retry as the button: its card leaves and a receipt stays.
    expect(screen.queryByRole('article', { name: 'Research couldn’t finish' })).toBeNull();
    expect(within(screen.getByRole('region', { name: 'Agents' })).getByText('Attempt 2')).toBeInTheDocument();
  });

  it('refines the request after a result and keeps the first run for comparison (D-033)', async () => {
    renderWithRun(<App />);
    await user().click(screen.getByRole('button', { name: 'Start' }));
    flush();
    await user().click(screen.getByRole('button', { name: 'Send email' }));
    await user().click(screen.getByRole('button', { name: /Week of 9 Mar/ }));
    flush();
    await settleExits();

    await user().click(screen.getByRole('button', { name: 'Refine request' }));
    await user().type(screen.getByLabelText('Refine your request'), ' Keep it short.{Enter}');
    flush();
    await user().click(screen.getByRole('button', { name: 'Send email' }));
    await user().click(screen.getByRole('button', { name: /Week of 9 Mar/ }));
    flush();
    await settleExits();

    const result = screen.getByRole('complementary', { name: 'Result' });
    expect(within(result).getByRole('region', { name: 'Earlier runs' })).toHaveTextContent('Run 1');
    expect(screen.getByText('Your request · refined, run 2')).toBeInTheDocument();

    // A new request starts from scratch.
    await user().click(screen.getByRole('button', { name: 'New request' }));
    await user().click(screen.getByRole('button', { name: 'Start' }));
    flush();
    expect(screen.getByText('Your request')).toBeInTheDocument();
  });

  it('says what cancelling means for actions already taken', async () => {
    renderWithRun(<App />);
    await user().click(screen.getByRole('button', { name: 'Start' }));
    await user().click(screen.getByRole('button', { name: 'Cancel run' }));
    expect(screen.getByText(/You cancelled this run/)).toBeInTheDocument();
  });
});
