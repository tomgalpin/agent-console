/*
 * Read-only views of RunState for the interface. Pure functions, so the reducer
 * stores facts and these decide what they mean on screen.
 */
import type { Agent, ConfirmationGate, EscalationGate, Handled, RunState } from './types';

/** What a row shows. Matches the StatusIcon set. */
export type DisplayStatus = 'queued' | 'working' | 'waiting' | 'failed' | 'retrying' | 'done';

export function displayStatus(agent: Agent): DisplayStatus {
  if (agent.gate) return 'waiting';
  if (agent.retryRequested) return 'retrying';
  switch (agent.state) {
    case 'failed':
      return 'failed';
    case 'done':
      return 'done';
    case 'running':
      return 'working';
    case 'queued':
      return agent.attempt > 1 ? 'retrying' : 'queued';
    default:
      return 'queued';
  }
}

export function selectAgents(state: RunState): Agent[] {
  return state.order.map((id) => state.agents[id]).filter((agent): agent is Agent => Boolean(agent));
}

export type AttentionItem =
  | { kind: 'confirmation'; agent: Agent; gate: ConfirmationGate; since: number }
  | { kind: 'escalation'; agent: Agent; gate: EscalationGate; since: number }
  | { kind: 'failure'; agent: Agent; since: number };

/**
 * Everything waiting on the user, ordered by consequence (D-008): irreversible
 * approvals, then other approvals and questions, then failures. Arrival order
 * (by seq) within each group, so a card never jumps past an older one.
 */
export function selectAttention(state: RunState): AttentionItem[] {
  const items: AttentionItem[] = [];
  for (const agent of selectAgents(state)) {
    const gate = agent.gate;
    if (gate?.kind === 'confirmation') items.push({ kind: 'confirmation', agent, gate, since: gate.seq });
    else if (gate?.kind === 'escalation') items.push({ kind: 'escalation', agent, gate, since: gate.seq });
    else if (agent.state === 'failed' && !agent.retryRequested) {
      items.push({ kind: 'failure', agent, since: agent.stateSince });
    }
  }
  return items.sort((a, b) => rank(a) - rank(b) || a.since - b.since);
}

function rank(item: AttentionItem): number {
  if (item.kind === 'confirmation') return item.gate.effectClass === 'irreversible' ? 0 : 1;
  if (item.kind === 'escalation') return 1;
  return 2;
}

/** Cards still waiting for an answer: ones the user has already acted on don't count. */
export function selectWaitingCount(state: RunState): number {
  return selectAttention(state).filter((item) => item.kind === 'failure' || !item.gate.pending).length;
}

export type RunPhase = 'idle' | 'starting' | 'running' | 'settled' | 'cancelled';

/**
 * settled: the latest result is newer than everything else that happened, so it
 * describes the run as it stands. A retry after a partial result moves the run back
 * to running until the fresh result arrives.
 */
export function selectPhase(state: RunState): RunPhase {
  if (state.status !== 'running') return state.status;
  const retrying = Object.values(state.agents).some((agent) => agent.retryRequested);
  return state.result && state.result.seq >= state.lastSeq && !retrying ? 'settled' : 'running';
}

/** The result is on screen but a retry is already working on a newer one. */
export function selectResultIsUpdating(state: RunState): boolean {
  return Boolean(state.result) && selectPhase(state) === 'running';
}

/** Steps of an agent, newest last, at most `limit`: the context behind a card's "Why?". */
export function recentSteps(agent: Agent, limit = 3) {
  return agent.steps.slice(-limit);
}

/** A short name for the row: the agent's type ("research" → "Research"). */
export function agentName(agent: Agent): string {
  const base = agent.type || agent.id.replace(/^agent_/, '');
  return base.charAt(0).toUpperCase() + base.slice(1);
}

/**
 * The line under the agent's name. The mock's own status line is shown as it comes,
 * except where the interface knows more than the stream: a gate is open, or the user
 * has just acted and the stream hasn't caught up.
 */
export function statusText(agent: Agent): string {
  const gate = agent.gate;
  if (gate?.kind === 'confirmation') {
    if (gate.pending === 'approving') return 'Approved. Carrying on…';
    if (gate.pending === 'revising') return `Preparing revision ${gate.revision + 1}…`;
    return 'Waiting for your approval';
  }
  if (gate?.kind === 'escalation') {
    return gate.pending ? `You chose: ${gate.pending.answer}. Carrying on…` : 'Waiting for your answer';
  }
  if (agent.retryRequested) return `Starting attempt ${agent.attempt + 1}…`;
  return agent.statusLine || 'Waiting to start';
}

/** The short run status for the header. */
export function runHeadline(state: RunState): string {
  const phase = selectPhase(state);
  if (phase === 'idle') return 'Ready';
  if (phase === 'starting') return 'Starting…';
  if (phase === 'cancelled') return 'Cancelled';
  if (phase === 'settled') return state.result?.degraded ? 'Finished with a partial result' : 'Finished';
  const waiting = selectWaitingCount(state);
  return waiting ? `Running · ${waiting} waiting on you` : 'Running';
}

