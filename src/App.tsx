import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { AppHeader } from './components/AppHeader/AppHeader';
import { Button } from './components/Button/Button';
import { StatusIcon } from './components/StatusIcon/StatusIcon';
import { AgentList } from './features/agents/AgentList/AgentList';
import { Conversation } from './features/conversation/Conversation/Conversation';
import { LinkProvider } from './features/linking/LinkContext';
import { NeedsYouPanel } from './features/needs-you/NeedsYouPanel/NeedsYouPanel';
import { ResultPanel } from './features/result/ResultPanel/ResultPanel';
import { RequestForm } from './features/request/RequestForm/RequestForm';
import { useRunState, useRunStore } from './state/RunContext';
import { runHeadline, selectPhase, selectShowResult } from './state/selectors';
import './App.css';

/** Puts the page together (D-001): watching on the left, deciding on the right. */
export function App() {
  const state = useRunState();
  const store = useRunStore();
  const phase = selectPhase(state);
  const live = phase === 'starting' || phase === 'running';
  const showResult = selectShowResult(state);
  const headerIcon = live ? 'working' : phase === 'cancelled' ? 'queued' : state.result?.degraded ? 'failed' : 'done';

  return (
    // reducedMotion="user": with the system's reduce-motion setting, Motion keeps fades and drops movement.
    <MotionConfig reducedMotion="user">
      <AppHeader
        status={
          phase === 'idle' ? undefined : (
            <>
              <StatusIcon status={headerIcon} size={16} />
              {runHeadline(state)}
            </>
          )
        }
        actions={
          live ? (
            <Button onClick={() => store.cancel()}>Cancel run</Button>
          ) : phase === 'idle' ? undefined : (
            <Button onClick={() => store.clear()}>New request</Button>
          )
        }
      />
      <main className="console">
        <RequestForm />
        <LinkProvider>
          <div className="console__columns">
            <div className="console__main">
              <AgentList />
              <Conversation />
            </div>
            {/* D-002: the panel turns into the Result when the run settles. */}
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={showResult ? 'result' : 'needs-you'}
                className="console__side"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.24 }}
              >
                {showResult ? <ResultPanel /> : <NeedsYouPanel />}
              </motion.div>
            </AnimatePresence>
          </div>
        </LinkProvider>
      </main>
    </MotionConfig>
  );
}
