import { useCallback, useMemo } from 'react';
import { useRunState, useRunStore } from '../../../state/RunContext';
import { selectAgents, selectPhase } from '../../../state/selectors';
import { useLink } from '../../linking/LinkContext';
import { AgentRow } from '../AgentRow/AgentRow';
import './AgentList.css';

/** The plan as it runs: one row per planned agent, in plan order. */
export function AgentList() {
  const state = useRunState();
  const store = useRunStore();
  const { linkedId, setLinked } = useLink();
  const agents = useMemo(() => selectAgents(state), [state]);
  const phase = selectPhase(state);
  // Stable across renders, so memoised rows aren't re-rendered by a new function.
  const retry = useCallback((agentId: string) => store.retry(agentId), [store]);

  return (
    <section className="agent-list" aria-labelledby="agents-title">
      <div className="agent-list__head">
        <h2 id="agents-title" className="agent-list__title">
          Agents
        </h2>
        {agents.length > 0 && (
          <span className="agent-list__count">
            {agents.length} working on this
          </span>
        )}
      </div>
      {agents.length === 0 ? (
        <p className="agent-list__empty">
          {phase === 'starting'
            ? 'Planning who does what…'
            : 'Once you start, the plan appears here: one line per agent, updating as it works.'}
        </p>
      ) : (
        <ul className="agent-list__rows">
          {agents.map((agent) => (
            <li key={agent.id}>
              <AgentRow agent={agent} onRetry={retry} linked={linkedId === agent.id} onLink={setLinked} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
