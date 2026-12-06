import { describe, expect, it } from 'vitest';
import { initialState, reducer } from '../reducer';
import { displayStatus, selectAgents, selectPhase } from '../selectors';
import { D, R, S, confirm, escalate, ev, plan, recording, result, run, status, step } from './testEvents';
import type { ConfirmationGate, EscalationGate, RunState } from '../types';

const agent = (state: RunState, id: string) => {
  const a = state.agents[id];
  if (!a) throw new Error(`no agent ${id}`);
  return a;
};
const seqs = (state: RunState, id: string) => agent(state, id).steps.map((s) => s.seq);
const confirmation = (state: RunState) => agent(state, D).gate as ConfirmationGate;
const escalation = (state: RunState) => agent(state, S).gate as EscalationGate;

describe('replaying the recorded run (fixtures/events.json)', () => {
  const state = run(...recording);

  it('shows exactly one agent per planned subtask, in plan order', () => {
    expect(selectAgents(state).map((a) => a.id)).toEqual([R, D, S]);
    expect(selectAgents(state).map((a) => a.label)).toEqual([
      'Research the Northwind renewal',
      'Draft a follow-up to Maya Chen',
      'Find time for a call next week',
    ]);
  });

  it('keeps every trace in seq order despite out-of-order delivery', () => {
    for (const id of [R, D, S]) {
      const order = seqs(state, id);
      expect(order).toEqual([...order].sort((a, b) => a - b));
    }
    // The recording delivers seq 9 before seq 8, and seq 30 before 29.
    expect(seqs(state, R).slice(0, 3)).toEqual([6, 8, 9]);
    expect(seqs(state, S)).toContain(29);
  });

  it('applies every event exactly once', () => {
    const total = Object.values(state.agents).reduce((n, a) => n + a.steps.length, 0);
    expect(total).toBe(recording.filter((e) => e.type === 'agent_step').length);
  });

  it('ends with every agent done, no gates open and the result current', () => {
    expect(selectAgents(state).map(displayStatus)).toEqual(['done', 'done', 'done']);
    expect(selectAgents(state).every((a) => a.gate === null)).toBe(true);
    expect(state.result?.degraded).toBe(false);
    expect(selectPhase(state)).toBe('settled');
  });

  it('records research as attempt 2 after the recorded retry', () => {
    expect(agent(state, R).attempt).toBe(2);
    expect(agent(state, R).error).toBeNull();
  });

  it('produces the same state if the whole stream is delivered twice', () => {
    expect(recording.reduce((s, e) => reducer(s, ev(e)), state)).toBe(state);
  });
});

describe('ordering and stale events', () => {
  it('sorts a step that arrives after a later one into place', () => {
    const state = run(plan(), step(6, R), step(9, R), step(8, R));
    expect(seqs(state, R)).toEqual([6, 8, 9]);
  });

  it('does not flip a finished agent back when an older status arrives late', () => {
    const state = run(plan(), status(10, S, 'running', 'Checking…'), status(30, S, 'done', 'Hold placed'), status(20, S, 'running', 'Paused'));
    expect(agent(state, S).state).toBe('done');
    expect(agent(state, S).statusLine).toBe('Hold placed');
  });

  it('adds a final trace step that lands after the done status, without changing the status', () => {
    const state = run(plan(), status(28, S, 'running'), status(30, S, 'done', 'Hold placed'), step(29, S, 'Placed a hold'));
    expect(agent(state, S).state).toBe('done');
    expect(agent(state, S).steps.map((s) => s.detail)).toEqual(['Placed a hold']);
  });

  it('ignores a duplicate seq and returns the same state object', () => {
    const state = run(plan(), step(5, R));
    expect(reducer(state, ev(step(5, R, 'different text')))).toBe(state);
  });

  it('keeps unchanged agents as the same objects so only one row re-renders', () => {
    const before = run(plan(), status(2, R, 'running'), status(3, D, 'running'), status(4, S, 'running'));
    const after = reducer(before, ev(step(5, R)));
    expect(after.agents[R]).not.toBe(before.agents[R]);
    expect(after.agents[D]).toBe(before.agents[D]);
    expect(after.agents[S]).toBe(before.agents[S]);
  });

  it('gives an agent the plan never mentioned its own row, after the planned ones', () => {
    const state = run(plan(), status(2, 'agent_legal', 'running', 'Reviewing terms…'));
    expect(state.order).toEqual([R, D, S, 'agent_legal']);
    expect(agent(state, 'agent_legal').statusLine).toBe('Reviewing terms…');
  });

  it('handles events that arrive before the plan, then labels them from it', () => {
    const state = run(status(2, R, 'running'), plan(1));
    expect(state.order).toEqual([R, D, S]);
    expect(agent(state, R).label).toBe(`Label ${R}`);
    expect(agent(state, R).state).toBe('running');
  });

  it('copes with a fourth agent type in the plan', () => {
    const state = run(plan(1, [R, D, S, 'agent_legal']), status(2, 'agent_legal', 'queued'));
    expect(selectAgents(state)).toHaveLength(4);
    expect(displayStatus(agent(state, 'agent_legal'))).toBe('queued');
  });
});

