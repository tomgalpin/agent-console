import { useId, useState, type FormEvent, type KeyboardEvent } from 'react';
import { DEFAULT_TASK } from '../../../../mock/orchestrator.js';
import { Button } from '../../../components/Button/Button';
import { useRunState, useRunStore } from '../../../state/RunContext';
import { selectPhase } from '../../../state/selectors';
import './RequestForm.css';

/**
 * Before a run: the request input. During and after: the request as the page's heading.
 * The mock runs a fixed script, so the text only changes what is echoed back (D-004).
 */
export function RequestForm() {
  const state = useRunState();
  const store = useRunStore();
  const phase = selectPhase(state);
  const [text, setText] = useState(DEFAULT_TASK);
  const inputId = useId();
  const trimmed = text.trim();

  function submit(event?: FormEvent) {
    event?.preventDefault();
    if (trimmed) store.start(trimmed);
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) submit(event);
  }

  if (phase !== 'idle') {
    return (
      <div className="request request--summary">
        <span className="request__label">Your request</span>
        <h1 className="request__text">{state.task}</h1>
      </div>
    );
  }

  return (
    <form className="request" onSubmit={submit}>
      <label htmlFor={inputId} className="request__label">
        What should the agents do?
      </label>
      <h1 className="visually-hidden">New request</h1>
      <textarea
        id={inputId}
        className="request__input"
        rows={3}
        value={text}
        onChange={(event) => setText(event.target.value)}
        onKeyDown={onKeyDown}
      />
      <div className="request__actions">
        <Button type="submit" variant="primary" disabled={!trimmed}>
          Start
        </Button>
        <span className="request__hint">Enter to start · Shift+Enter for a new line</span>
      </div>
    </form>
  );
}
