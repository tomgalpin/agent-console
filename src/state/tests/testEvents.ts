/* Small builders for hand-written event streams in tests. */
import fixture from '../../../fixtures/events.json';
import type { Action, OrchestratorEvent, RunState } from '../types';
import { initialState, reducer } from '../reducer';

export const R = 'agent_research';
export const D = 'agent_drafting';
export const S = 'agent_scheduling';

export const recording = fixture as unknown as OrchestratorEvent[];

const ts = (seq: number) => new Date(Date.UTC(2026, 2, 2, 9) + seq * 100).toISOString();

export const plan = (seq = 1, ids: string[] = [R, D, S]): OrchestratorEvent => ({
  type: 'plan',
  seq,
  ts: ts(seq),
  runId: 'run_test',
  task: 'Test task',
  subtasks: ids.map((id) => ({ id, type: id.replace('agent_', ''), label: `Label ${id}` })) as never,
});

export const status = (
  seq: number,
  agentId: string,
  state: 'queued' | 'running' | 'done' | 'failed',
  statusLine = `${state} line`,
  extra: { attempt?: number; error?: { code: string; message: string; retryable: boolean } } = {},
): OrchestratorEvent => ({ type: 'agent_status', seq, ts: ts(seq), agentId: agentId as never, state, statusLine, ...extra });

export const step = (seq: number, agentId: string, detail = `step ${seq}`, act: 'searched' | 'read' | 'decided' = 'read'): OrchestratorEvent => ({
  type: 'agent_step',
  seq,
  ts: ts(seq),
  agentId: agentId as never,
  act,
  detail,
});

export const confirm = (seq: number, revision = 1, effectClass: 'irreversible' | 'reversible' = 'irreversible', agentId = D): OrchestratorEvent => ({
  type: 'confirmation_required',
  seq,
  ts: ts(seq),
  agentId: agentId as never,
  action: 'send_email',
  target: 'maya.chen@northwind.example',
  effectClass,
  draft: { subject: `Subject r${revision}`, body: `Body r${revision}` },
  revision,
});

export const escalate = (seq: number, agentId = S): OrchestratorEvent => ({
  type: 'escalation_required',
  seq,
  ts: ts(seq),
  agentId: agentId as never,
  question: 'Which week?',
  context: 'Context',
  options: [
    { id: 'week_of_9_mar', label: 'Week of 9 Mar' },
    { id: 'week_of_16_mar', label: 'Week of 16 Mar' },
  ],
});

export const result = (seq: number, degraded = false): OrchestratorEvent => ({
  type: 'result',
  seq,
  ts: ts(seq),
  summary: degraded ? 'Partial result.' : 'Full result.',
  items: [
    degraded
      ? { id: 'item_research', agentId: R as never, kind: 'error', title: 'Research incomplete', detail: 'Failed.' }
      : { id: 'item_research', agentId: R as never, kind: 'summary', title: 'Status', detail: 'Done.', sources: ['Jira'] },
  ],
  runId: 'run_test',
  degraded,
});

export const ev = (event: OrchestratorEvent): Action => ({ type: 'event', event });

/** Start a run, then apply events and actions in the order given. */
export function run(...steps: (OrchestratorEvent | Action)[]): RunState {
  return steps.reduce<RunState>(
    (state, item) => reducer(state, 'seq' in item ? ev(item) : item),
    reducer(initialState, { type: 'run/start', task: 'Test task' }),
  );
}
