import type {
  AgentState as MockAgentState,
  Draft,
  EffectClass,
  EscalationOption,
  OrchestratorEvent,
  ResultItem,
  StepAct,
} from '../../mock/orchestrator.js';

export type { Draft, EscalationOption, OrchestratorEvent, ResultItem };

/** One trace entry, kept in `seq` order whatever order it arrived in. */
export interface Step {
  seq: number;
  ts: string;
  act: StepAct;
  detail: string;
}

/**
 * The agent is parked before an action and waits for the user.
 * `pending` records what the user has already done locally, before the stream confirms it,
 * so a button can't be pressed twice and the card can say what's happening.
 */
export interface ConfirmationGate {
  kind: 'confirmation';
  seq: number;
  action: string;
  target: string;
  effectClass: EffectClass;
  draft: Draft;
  revision: number;
  /** approving: sent, waiting for the agent to resume. revising: edit sent, waiting for revision + 1. */
  pending: null | 'approving' | 'revising';
}

export interface EscalationGate {
  kind: 'escalation';
  seq: number;
  question: string;
  context: string;
  options: EscalationOption[];
  /** The answer the user gave, until the agent resumes. */
  pending: null | { answer: string };
}

export type Gate = ConfirmationGate | EscalationGate;

export interface AgentError {
  code: string;
  message: string;
  retryable: boolean;
}

export interface Agent {
  id: string;
  type: string;
  label: string;
  /** null until the first agent_status arrives. */
  state: MockAgentState | null;
  statusLine: string;
  /** seq of the status shown; older statuses arriving late are ignored. */
  statusSeq: number;
  /** seq of the status that last changed `state`, used to order failure cards. */
  stateSince: number;
  attempt: number;
  error: AgentError | null;
  steps: Step[];
  /** Highest seq seen for this agent, of any event type. */
  maxSeq: number;
  gate: Gate | null;
  /** The user pressed Try again; cleared by the next status from the stream. */
  retryRequested: boolean;
}

export interface RunResult {
  seq: number;
  summary: string;
  items: ResultItem[];
  degraded: boolean;
  /** A later result replaced a partial (degraded) one, typically after a retry. */
  replacedPartial: boolean;
}

/** Something the user did, kept as a receipt in Needs you once the agent moves on. */
export interface Handled {
  key: string;
  agentId: string;
  kind: 'approved' | 'answered' | 'retried';
  /** approved: the email subject; answered: the answer; retried: the attempt number. */
  detail: string;
  /** For approvals: the revision approved. */
  revision?: number;
  /** seq of the gate or failure the user acted on. */
  since: number;
}

/** One line of the conversation with the orchestrator (live conversation mode). */
export interface ChatMessage {
  id: number;
  from: 'you' | 'orchestrator';
  text: string;
}

/** A run the user refined: kept so the new result can be compared with what came before. */
export interface PastRun {
  task: string;
  result: RunResult | null;
  cancelled: boolean;
}

export type RunStatus = 'idle' | 'starting' | 'running' | 'cancelled';

export interface RunState {
  status: RunStatus;
  runId: string | null;
  task: string;
  /** Agent ids in plan order: the order rows are shown in. */
  order: string[];
  agents: Record<string, Agent>;
  result: RunResult | null;
  /** Highest seq seen in this run, of any event type. */
  lastSeq: number;
  /** seqs already applied, so a replayed or duplicated event is a no-op. */
  seen: Record<number, true>;
  /** What the user has done in this run, oldest first. */
  handled: Handled[];
  /** This run's conversation with the orchestrator, oldest first. */
  conversation: ChatMessage[];
  /** Earlier runs of this request, oldest first: refinements keep them, a new request clears them. */
  history: PastRun[];
}

export type Action =
  | { type: 'event'; event: OrchestratorEvent }
  /** refine: the user changed the request after seeing output; keep the run that came before. */
  | { type: 'run/start'; task: string; refine?: boolean }
  | { type: 'run/cancel' }
  | { type: 'run/clear' }
  | { type: 'gate/approve'; agentId: string; revision: number }
  | { type: 'gate/edit'; agentId: string; revision: number }
  | { type: 'gate/answer'; agentId: string; answer: string }
  /** The orchestrator refused a handler call: undo the optimistic pending state. */
  | { type: 'gate/rejected'; agentId: string }
  | { type: 'agent/retry'; agentId: string }
  | { type: 'agent/retryRejected'; agentId: string }
  | { type: 'chat/said'; from: ChatMessage['from']; text: string };
