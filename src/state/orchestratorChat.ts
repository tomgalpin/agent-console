/*
 * Live conversation mode (stretch goal, D-034): the orchestrator's side of the chat.
 *
 * The mock has no chat endpoint, and the brief rules out writing orchestration logic,
 * so this is a stand-in with one rule: it answers only from what the run's events
 * already say. It reports, it explains, and it can retry a failed agent, which is the
 * same action as the Try again button. It never approves, edits, answers a question
 * or cancels: those stay on their own controls, so nothing irreversible happens from
 * a sentence the user typed. A real orchestrator would replace this function.
 */
import {
  agentName,
  approvalCopy,
  displayStatus,
  selectAgents,
  selectAttention,
  selectPhase,
  statusText,
  type AttentionItem,
} from './selectors';
import type { Agent, RunState } from './types';

export interface ChatReply {
  text: string;
  /** Retry this agent before replying. */
  retry?: string;
}

const HELP = 'I can tell you how the run is going, what an agent is doing, or retry a failed agent. Try “what is drafting doing?” or “retry research”.';

const has = (text: string, pattern: RegExp) => pattern.test(text);

function canRetry(agent: Agent): boolean {
  return displayStatus(agent) === 'failed' && Boolean(agent.error?.retryable);
}

function describeAgent(agent: Agent): string {
  const name = agentName(agent);
  const parts = [`${name}: ${statusText(agent)}.`];
  const last = agent.steps.at(-1);
  if (last) parts.push(`Latest step: ${last.act} ${last.detail}.`);
  if (agent.gate?.kind === 'escalation' && !agent.gate.pending) parts.push(`It’s asking: “${agent.gate.question}”`);
  if (displayStatus(agent) === 'failed' && agent.error) {
    parts.push(canRetry(agent) ? `Say “retry ${name.toLowerCase()}” to try again.` : 'This failure can’t be retried.');
  }
  return parts.join(' ');
}

function itemTitle(item: AttentionItem): string {
  const name = agentName(item.agent);
  if (item.kind === 'confirmation') return `${name}’s ${approvalCopy(item.gate).noun} to approve`;
  if (item.kind === 'escalation') return `${name}’s question to answer`;
  return `${name.toLowerCase()} couldn’t finish`;
}

/** "a", "a and b", "a, b and c". */
function list(parts: string[]): string {
  return parts.length < 2 ? parts.join('') : `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}`;
}

function whatNeedsYou(state: RunState): string {
  const items = selectAttention(state).filter((item) => item.kind === 'failure' || !item.gate.pending);
  if (items.length === 0) return 'Nothing needs you right now. I’ll ask in Needs you when something does.';
  return `${items.length === 1 ? 'One thing needs' : `${items.length} things need`} you: ${list(items.map(itemTitle))}.`;
}

function overview(state: RunState): string {
  const phase = selectPhase(state);
  if (phase === 'starting') return 'The run is starting. The plan will appear in a moment.';
  const lines = selectAgents(state).map((agent) => `${agentName(agent)}: ${statusText(agent).replace(/\.$/, '')}`);
  const lead =
    phase === 'settled'
      ? state.result?.degraded
        ? 'The run has finished with a partial result.'
        : 'The run has finished. The result is on the right.'
      : 'The run is in progress.';
  return [lead, lines.join('. ') + '.'].join(' ');
}

export function replyTo(state: RunState, message: string): ChatReply {
  const text = message.toLowerCase();
  const agents = selectAgents(state);
  const named = agents.filter((agent) => {
    const words = [agent.type, agentName(agent), agent.id.replace(/^agent_/, '')].map((w) => w.toLowerCase()).filter(Boolean);
    return words.some((word) => text.includes(word));
  });

  if (state.status === 'idle') return { text: 'There’s no run yet. Start a request and I can tell you how it’s going.' };
  if (state.status === 'cancelled') {
    return { text: 'This run was cancelled, so nothing is happening now. Refine the request to run it again.' };
  }

  if (has(text, /\b(retry|try (it )?again|re-?run|restart)\b/)) {
    const failed = agents.filter(canRetry);
    const target = named[0] ?? (failed.length === 1 ? failed[0] : undefined);
    if (!target) {
      return { text: failed.length ? `Which one? ${failed.map(agentName).join(' or ')} can be retried.` : 'Nothing has failed, so there’s nothing to retry.' };
    }
    if (!canRetry(target)) return { text: `${agentName(target)} doesn’t need retrying. ${statusText(target)}.` };
    return { text: `Retrying ${agentName(target).toLowerCase()}. Attempt ${target.attempt + 1} is starting.`, retry: target.id };
  }

  if (has(text, /\b(cancel|stop|abort|halt|kill)\b/)) {
    return { text: 'I won’t stop the run from chat, so nothing stops by accident. Use Cancel run at the top; anything already done stays done.' };
  }

  if (has(text, /\b(approve|send it|go ahead|answer it|choose|pick)\b/)) {
    return { text: 'Approvals and answers happen on their cards in Needs you, so you see exactly what will happen before it does.' };
  }

  if (named.length > 0) return { text: named.map(describeAgent).join(' ') };

  if (has(text, /\b(need|needs|waiting|blocked|my turn|do i|from me)\b/)) return { text: whatNeedsYou(state) };

  if (has(text, /\b(status|progress|how|going|update|summary|where|happening|done)\b/)) return { text: overview(state) };

  return { text: HELP };
}
