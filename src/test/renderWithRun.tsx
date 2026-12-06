import { render } from '@testing-library/react';
import type { ReactElement } from 'react';
import { createMockOrchestrator } from '../../mock/orchestrator.js';
import { createRunStore } from '../state/runStore';
import { RunProvider } from '../state/RunContext';

/** Render inside a RunProvider backed by the real mock (in StrictMode: see setup.ts). Use with vi.useFakeTimers(). */
export function renderWithRun(ui: ReactElement) {
  const warnings: string[] = [];
  const orchestrator = createMockOrchestrator({ speed: 1, onWarn: (m) => warnings.push(m) });
  const store = createRunStore(orchestrator);
  const view = render(<RunProvider store={store}>{ui}</RunProvider>);
  return { ...view, store, orchestrator, warnings };
}