describe('confirmation gate (approve and edit)', () => {
  const parked = () => run(plan(), status(18, D, 'running', 'Paused — waiting for your approval'), confirm(20));

  it('opens the gate and shows the agent as waiting', () => {
    const state = parked();
    expect(confirmation(state)).toMatchObject({ revision: 1, effectClass: 'irreversible', pending: null });
    expect(displayStatus(agent(state, D))).toBe('waiting');
  });

  it('marks an approval as pending, then closes the gate when the agent resumes', () => {
    const approving = reducer(parked(), { type: 'gate/approve', agentId: D, revision: 1 });
    expect(confirmation(approving).pending).toBe('approving');
    expect(displayStatus(agent(approving, D))).toBe('waiting');

    const resumed = reducer(approving, ev(step(21, D, 'Approved by you — sending as drafted')));
    expect(agent(resumed, D).gate).toBeNull();
  });

  it('accepts only one action per revision', () => {
    const approving = reducer(parked(), { type: 'gate/approve', agentId: D, revision: 1 });
    expect(reducer(approving, { type: 'gate/approve', agentId: D, revision: 1 })).toBe(approving);
    expect(reducer(approving, { type: 'gate/edit', agentId: D, revision: 1 })).toBe(approving);
  });

  it('refuses to approve a revision that is not the one on screen', () => {
    const state = parked();
    expect(reducer(state, { type: 'gate/approve', agentId: D, revision: 2 })).toBe(state);
  });

  it('keeps the card as "revising" through the edit, until revision 2 replaces it', () => {
    const revising = reducer(parked(), { type: 'gate/edit', agentId: D, revision: 1 });
    expect(confirmation(revising).pending).toBe('revising');

    // The mock emits a step and a status before the new confirmation: the gate must survive them.
    const midway = run(
      ...[plan(), status(18, D, 'running'), confirm(20)],
      { type: 'gate/edit', agentId: D, revision: 1 },
      step(21, D, 'Draft edited by you — approval reset (revision 2)'),
      status(22, D, 'running', 'Paused — waiting for your approval (edited draft)'),
    );
    expect(confirmation(midway)).toMatchObject({ revision: 1, pending: 'revising' });

    const fresh = reducer(midway, ev(confirm(23, 2)));
    expect(confirmation(fresh)).toMatchObject({ revision: 2, pending: null, draft: { subject: 'Subject r2' } });
  });

  it('never lets the old revision be approved while an edit is in flight', () => {
    const revising = reducer(parked(), { type: 'gate/edit', agentId: D, revision: 1 });
    expect(reducer(revising, { type: 'gate/approve', agentId: D, revision: 1 })).toBe(revising);
  });

  it('ignores a confirmation that arrives after the agent has moved on', () => {
    const state = run(plan(), status(18, D, 'running'), step(25, D, 'Approved'), confirm(20));
    expect(agent(state, D).gate).toBeNull();
  });

  it('ignores a repeated older revision', () => {
    const state = run(plan(), confirm(20, 1), { type: 'gate/edit', agentId: D, revision: 1 }, confirm(23, 2));
    const again = reducer(state, ev({ ...confirm(24, 1) }));
    expect(confirmation(again).revision).toBe(2);
  });

  it('undoes the pending state when the orchestrator refuses the call', () => {
    const approving = reducer(parked(), { type: 'gate/approve', agentId: D, revision: 1 });
    const back = reducer(approving, { type: 'gate/rejected', agentId: D });
    expect(confirmation(back).pending).toBeNull();
  });
});

