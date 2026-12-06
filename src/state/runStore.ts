/*
 * The run store: the one place run state lives. It owns the subscription to the
 * orchestrator, feeds every event through the reducer, and wraps the orchestrator's
 * handlers so the interface can only send what the state allows.
 *
 * Kept outside React (read with useSyncExternalStore) so the state model can be
 * tested against the real mock without rendering anything.
 */
import type { EscalationOption, MockOrchestrator } from '../../mock/orchestrator.js';
import { replyTo } from './orchestratorChat';
import { initialState, reducer } from './reducer';
import type { Action, Draft, RunState } from './types';

export interface RunStore {
  getState(): RunState;
  subscribe(listener: () => void): () => void;
  /** Start a fresh run (any current run is cancelled first). */
  start(task: string): void;
  /** Run a changed request, keeping the current run for comparison (multi-turn refinement). */
  refine(task: string): boolean;
  /** Say something to the orchestrator; its reply follows after a short pause (D-034). */
  ask(text: string): boolean;
  cancel(): void;
  /** Back to an empty console, ready for a new request. */
  clear(): void;
  /** Approve the revision on screen. False if it isn't approvable now. */
  approve(agentId: string, revision: number): boolean;
  /** Send an edited draft; the card shows "Preparing revision…" until revision + 1 arrives. */
  edit(agentId: string, revision: number, draft: Draft): boolean;
  /** Answer a question with one of its options, or with free text. */
  answer(agentId: string, choice: EscalationOption | string): boolean;
  retry(agentId: string): boolean;
  /** Stop listening and cancel the orchestrator's timers. */
  destroy(): void;
}

/** How long the orchestrator "takes" to reply: long enough to read as a round trip. */
export const REPLY_DELAY_MS = 450;

export function createRunStore(orchestrator: MockOrchestrator): RunStore {
  let state = initialState;
  const listeners = new Set<() => void>();
  const replies = new Set<ReturnType<typeof setTimeout>>();

  /** A reply belongs to the run it was asked in: a new run, cancel or clear drops it. */
  function dropReplies() {
    replies.forEach(clearTimeout);
    replies.clear();
  }

  /** Returns whether the state changed, so a refused action is never sent on. */
  function dispatch(action: Action): boolean {
    const next = reducer(state, action);
    if (next === state) return false;
    state = next;
    listeners.forEach((listener) => listener());
    return true;
  }

  const unsubscribe = orchestrator.subscribe((event) => dispatch({ type: 'event', event }));

  /** Mark the action as pending, call the orchestrator, and undo if it refuses. */
  function send(action: Action, call: () => boolean, undo: Action): boolean {
    if (!dispatch(action)) return false;
    if (call()) return true;
    dispatch(undo);
    return false;
  }

  const store: RunStore = {
    getState: () => state,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    start(task) {
      dropReplies();
      orchestrator.reset();
      dispatch({ type: 'run/start', task });
      orchestrator.start(task);
    },
    refine(task) {
      const text = task.trim();
      if (!text || state.status === 'idle') return false;
      dropReplies();
      orchestrator.reset();
      dispatch({ type: 'run/start', task: text, refine: true });
      orchestrator.start(text);
      return true;
    },
    ask(text) {
      if (!dispatch({ type: 'chat/said', from: 'you', text })) return false;
      const timer = setTimeout(() => {
        replies.delete(timer);
        const reply = replyTo(state, text);
        // The retry goes through the same guarded path as the Try again button.
        const refused = reply.retry !== undefined && !store.retry(reply.retry);
        dispatch({
          type: 'chat/said',
          from: 'orchestrator',
          text: refused ? 'That agent can’t be retried right now.' : reply.text,
        });
      }, REPLY_DELAY_MS);
      replies.add(timer);
      return true;
    },
    cancel() {
      dropReplies();
      orchestrator.reset();
      dispatch({ type: 'run/cancel' });
    },
    clear() {
      dropReplies();
      orchestrator.reset();
      dispatch({ type: 'run/clear' });
    },
    approve(agentId, revision) {
      return send({ type: 'gate/approve', agentId, revision }, () => orchestrator.approve(agentId), {
        type: 'gate/rejected',
        agentId,
      });
    },
    edit(agentId, revision, draft) {
      return send({ type: 'gate/edit', agentId, revision }, () => orchestrator.edit(agentId, draft), {
        type: 'gate/rejected',
        agentId,
      });
    },
    answer(agentId, choice) {
      const answer = typeof choice === 'string' ? choice.trim() : choice.label;
      if (!answer) return false;
      return send(
        { type: 'gate/answer', agentId, answer },
        () => orchestrator.resolve(agentId, typeof choice === 'string' ? answer : choice),
        { type: 'gate/rejected', agentId },
      );
    },
    retry(agentId) {
      return send({ type: 'agent/retry', agentId }, () => orchestrator.retry(agentId), {
        type: 'agent/retryRejected',
        agentId,
      });
    },
    destroy() {
      dropReplies();
      unsubscribe();
      orchestrator.reset();
      listeners.clear();
    },
  };
  return store;
}
