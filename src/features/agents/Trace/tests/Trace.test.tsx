import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Trace } from '../Trace';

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
});
