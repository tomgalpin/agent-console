import { useId, useState, type FormEvent } from 'react';
import { Button } from '../../../components/Button/Button';
import { useRunState, useRunStore } from '../../../state/RunContext';
import { selectAwaitingReply, selectPhase } from '../../../state/selectors';
import './Conversation.css';

/** Starting points, so the user doesn't have to guess what it understands. */
const SUGGESTIONS = ['How’s it going?', 'What needs me?', 'Why did research fail?'];

/**
 * Live conversation mode (stretch goal, D-034): talk to the orchestrator mid-run.
 * It sits under the agents because it's about them; decisions stay in Needs you.
 * The replies come from a stand-in that answers only from the run's events, and the
 * note under the heading says so.
 */
export function Conversation() {
  const state = useRunState();
  const store = useRunStore();
  const phase = selectPhase(state);
  const awaiting = selectAwaitingReply(state);
  const [text, setText] = useState('');
  const inputId = useId();
  const titleId = useId();

  if (phase === 'idle') return null;

  function send(message: string) {
    if (store.ask(message)) setText('');
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    send(text);
  }

  const messages = state.conversation;

  return (
    <section className="conversation" aria-labelledby={titleId}>
      <div className="conversation__head">
        <h2 id={titleId} className="conversation__title">
          Ask the orchestrator
        </h2>
        <span className="conversation__note">Answers come from this run’s events</span>
      </div>

      {messages.length > 0 && (
        <ol className="conversation__log" role="log" aria-label="Conversation">
          {messages.map((message) => (
            <li key={message.id} className={`conversation__message conversation__message--${message.from}`}>
              <span className="conversation__from">{message.from === 'you' ? 'You' : 'Orchestrator'}</span>
              <p className="conversation__text">{message.text}</p>
            </li>
          ))}
          {awaiting && (
            <li className="conversation__message conversation__message--orchestrator" aria-label="The orchestrator is replying">
              <span className="conversation__from">Orchestrator</span>
              <p className="conversation__text conversation__typing" aria-hidden="true">
                …
              </p>
            </li>
          )}
        </ol>
      )}

      {messages.length === 0 && (
        <div className="conversation__suggestions" role="group" aria-label="Suggestions">
          {SUGGESTIONS.map((suggestion) => (
            <button key={suggestion} type="button" className="conversation__suggestion" onClick={() => send(suggestion)}>
              {suggestion}
            </button>
          ))}
        </div>
      )}

      <form className="conversation__form" onSubmit={submit}>
        <label htmlFor={inputId} className="visually-hidden">
          Message the orchestrator
        </label>
        <input
          id={inputId}
          type="text"
          value={text}
          placeholder="e.g. what is drafting doing?"
          autoComplete="off"
          onChange={(event) => setText(event.target.value)}
        />
        <Button type="submit" size="sm" disabled={!text.trim()}>
          Send
        </Button>
      </form>
    </section>
  );
}
