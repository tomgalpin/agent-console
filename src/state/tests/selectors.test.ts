import { describe, expect, it } from 'vitest';
import { initialState, reducer } from '../reducer';
import type { Agent } from '../types';
import {
  agentName,
  displayStatus,
  recentSteps,
  runHeadline,
  selectAttention,
  selectAwaitingReply,
  selectCanRefine,
  selectEarlierRuns,
  selectResultIsUpdating,
  selectResultView,
  selectShowResult,
  selectWaitingCount,
  statusText,
} from '../selectors';
import { D, R, S, confirm, escalate, plan, result, run, status, step } from './testEvents';

describe('Needs you: ordered by consequence (D-008)', () => {
  it('puts irreversible approvals first, then questions, then failures, whatever the arrival order', () => {
    // The failure arrives first in the real run; it must still sit last.
    const state = run(plan(), status(15, R, 'failed'), confirm(20), escalate(25));
    expect(selectAttention(state).map((item) => item.kind)).toEqual(['confirmation', 'escalation', 'failure']);
  });

  it('puts a reversible approval with the questions, after irreversible ones', () => {
    const state = run(plan(1, [R, D, S, 'agent_calendar']), escalate(10), confirm(12, 1, 'reversible', 'agent_calendar'), confirm(14));
    expect(selectAttention(state).map((item) => item.agent.id)).toEqual([D, S, 'agent_calendar']);
  });

  it('keeps arrival order (by seq) within a group, so cards never jump', () => {
    const state = run(plan(1, [R, D, S, 'agent_legal']), confirm(30, 1, 'irreversible', 'agent_legal'), confirm(20));
    expect(selectAttention(state).map((item) => item.agent.id)).toEqual([D, 'agent_legal']);
  });

  it('drops a failure from the panel as soon as Try again is pressed', () => {
    const state = reducer(run(plan(), status(15, R, 'failed')), { type: 'agent/retry', agentId: R });
    expect(selectAttention(state)).toEqual([]);
  });

  it('counts only what still waits for an answer', () => {
    const state = run(plan(), status(15, R, 'failed'), confirm(20), escalate(25));
    expect(selectWaitingCount(state)).toBe(3);
    const answered = reducer(state, { type: 'gate/answer', agentId: S, answer: 'Week of 9 Mar' });
    expect(selectWaitingCount(answered)).toBe(2);
    expect(selectAttention(answered)).toHaveLength(3); // still shown, as a receipt, until the agent resumes
  });

  it('is empty when nothing needs the user', () => {
    expect(selectAttention(run(plan(), status(2, R, 'running')))).toEqual([]);
  });
});

describe('display status', () => {
  it('shows queued before the first status arrives', () => {
    const agent = run(plan()).agents[R];
    expect(agent && displayStatus(agent)).toBe('queued');
  });

  it('shows waiting while parked even though the mock still says running', () => {
    const agent = run(plan(), status(18, D, 'running', 'Paused'), confirm(20)).agents[D];
    expect(agent && displayStatus(agent)).toBe('waiting');
  });
});

describe('result freshness', () => {
  it('flags a result that a retry is updating', () => {
    const partial = run(plan(), status(15, R, 'failed'), result(31, true));
    expect(selectResultIsUpdating(partial)).toBe(false);
    expect(selectResultIsUpdating(reducer(partial, { type: 'agent/retry', agentId: R }))).toBe(true);
  });
});

describe('recent steps for "Why?"', () => {
  it('returns the last steps in seq order', () => {
    const agent = run(plan(), step(3, D), step(9, D), step(5, D), step(7, D)).agents[D];
    expect(agent && recentSteps(agent).map((s) => s.seq)).toEqual([5, 7, 9]);
  });
});

