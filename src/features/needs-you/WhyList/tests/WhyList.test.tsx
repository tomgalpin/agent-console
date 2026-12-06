import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { D, plan, run, step } from '../../../../state/tests/testEvents';
import type { Agent } from '../../../../state/types';
import { WhyList } from '../WhyList';

describe('WhyList', () => {
  it('is closed until asked, then shows the last three steps in order', async () => {
    const agent = run(plan(), step(3, D, 'one'), step(9, D, 'four'), step(5, D, 'two'), step(7, D, 'three')).agents[D] as Agent;
    render(<WhyList agent={agent} label="Why this email?" />);
    expect(screen.queryByRole('list')).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Why this email?' }));
    expect(screen.getAllByRole('listitem').map((li) => li.textContent)).toEqual(['Read two', 'Read three', 'Read four']);
    expect(screen.getByRole('button', { name: 'Hide' })).toHaveAttribute('aria-expanded', 'true');
  });

  it('says so when there are no steps', async () => {
    render(<WhyList agent={run(plan()).agents[D] as Agent} label="Why?" />);
    await userEvent.click(screen.getByRole('button', { name: 'Why?' }));
    expect(screen.getByText('No steps recorded yet.')).toBeInTheDocument();
  });
});
