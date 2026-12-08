import { memo, useRef, useState } from 'react';
import { Badge } from '../../../components/Badge/Badge';
import { Button } from '../../../components/Button/Button';
import { Card, CardBody, CardFoot, CardHead } from '../../../components/Card/Card';
import { useRunStore } from '../../../state/RunContext';
import { agentName, approvalCopy } from '../../../state/selectors';
import type { Agent, ConfirmationGate } from '../../../state/types';
import { linkHandlers, useLink, useUnlinkOnUnmount } from '../../linking/LinkContext';
import { EditSheet } from '../EditSheet/EditSheet';
import { WhyList } from '../WhyList/WhyList';
import './ApprovalCard.css';

const EFFECT: Record<string, { tone: 'irreversible' | 'outline'; text: string }> = {
  irreversible: { tone: 'irreversible', text: 'Can’t be undone' },
  reversible: { tone: 'outline', text: 'Reversible' },
  read_only: { tone: 'outline', text: 'Read only' },
};

interface ApprovalCardProps {
  agent: Agent;
  gate: ConfirmationGate;
}

/**
 * The confirmation gate is the product (brief): the effect is labelled, the draft is
 * readable in full, and the action is blocked until approved. Edit opens a sheet and
 * forces a fresh approval of the next revision (D-007, D-018). Memoised: another
 * agent's events don't re-render it (D-035).
 */
export const ApprovalCard = memo(function ApprovalCard({ agent, gate }: ApprovalCardProps) {
  const store = useRunStore();
  const { linkedId, setLinked } = useLink();
  useUnlinkOnUnmount(agent.id);
  const [fullOpen, setFullOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const cardRef = useRef<HTMLElement>(null);
  const copy = approvalCopy(gate);
  const effect = EFFECT[gate.effectClass] ?? { tone: 'outline' as const, text: gate.effectClass };
  const revising = gate.pending === 'revising';
  const approving = gate.pending === 'approving';
  const body = String(gate.draft.body ?? '');

  function save(draft: { subject?: string; body?: string }) {
    store.edit(agent.id, gate.revision, draft);
    setEditing(false);
    // The Edit button is replaced while the revision is prepared; keep focus on the card.
    requestAnimationFrame(() => cardRef.current?.focus());
  }

  return (
    <Card
      ref={cardRef}
      tabIndex={-1}
      aria-label={`${copy.question} From ${agentName(agent)}`}
      highlighted={linkedId === agent.id}
      className="approval"
      {...linkHandlers(agent.id, setLinked)}
    >
      <CardHead>
        <strong>{copy.question}</strong>
        <span className="approval__from">{agentName(agent)}</span>
        <span className="approval__effect">
          <Badge tone={effect.tone}>{effect.text}</Badge>
        </span>
      </CardHead>

      {revising ? (
        <CardBody>
          <p className="approval__meta">
            {agentName(agent)} is preparing revision {gate.revision + 1} with your changes. You’ll approve it again once it’s
            ready.
          </p>
          <span className="approval__skeleton" />
          <span className="approval__skeleton approval__skeleton--short" />
        </CardBody>
      ) : (
        <CardBody>
          {gate.revision > 1 && (
            <span>
              <Badge tone="accent">Revision {gate.revision} · edited by you</Badge>
            </span>
          )}
          <span className="approval__meta">To {gate.target}</span>
          {gate.draft.subject && <span className="approval__subject">{gate.draft.subject}</span>}
          {body && (
            <>
              <p className={`approval__body${fullOpen ? '' : ' approval__body--preview'}`}>{body}</p>
              <Button variant="quiet" className="approval__more" aria-expanded={fullOpen} onClick={() => setFullOpen((v) => !v)}>
                {fullOpen ? `Show less` : `Read the whole ${copy.noun}`}
              </Button>
            </>
          )}
          <WhyList agent={agent} label={`Why this ${copy.noun}?`} />
        </CardBody>
      )}

      <CardFoot>
        {revising ? (
          <Button disabled>Preparing revision…</Button>
        ) : approving ? (
          <Button disabled>Approved. {agentName(agent)} is carrying on…</Button>
        ) : (
          <>
            <Button variant="primary" onClick={() => store.approve(agent.id, gate.revision)}>
              {copy.confirm}
            </Button>
            {gate.action === 'send_email' && <Button onClick={() => setEditing(true)}>Edit draft</Button>}
          </>
        )}
      </CardFoot>

      {editing && <EditSheet gate={gate} onSave={save} onClose={() => setEditing(false)} />}
    </Card>
  );
});
