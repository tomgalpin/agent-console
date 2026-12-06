/*
 * The run reducer: turns the orchestrator's event stream, plus the user's own
 * actions, into run → agents → trace state.
 *
 * Rules that keep it correct under the mock's behaviour:
 * - Everything is keyed by agentId and ordered by seq, never by arrival.
 * - An event whose seq was already applied is ignored (replays, double subscriptions).
 * - A status only replaces an older status (by seq), so a late event can't flip a
 *   finished agent back to running.
 * - A gate (confirmation or question) is open until the agent emits anything with a
 *   higher seq. The one exception: while an edit is pending, the old revision stays
 *   on screen as "revising" until revision + 1 replaces it.
 * - The latest result (by seq) wins; a result that replaces a partial one is marked.
 *
 * Unchanged agents keep their object identity, so the UI re-renders only what moved.
 */
import type { Agent, Action, ConfirmationGate, Gate, Handled, OrchestratorEvent, RunState, Step } from './types';

export const initialState: RunState = {
  status: 'idle',
  runId: null,
  task: '',
  order: [],
  agents: {},
  result: null,
  lastSeq: 0,
  seen: {},
  handled: [],
  conversation: [],
  history: [],
};

function addHandled(before: RunState, after: RunState, entry: Omit<Handled, 'key'>): RunState {
  if (after === before) return after;
  return { ...after, handled: [...after.handled, { ...entry, key: `${entry.kind}-${entry.agentId}-${entry.since}` }] };
}

/** The orchestrator refused: forget the receipt recorded for the action. */
function dropHandled(state: RunState, agentId: string, kinds: Handled['kind'][]): RunState {
  const last = state.handled.findLastIndex((h) => h.agentId === agentId && kinds.includes(h.kind));
  if (last === -1) return state;
  return { ...state, handled: state.handled.filter((_, i) => i !== last) };
}

/** For the user's actions: they can only change an agent that exists. */
function withExistingAgent(state: RunState, agentId: string, update: (agent: Agent) => Agent): RunState {
  return state.agents[agentId] ? withAgent(state, agentId, update) : state;
}

function newAgent(id: string, type = '', label = ''): Agent {
  return {
    id,
    type,
    label,
    state: null,
    statusLine: '',
    statusSeq: 0,
    stateSince: 0,
    attempt: 1,
    error: null,
    steps: [],
    maxSeq: 0,
    gate: null,
    retryRequested: false,
  };
}

function withAgent(state: RunState, agentId: string, update: (agent: Agent) => Agent): RunState {
  const existing = state.agents[agentId];
  const agent = update(existing ?? newAgent(agentId));
  if (agent === existing) return state;
  return {
    ...state,
    agents: { ...state.agents, [agentId]: agent },
    // An agent the plan didn't mention still gets a row, after the planned ones.
    order: existing || state.order.includes(agentId) ? state.order : [...state.order, agentId],
  };
}

function insertStep(steps: Step[], step: Step): Step[] {
  let i = steps.length;
  while (i > 0 && (steps[i - 1] as Step).seq > step.seq) i--;
  return [...steps.slice(0, i), step, ...steps.slice(i)];
}

/** A newer event from the agent means it has moved past its gate, unless an edit is pending. */
function gateAfter(gate: Gate | null, seq: number): Gate | null {
  if (!gate || seq <= gate.seq) return gate;
  if (gate.kind === 'confirmation' && gate.pending === 'revising') return gate;
  return null;
}

function applyEvent(state: RunState, event: OrchestratorEvent): RunState {
  switch (event.type) {
    case 'plan': {
      const agents = { ...state.agents };
      for (const sub of event.subtasks) {
        agents[sub.id] = { ...(agents[sub.id] ?? newAgent(sub.id)), type: sub.type, label: sub.label };
      }
      const planned: string[] = event.subtasks.map((s) => s.id);
      const extra = state.order.filter((id) => !planned.includes(id));
      return { ...state, runId: event.runId, task: event.task, agents, order: [...planned, ...extra] };
    }

    case 'agent_status':
      return withAgent(state, event.agentId, (agent) => {
        const maxSeq = Math.max(agent.maxSeq, event.seq);
        const gate = gateAfter(agent.gate, event.seq);
        if (event.seq < agent.statusSeq) return { ...agent, maxSeq, gate };
        return {
          ...agent,
          state: event.state,
          statusLine: event.statusLine,
          statusSeq: event.seq,
          stateSince: event.state === agent.state ? agent.stateSince : event.seq,
          attempt: event.attempt ?? agent.attempt,
          error: event.state === 'failed' ? (event.error ?? null) : null,
          maxSeq,
          gate,
          retryRequested: false,
        };
      });

    case 'agent_step':
      return withAgent(state, event.agentId, (agent) => ({
        ...agent,
        steps: insertStep(agent.steps, { seq: event.seq, ts: event.ts, act: event.act, detail: event.detail }),
        maxSeq: Math.max(agent.maxSeq, event.seq),
        gate: gateAfter(agent.gate, event.seq),
      }));

    case 'confirmation_required':
      return withAgent(state, event.agentId, (agent) => {
        const current = agent.gate?.kind === 'confirmation' ? agent.gate : null;
        const revision = event.revision ?? 1;
        // The agent has already moved past this gate (it arrived late), or it repeats an
        // older revision: keep what's on screen.
        if (event.seq < agent.maxSeq || (current && revision <= current.revision)) {
          return { ...agent, maxSeq: Math.max(agent.maxSeq, event.seq) };
        }
        const gate: ConfirmationGate = {
          kind: 'confirmation',
          seq: event.seq,
          action: event.action,
          target: event.target,
          effectClass: event.effectClass,
          draft: event.draft,
          revision,
          pending: null,
        };
        return { ...agent, gate, maxSeq: Math.max(agent.maxSeq, event.seq) };
      });

    case 'escalation_required':
      return withAgent(state, event.agentId, (agent) => {
        if (event.seq < agent.maxSeq) return agent;
        return {
          ...agent,
          gate: {
            kind: 'escalation',
            seq: event.seq,
            question: event.question,
            context: event.context,
            options: event.options,
            pending: null,
          },
          maxSeq: event.seq,
        };
      });

    case 'result': {
      if (state.result && event.seq < state.result.seq) return state;
      return {
        ...state,
        result: {
          seq: event.seq,
          summary: event.summary,
          items: event.items,
          degraded: event.degraded ?? event.items.some((item) => item.kind === 'error'),
          replacedPartial: Boolean(state.result?.degraded || state.result?.replacedPartial),
        },
      };
    }

    default:
      return state;
  }
}

