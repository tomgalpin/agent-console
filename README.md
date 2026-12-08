# Agent orchestration console

A console for running a multi-agent business request: you ask for something, three agents (research, drafting and scheduling) work on it at once, and the console shows their progress live, stops them before anything irreversible happens, and asks you only when it needs you.

The design idea is one split: **watching on the left, deciding on the right.** Agents update in place as one line each. Everything that needs a person (an approval, a question, a failure) collects in one **Needs you** panel, ordered by consequence. When the run settles, that panel becomes the **Result**.

It's built against the challenge's mock orchestrator (`mock/orchestrator.js`, unchanged). There is no backend and no AI here: the front end is the whole exercise.

## Demo video

A walkthrough of the console in under four minutes (3:48).

<video controls src="Tom-Galpin--Demo-Screen-Recording.mp4" title="Agent orchestration console: demo"></video>

If the player doesn't load: [watch or download the demo (MP4, 78 MB)](Tom-Galpin--Demo-Screen-Recording.mp4).


## What it demonstrates

| Brief requirement | Where to see it |
|---|---|
| One status line per agent (N agents → N lines) | **Agents**, left: three rows, created from the `plan` event |
| Lines update in place, no duplicates, no flicker | Each row changes only its status line and icon; unchanged rows don't re-render. Try `?speed=0.25` |
| Expand a line to its ordered trace; an empty trace isn't broken | The **steps** toggle on each row. Steps are sorted by `seq`, not by arrival, so the mock's out-of-order step lands in the right place |
| A confirmation doesn't fire until approved; Edit forces a fresh approval | **Send this email?** card, marked **Can't be undone**. After **Edit draft**, Send is gone until revision 2 arrives |
| An escalation pauses only its own agent | **Which week should I target…?** card. Research and drafting carry on meanwhile |
| A failed agent shows the error and a way to retry | Research's row turns amber with the reason and **Try again**; a **Research couldn't finish** card says what it costs |
| The result is clearly separate from intermediate output | The right column crossfades into the **Result**: a written brief, what each agent did, sources and what you decided |
| **Stretch:** interrupt / cancel a run | **Cancel run** in the header, at any point |
| **Stretch:** live conversation mid-run | **Ask the orchestrator**, under the agents: ask how it's going, what an agent is doing, what needs you, or to retry a failed agent |
| **Stretch:** multi-turn refinement | **Refine request** under the request once there's output: change it and run again; the earlier run stays in the Result to compare |

Beyond the brief:
- **Cards are ordered by consequence, not arrival** (irreversible first), and **don't move while you're using the panel**: new ones wait behind "1 new item · Show".
- **A partial result is honest.** If you never retry research, the Result says what's missing at the top, with its own **Try research again**, and updates in place to "Updated after retry".
- **Receipts.** Every approval, answer and retry leaves a one-line record, so you can always see what you agreed to.
- **Keyboard and screen reader first.** The whole run works by keyboard, focus is never dropped as cards come and go, and new cards are announced.
- **Light and dark themes**, following the system by default, with no flash on load.
- **The conversation can't do anything irreversible.** It reports and can retry; approving, answering and cancelling stay on their own controls.

## Screenshots

| Waiting on you, with a trace open (light) | Waiting on you (dark) |
|---|---|
| <img src="screenshots/waiting-light.png" width="460" alt="Three agents on the left, research failed with its trace open; Needs you on the right with an email approval, a scheduling question and a failure"> | <img src="screenshots/waiting-dark.png" width="460" alt="The same moment in the dark theme"> |

| Editing the email | Narrow screen, 400px (dark) |
|---|---|
| <img src="screenshots/edit-sheet-light.png" width="460" alt="The edit sheet over the page: subject and message, with a note that saving doesn't send"> | <img src="screenshots/narrow-dark.png" width="230" alt="At 400px wide, the Needs you panel sits above the agents"> |

| Partial result: research never retried (dark) | Full result after a retry (light) |
|---|---|
| <img src="screenshots/result-partial-dark.png" width="460" alt="The Result with a Partial badge and a banner offering Try research again"> | <img src="screenshots/result-light.png" width="460" alt="The complete Result: headline, what each agent did, sources and what you decided"> |

| Asking the orchestrator mid-run (light) | Refined request, earlier run kept for comparison (dark) |
|---|---|
| <img src="screenshots/conversation-light.png" width="460" alt="Ask the orchestrator under the agents: why research failed, and what needs you, answered from the run's events"> | <img src="screenshots/refined-dark.png" width="460" alt="Run 2 of a refined request, with run 1 listed under Earlier runs in the Result"> |

