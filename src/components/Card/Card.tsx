import type { HTMLAttributes, ReactNode, Ref } from 'react';
import './Card.css';

type Tone = 'default' | 'attention' | 'quiet';

interface CardProps extends HTMLAttributes<HTMLElement> {
  as?: 'article' | 'section' | 'div' | undefined;
  /** attention: accent border, for something waiting on the user. quiet: no fill, for problems and receipts. */
  tone?: Tone | undefined;
  /** Drawn with an accent ring, e.g. while its counterpart elsewhere is pointed at. */
  highlighted?: boolean | undefined;
  ref?: Ref<HTMLElement> | undefined;
  children: ReactNode;
}

export function Card({ as: Tag = 'article', tone = 'default', highlighted, className, ref, ...rest }: CardProps) {
  const classes = ['card', `card--${tone}`, highlighted && 'card--highlighted', className].filter(Boolean).join(' ');
  return <Tag ref={ref as Ref<never>} className={classes} {...rest} />;
}

export function CardHead({ children }: { children: ReactNode }) {
  return <div className="card__head">{children}</div>;
}

export function CardBody({ children }: { children: ReactNode }) {
  return <div className="card__body">{children}</div>;
}

export function CardFoot({ children }: { children: ReactNode }) {
  return <div className="card__foot">{children}</div>;
}
