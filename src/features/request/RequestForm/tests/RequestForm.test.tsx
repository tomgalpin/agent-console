import { act, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderWithRun } from '../../../../test/renderWithRun';
import { RequestForm } from '../RequestForm';

beforeEach(() => vi.useFakeTimers({ shouldAdvanceTime: true }) /* user-event hangs on a fully frozen clock; the mock's 320ms ticks don't fire on their own in a fast test */);
afterEach(() => vi.useRealTimers());

const user = () => userEvent.setup({ delay: null, advanceTimers: vi.advanceTimersByTime });

describe('RequestForm', () => {
  it('starts with the scenario prefilled and a labelled input', () => {
    renderWithRun(<RequestForm />);
    expect(screen.getByLabelText('What should the agents do?')).toHaveValue(
      'Research the Northwind renewal and draft a follow-up to Maya, then find time for a call next week.',
    );
  });

  it('starts a run with the typed request, which then becomes the heading', async () => {
    const { store } = renderWithRun(<RequestForm />);
    const input = screen.getByLabelText('What should the agents do?');
    await user().clear(input);
    await user().type(input, 'Follow up with Maya');
    await user().click(screen.getByRole('button', { name: 'Start' }));
    expect(store.getState().task).toBe('Follow up with Maya');
    expect(screen.getByRole('heading', { level: 1, name: 'Follow up with Maya' })).toBeInTheDocument();
  });

  it('starts on Enter, and Shift+Enter adds a new line instead', async () => {
    const { store } = renderWithRun(<RequestForm />);
    const input = screen.getByLabelText('What should the agents do?');
    await user().clear(input);
    await user().type(input, 'Line one{Shift>}{Enter}{/Shift}Line two');
    expect(store.getState().status).toBe('idle');
    expect(input).toHaveValue('Line one\nLine two');
    await user().type(input, '{Enter}');
    expect(store.getState().task).toBe('Line one\nLine two');
  });

  it('cannot start with an empty request', async () => {
    const { store } = renderWithRun(<RequestForm />);
    await user().clear(screen.getByLabelText('What should the agents do?'));
    expect(screen.getByRole('button', { name: 'Start' })).toBeDisabled();
    await user().type(screen.getByLabelText('What should the agents do?'), '   {Enter}');
    expect(store.getState().status).toBe('idle');
  });

  it('returns to the input after the run is cleared', () => {
    const { store } = renderWithRun(<RequestForm />);
    act(() => store.start('task'));
    expect(screen.queryByRole('textbox')).toBeNull();
    act(() => store.clear());
    expect(screen.getByRole('textbox')).toBeInTheDocument();
  });
});