---

## Run it locally

**Prerequisites:** Node.js 22.12+, 24 or 26+ (tested with 26.8) and npm.

```bash
npm install
npm run dev          # http://127.0.0.1:5173
```

The dev server binds to `127.0.0.1` only. Add `?speed=` to the URL to change the mock's pace: `?speed=0.25` slows everything down to check for flicker, `?speed=4` speeds up a demo.

```bash
npm run build        # typecheck, then a production build in dist/
npm run preview      # serve that build on http://127.0.0.1:4173
```

## Demo walkthrough

1. **Start** runs the request already in the box (the mock always runs the same script; the text is echoed back). Three agent rows appear at once from the plan, each with its own live status line.
2. **Research fails** ("Jira fetch timed out after 3 attempts"). Its row turns amber, and **Needs you** gets a problem card saying the result will be partial without it. Open **4 steps** on the row to see what it did before failing.
3. **Drafting stops before sending.** The **Send this email?** card shows the recipient, subject and opening, marked **Can't be undone**. **Why this email?** shows the steps that led to it.
4. **Edit draft** opens a sheet. Change the message and **Save changes**: the card says "Preparing revision…" and Send is gone until revision 2 arrives, which must then be approved again. Nothing is sent by saving.
5. **Scheduling asks which week.** Pick an option or answer in your own words; only scheduling waits on you, the others carry on.
6. Act on any card and it leaves a **Handled** receipt. If a new card arrives while your pointer or focus is in the panel, it waits behind "1 new item · Show" instead of pushing what you're reading.
7. **Try again** on research starts attempt 2 at once ("Starting attempt 2…"); the row shows an **Attempt 2** badge.
8. When nothing is left to decide, the panel **becomes the Result**: a headline, the summary, what each agent contributed, the sources, and **What you decided**.
9. Run it again and **don't retry research**: the Result arrives marked **Partial**, says what's missing, and offers **Try research again**. Do that and it updates in place to "Updated after retry".
10. **Ask the orchestrator** at any point during a run: "How's it going?", "Why did research fail?", "What needs me?", or "retry research". Ask it to send the email and it points you to the card instead.
11. After a result, **Refine request**: add "Keep it short." and **Run again**. The new run starts over, and once it finishes, the Result lists the first run under **Earlier runs**.
12. **Cancel run** at any point stops everything, and says plainly that anything already done (like a sent email) stays done.

## How it works

```
 mock/orchestrator.js           src/state/                                    src/features/
 ────────────────────           ──────────                                    ─────────────
 event stream ──subscribe──▶  runStore ──▶ reducer(state, event) ──▶ state ──▶ selectors ──▶ components
                                  ▲          (pure: ordering, dedupe,          (derived:     (read with
 approve / edit / resolve ◀──     │           gates, latest result)            attention,    useSyncExternalStore)
 retry   (only if the state  ─────┘                                            phase, result)
          allows it)               ◀───────────── user actions ─────────────────────────────┘
```

- **One store, outside React** (D-017). `createRunStore` owns the subscription to the orchestrator and feeds every event through one pure reducer. Components read it with `useSyncExternalStore`, so the state model is tested against the real mock without rendering anything, and React's double-mount in development can't subscribe twice.
- **Keyed by agent, ordered by `seq`, never by arrival.** Steps are inserted in `seq` order; a status only replaces an older one, so the trace step that arrives after an agent's `done` can't flip it back to running; an event already applied is ignored, so a replayed stream is safe.
- **Paused states are first-class.** Confirmation and escalation are a `gate` on the agent that the run resumes from. A gate stays open until the agent emits anything later (D-019), because the stream has no "gate closed" event.
- **The interface only sends what the state allows** (D-018). Each action is applied first as a pending state ("approving", "revising", an answer), then sent; if the orchestrator refuses, it's undone. An approval for any revision other than the one on screen is refused before it reaches the mock, which would otherwise accept `approve()` on the old draft mid-edit.
- **Derived, not stored.** What needs you, its order, the run's phase, and whether the panel shows the Result are selectors over the state, so they can't disagree with the events.
- **The latest result wins.** A result that replaces a partial one is marked, which is how the Result knows to say "Updated after retry".
- **Conversation and refinement are run state too.** Messages and earlier runs live in the store, so a new run, cancel or clear handles them like everything else; a pending reply is dropped if the run changes. The orchestrator's replies come from one pure function over the state (`orchestratorChat.ts`), standing in for a chat endpoint the mock doesn't have (D-034).
- **Interface-only state stays local.** An open trace, the row-to-card highlight, the hold on new cards and the edit sheet live in components or a small context, not in the run store.

