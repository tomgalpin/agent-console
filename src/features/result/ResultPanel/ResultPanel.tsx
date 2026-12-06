import { useMemo } from 'react';
import { Badge } from '../../../components/Badge/Badge';
import { Button } from '../../../components/Button/Button';
import { StatusIcon } from '../../../components/StatusIcon/StatusIcon';
import { useRunState, useRunStore } from '../../../state/RunContext';
import { selectEarlierRuns, selectReceipts, selectResultView } from '../../../state/selectors';
import { useClaimLostFocus } from '../../../hooks/useClaimLostFocus';
import './ResultPanel.css';

/**
 * What the run produced, set apart from the progress on the left (D-002): the
 * summary as a short written brief, each agent's contribution, and the sources.
 * A partial result leads with what's missing and how to fill it in.
 */
export function ResultPanel() {
  const state = useRunState();
  const store = useRunStore();
  const view = useMemo(() => selectResultView(state), [state]);
  const receipts = useMemo(() => selectReceipts(state), [state]);
  const earlier = useMemo(() => selectEarlierRuns(state), [state]);
  const headingRef = useClaimLostFocus<HTMLHeadingElement>();
  if (!view) return null;

  return (
    <aside className="result" aria-labelledby="result-title">
      <div className="result__head">
        <h2 id="result-title" className="result__title" ref={headingRef} tabIndex={-1}>
          Result
        </h2>
        {view.updating ? (
          <Badge>Updating…</Badge>
        ) : view.updated ? (
          <Badge tone="accent">Updated after retry</Badge>
        ) : view.degraded ? (
          <Badge tone="irreversible">Partial</Badge>
        ) : null}
      </div>
      <p className="visually-hidden" aria-live="polite">
        {view.updating ? '' : view.degraded ? 'The run finished with a partial result.' : 'The run finished. The result is ready.'}
      </p>

      <article className="result__card" aria-label="Result">
        {view.problems.map((problem) => (
          <div key={problem.id} className="result__problem">
            <StatusIcon status={view.updating ? 'retrying' : 'failed'} />
            <p className="result__problem-text">
              {/* Not partial: the Partial badge says that, and the summary often opens with it. */}
              {view.updating ? (
                <>
                  <strong>{problem.from} is trying again.</strong> This result will update when it finishes.
                </>
              ) : (
                problem.detail
              )}
            </p>
            {!view.updating && (
              <Button variant="inverse" size="sm" onClick={() => store.retry(problem.agentId)}>
                Try {problem.from.toLowerCase()} again
              </Button>
            )}
          </div>
        ))}

        {view.headline && <h3 className="result__headline">{view.headline}</h3>}
        <p className={view.headline ? 'result__body result__body--muted' : 'result__body'}>{view.body}</p>

        {view.items.length > 0 && (
          <dl className="result__items">
            {view.items.map((item) => (
              <div key={item.id} className="result__item">
                <dt>{item.from}</dt>
                <dd>
                  <span className="result__item-title">{item.title}</span>
                  <span className="result__item-detail">{item.detail}</span>
                </dd>
              </div>
            ))}
          </dl>
        )}

        {view.sources.length > 0 && (
          <div className="result__sources">
            <span className="result__sources-label">Sources</span>
            <ul>
              {view.sources.map((source) => (
                <li key={source}>{source}</li>
              ))}
            </ul>
          </div>
        )}
      </article>

      {receipts.length > 0 && (
        <section className="result__decided" aria-label="What you decided">
          <h3 className="result__decided-title">What you decided</h3>
          <ul>
            {receipts.map((receipt) => (
              <li key={receipt.key}>{receipt.text}</li>
            ))}
          </ul>
        </section>
      )}

      {earlier.length > 0 && (
        // Multi-turn refinement (D-033): what came before, to compare with this result.
        <section className="result__earlier" aria-label="Earlier runs">
          <h3 className="result__decided-title">Earlier runs</h3>
          <ol>
            {earlier.map((past) => (
              <li key={past.run} className="result__earlier-run">
                <span className="result__earlier-label">
                  Run {past.run}
                  {past.partial && <Badge tone="irreversible">Partial</Badge>}
                </span>
                <span className="result__earlier-task">“{past.task}”</span>
                <span className="result__earlier-outcome">{past.outcome}</span>
              </li>
            ))}
          </ol>
        </section>
      )}
    </aside>
  );
}
