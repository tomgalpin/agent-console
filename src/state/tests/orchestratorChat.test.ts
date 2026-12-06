/*
 * The orchestrator's side of the conversation (D-034), against run state built by the
 * real mock: it may only report what the events say, and may only ever retry.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMockOrchestrator } from '../../../mock/orchestrator.js';
import { replyTo } from '../orchestratorChat';
import { initialState } from '../reducer';
import { createRunStore, type RunStore } from '../runStore';

let store: RunStore;

beforeEach(() => {
  vi.useFakeTimers();
  store = createRunStore(createMockOrchestrator({ speed: 1, onWarn: () => {} }));
});
afterEach(() => {
  store.destroy();
  vi.useRealTimers();
});

/** Start and stream until the two gates and the failure are waiting. */
function parked() {
  store.start('task');
  vi.runAllTimers();
  return store.getState();
}
const reply = (text: string) => replyTo(store.getState(), text);

describe('replyTo', () => {
  it('says there is no run before one starts', () => {
    expect(replyTo(initialState, 'how is it going?').text).toMatch(/no run yet/);
  });

  it('gives an overview of every agent, in plan order', () => {
    parked();
    const { text } = reply('How’s it going?');
    expect(text).toMatch(/^The run is in progress\./);
    expect(text.indexOf('Research')).toBeLessThan(text.indexOf('Drafting'));
    expect(text).toContain('Drafting: Waiting for your approval');
    expect(text).toContain('Scheduling: Waiting for your answer');
  });

  it('explains a failed agent from its own status line and offers the retry', () => {
    parked();
    const { text, retry } = reply('Why did research fail?');
    expect(text).toContain('Research: Failed — Jira fetch timed out after 3 attempts.');
    expect(text).toContain('Say “retry research” to try again.');
    expect(retry).toBeUndefined();
  });

  it('describes an agent with its latest step and an open question', () => {
    parked();
    const { text } = reply('what is scheduling doing?');
    expect(text).toMatch(/Latest step: /);
    expect(text).toContain('It’s asking: “Which week should I target for the Northwind call?”');
  });

  it('lists what needs the user', () => {
    parked();
    expect(reply('What needs me?').text).toBe(
      '3 things need you: Drafting’s email to approve, Scheduling’s question to answer and research couldn’t finish.',
    );
  });

  it('retries a failed agent, by name or as the only one that failed', () => {
    parked();
    expect(reply('retry research')).toEqual({ text: 'Retrying research. Attempt 2 is starting.', retry: 'agent_research' });
    expect(reply('try again').retry).toBe('agent_research');
  });

  it('refuses to retry an agent that has not failed', () => {
    parked();
    const { text, retry } = reply('retry drafting');
    expect(retry).toBeUndefined();
    expect(text).toMatch(/^Drafting doesn’t need retrying\./);
  });

  it('never approves, answers or cancels from chat', () => {
    parked();
    for (const message of ['approve the email', 'send it', 'pick week of 9 Mar', 'cancel the run', 'stop']) {
      expect(reply(message).retry, message).toBeUndefined();
    }
    expect(reply('send it').text).toMatch(/happen on their cards in Needs you/);
    expect(reply('stop').text).toMatch(/Use Cancel run at the top/);
  });

  it('says a cancelled run is not doing anything', () => {
    parked();
    store.cancel();
    expect(reply('how is it going?').text).toMatch(/was cancelled/);
  });

  it('says what it can do when it does not understand', () => {
    parked();
    expect(reply('tell me a joke').text).toMatch(/^I can tell you how the run is going/);
  });
});
