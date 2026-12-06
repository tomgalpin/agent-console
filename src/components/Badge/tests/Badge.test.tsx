import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Badge } from '../Badge';

describe('Badge', () => {
  it('defaults to the neutral tone', () => {
    render(<Badge>Attempt 2</Badge>);
    expect(screen.getByText('Attempt 2')).toHaveClass('badge', 'badge--neutral');
  });

  it.each(['irreversible', 'accent', 'outline'] as const)('renders the %s tone', (tone) => {
    render(<Badge tone={tone}>Label</Badge>);
    expect(screen.getByText('Label')).toHaveClass(`badge--${tone}`);
  });

  it('carries its meaning in words, not colour alone', () => {
    render(<Badge tone="irreversible">Can’t be undone</Badge>);
    expect(screen.getByText('Can’t be undone')).toBeVisible();
  });
});
