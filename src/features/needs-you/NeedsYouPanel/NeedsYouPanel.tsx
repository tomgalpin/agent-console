import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useMemo, useRef, useState, type FocusEvent, type ReactNode } from 'react';
import { useClaimLostFocus } from '../../../hooks/useClaimLostFocus';
import { useRunState } from '../../../state/RunContext';
import {
  agentName,
  approvalCopy,
  attentionKey,
  selectAttention,
  selectPhase,
  selectReceipts,
  selectWaitingCount,
  type AttentionItem,
} from '../../../state/selectors';
import { ApprovalCard } from '../ApprovalCard/ApprovalCard';
import { ProblemCard } from '../ProblemCard/ProblemCard';
import { QuestionCard } from '../QuestionCard/QuestionCard';
import { holdOrder } from './holdOrder';
import './NeedsYouPanel.css';

const WORDS = ['Nothing needs you', 'One thing needs you', 'Two things need you', 'Three things need you'];

function itemTitle(item: AttentionItem): string {
  if (item.kind === 'confirmation') return approvalCopy(item.gate).question;
  if (item.kind === 'escalation') return item.gate.question;
  return `${agentName(item.agent)} couldn’t finish`;
}

function renderCard(item: AttentionItem): ReactNode {
  if (item.kind === 'confirmation') return <ApprovalCard agent={item.agent} gate={item.gate} />;
  if (item.kind === 'escalation') return <QuestionCard agent={item.agent} gate={item.gate} />;
  return <ProblemCard agent={item.agent} />;
}

const cardMotion = {
  layout: true,
  initial: { opacity: 0, y: 8 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, transition: { duration: 0.2 } },
  transition: { duration: 0.24, ease: [0.2, 0.8, 0.2, 1] as const },
};

/**
 * Everything waiting on the user, ordered by consequence (D-008): decisions first,
 * problems after, then receipts of what the user has handled.
 */