## Design decisions

Every decision, with the alternatives and the trade-off, is in [`docs/decisions.md`](docs/decisions.md) (D-001 to D-035). The ones that shape the product:

| Decision | Why |
|---|---|
| **Agents left, "Needs you" right** (D-001) | Separates watching from deciding. You never hunt through traces for a question; a single column mixes decisions into the stream. |
| **The panel becomes the Result** (D-002, D-026) | Process stays on the left, the outcome takes the right. A failure that only made the result partial moves into the Result's banner, next to the answer it affects. |
| **Cards ordered by consequence** (D-008) | Irreversible actions first, then questions, then problems; the most expensive mistake is the most visible. |
| **Nothing moves under the pointer or focus** (D-024) | New cards wait while you're in the panel. In this run the email approval arrives just as you may be reaching for Try again. |
| **Edit in a sheet, then approve again** (D-007, D-025) | Sending email is irreversible, so editing is a separate, deliberate step. A native `<dialog>` gives focus trapping, Esc and an inert page without a library. |
| **Each card carries its own "Why?"** (D-003) | The steps behind a decision are one click away on the card, without opening the agent's full trace. |
| **Receipts stay** (D-023) | A record of what you agreed to beats a confirmation that fades after a second. |
| **Calm editorial look** (D-010) | One accent for "needs you", amber only for failure, a serif for the outcome so it reads as a brief rather than more log output. |
| **Status never by colour alone** | Six distinct icon shapes plus words; colour is a third cue. |
| **Focus is never lost** (D-030, D-031) | When a card leaves, focus moves to the card in its place; when the panel becomes the Result, to its heading. |
| **A conversation that only reports and retries** (D-034) | The brief rules out writing orchestration logic, so replies come from the run's own events. Keeping approvals off the chat means nothing irreversible happens from a sentence. |
| **Refining keeps the run before** (D-033) | Refining is about comparing; the earlier request and its result stay in view. |
| **Built for long runs** (D-035) | A stress test found the breaking point: a trace with thousands of steps. It now opens on the latest 50, with earlier steps a page at a time, and Needs you cards ignore other agents' events. |
| **Honest wording** (D-021, D-027) | Agents' own status lines are shown as written; the console's words are for your moments. Cancelling says what it can't undo. |

## What I cut and why

The brief's scope is larger than 8 hours on purpose. What I left out:

| Cut | Why |
|---|---|
| **Keeping runs across reloads** | One in-memory run is enough to show the state model; persistence adds no judged value. |
| **Internationalization** | Translation-ready strings and a test language would have cost time the budget didn't have. Copy is centralised enough to extract later (D-013). |
| **Auto-opening a failed agent's trace** | Nothing on the page moves on its own; the failure is already explained in the row and the panel (D-022). |
| **Fading receipts** (as first sketched) | Easy to miss and leaves no record (D-023). |

All three stretch goals were built in the end. I first cut live conversation and refinement to protect the approval UX, then built both once the core was done and tested (D-004, superseded by D-033 and D-034).

### With more time

A stress test (D-035) showed where this breaks first: not event rate, which held 60 fps at 2,000 events a second, but long traces, which are now capped. The next steps, in order:

| Next | Why |
|---|---|
| **Virtualize traces** | The cap draws the latest 50 steps and pages back from there. A virtualized list would let someone scroll a 10,000-step trace in one go; it needs a library or careful work around variable-height rows. |
| **Per-slice subscriptions** | Components read the whole state, so the page shell, request form, conversation and Needs you panel re-render on every event. Subscribing each to only its slice, with an equality check, would leave just the row whose agent changed. |
| **Event batching per frame** | React already merges events that arrive in the same task, which is why a 5,000-event burst draws in one frame. A real socket delivers messages in separate tasks; buffering them and dispatching once per animation frame would cap renders at one per frame whatever the rate. |
| **Reconnect with replay** | A dropped stream isn't resumed. The reducer already ignores events it has seen, so reconnecting and replaying from the last `seq` would be safe; what's missing is the reconnect itself and a "Reconnecting…" state in the header. |
| **A constant-cost reducer** | Each event copies the run's dedupe record and the agent's step list, so cost grows with run length (about 44 µs an event at 50,000). Keeping the dedupe record outside the state and storing steps in chunks would fix it. |

