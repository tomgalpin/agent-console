import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { Step } from '../../../../state/types';
import { Trace, TRACE_PAGE } from '../Trace';

const many = (n: number): Step[] =>
  Array.from({ length: n }, (_, i) => ({ seq: i + 1, ts: '', act: 'read' as const, detail: `item ${i + 1}` }));
const shown = () => screen.getAllByRole('listitem').map((li) => li.textContent);

describe('Trace', () => {
  it('lists steps in the order given, with a plain verb for each act', () => {
    render(
      <Trace
        id="t"
        steps={[
          { seq: 6, ts: '', act: 'searched', detail: 'Slack #northwind-renewal' },
          { seq: 8, ts: '', act: 'read', detail: 'Jira NW-2291' },
          { seq: 9, ts: '', act: 'decided', detail: 'Lead with the blocker' },
        ]}
      />,
    );
    const items = screen.getAllByRole('listitem').map((li) => li.textContent);
    expect(items).toEqual(['Searched Slack #northwind-renewal', 'Read Jira NW-2291', 'Decided Lead with the blocker']);
  });

  it('shows an empty state instead of an empty list', () => {
    render(<Trace id="t" steps={[]} />);
    expect(screen.queryByRole('list')).toBeNull();
    expect(screen.getByText(/No steps yet/)).toHaveAttribute('id', 't');
  });

  it('draws only the latest steps of a long run, and says so (D-035)', () => {
    render(<Trace id="t" steps={many(3000)} />);
    expect(shown()).toHaveLength(TRACE_PAGE);
    expect(shown()[0]).toBe('Read item 2951');
    expect(shown().at(-1)).toBe('Read item 3000');
    expect(screen.getByText('Latest 50 of 3,000')).toBeInTheDocument();
  });

  it('shows earlier steps a page at a time, moving focus to where reading continues', () => {
    render(<Trace id="t" steps={many(70)} />);
    fireEvent.click(screen.getByRole('button', { name: 'Show 20 earlier steps' }));
    expect(shown()).toHaveLength(70);
    expect(screen.getAllByRole('listitem')[0]).toHaveFocus();
    expect(screen.queryByRole('button', { name: /earlier/ })).toBeNull(); // nothing left to show
  });

  it('keeps the newest steps in view as they arrive', () => {
    const { rerender } = render(<Trace id="t" steps={many(60)} />);
    rerender(<Trace id="t" steps={many(61)} />);
    expect(shown()).toHaveLength(TRACE_PAGE);
    expect(shown().at(-1)).toBe('Read item 61');
  });

  it('adds no controls to a short trace', () => {
    render(<Trace id="t" steps={many(TRACE_PAGE)} />);
    expect(screen.queryByRole('button')).toBeNull();
  });
});
