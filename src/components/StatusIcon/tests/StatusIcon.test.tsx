import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { StatusIcon, type Status } from '../StatusIcon';

const STATUSES: Status[] = ['queued', 'working', 'waiting', 'failed', 'retrying', 'done'];

describe('StatusIcon', () => {
  it('is decorative by default, because visible words carry the status', () => {
    const { container } = render(<StatusIcon status="working" />);
    expect(container.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
    expect(screen.queryByRole('img')).toBeNull();
  });

  it('becomes a labelled image when no visible text says the status', () => {
    render(<StatusIcon status="failed" label="Failed" />);
    expect(screen.getByRole('img', { name: 'Failed' })).toBeInTheDocument();
  });

  it('draws a different shape for every status, so colour is never the only cue', () => {
    const shapes = STATUSES.map((status) => {
      const { container, unmount } = render(<StatusIcon status={status} />);
      const svg = container.querySelector('svg');
      expect(svg).toHaveClass(`status--${status}`);
      const markup = svg?.innerHTML ?? '';
      unmount();
      return markup;
    });
    expect(new Set(shapes).size).toBe(STATUSES.length);
  });

  it('honours the size prop', () => {
    const { container } = render(<StatusIcon status="done" size={16} />);
    expect(container.querySelector('svg')).toHaveAttribute('width', '16');
  });
});
