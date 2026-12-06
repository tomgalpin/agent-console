import { act, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AgentList } from '../../agents/AgentList/AgentList';
import { NeedsYouPanel } from '../../needs-you/NeedsYouPanel/NeedsYouPanel';
import { renderWithRun } from '../../../test/renderWithRun';
import { runUntilParked } from '../../../test/runUntilParked';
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
});
