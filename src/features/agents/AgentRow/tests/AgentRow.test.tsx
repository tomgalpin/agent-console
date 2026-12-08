import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { reducer } from '../../../../state/reducer';
import { D, R, confirm, plan, run, status, step } from '../../../../state/tests/testEvents';
import type { Agent, RunState } from '../../../../state/types';
import { AgentRow } from '../AgentRow';

const agentOf = (state: RunState, id: string) => state.agents[id] as Agent;

const failed = () =>
  run(
    plan(),
    step(6, R, 'Slack #northwind-renewal', 'searched'),
    status(15, R, 'failed', 'Failed — Jira fetch timed out after 3 attempts', {
      attempt: 1,
      error: { code: 'upstream_timeout', message: 'timed out', retryable: true },
    }),
  );

describe('AgentRow', () => {
  it('shows the agent, what it does and its current status line', () => {
    render(<AgentRow agent={agentOf(run(plan(), status(4, R, 'running', 'Searching Slack and Jira…')), R)} onRetry={vi.fn()} />);
    const row = screen.getByRole('article', { name: 'Research' });
    expect(row).toHaveTextContent('Research');
    expect(row).toHaveTextContent(`Label ${R}`);
    expect(row).toHaveTextContent('Searching Slack and Jira…');
  });

  it('offers Try again on a failed agent and calls back with its id', async () => {
    const onRetry = vi.fn();
    render(<AgentRow agent={agentOf(failed(), R)} onRetry={onRetry} />);
    expect(screen.getByText(/Jira fetch timed out/)).toHaveClass('agent-row__status--failed');
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(onRetry).toHaveBeenCalledWith(R);
  });

  it('hides Try again once it has been pressed, and says what is happening', () => {
    const pressed = reducer(failed(), { type: 'agent/retry', agentId: R });
    render(<AgentRow agent={agentOf(pressed, R)} onRetry={vi.fn()} />);
    expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull();
    expect(screen.getByText('Starting attempt 2…')).toBeInTheDocument();
  });

  it('does not offer a retry the orchestrator would refuse', () => {
    const state = run(plan(), status(15, R, 'failed', 'Failed', { error: { code: 'x', message: 'x', retryable: false } }));
    render(<AgentRow agent={agentOf(state, R)} onRetry={vi.fn()} />);
    expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull();
  });

  it('marks the second attempt', () => {
    const state = run(plan(), status(40, R, 'running', 'Re-fetching…', { attempt: 2 }));
    render(<AgentRow agent={agentOf(state, R)} onRetry={vi.fn()} />);
    expect(screen.getByText('Attempt 2')).toBeInTheDocument();
  });

  it('shows a waiting agent in the accent, with our own wording', () => {
    const state = run(plan(), status(18, D, 'running', 'Paused — waiting for your approval'), confirm(20));
    render(<AgentRow agent={agentOf(state, D)} onRetry={vi.fn()} />);
    expect(screen.getByRole('article')).toHaveClass('card--attention');
    expect(screen.getByText('Waiting for your approval')).toHaveClass('agent-row__status--waiting');
  });

  it('expands to its trace and collapses back, announcing the state', async () => {
    render(<AgentRow agent={agentOf(failed(), R)} onRetry={vi.fn()} />);
    const toggle = screen.getByRole('button', { name: /Show steps for Research/ });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(toggle).toHaveTextContent('1 step');

    await userEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(document.getElementById(toggle.getAttribute('aria-controls') ?? '')).toHaveTextContent('Slack #northwind-renewal');

    await userEvent.click(screen.getByRole('button', { name: /Hide steps for Research/ }));
    expect(screen.queryByRole('list')).toBeNull();
  });

  it('shows the empty state for an agent with no steps', async () => {
    render(<AgentRow agent={agentOf(run(plan()), D)} onRetry={vi.fn()} />);
    await userEvent.click(screen.getByRole('button', { name: /Show steps/ }));
    expect(screen.getByText(/No steps yet/)).toBeInTheDocument();
  });

  it('counts a long trace the way the trace does, with a thousands separator (D-035)', () => {
    const agent = agentOf(run(plan()), R);
    const steps = Array.from({ length: 3297 }, (_, i) => ({ seq: i + 1, ts: '', act: 'read' as const, detail: `item ${i + 1}` }));
    render(<AgentRow agent={{ ...agent, steps }} onRetry={vi.fn()} />);
    expect(screen.getByRole('button', { name: /Show steps for Research/ })).toHaveTextContent('3,297 steps');
  });
});
