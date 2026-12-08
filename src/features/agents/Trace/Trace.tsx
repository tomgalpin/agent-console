import { useEffect, useRef, useState } from 'react';
import type { Step } from '../../../state/types';
import './Trace.css';

const VERB: Record<string, string> = { searched: 'Searched', read: 'Read', decided: 'Decided' };

/** Steps shown when a trace opens, and how many more each "Show earlier" adds (D-035). */
export const TRACE_PAGE = 50;

interface TraceProps {
  id: string;
  steps: Step[];
}

/**
 * An agent's steps, already in seq order from the reducer. Only the latest TRACE_PAGE
 * are drawn (D-035): a long run can have thousands, and drawing them all is what made
 * the page stall. Earlier steps come in pages, on request.
 */
export function Trace({ id, steps }: TraceProps) {
  const [limit, setLimit] = useState(TRACE_PAGE);
  // After "Show earlier", focus moves to the earliest step it revealed, where reading continues.
  const [focusSeq, setFocusSeq] = useState<number | null>(null);
  const listRef = useRef<HTMLOListElement>(null);

  useEffect(() => {
    if (focusSeq === null) return;
    listRef.current?.querySelector<HTMLElement>(`[data-seq="${focusSeq}"]`)?.focus();
  }, [focusSeq]);

  if (steps.length === 0) {
    return (
      <p id={id} className="trace trace--empty">
        No steps yet. They’ll appear here as the agent works.
      </p>
    );
  }

  const hidden = Math.max(0, steps.length - limit);
  const visible = hidden > 0 ? steps.slice(hidden) : steps;
  const next = Math.min(TRACE_PAGE, hidden);

  function showEarlier() {
    setLimit((value) => value + TRACE_PAGE);
    setFocusSeq(steps[hidden - next]?.seq ?? null);
  }

  return (
    <div id={id} className="trace">
      {hidden > 0 && (
        <p className="trace__more">
          <button type="button" className="trace__more-button" onClick={showEarlier}>
            Show {next} earlier {next === 1 ? 'step' : 'steps'}
          </button>
          <span className="trace__more-count">Latest {visible.length.toLocaleString('en-GB')} of {steps.length.toLocaleString('en-GB')}</span>
        </p>
      )}
      <ol ref={listRef} className="trace__list">
        {visible.map((step) => (
          <li key={step.seq} className="trace__step" data-seq={step.seq} tabIndex={step.seq === focusSeq ? -1 : undefined}>
            <span className="trace__act">{VERB[step.act] ?? step.act}</span> {step.detail}
          </li>
        ))}
      </ol>
    </div>
  );
}
