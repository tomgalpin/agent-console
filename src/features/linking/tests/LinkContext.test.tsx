import { act, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AgentList } from '../../agents/AgentList/AgentList';
import { NeedsYouPanel } from '../../needs-you/NeedsYouPanel/NeedsYouPanel';
import { renderWithRun } from '../../../test/renderWithRun';
import { runUntilParked, settleExits } from '../../../test/runUntilParked';
import { LinkProvider } from '../LinkContext';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

function setup() {
  const view = renderWithRun(
    <LinkProvider>
      <AgentList />
      <NeedsYouPanel />
    </LinkProvider>,
  );
  runUntilParked(view.store);
  return view;
}

const row = (name: string) => within(screen.getByRole('region', { name: 'Agents' })).getByRole('article', { name });

describe('row ↔ card linking', () => {
  it('highlights the card while its agent row is pointed at', () => {
    setup();
    const card = screen.getByRole('article', { name: /^Send this email\?/ });
    expect(card).not.toHaveClass('card--highlighted');
    fireEvent.pointerEnter(row('Drafting'));
    expect(card).toHaveClass('card--highlighted');
    fireEvent.pointerLeave(row('Drafting'));
    expect(card).not.toHaveClass('card--highlighted');
  });

  it('highlights the row while its card has keyboard focus', () => {
    setup();
    act(() => within(screen.getByRole('article', { name: 'Research couldn’t finish' })).getByRole('button', { name: 'Try again' }).focus());
    expect(row('Research')).toHaveClass('card--highlighted');
    expect(row('Drafting')).not.toHaveClass('card--highlighted');
  });

  it('drops the highlight when the card it came from leaves while pointed at', async () => {
    const { store } = setup();
    const card = screen.getByRole('article', { name: /^Which week/ });
    fireEvent.pointerEnter(card);
    expect(row('Scheduling')).toHaveClass('card--highlighted');

    // Answering removes the card without a pointer-leave ever firing on it.
    act(() => store.answer('agent_scheduling', 'week_of_9_mar'));
    await settleExits();
    expect(screen.queryByRole('article', { name: /^Which week/ })).toBeNull();
    expect(row('Scheduling')).not.toHaveClass('card--highlighted');
  });

  it('keeps a highlight that another card set since', async () => {
    const { store } = setup();
    fireEvent.pointerEnter(screen.getByRole('article', { name: /^Which week/ }));
    fireEvent.pointerEnter(screen.getByRole('article', { name: /^Send this email\?/ }));
    act(() => store.answer('agent_scheduling', 'week_of_9_mar'));
    await settleExits();
    expect(row('Drafting')).toHaveClass('card--highlighted');
  });
});

