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

  describe('refinement (D-033)', () => {
    async function finished() {
      const view = renderWithRun(<RequestForm />);
      await user().click(screen.getByRole('button', { name: 'Start' }));
      act(() => vi.runAllTimers());
      act(() => {
        view.store.approve('agent_drafting', 1);
        view.store.answer('agent_scheduling', 'week_of_9_mar');
      });
      act(() => vi.runAllTimers());
      return view;
    }

    it('is not offered until there is output', async () => {
      renderWithRun(<RequestForm />);
      await user().click(screen.getByRole('button', { name: 'Start' }));
      expect(screen.queryByRole('button', { name: 'Refine request' })).toBeNull();
    });

    it('reopens the request, prefilled and focused, and runs the change keeping the old run', async () => {
      const { store } = await finished();
      const task = store.getState().task;
      await user().click(screen.getByRole('button', { name: 'Refine request' }));
      const input = screen.getByLabelText('Refine your request');
      expect(input).toHaveValue(task);
      expect(input).toHaveFocus();

      await user().type(input, ' Keep it short.');
      await user().click(screen.getByRole('button', { name: 'Run again' }));
      expect(store.getState().task).toBe(`${task} Keep it short.`);
      expect(store.getState().history).toHaveLength(1);
      expect(screen.getByText('Your request · refined, run 2')).toBeInTheDocument();
      expect(screen.getByRole('heading', { level: 1, name: `${task} Keep it short.` })).toBeInTheDocument();
    });

    it('Esc or Keep this result leaves the run alone and returns focus to Refine', async () => {
      const { store } = await finished();
      await user().click(screen.getByRole('button', { name: 'Refine request' }));
      await user().keyboard('{Escape}');
      expect(screen.queryByLabelText('Refine your request')).toBeNull();
      await act(async () => vi.advanceTimersByTime(20));
      expect(screen.getByRole('button', { name: 'Refine request' })).toHaveFocus();

      await user().click(screen.getByRole('button', { name: 'Refine request' }));
      await user().click(screen.getByRole('button', { name: 'Keep this result' }));
      expect(store.getState().history).toEqual([]);
    });
  });
});

