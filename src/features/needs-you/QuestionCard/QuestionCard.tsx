import { memo, useId, useState, type FormEvent } from 'react';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { useRunStore } from '../../../state/RunContext';
import { agentName } from '../../../state/selectors';
import type { Agent, EscalationGate } from '../../../state/types';
import { linkHandlers, useLink, useUnlinkOnUnmount } from '../../linking/LinkContext';
import { WhyList } from '../WhyList/WhyList';
import './QuestionCard.css';

interface QuestionCardProps {
  agent: Agent;
  gate: EscalationGate;
}

/**
 * An escalation: the agent's question, its options, or an answer in the user's own words.
 * Memoised, like every card here: another agent's events don't re-render it (D-035).
 */
export const QuestionCard = memo(function QuestionCard({ agent, gate }: QuestionCardProps) {
  const store = useRunStore();
  const { linkedId, setLinked } = useLink();
  useUnlinkOnUnmount(agent.id);
  const [text, setText] = useState('');
  const inputId = useId();
  const answered = gate.pending?.answer;

  function submit(event: FormEvent) {
    event.preventDefault();
    if (text.trim()) store.answer(agent.id, text);
  }

  return (
    <Card
      tabIndex={-1}
      aria-label={`${gate.question} From ${agentName(agent)}`}
      highlighted={linkedId === agent.id}
      className="question"
      {...linkHandlers(agent.id, setLinked)}
    >
      <div className="question__intro">
        <span className="question__from">{agentName(agent)} asks</span>
        <h4 className="question__text">{gate.question}</h4>
        <p className="question__context">{gate.context}</p>
      </div>

      <div className="question__options" role="group" aria-label="Answers">
        {gate.options.map((option) => (
          <button
            key={option.id}
            type="button"
            className="question__option"
            aria-pressed={answered === option.label}
            disabled={Boolean(answered)}
            onClick={() => store.answer(agent.id, option)}
          >
            <span className="question__option-label">{option.label}</span>
            {option.detail && <span className="question__option-detail">{option.detail}</span>}
          </button>
        ))}
      </div>

      {answered ? (
        <p className="question__status" role="status">
          You chose: {answered}. {agentName(agent)} is carrying on…
        </p>
      ) : (
        <form className="question__own" onSubmit={submit}>
          <label htmlFor={inputId}>Or answer in your own words</label>
          <div className="question__own-row">
            <input id={inputId} type="text" value={text} placeholder="e.g. Thursday afternoons only" onChange={(e) => setText(e.target.value)} />
            <Button type="submit" size="sm" disabled={!text.trim()}>
              Send
            </Button>
          </div>
        </form>
      )}

      <WhyList agent={agent} label="What it found" />
    </Card>
  );
});