export function NeedsYouPanel() {
  const state = useRunState();
  const phase = selectPhase(state);
  const items = useMemo(() => selectAttention(state), [state]);
  const receipts = useMemo(() => selectReceipts(state), [state]);
  const waiting = selectWaitingCount(state);
  // Only a swap back from the Result mid-run, never the first page load or a fresh request.
  const headingRef = useClaimLostFocus<HTMLHeadingElement>(state.status === 'running');

  const [pointerInside, setPointerInside] = useState(false);
  const [focusInside, setFocusInside] = useState(false);
  const [snapshot, setSnapshot] = useState<string[]>([]);
  const keys = items.map(attentionKey);
  const interacting = pointerInside || focusInside;
  const { shown, held } = holdOrder(interacting ? snapshot : null, keys);

  function beginHold() {
    if (!interacting) setSnapshot(keys);
  }

  function onBlur(event: FocusEvent<HTMLElement>) {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setFocusInside(false);
  }

  const byKey = new Map(items.map((item) => [attentionKey(item), item]));
  const visible = shown.map((key) => byKey.get(key)).filter((item): item is AttentionItem => Boolean(item));
  const decisions = visible.filter((item) => item.kind !== 'failure');
  const problems = visible.filter((item) => item.kind === 'failure');
  const newest = items.reduce<AttentionItem | null>((a, b) => (!a || b.since > a.since ? b : a), null);
  const order = [...decisions, ...problems].map(attentionKey);

  /*
   * D-031: keep keyboard focus in place when a card changes under it. Remember which
   * card holds focus. If that card leaves (the agent moved on), focus moves to the card
   * that takes its place; if only its button was swapped ("Approved…"), focus moves to
   * the card itself. A click anywhere outside a card forgets, so focus is never pulled
   * back from somewhere the user chose.
   */
  const asideRef = useRef<HTMLElement>(null);
  const focusedCard = useRef<string | null>(null);
  const previousOrder = useRef<string[]>([]);

  useEffect(() => {
    function forget(event: PointerEvent) {
      if (!(event.target instanceof Element) || !event.target.closest('[data-card]')) focusedCard.current = null;
    }
    document.addEventListener('pointerdown', forget);
    return () => document.removeEventListener('pointerdown', forget);
  }, []);

  useEffect(() => {
    const before = previousOrder.current;
    previousOrder.current = order;
    const key = focusedCard.current;
    const aside = asideRef.current;
    if (!key || !aside) return;
    const gone = !order.includes(key);
    // Lost: dropped to the page, or left on a button that is now disabled ("Approved…"),
    // which browsers treat inconsistently.
    const active = document.activeElement;
    const lost = active === null || active === document.body || active.matches(':disabled');
    if (!gone && !lost) return;

    // Same position if possible, else the one above it.
    const index = Math.max(0, before.indexOf(key));
    const nextKey = gone ? order[Math.min(index, order.length - 1)] : key;
    const card = [...aside.querySelectorAll<HTMLElement>('[data-card]')].find((el) => el.dataset.card === nextKey);
    const target =
      card?.querySelector<HTMLElement>('.card') ?? aside.querySelector<HTMLElement>('.needs-you__new') ?? headingRef.current;
    focusedCard.current = nextKey ?? null;
    target?.focus({ preventScroll: true });
  });

  return (
    <aside
      ref={asideRef}
      className="needs-you"
      aria-labelledby="needs-you-title"
      onPointerEnter={() => {
        beginHold();
        setPointerInside(true);
      }}
      onPointerLeave={() => setPointerInside(false)}
      onFocus={(event) => {
        beginHold();
        setFocusInside(true);
        focusedCard.current = event.target.closest<HTMLElement>('[data-card]')?.dataset.card ?? null;
      }}
      onBlur={(event) => {
        onBlur(event);
        // Moving somewhere outside the panel on purpose: forget. (A null target means the
        // element vanished or the page was clicked; the pointerdown listener settles which.)
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) focusedCard.current = null;
      }}
    >
      <h2 id="needs-you-title" className="needs-you__title" ref={headingRef} tabIndex={-1}>
        {WORDS[waiting] ?? `${waiting} things need you`}
      </h2>
      <p className="visually-hidden" aria-live="polite">
        {newest ? `New: ${itemTitle(newest)}, from ${agentName(newest.agent)}` : ''}
      </p>

      {held.length > 0 && (
        <button type="button" className="needs-you__new" onClick={() => setSnapshot(keys)}>
          {held.length === 1 ? '1 new item' : `${held.length} new items`} · Show
        </button>
      )}

      {items.length === 0 && receipts.length === 0 && (
        <p className="needs-you__empty">
          {phase === 'cancelled'
            ? 'You cancelled this run. Nothing more will happen, but anything already done, like a sent email, stays done.'
            : phase === 'idle'
              ? 'Approvals, questions and problems from the agents appear here.'
              : 'Nothing needs you right now. The agents will ask here when they need a decision.'}
        </p>
      )}

      <Group title="Decisions" items={decisions} />
      <Group title="Problems" items={problems} />

      {receipts.length > 0 && (
        <section className="needs-you__group" aria-label="Handled">
          <h3 className="needs-you__group-title">Handled</h3>
          <ul className="needs-you__list">
            <AnimatePresence initial={false}>
              {receipts.map((receipt) => (
                <motion.li key={receipt.key} {...cardMotion} className="needs-you__receipt">
                  <svg width="16" height="16" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                    <path d="M5 10.5l3.2 3.2L15 6.5" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                  {receipt.text}
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        </section>
      )}
    </aside>
  );
}

function Group({ title, items }: { title: string; items: AttentionItem[] }) {
  if (items.length === 0) return null;
  return (
    <section className="needs-you__group" aria-label={title}>
      <h3 className="needs-you__group-title">{title}</h3>
      <ul className="needs-you__list">
        <AnimatePresence initial={false}>
          {items.map((item) => (
            <motion.li key={attentionKey(item)} data-card={attentionKey(item)} {...cardMotion}>
              {renderCard(item)}
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
    </section>
  );
}