describe('escalation gate (questions)', () => {
  const parked = () => run(plan(), status(22, S, 'running', 'Paused — needs your decision'), escalate(25));

  it('opens a question with its options and shows only that agent as waiting', () => {
    const state = run(plan(), status(4, R, 'running'), status(22, S, 'running'), escalate(25));
    expect(escalation(state).options.map((o) => o.id)).toEqual(['week_of_9_mar', 'week_of_16_mar']);
    expect(displayStatus(agent(state, S))).toBe('waiting');
    expect(displayStatus(agent(state, R))).toBe('working');
  });

  it('lets other agents keep streaming while the question is open', () => {
    const state = run(plan(), escalate(25), step(26, R, 'Renewal doc v4'), status(27, D, 'done'));
    expect(escalation(state).pending).toBeNull();
    expect(agent(state, R).steps).toHaveLength(1);
    expect(agent(state, D).state).toBe('done');
  });

  it('keeps the answer while pending, then closes when the agent resumes', () => {
    const answered = reducer(parked(), { type: 'gate/answer', agentId: S, answer: 'Week of 9 Mar' });
    expect(escalation(answered).pending).toEqual({ answer: 'Week of 9 Mar' });
    expect(reducer(answered, { type: 'gate/answer', agentId: S, answer: 'again' })).toBe(answered);
    expect(agent(reducer(answered, ev(step(26, S, 'You chose: Week of 9 Mar'))), S).gate).toBeNull();
  });

  it('ignores a question that arrives after the agent moved on', () => {
    const state = run(plan(), step(26, S, 'You chose'), escalate(25));
    expect(agent(state, S).gate).toBeNull();
  });
});

describe('failure and retry', () => {
  const failed = () =>
    run(
      plan(),
      status(4, R, 'running', 'Searching…', { attempt: 1 }),
      status(15, R, 'failed', 'Failed — Jira fetch timed out', {
        attempt: 1,
        error: { code: 'upstream_timeout', message: 'jira.search timed out after 30s', retryable: true },
      }),
    );

  it('shows the failure with its error', () => {
    const state = failed();
    expect(displayStatus(agent(state, R))).toBe('failed');
    expect(agent(state, R).error).toMatchObject({ code: 'upstream_timeout', retryable: true });
  });

  it('shows "retrying" as soon as the user presses Try again', () => {
    const state = reducer(failed(), { type: 'agent/retry', agentId: R });
    expect(displayStatus(agent(state, R))).toBe('retrying');
    expect(reducer(state, { type: 'agent/retry', agentId: R })).toBe(state);
  });

  it('follows attempt 2 through to done and clears the error', () => {
    let state = reducer(failed(), { type: 'agent/retry', agentId: R });
    state = reducer(state, ev(status(40, R, 'queued', 'Retrying — attempt 2', { attempt: 2 })));
    expect(displayStatus(agent(state, R))).toBe('retrying');
    expect(agent(state, R).error).toBeNull();
    state = reducer(state, ev(status(41, R, 'running', 'Re-fetching…', { attempt: 2 })));
    expect(displayStatus(agent(state, R))).toBe('working');
    state = reducer(state, ev(status(45, R, 'done', 'Done', { attempt: 2 })));
    expect(displayStatus(agent(state, R))).toBe('done');
    expect(agent(state, R).attempt).toBe(2);
  });

  it('only retries an agent that has failed, and can undo a refused retry', () => {
    const running = run(plan(), status(4, R, 'running'));
    expect(reducer(running, { type: 'agent/retry', agentId: R })).toBe(running);
    const pressed = reducer(failed(), { type: 'agent/retry', agentId: R });
    expect(agent(reducer(pressed, { type: 'agent/retryRejected', agentId: R }), R).retryRequested).toBe(false);
  });
});

