import { act, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ConfirmationGate } from '../../../../state/types';
import { renderWithRun } from '../../../../test/renderWithRun';
import { flush, runUntilParked, settleExits } from '../../../../test/runUntilParked';
import { NeedsYouPanel } from '../../NeedsYouPanel/NeedsYouPanel';

beforeEach(() => vi.useFakeTimers({ shouldAdvanceTime: true }));
afterEach(() => vi.useRealTimers());

const user = () => userEvent.setup({ delay: null, advanceTimers: vi.advanceTimersByTime });
const card = () => screen.getByRole('article', { name: /^Send this email\?/ });
const sent = (orc: ReturnType<typeof renderWithRun>['orchestrator']) =>
  orc.getEvents().some((e) => e.type === 'agent_status' && e.agentId === 'agent_drafting' && e.state === 'done');

/** Rendered inside the panel, as in the app. */
function setup() {
  const view = renderWithRun(<NeedsYouPanel />);
  runUntilParked(view.store);
  return view;
}

describe('ApprovalCard', () => {
  it('labels the effect and shows who it goes to and what it says', () => {
    setup();
    expect(within(card()).getByText('Can’t be undone')).toBeInTheDocument();
    expect(within(card()).getByText('To maya.chen@northwind.example')).toBeInTheDocument();
    expect(within(card()).getByText('Northwind renewal — security sign-off and next steps')).toBeInTheDocument();
  });

  it('lets the user read the whole email before deciding', async () => {
    setup();
    const more = within(card()).getByRole('button', { name: 'Read the whole email' });
    expect(more).toHaveAttribute('aria-expanded', 'false');
    await user().click(more);
    expect(within(card()).getByRole('button', { name: 'Show less' })).toHaveAttribute('aria-expanded', 'true');
  });

  it('explains itself with the agent’s recent steps', async () => {
    setup();
    await user().click(within(card()).getByRole('button', { name: 'Why this email?' }));
    expect(within(card()).getByText(/Tone: concise/)).toBeInTheDocument();
  });

  it('sends nothing until Send email, then becomes a receipt (D4)', async () => {
    const { orchestrator } = setup();
    expect(sent(orchestrator)).toBe(false);
    await user().click(within(card()).getByRole('button', { name: 'Send email' }));
    expect(within(card()).getByRole('button', { name: /Approved\. Drafting is carrying on/ })).toBeDisabled();
    flush();
    await settleExits();
    expect(sent(orchestrator)).toBe(true);
    expect(screen.queryByRole('article', { name: /^Send this email\?/ })).toBeNull();
    expect(screen.getByText(/^Approved: Northwind renewal/)).toBeInTheDocument();
  });

  it('edits in a sheet, which forces a fresh approval of revision 2 (D4, D-007)', async () => {
    const { store, orchestrator } = setup();
    await user().click(within(card()).getByRole('button', { name: 'Edit draft' }));
    const sheet = screen.getByRole('dialog', { name: 'Edit the email' });
    const save = within(sheet).getByRole('button', { name: 'Save changes' });
    expect(save).toBeDisabled();

    const message = within(sheet).getByRole('textbox', { name: 'Message' });
    await user().clear(message);
    await user().type(message, 'Hi Maya, can we talk next week?');
    await user().click(save);

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(within(card()).getByRole('button', { name: 'Preparing revision…' })).toBeDisabled();
    expect(within(card()).queryByRole('button', { name: 'Send email' })).toBeNull();

    flush();
    expect(within(card()).getByText('Revision 2 · edited by you')).toBeInTheDocument();
    expect((store.getState().agents.agent_drafting?.gate as ConfirmationGate).draft.body).toBe('Hi Maya, can we talk next week?');
    expect(sent(orchestrator)).toBe(false);

    await user().click(within(card()).getByRole('button', { name: 'Send email' }));
    flush();
    expect(sent(orchestrator)).toBe(true);
    expect(screen.getByText('Approved: Northwind renewal — security sign-off and next steps (revision 2)')).toBeInTheDocument();
  });

  it('closes the sheet without changes on Cancel or Esc', async () => {
    const { store } = setup();
    await user().click(within(card()).getByRole('button', { name: 'Edit draft' }));
    await user().click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('dialog')).toBeNull();

    await user().click(within(card()).getByRole('button', { name: 'Edit draft' }));
    act(() => {
      screen.getByRole('dialog').dispatchEvent(new Event('cancel'));
    });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect((store.getState().agents.agent_drafting?.gate as ConfirmationGate).pending).toBeNull();
  });

  it('states in the sheet that saving does not send', async () => {
    setup();
    await user().click(within(card()).getByRole('button', { name: 'Edit draft' }));
    expect(screen.getByText(/Saving doesn’t send anything/)).toBeInTheDocument();
    expect(screen.getByText(/revision 1 → 2/)).toBeInTheDocument();
  });
});