## Project layout

```
.
├── /src
│     ├── App.tsx                         => the page: header, request, agents left, Needs you / Result right (D-001)
│     ├── main.tsx                        => creates the run store once, from the mock (?speed= sets its pace)
│     ├── /state                          => the run model: no React except the provider
│     │     ├── types.ts                  => Run → Agent → Step, gates, result, receipts, actions
│     │     ├── reducer.ts                => events + user actions → state; ordering, dedupe, gates, latest result
│     │     ├── selectors.ts              => derived views: what needs you (ranked), phase, result view, wording
│     │     ├── orchestratorChat.ts       => the orchestrator's chat replies, from the run's events only (D-034)
│     │     ├── runStore.ts               => owns the orchestrator subscription; sends only what the state allows
│     │     └── RunContext.tsx            => provider and useSyncExternalStore hooks
│     ├── /components                     => building blocks; may not import state/ or features/ (lint rule, D-020)
│     │     ├── /AppHeader                => title, run status, theme toggle, Cancel / New request
│     │     ├── /Badge                    => small labels: "Can't be undone", "Attempt 2", "Partial"
│     │     ├── /Button                   => primary, secondary, quiet, inverse
│     │     ├── /Card                     => the card shell used by every Needs-you card
│     │     ├── /StatusIcon               => six status shapes, distinct without colour
│     │     └── /ThemeToggle              => light / dark switch
│     ├── /features                       => product pieces that read the run state
│     │     ├── /agents                   => AgentList, AgentRow (status line, retry, attempt), Trace
│     │     ├── /conversation             => Ask the orchestrator: messages, suggestions, reply in progress
│     │     ├── /needs-you                => NeedsYouPanel (ordering, hold, focus), ApprovalCard, EditSheet,
│     │     │                                QuestionCard, ProblemCard, WhyList
│     │     ├── /result                   => ResultPanel: brief, contributions, sources, partial banner, receipts,
│     │     │                                earlier runs
│     │     ├── /request                  => the request box; becomes the page heading, and can be refined
│     │     └── /linking                  => hover / focus on a row highlights its card, and back
│     ├── /hooks
│     │     └── useClaimLostFocus.ts      => a panel takes focus only if focus was dropped (D-030)
│     ├── /styles
│     │     ├── tokens.css                => every colour, type size, space, radius and duration, both themes
│     │     └── base.css                  => reset, focus ring, reduced motion
│     ├── /theme                          => theme choice, stored and applied (with index.html's no-flash script)
│     └── /test                           => test setup (StrictMode, dialog stand-in), real-mock helpers
├── /e2e                                  => Playwright: keyboard, dialog, theme, layout, result, axe
├── /mock                                 => the challenge's mock orchestrator, unchanged
├── /fixtures                             => the challenge's recorded run (33 events), used by reducer tests
├── /docs
│     └── decisions.md                    => 34 decisions with alternatives and trade-offs; cuts at a glance
├── /screenshots                          => README screenshots
├── index.html                            => includes the inline no-flash theme script
├── playwright.config.ts                  => e2e against the production build and the dev server
├── verify.mjs                            => the challenge's contract check for the mock
└── vite.config.ts / vitest.config.ts / eslint.config.js / tsconfig.json
```

Each component has its own folder with its `.tsx`, `.css` and a `tests/` folder.

## Testing

```bash
npm test             # 242 unit and integration tests, about 2 seconds
npm run e2e          # 12 browser tests × 2 builds, about 11 seconds (first: npx playwright install chromium)
npm run typecheck    # TypeScript, strict
npm run lint         # ESLint, including the components/ import boundary
npm run verify       # the challenge's own check that the mock behaves as documented
```

