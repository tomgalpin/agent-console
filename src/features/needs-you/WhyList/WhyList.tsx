import { useId, useState, type ReactNode } from 'react';
import { recentSteps } from '../../../state/selectors';
import type { Agent } from '../../../state/types';
import './WhyList.css';

const VERB: Record<string, string> = { searched: 'Searched', read: 'Read', decided: 'Decided' };

interface WhyListProps {
  agent: Agent;
  /** The button's words, e.g. "Why this email?". */
  label: string;
  /** Extra lines after the steps, e.g. the error message. */
  extra?: ReactNode;
}

/** "Why?": the agent's latest steps, behind a disclosure, so a card can explain itself (D-003). */
export function WhyList({ agent, label, extra }: WhyListProps) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const steps = recentSteps(agent);
  return (
    <div className="why">
      <button type="button" className="why__toggle" aria-expanded={open} aria-controls={id} onClick={() => setOpen((v) => !v)}>
        {open ? 'Hide' : label}
      </button>
      {open && (
        <div id={id} className="why__body">
          {steps.length === 0 && !extra ? (
            <p className="why__empty">No steps recorded yet.</p>
          ) : (
            <ol className="why__steps">
              {steps.map((step) => (
                <li key={step.seq}>
                  <span className="why__act">{VERB[step.act] ?? step.act}</span> {step.detail}
                </li>
              ))}
            </ol>
          )}
          {extra}
        </div>
      )}
    </div>
  );
}
