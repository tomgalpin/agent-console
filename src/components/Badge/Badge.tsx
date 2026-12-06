import type { ReactNode } from 'react';
import './Badge.css';

type Tone = 'irreversible' | 'accent' | 'neutral' | 'outline';

export function Badge({ tone = 'neutral', children }: { tone?: Tone | undefined; children: ReactNode }) {
  return <span className={`badge badge--${tone}`}>{children}</span>;
}
