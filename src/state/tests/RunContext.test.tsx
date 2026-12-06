import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderWithRun } from '../../test/renderWithRun';
import { useRunState } from '../RunContext';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

function Probe() {
  const state = useRunState();
  return <p>{`${state.status}:${state.order.length}`}</p>;
}

describe('RunContext', () => {
  it('re-renders readers when the store changes', () => {
    const { store } = renderWithRun(<Probe />);
    expect(screen.getByText('idle:0')).toBeInTheDocument();
    act(() => store.start('task'));
    expect(screen.getByText('running:3')).toBeInTheDocument();
  });

  it('fails loudly when used outside the provider', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => render(<Probe />)).toThrow(/inside <RunProvider>/);
  });
});
