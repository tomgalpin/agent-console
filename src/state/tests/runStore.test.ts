/*
 * The state model against the real mock orchestrator, on fake timers: the same
 * stream the app sees, minus the waiting.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMockOrchestrator } from '../../../mock/orchestrator.js';
import { createRunStore, REPLY_DELAY_MS, type RunStore } from '../runStore';
import { displayStatus, selectAgents, selectAttention, selectPhase } from '../selectors';
import type { ConfirmationGate, EscalationGate } from '../types';

const R = 'agent_research';
const D = 'agent_drafting';
const S = 'agent_scheduling';

let store: RunStore;
let warnings: string[];
let orc: ReturnType<typeof createMockOrchestrator>;

beforeEach(() => {
  vi.useFakeTimers();
  warnings = [];
  orc = createMockOrchestrator({ speed: 1, onWarn: (m) => warnings.push(m) });
  store = createRunStore(orc);
});

afterEach(() => {
  store.destroy();
  vi.useRealTimers();
});

const state = () => store.getState();
const agent = (id: string) => {
  const a = state().agents[id];
  if (!a) throw new Error(`no agent ${id}`);
  return a;
};
const confirmation = () => agent(D).gate as ConfirmationGate;
const escalation = () => agent(S).gate as EscalationGate;
/** Run the mock until nothing more happens without the user (gates block it). */
const settle = () => vi.runAllTimers();
const sent = () => orc.getEvents().some((e) => e.type === 'agent_status' && e.agentId === D && e.state === 'done');

describe('run store with the real mock', () => {
  it('starts with one row per agent and parks on the two gates and the failure', () => {
    store.start('Research the Northwind renewal');
    // The mock emits the plan synchronously inside start(), so the rows exist at once.
    expect(selectPhase(state())).toBe('running');
    expect(state().task).toBe('Research the Northwind renewal');
    expect(state().order).toEqual([R, D, S]);
    settle();
    expect(selectAgents(state()).map((a) => a.id)).toEqual([R, D, S]);
    expect(selectAgents(state()).map(displayStatus)).toEqual(['failed', 'waiting', 'waiting']);
    expect(selectAttention(state()).map((i) => i.kind)).toEqual(['confirmation', 'escalation', 'failure']);
    expect(state().result).toBeNull();
  });

  it('never sends the email before approval, and sends it after (D4)', () => {
    store.start('task');
    settle();
    expect(sent()).toBe(false);
    expect(store.approve(D, 1)).toBe(true);
    expect(confirmation().pending).toBe('approving');
    settle();
    expect(sent()).toBe(true);
    expect(agent(D).gate).toBeNull();
    expect(displayStatus(agent(D))).toBe('done');
  });

  it('forces a fresh approval after Edit, and blocks the old revision meanwhile (D4)', () => {
    store.start('task');
    settle();
    expect(store.edit(D, 1, { body: 'Shorter, please.' })).toBe(true);
    expect(confirmation()).toMatchObject({ revision: 1, pending: 'revising' });

    // The mock itself would still accept approve() here; the store must not send it.
    expect(store.approve(D, 1)).toBe(false);
    expect(warnings).toEqual([]);

    settle();
    expect(confirmation()).toMatchObject({ revision: 2, pending: null, draft: { body: 'Shorter, please.' } });
    expect(sent()).toBe(false);
    expect(store.approve(D, 2)).toBe(true);
    settle();
    expect(sent()).toBe(true);
  });

  it('pauses only the asking agent and resumes it after an answer (D5)', () => {
    store.start('task');
    settle();
    expect(escalation().question).toMatch(/Which week/);

    // While the question stays open, drafting and research carry on to done.
    store.approve(D, 1);
    store.retry(R);
    settle();
    expect(displayStatus(agent(D))).toBe('done');
    expect(displayStatus(agent(R))).toBe('done');
    expect(displayStatus(agent(S))).toBe('waiting');
    expect(state().result).toBeNull(); // the run can't settle while a question is open

    const option = escalation().options[0];
    if (!option) throw new Error('no options');
    expect(store.answer(S, option)).toBe(true);
    expect(escalation().pending).toEqual({ answer: 'Week of 9 Mar' });
    settle();
    expect(agent(S).gate).toBeNull();
    expect(displayStatus(agent(S))).toBe('done');
    expect(agent(S).steps.at(-1)?.detail).toMatch(/Tue 10 Mar/);
  });

  it('accepts a free-text answer, and refuses an empty one', () => {
    store.start('task');
    settle();
    expect(store.answer(S, '   ')).toBe(false);
    expect(store.answer(S, 'Thursday afternoons only')).toBe(true);
    settle();
    expect(agent(S).steps.some((s) => s.detail.includes('Thursday afternoons only'))).toBe(true);
  });

  it('retries the failed agent through attempt 2 (D6a)', () => {
    store.start('task');
    settle();
    expect(store.retry(R)).toBe(true);
    expect(displayStatus(agent(R))).toBe('retrying');
    expect(selectAttention(state()).some((i) => i.kind === 'failure')).toBe(false);
    settle();
    expect(displayStatus(agent(R))).toBe('done');
    expect(agent(R).attempt).toBe(2);
  });

  it('settles as a partial result without a retry, then a retry replaces it', () => {
    store.start('task');
    settle();
    store.approve(D, 1);
    store.answer(S, 'week_of_9_mar');
    settle();
    expect(state().result).toMatchObject({ degraded: true, replacedPartial: false });
    expect(state().result?.items.some((i) => i.kind === 'error')).toBe(true);
    expect(selectPhase(state())).toBe('settled');

    store.retry(R);
    expect(selectPhase(state())).toBe('running');
    settle();
    expect(state().result).toMatchObject({ degraded: false, replacedPartial: true });
    expect(selectPhase(state())).toBe('settled');
  });

  it('completes the canonical path with a full result', () => {
    store.start('task');
    settle();
    store.retry(R);
    store.approve(D, 1);
    store.answer(S, 'week_of_9_mar');
    settle();
    expect(selectAgents(state()).map(displayStatus)).toEqual(['done', 'done', 'done']);
    expect(state().result).toMatchObject({ degraded: false, replacedPartial: false });
  });

  it('never offers an action the mock would refuse', () => {
    store.start('task');
    settle();
    store.approve(D, 1);
    expect(store.approve(D, 1)).toBe(false); // already approving
    expect(store.retry(D)).toBe(false); // not failed
    expect(store.answer(D, 'x')).toBe(false); // no question
    expect(store.edit(S, 1, { body: 'x' })).toBe(false); // no draft
    expect(warnings).toEqual([]);
  });

  it('cancels a run: timers stop and late events are ignored', () => {
    store.start('task');
    vi.advanceTimersByTime(1500);
    store.cancel();
    const frozen = state();
    settle();
    expect(state()).toBe(frozen);
    expect(selectPhase(state())).toBe('cancelled');
  });

  it('starts a second run cleanly even though the mock restarts seq at 1', () => {
    store.start('first');
    settle();
    store.start('second');
    settle();
    expect(state().task).toBe('second');
    expect(selectAgents(state()).map(displayStatus)).toEqual(['failed', 'waiting', 'waiting']);
    expect(agent(R).steps.map((s) => s.seq)).toEqual([...agent(R).steps.map((s) => s.seq)].sort((a, b) => a - b));
  });

  it('notifies subscribers only when state changes', () => {
    const listener = vi.fn();
    store.subscribe(listener);
    store.start('task');
    settle();
    const calls = listener.mock.calls.length;
    store.approve(D, 99); // refused: no change
    expect(listener).toHaveBeenCalledTimes(calls);
  });

  it('clears back to an empty console and stops the mock', () => {
    store.start('task');
    settle();
    store.clear();
    expect(selectPhase(state())).toBe('idle');
    expect(state().order).toEqual([]);
    settle();
    expect(selectPhase(state())).toBe('idle');
  });

  it('stops listening after destroy', () => {
    store.start('task');
    store.destroy();
    const frozen = state();
    settle();
    expect(state()).toBe(frozen);
  });
});

