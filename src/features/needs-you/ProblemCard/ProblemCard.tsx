import { memo } from 'react';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { StatusIcon } from '../../../components/StatusIcon/StatusIcon';
import { useRunStore } from '../../../state/RunContext';
import { agentName } from '../../../state/selectors';
import type { Agent } from '../../../state/types';
import { linkHandlers, useLink, useUnlinkOnUnmount } from '../../linking/LinkContext';
import { WhyList } from '../WhyList/WhyList';
import './ProblemCard.css';

/**
 * A failed agent in Needs you (D-006): what broke, what it costs, and Try again.
 * Memoised: another agent's events don't re-render it (D-035).
 */
export const ProblemCard = memo(function ProblemCard({ agent }: { agent: Agent }) {
  const store = useRunStore();
  const { linkedId, setLinked } = useLink();
  useUnlinkOnUnmount(agent.id);
  const name = agentName(agent);
  const canRetry = agent.error?.retryable !== false;

  return (
    <Card
      tone="quiet"
      tabIndex={-1}
      aria-label={`${name} couldn’t finish`}
      highlighted={linkedId === agent.id}
      className="problem"
      {...linkHandlers(agent.id, setLinked)}
    >
      <div className="problem__line">
        <StatusIcon status="failed" />
        <div className="problem__text">
          <strong>{name} couldn’t finish</strong>
          <span className="problem__detail">{agent.statusLine}</span>
          <span className="problem__detail">Without it, the result will be partial.</span>
        </div>
        {canRetry && (
          <Button variant="inverse" size="sm" onClick={() => store.retry(agent.id)}>
            Try again
          </Button>
        )}
      </div>
      <div className="problem__why">
        <WhyList
          agent={agent}
          label="What happened"
          extra={agent.error ? <p className="problem__error">Error: {agent.error.message}</p> : undefined}
        />
      </div>
    </Card>
  );
});
