import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { ConfirmationGate } from '../../../../state/types';
import { EditSheet } from '../EditSheet';

const gate: ConfirmationGate = {
  kind: 'confirmation',
  seq: 10,
  action: 'send_email',
  target: 'maya@northwind.example',
  effectClass: 'irreversible',
  draft: { subject: 'Northwind renewal', body: 'Hi Maya' },
  revision: 1,
  pending: null,
};

function renderSheet() {
  const onSave = vi.fn();
  const onClose = vi.fn();
  // Rendered in StrictMode (setup.ts), so the effect mounts twice as in development.
  render(<EditSheet gate={gate} onSave={onSave} onClose={onClose} />);
  return { onSave, onClose };
}

/** Let the dialog's late `close` event arrive. */
const lateEvents = () => act(() => Promise.resolve());

describe('EditSheet', () => {
  it('stays open in StrictMode, where effects mount twice (the dev-only bug)', async () => {
    const { onClose } = renderSheet();
    await lateEvents();
    expect(screen.getByRole('dialog', { name: 'Edit the email' })).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('opens with focus in the message', async () => {
    renderSheet();
    await lateEvents();
    expect(screen.getByLabelText('Message')).toHaveFocus();
  });

  it('closes when the dialog itself closes (Esc)', async () => {
    const { onClose } = renderSheet();
    await lateEvents();
    act(() => screen.getByRole('dialog').closest('dialog')?.close());
    await lateEvents();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('saves only when something changed, and never sends', async () => {
    const user = userEvent.setup();
    const { onSave } = renderSheet();
    await lateEvents();
    const save = screen.getByRole('button', { name: 'Save changes' });
    expect(save).toBeDisabled();
    await user.type(screen.getByLabelText('Message'), ', thanks');
    await user.click(save);
    expect(onSave).toHaveBeenCalledWith({ subject: 'Northwind renewal', body: 'Hi Maya, thanks' });
  });
});