describe('live conversation (D-034)', () => {
  it('replies after a short pause, from the run as it is then', () => {
    store.start('task');
    settle();
    expect(store.ask('What needs me?')).toBe(true);
    expect(state().conversation.map((m) => m.from)).toEqual(['you']);
    vi.advanceTimersByTime(REPLY_DELAY_MS);
    expect(state().conversation.map((m) => m.from)).toEqual(['you', 'orchestrator']);
    expect(state().conversation[1]?.text).toMatch(/^3 things need you/);
  });

  it('retries through the same guarded path as the button', () => {
    store.start('task');
    settle();
    store.ask('retry research');
    vi.advanceTimersByTime(REPLY_DELAY_MS);
    expect(agent(R).retryRequested).toBe(true);
    expect(state().handled.at(-1)).toMatchObject({ kind: 'retried', agentId: R });
    settle();
    expect(agent(R).attempt).toBe(2);
  });

  it('ignores empty messages and messages before a run', () => {
    expect(store.ask('hello')).toBe(false);
    store.start('task');
    expect(store.ask('   ')).toBe(false);
  });

  it('drops a pending reply when the run changes', () => {
    store.start('task');
    settle();
    store.ask('How’s it going?');
    store.start('another task');
    vi.advanceTimersByTime(REPLY_DELAY_MS);
    expect(state().conversation).toEqual([]);
  });
});

describe('multi-turn refinement (D-033)', () => {
  it('runs the changed request and keeps the run it refined', () => {
    store.start('first request');
    settle();
    store.approve(D, confirmation().revision);
    store.answer(S, escalation().options[0]!);
    settle();
    const first = state().result;
    expect(first?.degraded).toBe(true);

    expect(store.refine('  second request  ')).toBe(true);
    expect(state().task).toBe('second request');
    expect(state().history).toEqual([{ task: 'first request', result: first, cancelled: false }]);
    settle();
    expect(selectAgents(state())).toHaveLength(3);
  });

  it('keeps every earlier run, and a new request clears them', () => {
    store.start('one');
    store.cancel();
    store.refine('two');
    store.refine('three');
    expect(state().history.map((h) => [h.task, h.cancelled])).toEqual([
      ['one', true],
      ['two', false],
    ]);
    store.start('fresh');
    expect(state().history).toEqual([]);
  });

  it('does nothing without a run or a request', () => {
    expect(store.refine('anything')).toBe(false);
    store.start('task');
    expect(store.refine('  ')).toBe(false);
    expect(state().history).toEqual([]);
  });
});