/** Stable key for an attention card, so it keeps its element while it updates. */
export function attentionKey(item: AttentionItem): string {
  return `${item.kind}-${item.agent.id}`;
}

export interface Receipt {
  key: string;
  agentId: string;
  text: string;
}

/**
 * What the user has handled, shown once the card it came from has gone. An approval
 * or answer becomes a receipt when the agent has moved past that gate; a retry at once,
 * because its card leaves the panel as soon as Try again is pressed.
 */
export function selectReceipts(state: RunState): Receipt[] {
  return state.handled.filter((h) => isSettled(state, h)).map((h) => ({ key: h.key, agentId: h.agentId, text: receiptText(state, h) }));
}

function isSettled(state: RunState, handled: Handled): boolean {
  if (handled.kind === 'retried') return true;
  return state.agents[handled.agentId]?.gate?.seq !== handled.since;
}

function receiptText(state: RunState, handled: Handled): string {
  const agent = state.agents[handled.agentId];
  const name = agent ? agentName(agent) : handled.agentId;
  if (handled.kind === 'approved') {
    const revision = handled.revision && handled.revision > 1 ? ` (revision ${handled.revision})` : '';
    return `Approved: ${handled.detail || 'the action'}${revision}`;
  }
  if (handled.kind === 'answered') return `Answered: ${handled.detail}`;
  // Past tense: it stays true after the retry finishes.
  return `Retried ${name.toLowerCase()} (attempt ${handled.detail})`;
}

/** Wording for an approval, by action. Unknown actions get a plain, safe fallback. */
export function approvalCopy(gate: ConfirmationGate): { question: string; confirm: string; noun: string } {
  if (gate.action === 'send_email') return { question: 'Send this email?', confirm: 'Send email', noun: 'email' };
  const words = gate.action.replace(/_/g, ' ');
  return { question: `Approve: ${words}?`, confirm: 'Approve', noun: words };
}

/**
 * The panel becomes the Result (D-002) once a result exists and no approval or
 * question is open. A failed agent doesn't hold it back: the Result's own banner
 * explains the gap and offers the retry. It stays the Result while a retry works
 * on a newer one, marked as updating.
 */
export function selectShowResult(state: RunState): boolean {
  if (!state.result || state.status !== 'running') return false;
  return selectAttention(state).every((item) => item.kind === 'failure');
}

export interface ResultView {
  /** The first sentence, as the headline. Empty for a partial result: its banner leads instead. */
  headline: string;
  body: string;
  degraded: boolean;
  /** Replaced a partial result (after a retry). */
  updated: boolean;
  /** A retry is already working on a newer result. */
  updating: boolean;
  items: { id: string; from: string; title: string; detail: string }[];
  /** Why the result is partial, and which agent can be retried. */
  problems: { id: string; agentId: string; from: string; detail: string }[];
  sources: string[];
}

/** The user's message is waiting for the orchestrator's reply. */
export function selectAwaitingReply(state: RunState): boolean {
  return state.conversation.at(-1)?.from === 'you';
}

/**
 * Multi-turn refinement is offered once there's output to refine: a result (even a
 * partial one, even while a retry updates it), or a run the user cancelled.
 */
export function selectCanRefine(state: RunState): boolean {
  const phase = selectPhase(state);
  return phase === 'cancelled' || (Boolean(state.result) && phase !== 'starting');
}

export interface EarlierRun {
  run: number;
  task: string;
  /** The result's summary, or what happened instead. */
  outcome: string;
  partial: boolean;
}

/** Runs the user refined, newest first, for comparison with the current result. */
export function selectEarlierRuns(state: RunState): EarlierRun[] {
  return state.history
    .map((past, index) => {
      const outcome = past.result?.summary ?? (past.cancelled ? 'Cancelled before a result.' : 'No result.');
      return { run: index + 1, task: past.task, outcome, partial: Boolean(past.result?.degraded) };
    })
    .reverse();
}

export function selectResultView(state: RunState): ResultView | null {
  const result = state.result;
  if (!result) return null;
  const nameOf = (agentId: string) => {
    const agent = state.agents[agentId];
    return agent ? agentName(agent) : agentId;
  };
  const split = result.summary.match(/^(.+?[.!?])\s+(.*)$/s);
  const [headline, body] = result.degraded || !split ? ['', result.summary] : [split[1] ?? '', split[2] ?? ''];
  return {
    headline,
    body,
    degraded: result.degraded,
    updated: result.replacedPartial && !result.degraded,
    updating: selectResultIsUpdating(state),
    items: result.items
      .filter((item) => item.kind !== 'error')
      .map((item) => ({ id: item.id, from: nameOf(item.agentId), title: item.title, detail: item.detail })),
    problems: result.items
      .filter((item) => item.kind === 'error')
      .map((item) => ({ id: item.id, agentId: item.agentId, from: nameOf(item.agentId), detail: item.detail })),
    sources: [...new Set(result.items.flatMap((item) => item.sources ?? []))],
  };
}