| Layer | Tests | What they prove |
|---|---|---|
| State | 97 | Replaying the recorded fixture; out-of-order steps; a late step after `done`; duplicate events; gate closing; edit → revision 2 with the old one unapprovable; a refused action undone; never retrying → partial result; a retry replacing it; every kind of chat reply, and that chat can never approve, answer or cancel; refinement keeping earlier runs |
| Components and features | 97 | Every card, the panel's ordering and hold, receipts, the edit sheet, the Result and earlier runs, the conversation, refining, focus moving as cards leave, a 3,000-step trace drawn a page at a time, and cards not re-rendered by another agent's events |
| Whole app | 12 | Full runs through the real interface: retry, approve, answer, partial then updated, cancel, retry from chat, refine and compare |
| Design tokens | 20 | No raw colours outside the tokens, every colour has a light and dark value, and **WCAG AA contrast for every text and background pair in both themes** |
| Theme | 16 | Stored choice, system default, and the no-flash script using the same key as the app |
| End to end (Playwright) | 12 × 2 | A whole run by keyboard; asking the orchestrator; refining by keyboard; the native dialog; the no-flash theme with the app's scripts blocked; 400px layout; partial → updated; an **axe** scan (WCAG 2.1 AA) of the empty, waiting and finished screens in both themes |

Unit and integration tests run **the real mock on fake timers**, not hand-written events, so they exercise the same timing and quirks as the app. Every render runs in React's StrictMode, as development does. The browser tests run against both the production build and the dev server, because each hides different bugs (D-032).

Several tests were checked by breaking the code on purpose (removing the step sort, accepting stale statuses, a raw colour in a component, the focus fixes) and watching them fail. Writing them found real bugs, including two only a real browser showed: the edit sheet's focus being overridden by `showModal()`, and the sheet closing itself in development.

## Technologies and why

| Technology | Why |
|---|---|
| **React 19 + TypeScript 6 (strict)** | The mock ships types for the whole event contract; strict mode with `noUncheckedIndexedAccess` and `exactOptionalPropertyTypes` makes the out-of-order and missing-data cases explicit. |
| **`useSyncExternalStore` + a reducer** (no state library) | One small store is all three agents need, and a pure reducer can be tested against the real event stream. A library would add API without adding safety here (D-017). |
| **Vite 8** | Fast dev server and build with nothing to configure. |
| **Plain CSS with design tokens** (no component library) | The design is the point of the exercise. Tokens give one source for colour, type and spacing, `light-dark()` gives both themes from one definition, and tests guard the rules (D-005, D-014, D-016). |
| **Motion** | Cards entering and leaving, and the panel-to-Result crossfade, with reduced-motion support built in. |
| **Inter and Newsreader**, bundled | A sans for the interface, a serif for what you read (requests, emails, the result). Bundled so nothing loads from a third party (D-015). |
| **Vitest + Testing Library** | Same config as Vite; fake timers drive the real mock instantly. |
| **Playwright + axe-core** | Real focus, the native dialog, layout and an accessibility scan, which jsdom can't show (D-032). |
| **Claude Code** | Used to build the prototype. The design, layout and decisions in `docs/decisions.md` are mine; generated code was checked against the brief's definition of done, the test suite, deliberately broken code, and a full read-through. |

## Known limitations

- **Gates close by inference.** The stream has no "gate closed" event, so a gate is treated as closed when its agent emits anything later (D-019). A real backend should send it explicitly, and should also reject approvals of stale revisions itself.
- **No reconnection.** A dropped stream isn't resumed. The reducer already ignores events it has seen, so replaying from the last `seq` on reconnect would be safe.
- **Whole-state subscriptions.** Components read the whole state, so the page shell, request form, conversation and Needs you panel re-render on every event; agent rows and Needs you cards are memoised and skip events that aren't theirs (D-035). Measured, this costs nothing visible: 60 fps at 2,000 events a second with the CPU slowed 4×. A run with dozens of agents would want per-agent subscriptions.
- **Long runs slow the reducer gradually.** Each event copies the record of events already seen and that agent's step list, so the cost per event grows with the run: under 1 µs at 1,000 events, about 44 µs at 50,000 (measured). Nothing shows on screen at that size. Past it, keeping the dedupe record outside the state and storing steps in chunks would make each event cost the same however long the run.
- **The orchestrator's chat is a stand-in.** It understands keywords, not language, and only reports on the run and retries. A real orchestrator would replace one function (D-034).
- **Refining doesn't change the output.** The mock runs the same script whatever the request says, so a refined run's result matches the first; the interaction is what's shown (D-033).
- **One session at a time**, in memory, and lost on reload.
- **Feel is checked by eye.** Flicker at slow speed and the crossfade can't be asserted by a test.
- **Chromium only** in the browser tests.
- **Fonts ship every subset** (Cyrillic, Greek, Vietnamese), about 200 kB the app doesn't use.