export function reducer(state: RunState, action: Action): RunState {
  switch (action.type) {
    case 'event': {
      const { event } = action;
      if (state.status === 'cancelled' || state.status === 'idle') return state;
      if (state.seen[event.seq]) return state;
      const next = applyEvent(state, event);
      return {
        ...next,
        status: 'running',
        lastSeq: Math.max(state.lastSeq, event.seq),
        seen: { ...state.seen, [event.seq]: true },
      };
    }

    case 'run/start': {
      // The mock restarts seq at 1 for every run, so nothing carries over, except, when
      // refining, the run being refined, kept for comparison.
      const keep = action.refine && state.status !== 'idle';
      const history = keep
        ? [...state.history, { task: state.task, result: state.result, cancelled: state.status === 'cancelled' }]
        : [];
      return { ...initialState, status: 'starting', task: action.task, history };
    }

    case 'chat/said': {
      const text = action.text.trim();
      if (state.status === 'idle' || !text) return state;
      const message = { id: state.conversation.length + 1, from: action.from, text };
      return { ...state, conversation: [...state.conversation, message] };
    }

    case 'run/cancel':
      return state.status === 'idle' ? state : { ...state, status: 'cancelled' };

    case 'run/clear':
      return initialState;

    case 'gate/approve':
    case 'gate/edit': {
      const next = withExistingAgent(state, action.agentId, (agent) => {
        const gate = agent.gate;
        // Only the revision on screen, and only once: never act on a stale draft.
        if (gate?.kind !== 'confirmation' || gate.pending || gate.revision !== action.revision) return agent;
        return { ...agent, gate: { ...gate, pending: action.type === 'gate/approve' ? 'approving' : 'revising' } };
      });
      const gate = state.agents[action.agentId]?.gate;
      if (action.type === 'gate/edit' || gate?.kind !== 'confirmation') return next;
      return addHandled(state, next, {
        agentId: action.agentId,
        kind: 'approved',
        detail: String(gate.draft.subject ?? ''),
        revision: gate.revision,
        since: gate.seq,
      });
    }

    case 'gate/answer': {
      const next = withExistingAgent(state, action.agentId, (agent) => {
        const gate = agent.gate;
        if (gate?.kind !== 'escalation' || gate.pending) return agent;
        return { ...agent, gate: { ...gate, pending: { answer: action.answer } } };
      });
      const gate = state.agents[action.agentId]?.gate;
      if (!gate) return next;
      return addHandled(state, next, { agentId: action.agentId, kind: 'answered', detail: action.answer, since: gate.seq });
    }

    case 'gate/rejected': {
      const next = withExistingAgent(state, action.agentId, (agent) =>
        agent.gate?.pending ? { ...agent, gate: { ...agent.gate, pending: null } as Gate } : agent,
      );
      return next === state ? state : dropHandled(next, action.agentId, ['approved', 'answered']);
    }

    case 'agent/retry': {
      const next = withExistingAgent(state, action.agentId, (agent) =>
        agent.state === 'failed' && !agent.retryRequested ? { ...agent, retryRequested: true } : agent,
      );
      const agent = state.agents[action.agentId];
      if (!agent) return next;
      return addHandled(state, next, {
        agentId: action.agentId,
        kind: 'retried',
        detail: String(agent.attempt + 1),
        since: agent.stateSince,
      });
    }

    case 'agent/retryRejected': {
      const next = withExistingAgent(state, action.agentId, (agent) =>
        agent.retryRequested ? { ...agent, retryRequested: false } : agent,
      );
      return next === state ? state : dropHandled(next, action.agentId, ['retried']);
    }

    default:
      return state;
  }
}
