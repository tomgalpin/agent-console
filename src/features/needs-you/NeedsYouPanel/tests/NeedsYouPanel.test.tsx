import { act, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderWithRun } from '../../../../test/renderWithRun';
import { flush, runUntilParked } from '../../../../test/runUntilParked';
import { NeedsYouPanel } from '../NeedsYouPanel';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

const panel = () => screen.getByRole('complementary');
const cardNames = () => within(panel()).queryAllByRole('article').map((card) => card.getAttribute('aria-label'));

describe('NeedsYouPanel', () => {
  it('explains itself before a run', () => {
    renderWithRun(<NeedsYouPanel />);
    expect(screen.getByRole('heading', { name: 'Nothing needs you' })).toBeInTheDocument();
    expect(screen.getByText(/appear here/)).toBeInTheDocument();
  });

  it('says nothing is needed while agents work on their own', () => {
    const { store } = renderWithRun(<NeedsYouPanel />);
    act(() => store.start('task'));
    expect(screen.getByText(/Nothing needs you right now/)).toBeInTheDocument();
  });

  it('orders cards by consequence, in groups, with the count in words (D-008)', () => {
    const { store } = renderWithRun(<NeedsYouPanel />);
    runUntilParked(store);
    expect(screen.getByRole('heading', { name: 'Three things need you' })).toBeInTheDocument();
    expect(cardNames()).toEqual([
      'Send this email? From Drafting',
      'Which week should I target for the Northwind call? From Scheduling',
      'Research couldn’t finish',
    ]);
    expect(within(screen.getByRole('region', { name: 'Decisions' })).getAllByRole('article')).toHaveLength(2);
    expect(within(screen.getByRole('region', { name: 'Problems' })).getAllByRole('article')).toHaveLength(1);
  });

  it('announces the newest card to screen readers', () => {
    const { store } = renderWithRun(<NeedsYouPanel />);
    runUntilParked(store);
    expect(screen.getByText('New: Which week should I target for the Northwind call?, from Scheduling')).toHaveAttribute(
      'aria-live',
      'polite',
    );
  });

  it('holds new cards back while the pointer is in the panel, then shows them', () => {
    const { store } = renderWithRun(<NeedsYouPanel />);
    act(() => store.start('task'));
    act(() => vi.advanceTimersByTime(3200)); // research has failed; nothing else is waiting yet
    expect(cardNames()).toEqual(['Research couldn’t finish']);

    fireEvent.pointerEnter(panel());
    flush(); // the approval and the question arrive
    expect(cardNames()).toEqual(['Research couldn’t finish']);
    expect(screen.getByRole('button', { name: '2 new items · Show' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Three things need you' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '2 new items · Show' }));
    expect(cardNames()).toHaveLength(3);
  });

  it('releases held cards when the pointer leaves', () => {
    const { store } = renderWithRun(<NeedsYouPanel />);
    act(() => store.start('task'));
    act(() => vi.advanceTimersByTime(3200));
    fireEvent.pointerEnter(panel());
    flush();
    fireEvent.pointerLeave(panel());
    expect(cardNames()).toHaveLength(3);
    expect(screen.queryByRole('button', { name: /new item/ })).toBeNull();
  });

  it('turns handled items into receipts once the agents move on', () => {
    const { store } = renderWithRun(<NeedsYouPanel />);
    runUntilParked(store);
    act(() => {
      store.retry('agent_research');
      store.approve('agent_drafting', 1);
      store.answer('agent_scheduling', 'week_of_9_mar');
    });
    const handled = () => within(screen.getByRole('region', { name: 'Handled' })).getAllByRole('listitem').map((li) => li.textContent);
    expect(handled()).toEqual(['Research: retrying (attempt 2)']);
    flush();
    expect(handled()).toEqual([
      'Research: retrying (attempt 2)',
      'Approved: Northwind renewal — security sign-off and next steps',
      'Answered: week_of_9_mar',
    ]);
    expect(cardNames()).toEqual([]);
    expect(screen.getByRole('heading', { name: 'Nothing needs you' })).toBeInTheDocument();
  });
});