describe('results', () => {
  it('shows a partial result when research was never retried', () => {
    const state = run(plan(), status(15, R, 'failed'), status(28, D, 'done'), status(30, S, 'done'), result(31, true));
    expect(state.result).toMatchObject({ degraded: true, replacedPartial: false });
    expect(selectPhase(state)).toBe('settled');
  });

  it('marks the run as running again while a retry works on a newer result', () => {
    const partial = run(plan(), status(15, R, 'failed'), result(31, true));
    const pressed = reducer(partial, { type: 'agent/retry', agentId: R });
    expect(selectPhase(pressed)).toBe('running');
    const moving = reducer(partial, ev(status(32, R, 'queued', 'Retrying', { attempt: 2 })));
    expect(selectPhase(moving)).toBe('running');
    expect(moving.result?.degraded).toBe(true);
  });

  it('replaces a partial result with the fresh one and says so', () => {
    const state = run(plan(), result(31, true), status(32, R, 'done'), result(40));
    expect(state.result).toMatchObject({ seq: 40, degraded: false, replacedPartial: true });
    expect(selectPhase(state)).toBe('settled');
  });

  it('keeps the newest result if an older one arrives late', () => {
    const state = run(plan(), result(40), result(31, true));
    expect(state.result?.seq).toBe(40);
  });

  it('works out "degraded" from an error item when the flag is missing', () => {
    const { degraded: _ignored, ...noFlag } = result(31, true) as Extract<ReturnType<typeof result>, { type: 'result' }>;
    void _ignored;
    expect(run(plan(), noFlag).result?.degraded).toBe(true);
  });
});

describe('run lifecycle', () => {
  it('ignores events before a run starts', () => {
    expect(reducer(initialState, ev(plan()))).toBe(initialState);
  });

  it('goes from starting to running on the first event', () => {
    const starting = reducer(initialState, { type: 'run/start', task: 'Do the thing' });
    expect(selectPhase(starting)).toBe('starting');
    expect(starting.task).toBe('Do the thing');
    expect(selectPhase(reducer(starting, ev(plan())))).toBe('running');
  });

  it('starts a new run from a clean slate, because the mock restarts seq at 1', () => {
    const first = run(plan(), step(5, R));
    const second = reducer(reducer(first, { type: 'run/start', task: 'Again' }), ev(plan()));
    expect(second.seen[5]).toBeUndefined();
    expect(agent(second, R).steps).toEqual([]);
    expect(reducer(second, ev(step(5, R))).agents[R]?.steps).toHaveLength(1);
  });

  it('stops applying events once cancelled, and clear returns to idle', () => {
    const cancelled = reducer(run(plan()), { type: 'run/cancel' });
    expect(selectPhase(cancelled)).toBe('cancelled');
    expect(reducer(cancelled, ev(step(9, R)))).toBe(cancelled);
    expect(reducer(cancelled, { type: 'run/clear' })).toBe(initialState);
  });

  it('ignores user actions for agents that do not exist', () => {
    const state = run(plan());
    expect(reducer(state, { type: 'gate/approve', agentId: 'agent_nobody', revision: 1 })).toBe(state);
    expect(reducer(state, { type: 'agent/retry', agentId: 'agent_nobody' })).toBe(state);
  });
});
