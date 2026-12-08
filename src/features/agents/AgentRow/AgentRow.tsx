import { memo, useState } from 'react';
import { Badge } from '../../../components/Badge/Badge';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { StatusIcon } from '../../../components/StatusIcon/StatusIcon';
import { agentName, displayStatus, statusText } from '../../../state/selectors';
import type { Agent } from '../../../state/types';
import { linkHandlers } from '../../linking/LinkContext';
import { Trace } from '../Trace/Trace';
import './AgentRow.css';

interface AgentRowProps {
  agent: Agent;
  onRetry: (agentId: string) => void;
  /** Its Needs you card is pointed at or focused. */
  linked?: boolean;
  /** Called with the agent's id while the row is pointed at or focused, and null after. */
  onLink?: (agentId: string | null) => void;
}

/**
 * One line per agent, updated in place. Memoised: the reducer keeps an unchanged
 * agent as the same object, so an event for another agent doesn't re-render this row.
 */
export const AgentRow = memo(function AgentRow({ agent, onRetry, linked = false, onLink }: AgentRowProps) {
  const [open, setOpen] = useState(false);
  const status = displayStatus(agent);
  const traceId = `trace-${agent.id}`;
  const canRetry = status === 'failed' && agent.error?.retryable !== false;
  const count = agent.steps.length;

  return (
    <Card
      as="article"
      tone={status === 'waiting' ? 'attention' : 'default'}
      highlighted={linked}
      aria-label={agentName(agent)}
      className="agent-row"
      {...(onLink ? linkHandlers(agent.id, onLink) : {})}
    >
      <div className="agent-row__line">
        <StatusIcon status={status} />
        <div className="agent-row__text">
          <span className="agent-row__name">
            {agentName(agent)}
            {agent.label && <span className="agent-row__label">{agent.label}</span>}
          </span>
          <span className={`agent-row__status agent-row__status--${status}`}>
            {statusText(agent)}
          </span>
        </div>
        {agent.attempt > 1 && <Badge>Attempt {agent.attempt}</Badge>}
        {canRetry && (
          <Button variant="inverse" size="sm" onClick={() => onRetry(agent.id)}>
            Try again
          </Button>
        )}
        <button
          type="button"
          className="agent-row__toggle"
          aria-expanded={open}
          aria-controls={traceId}
          onClick={() => setOpen((value) => !value)}
        >
          <span className="visually-hidden">{open ? 'Hide' : 'Show'} steps for {agentName(agent)}: </span>
          {count === 0 ? 'Steps' : `${count.toLocaleString('en-GB')} ${count === 1 ? 'step' : 'steps'}`}
          <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true" className="agent-row__chevron">
            <path d="M3 4.5l3 3 3-3" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </div>
      {open && <Trace id={traceId} steps={agent.steps} />}
    </Card>
  );
});
