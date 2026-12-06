import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useClaimLostFocus } from '../useClaimLostFocus';

function Panel({ enabled = true }: { enabled?: boolean }) {
  const ref = useClaimLostFocus<HTMLHeadingElement>(enabled);
  return (
    <h2 ref={ref} tabIndex={-1}>
      Result
    </h2>
  );
}

describe('useClaimLostFocus', () => {
  it('takes focus when focus was lost to the page body', () => {
    (document.activeElement as HTMLElement | null)?.blur();
    render(<Panel />);
    expect(screen.getByRole('heading', { name: 'Result' })).toHaveFocus();
  });

  it('leaves focus alone when the user is somewhere real', () => {
    const input = document.createElement('input');
    document.body.append(input);
    input.focus();
    render(<Panel />);
    expect(input).toHaveFocus();
    input.remove();
  });

  it('does nothing when disabled, as on first page load', () => {
    (document.activeElement as HTMLElement | null)?.blur();
    render(<Panel enabled={false} />);
    expect(document.body).toHaveFocus();
  });
});
