import type { Step } from '../../../state/types';
import './Trace.css';

const VERB: Record<string, string> = { searched: 'Searched', read: 'Read', decided: 'Decided' };

interface TraceProps {
  id: string;
  steps: Step[];
}

/** An agent's steps, already in seq order from the reducer. */
export function Trace({ id, steps }: TraceProps) {
  if (steps.length === 0) {
    return (
      <p id={id} className="trace trace--empty">
        No steps yet. They’ll appear here as the agent works.
      </p>
    );
  }
  return (
    <ol id={id} className="trace">
      {steps.map((step) => (
        <li key={step.seq} className="trace__step">
          <span className="trace__act">{VERB[step.act] ?? step.act}</span> {step.detail}
        </li>
      ))}
    </ol>
  );
}
