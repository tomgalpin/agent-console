import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Button } from '../Button';

describe('Button', () => {
  it('is a real button that never submits a form by accident', () => {
    render(<Button>Edit draft</Button>);
    const button = screen.getByRole('button', { name: 'Edit draft' });
    expect(button).toHaveAttribute('type', 'button');
    expect(button).toHaveClass('btn', 'btn--secondary', 'btn--md');
  });

  it('applies the variant, size and extra classes', () => {
    render(
      <Button variant="primary" size="sm" className="extra">
        Send email
      </Button>,
    );
    expect(screen.getByRole('button')).toHaveClass('btn--primary', 'btn--sm', 'extra');
  });

  it('calls onClick when pressed with the keyboard', async () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Try again</Button>);
    screen.getByRole('button').focus();
    await userEvent.keyboard('{Enter}');
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('does not fire while disabled ("Preparing revision…")', async () => {
    const onClick = vi.fn();
    render(
      <Button disabled onClick={onClick}>
        Preparing revision…
      </Button>,
    );
    await userEvent.click(screen.getByRole('button'));
    expect(onClick).not.toHaveBeenCalled();
    expect(screen.getByRole('button')).toBeDisabled();
  });

  it('passes through aria attributes', () => {
    render(<Button aria-expanded="false">Why this email?</Button>);
    expect(screen.getByRole('button')).toHaveAttribute('aria-expanded', 'false');
  });
});
