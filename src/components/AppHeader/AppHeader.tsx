import type { ReactNode } from 'react';
import { ThemeToggle } from '../ThemeToggle/ThemeToggle';
import './AppHeader.css';

interface AppHeaderProps {
  /** Run status, shown next to the name ("Running · 2 waiting on you"). */
  status?: ReactNode | undefined;
  /** Run-level actions, such as Cancel run. */
  actions?: ReactNode | undefined;
}

export function AppHeader({ status, actions }: AppHeaderProps) {
  return (
    <header className="app-header">
      <span className="app-header__name">Agent console</span>
      {status && <span className="app-header__status">{status}</span>}
      <span className="app-header__spacer" />
      <ThemeToggle />
      {actions}
    </header>
  );
}
