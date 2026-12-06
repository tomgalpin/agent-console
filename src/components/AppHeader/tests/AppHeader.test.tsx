import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fakeSystemTheme } from '../../../test/matchMedia';
import { AppHeader } from '../AppHeader';
import { Button } from '../../Button/Button';

afterEach(() => vi.unstubAllGlobals());

describe('AppHeader', () => {
  it('is the page banner with the name and the theme toggle', () => {
    fakeSystemTheme(false);
    render(<AppHeader />);
    expect(screen.getByRole('banner')).toHaveTextContent('Agent console');
    expect(screen.getByRole('button', { name: 'Switch to dark theme' })).toBeInTheDocument();
  });

  it('shows the run status and run actions when given', () => {
    fakeSystemTheme(false);
    render(<AppHeader status="Running · 2 waiting on you" actions={<Button>Cancel run</Button>} />);
    expect(screen.getByText('Running · 2 waiting on you')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Cancel run' })).toBeInTheDocument();
  });

  it('puts the theme toggle before run actions in tab order', () => {
    fakeSystemTheme(false);
    render(<AppHeader actions={<Button>Cancel run</Button>} />);
    const names = screen.getAllByRole('button').map((b) => b.getAttribute('aria-label') ?? b.textContent);
    expect(names).toEqual(['Switch to dark theme', 'Cancel run']);
  });
});
