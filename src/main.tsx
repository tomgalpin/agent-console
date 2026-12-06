import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/inter';
import '@fontsource-variable/newsreader/opsz.css';
import { createMockOrchestrator } from '../mock/orchestrator.js';
import './styles/tokens.css';
import './styles/base.css';
import { App } from './App';
import { createRunStore } from './state/runStore';
import { RunProvider } from './state/RunContext';

// ?speed=0.25 slows the mock down to check for flicker; ?speed=4 speeds up a demo.
const speed = Number(new URLSearchParams(window.location.search).get('speed')) || 1;

// Created once, outside React, so StrictMode's double mount can't subscribe twice (D-017).
const store = createRunStore(createMockOrchestrator({ speed, clock: 'wall' }));

const root = document.getElementById('root');
if (!root) throw new Error('Missing #root element');

createRoot(root).render(
  <StrictMode>
    <RunProvider store={store}>
      <App />
    </RunProvider>
  </StrictMode>,
);
