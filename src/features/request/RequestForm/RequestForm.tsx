import { useId, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { DEFAULT_TASK } from '../../../../mock/orchestrator.js';
import { Button } from '../../../components/Button/Button';
import { useRunState, useRunStore } from '../../../state/RunContext';
import { selectCanRefine, selectPhase } from '../../../state/selectors';
import './RequestForm.css';

/**
 * Before a run: the request input. During and after: the request as the page's heading.
 * Once there's output, the heading can be refined and run again (multi-turn
 * refinement, D-033); the run before is kept for comparison. The mock runs a fixed
 * script, so the text only changes what is echoed back (D-004).
 */
export function RequestForm() {
  const state = useRunState();
  const store = useRunStore();
  const phase = selectPhase(state);
  const canRefine = selectCanRefine(state);
  const [text, setText] = useState(DEFAULT_TASK);
  const [refining, setRefining] = useState(false);
  const [draft, setDraft] = useState('');
  const inputId = useId();
  const refineButton = useRef<HTMLButtonElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const run = state.history.length + 1;

  /** Enter submits; Shift+Enter (or composing text) adds to the request instead. */
  function isSubmitKey(event: KeyboardEvent<HTMLTextAreaElement>) {
    return event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing;
  }

  function onRefineKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (isSubmitKey(event)) runAgain(event);
    else if (event.key === 'Escape') {
      event.preventDefault();
      keepResult();
    }
  }

  function onStartKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (isSubmitKey(event)) start(event);
  }

  function start(event?: FormEvent) {
    event?.preventDefault();
    if (text.trim()) store.start(text.trim());
  }

  function openRefine() {
    setDraft(state.task);
    setRefining(true);
  }

  function keepResult() {
    setRefining(false);
    requestAnimationFrame(() => refineButton.current?.focus());
  }

  function runAgain(event?: FormEvent) {
    event?.preventDefault();
    if (!store.refine(draft)) return;
    setRefining(false);
    // The form goes away; land on the new request so keyboard users start at the top.
    requestAnimationFrame(() => heading.current?.focus());
  }

  if (phase !== 'idle' && refining) {
    return (
      <form className="request" onSubmit={runAgain}>
        <label htmlFor={inputId} className="request__label">
          Refine your request
        </label>
        <textarea
          id={inputId}
          className="request__input"
          rows={3}
          value={draft}
          autoFocus
          onFocus={(event) => event.currentTarget.setSelectionRange(draft.length, draft.length)}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={onRefineKeyDown}
        />
        <div className="request__actions">
          <Button type="submit" variant="primary" disabled={!draft.trim()}>
            Run again
          </Button>
          <Button onClick={keepResult}>Keep this result</Button>
          <span className="request__hint">The current result stays below for comparison</span>
        </div>
      </form>
    );
  }

  if (phase !== 'idle') {
    return (
      <div className="request request--summary">
        <span className="request__label">{run > 1 ? `Your request · refined, run ${run}` : 'Your request'}</span>
        <h1 ref={heading} tabIndex={-1} className="request__text">
          {state.task}
        </h1>
        {canRefine && (
          <div className="request__actions request__actions--refine">
            <Button ref={refineButton} size="sm" onClick={openRefine}>
              Refine request
            </Button>
          </div>
        )}
      </div>
    );
  }

  return (
    <form className="request" onSubmit={start}>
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
        onKeyDown={onStartKeyDown}
      />
      <div className="request__actions">
        <Button type="submit" variant="primary" disabled={!text.trim()}>
          Start
        </Button>
        <span className="request__hint">Enter to start · Shift+Enter for a new line</span>
      </div>
    </form>
  );
}