describe('wording', () => {
  it('names an agent from its type, or its id before the plan arrives', () => {
    const planned = run(plan()).agents[R];
    expect(planned && agentName(planned)).toBe('Research');
    const unplanned = run(status(2, 'agent_legal', 'running')).agents.agent_legal;
    expect(unplanned && agentName(unplanned)).toBe('Legal');
  });

  it('uses our own words while a gate is open or the user has just acted', () => {
    const parked = run(plan(), status(18, D, 'running', 'Paused — waiting for your approval'), confirm(20));
    expect(statusText(parked.agents[D] as Agent)).toBe('Waiting for your approval');
    const approving = reducer(parked, { type: 'gate/approve', agentId: D, revision: 1 });
    expect(statusText(approving.agents[D] as Agent)).toBe('Approved. Carrying on…');
    const revising = reducer(parked, { type: 'gate/edit', agentId: D, revision: 1 });
    expect(statusText(revising.agents[D] as Agent)).toBe('Preparing revision 2…');

    const asked = run(plan(), escalate(25));
    expect(statusText(asked.agents[S] as Agent)).toBe('Waiting for your answer');
    const answered = reducer(asked, { type: 'gate/answer', agentId: S, answer: 'Week of 9 Mar' });
    expect(statusText(answered.agents[S] as Agent)).toBe('You chose: Week of 9 Mar. Carrying on…');

    const retrying = reducer(run(plan(), status(15, R, 'failed', 'Failed')), { type: 'agent/retry', agentId: R });
    expect(statusText(retrying.agents[R] as Agent)).toBe('Starting attempt 2…');
  });

  it("otherwise shows the agent's own status line, or a placeholder before the first one", () => {
    expect(statusText(run(plan(), status(4, R, 'running', 'Searching Slack and Jira…')).agents[R] as Agent)).toBe(
      'Searching Slack and Jira…',
    );
    expect(statusText(run(plan()).agents[R] as Agent)).toBe('Waiting to start');
  });

  it('sums up the run for the header', () => {
    expect(runHeadline(initialState)).toBe('Ready');
    expect(runHeadline(reducer(initialState, { type: 'run/start', task: 't' }))).toBe('Starting…');
    expect(runHeadline(run(plan(), status(2, R, 'running')))).toBe('Running');
    expect(runHeadline(run(plan(), status(15, R, 'failed'), confirm(20)))).toBe('Running · 2 waiting on you');
    expect(runHeadline(run(plan(), result(31, true)))).toBe('Finished with a partial result');
    expect(runHeadline(run(plan(), result(40)))).toBe('Finished');
    expect(runHeadline(reducer(run(plan()), { type: 'run/cancel' }))).toBe('Cancelled');
  });
});

describe('result view', () => {
  it('waits for open approvals and questions, but not for a failure', () => {
    expect(selectShowResult(run(plan(), confirm(20), result(31, true)))).toBe(false);
    expect(selectShowResult(run(plan(), status(15, R, 'failed'), result(31, true)))).toBe(true);
    expect(selectShowResult(run(plan()))).toBe(false);
  });

  it('splits a full summary into headline and body, and keeps a partial one whole', () => {
    const full = selectResultView(run(plan(), { ...result(40), summary: 'It is blocked. A follow-up went out.' } as never));
    expect(full).toMatchObject({ headline: 'It is blocked.', body: 'A follow-up went out.', degraded: false });
    const partial = selectResultView(run(plan(), result(31, true)));
    expect(partial).toMatchObject({ headline: '', body: 'Partial result.', degraded: true });
    expect(partial?.problems).toEqual([{ id: 'item_research', agentId: R, from: 'Research', detail: 'Failed.' }]);
  });

  it('marks a result that replaced a partial one, and one being updated', () => {
    const updated = selectResultView(run(plan(), result(31, true), status(32, R, 'done'), result(40)));
    expect(updated).toMatchObject({ updated: true, updating: false });
    const updating = selectResultView(reducer(run(plan(), status(15, R, 'failed'), result(31, true)), { type: 'agent/retry', agentId: R }));
    expect(updating).toMatchObject({ updating: true, degraded: true });
  });

  it('collects unique sources across items', () => {
    expect(selectResultView(run(plan(), result(40)))?.sources).toEqual(['Jira']);
  });
});

describe('refinement and conversation views (D-033, D-034)', () => {
  it('offers Refine once there is output, or after a cancel, but not while starting', () => {
    expect(selectCanRefine(run())).toBe(false);
    expect(selectCanRefine(run(plan(), confirm(5)))).toBe(false);
    expect(selectCanRefine(run(plan(), result(9, true)))).toBe(true);
    expect(selectCanRefine(run(plan(), { type: 'run/cancel' }))).toBe(true);
  });

  it('lists earlier runs newest first, each with its result’s summary', () => {
    let state = run(plan(), result(9, true));
    state = reducer(state, { type: 'run/start', task: 'Second', refine: true });
    state = reducer(state, { type: 'run/cancel' });
    state = reducer(state, { type: 'run/start', task: 'Third', refine: true });
    expect(selectEarlierRuns(state)).toEqual([
      { run: 2, task: 'Second', outcome: 'Cancelled before a result.', partial: false },
      { run: 1, task: 'Test task', outcome: 'Partial result.', partial: true },
    ]);
  });

  it('a new request, not a refinement, starts with no history', () => {
    const state = reducer(run(plan(), result(9)), { type: 'run/start', task: 'New' });
    expect(state.history).toEqual([]);
  });

  it('knows when the orchestrator owes a reply', () => {
    let state = reducer(run(), { type: 'chat/said', from: 'you', text: 'Hi' });
    expect(selectAwaitingReply(state)).toBe(true);
    state = reducer(state, { type: 'chat/said', from: 'orchestrator', text: 'Hello' });
    expect(selectAwaitingReply(state)).toBe(false);
    expect(state.conversation.map((m) => m.id)).toEqual([1, 2]);
  });

  it('keeps no conversation outside a run, and none that is blank', () => {
    expect(reducer(initialState, { type: 'chat/said', from: 'you', text: 'Hi' })).toBe(initialState);
    const state = run();
    expect(reducer(state, { type: 'chat/said', from: 'you', text: '  ' })).toBe(state);
  });
});
