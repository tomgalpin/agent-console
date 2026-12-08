# Decisions

Design, architecture and scope decisions for the Agent Orchestration Console, with the reasoning and the trade-off of each. Numbered so the README can refer to them.

## Cuts at a glance

| Cut | Why |
|---|---|
| Keeping runs across page reloads | One in-memory run is enough to show the state model; persistence adds no judged value |
| Internationalization | About 45 min for translation-ready strings and a test language; the budget has no spare time |

## Decisions

### D-001 · Layout: agents on the left, a "Needs you" panel on the right
**Status:** Accepted · **Milestone:** Planning · **Area:** UX

**Decision:** Split the console by what the user is doing: watching agents on the left, deciding in a "Needs you" panel on the right.
**Why:** The brief treats the approval step as the product. Giving decisions their own space keeps them from being buried in agent output, and makes "an escalation pauses only its own agent" visible at a glance.
**Alternatives:** A single column with the approval inline in each agent row and an attention strip (easier to scan and build, weaker approval story); timeline lanes on a shared time axis (shows concurrency literally, but hard to read, breaks when agents pause indefinitely, and hard to make keyboard-accessible).
**Trade-off:** Attention is split across two columns, status appears in two places, and narrow screens need their own layout.

### D-002 · The panel becomes the Result when the run settles
**Status:** Accepted · **Milestone:** Planning · **Area:** UX

**Decision:** Once every agent has settled, the "Needs you" panel turns into the Result.
**Why:** It gives the page a clear hierarchy, process on the left and outcome on the right, and uses a panel that would otherwise sit empty once the questions are answered.
**Alternatives:** The result below the agent list (conventional, but it reads as more log output).
**Trade-off:** The panel has two jobs, so the change between them needs a clear transition.

### D-003 · Each card carries its own context ("Why?")
**Status:** Accepted · **Milestone:** Planning · **Area:** UX

**Decision:** Every Needs-you card has a "Why?" link that expands the agent's recent steps inside the card. Rows and cards highlight each other on hover and focus.
**Why:** The split layout's main risk is approving something without its reasoning beside it. Bringing the evidence into the card keeps the approval informed.
**Alternatives:** Rely on the user reading the agent's trace on the left (hidden cost: approving blind).
**Trade-off:** Some trace content is shown in two places.

### D-004 · Cancel a run is kept; the other stretch goals are cut
**Status:** Superseded by D-033 and D-034 (M5): both stretch goals were built after all · **Milestone:** Planning · **Area:** Scope

**Decision:** Build "cancel a run" (from the stretch goals); cut live conversation and multi-turn refinement.
**Why:** Cancel is cheap with the mock's `reset()` and is a real control a user needs. The other two need behaviour the mock doesn't provide and would take time from the approval UX, which carries the most weight.
**Alternatives:** Faking conversation or refinement on top of the fixed script.
**Trade-off:** No follow-up interaction after a run finishes.

### D-005 · Stack: React, TypeScript, Vite, plain CSS with tokens
**Status:** Accepted · **Milestone:** Planning · **Area:** Tooling

**Decision:** React and TypeScript on Vite. Plain CSS with design tokens as CSS variables, no component library. Motion for cards entering, leaving and re-laying out. Vitest for the state tests.
**Why:** No component library keeps the design visibly the author's own. TypeScript can use the mock's type definitions directly. Vitest can run the state logic against the recorded event fixture.
**Alternatives:** A component library (faster, but a borrowed look); Tailwind (fast, but tokens are less visible as a system).
**Trade-off:** Basic components are hand-built.

### D-006 · Failures also appear in "Needs you"
**Status:** Accepted · **Milestone:** Planning · **Area:** UX

**Decision:** A failed agent shows Retry on its row and a softly worded card ("Research failed. Retry?") in the panel.
**Why:** A retry is a human decision, so the panel should list everything waiting on a person.
**Alternatives:** Retry only on the agent row.
**Trade-off:** The failure shows in two places.

### D-007 · Editing the email happens in a focused sheet
**Status:** Accepted · **Milestone:** Planning · **Area:** UX

**Decision:** Edit draft opens a sheet over the page; the card shows "Preparing revision…" with Send disabled until the new draft arrives.
**Why:** Sending is irreversible, so editing should feel like a deliberate, separate step. The panel is too narrow to edit in comfortably.
**Alternatives:** Edit inline by widening the panel.
**Trade-off:** Another surface to build, with focus management.

### D-008 · Needs-you cards are ordered by consequence
**Status:** Accepted · **Milestone:** Planning · **Area:** UX

**Decision:** Irreversible approvals first, then questions, then retries (in a quieter "Problems" group), with arrival order inside each group. A card keeps its place while it exists: an edited draft updates the same card. Answered cards collapse to a one-line receipt before leaving, and nothing moves under the pointer or keyboard focus; a card that would push one you're using down waits, or shows a "1 new above" marker.
**Why:** The cost of a mistake should decide where attention goes first, and the one action that can't be undone leads. In this run the failure arrives first (~2.9s), so arrival order would put the least consequential card on top.
**Alternatives:** Arrival order (predictable, never reorders, but ignores consequence); newest first (constant movement, the highest risk of clicking the wrong button).
**Trade-off:** A more important card can arrive above existing ones, which the stability rules have to manage.

### D-009 · On narrow screens the panel moves above the agents
**Status:** Accepted · **Milestone:** Planning · **Area:** UX

**Decision:** Below the two-column width, "Needs you" stacks above the agent list.
**Why:** It's the simplest layout that keeps decisions first.
**Alternatives:** A docked bottom bar ("2 need you") that expands. Better on phones; a possible upgrade if time allows.
**Trade-off:** Long cards push the agents down the page.

### D-010 · Visual direction: calm editorial
**Status:** Accepted · **Milestone:** Planning · **Area:** Visual

**Decision:** Warm paper neutrals, a serif (Newsreader) for headings and the result, Inter for the interface, generous spacing, rounded pill buttons, one deep teal accent for "needs you" and amber for failure. Statuses are written in plain language ("Paused until you approve the email", "Can't be undone").
**Why:** The product asks people to trust agents with real actions. A calm, considered tone suits that better than an alarm-heavy operations look, it supports the brief's "calm, scannable progress; restrained colour", and the serif lets the final result read as a written brief rather than more log output.
**Alternatives:** A precise, compact technical tool look (safe and expected); a dark "mission control" look (dramatic, but harder to keep calm and readable).
**Trade-off:** Lower density than a technical look, so long traces need progressive disclosure to stay compact.

### D-011 · Light and dark themes with a toggle
**Status:** Accepted · **Milestone:** Planning · **Area:** Visual

**Decision:** Ship light and dark versions of the calm editorial direction. The app follows the system setting by default; a toggle in the header overrides it, and the choice is remembered. Dark uses warm charcoal rather than black, so it stays calm.
**Why:** It proves the design tokens are real: the whole interface re-themes from one switch, with no one-off colours. It also respects users' system preference.
**Alternatives:** Light only (saves about 30 minutes); dark only.
**Trade-off:** Every colour pair needs checking for contrast twice, and it uses the plan's 30 minutes of spare time.

### D-012 · Labels in sentence case
**Status:** Accepted · **Milestone:** M0 · **Area:** Visual

**Decision:** Group labels, section labels and badges use sentence case ("Decisions", "Problems"), never uppercase with letter-spacing.
**Why:** Uppercase eyebrows read as shouting in an interface whose tone is calm, and they are harder to scan. Sentence case keeps the editorial voice consistent from labels to the result.
**Alternatives:** Small tracked uppercase labels (common in dashboards; drawn on the first cards artboard).
**Trade-off:** Labels rely on weight and colour alone to stand apart from body text.

### D-013 · No internationalization
**Status:** Cut · **Milestone:** M0 · **Area:** Scope

**Decision:** Ship English only, without a translation layer. Interface text stays in the components.
**Why:** The 8-hour budget has no spare time, and translation readiness (strings in one file, `Intl` for dates and plurals, a test language to catch hard-coded text and overflow) would cost about 45 minutes taken from polish. It isn't part of the brief.
**Alternatives:** Translation-ready with a test language (~45–55 min); a real second language (+45–60 min); right-to-left support (+45–60 min more).
**Trade-off:** Adding languages later means extracting strings by hand. Would revisit: when the product has users outside English, and the orchestrator returns agent content in the user's language.

### D-014 · Each colour defined once for both themes
**Status:** Accepted · **Milestone:** M1 · **Area:** Architecture

**Decision:** Every colour token is a single `light-dark(light, dark)` declaration in `tokens.css`. The active theme is chosen by `color-scheme`: the system setting by default, or `data-theme` on `<html>` once the user picks one.
**Why:** One source of truth per colour, so a theme can't be left half-finished, and no separate dark stylesheet to keep in step. The browser resolves the theme before React runs, which is what makes the no-flash load possible.
**Alternatives:** Two blocks of variables (`:root` and `[data-theme=dark]`) plus a `prefers-color-scheme` media query, which repeats every token up to three times; a CSS-in-JS theme object, which needs JavaScript before the first paint.
**Trade-off:** `light-dark()` needs browsers from 2024 or later (Chrome 123, Safari 17.5, Firefox 120).

### D-015 · Fonts bundled with the app
**Status:** Accepted · **Milestone:** M1 · **Area:** Tooling

**Decision:** Newsreader and Inter are installed as Fontsource variable-font packages and served with the app, instead of loaded from Google Fonts.
**Why:** No outside requests, it works offline and in the demo without a network, and the fonts load with the app's own assets, so there are fewer layout shifts.
**Alternatives:** The Google Fonts stylesheet (one line, but a third-party request on every load and a visible swap from the fallback font).
**Trade-off:** About 350 kB of font files in the build; only the Latin subsets download in practice.

### D-016 · Tests enforce the design-token rules
**Status:** Accepted · **Milestone:** M1 · **Area:** Tooling

**Decision:** Unit tests check that every colour token has a light and a dark value, that every `var(--x)` the app uses is defined, and that no component stylesheet contains a raw colour.
**Why:** The themes only stay complete if nobody hard-codes a colour. A failing test catches that at once, where a review would easily miss it.
**Alternatives:** A Stylelint rule (another tool and config to maintain); relying on review.
**Trade-off:** The checks read source files with simple patterns, so an unusual way of writing a colour could slip past.

### D-017 · Run state lives in a store outside React
**Status:** Accepted · **Milestone:** M2 · **Area:** State

**Decision:** A small run store (`src/state/runStore.ts`) owns the orchestrator subscription and a pure reducer (`reducer.ts`). The interface reads it with `useSyncExternalStore` and only ever calls the store's commands (start, approve, edit, answer, retry, cancel), never the orchestrator directly. Selectors (`selectors.ts`) decide what the facts mean on screen.
**Why:** The whole state model can be tested against the real mock on fake timers without rendering anything, and there is exactly one place to look when asked "where does state live?". Events arriving between renders are never lost, and StrictMode's double mount can't create two subscriptions.
**Alternatives:** `useReducer` plus `useEffect` in a component (state tied to one component's life, harder to test with the mock); a state library such as Zustand or Redux (a dependency for one reducer).
**Trade-off:** A little more code than `useReducer`: a hand-written subscribe/notify loop of about 20 lines.

### D-018 · The interface only sends what the state allows
**Status:** Accepted · **Milestone:** M2 · **Area:** State

**Decision:** Every user action is first applied to state as "pending" (approving, revising, answered, retrying) and only reaches the orchestrator if the reducer accepted it. If the orchestrator refuses, the pending state is undone. An approval names the revision on screen, so a stale draft can never be approved.
**Why:** The mock accepts `approve()` on the old draft while an edit is still being prepared; the interface must not. Pending states also stop double-clicks and let a card say what is happening ("Preparing revision…") before the stream confirms it.
**Alternatives:** Call the orchestrator directly and wait for its events (buttons stay live in the gap, and a quick second click could send the old draft).
**Trade-off:** The state carries a little local-only information alongside the stream's facts.

### D-019 · A gate stays open until the agent moves past it
**Status:** Accepted · **Milestone:** M2 · **Area:** State

**Decision:** A confirmation or question is open until that agent emits anything with a higher `seq`. While an edit is pending, the old revision stays on screen as "revising" until revision + 1 replaces it. Paused agents show as waiting even though the mock still reports `running`.
**Why:** The stream has no "gate closed" event, but the mock guarantees a parked agent emits nothing until the user acts, so any later event from it is proof it resumed. Comparing `seq` rather than arrival keeps late, out-of-order events from closing or reopening a gate.
**Alternatives:** Close the gate as soon as the user clicks (the card would vanish before the agent actually resumed); wait for the agent's next status line (`Sending…`) specifically (ties the UI to the mock's wording).
**Trade-off:** Relies on the "parked agents are silent" rule from the README; a real backend should send an explicit gate-closed event.

### D-020 · Building blocks and features in separate folders
**Status:** Accepted · **Milestone:** M3 · **Area:** Architecture

**Decision:** `src/components/` holds building blocks that know nothing about the run (Button, Badge, Card, StatusIcon, ThemeToggle, AppHeader). `src/features/` holds the screen parts that read run state (agents, needs-you, result, request). Each component has its own folder with a `tests/` subfolder. `App.tsx` stays at the top of `src/`, next to `main.tsx`, as the place the page is put together. A lint rule stops `components/` from importing `state/` or `features/`.
**Why:** The folder tree itself answers "what touches state?", and building blocks stay reusable and easy to test in isolation.
**Alternatives:** Everything in `components/` (simpler, but state access can creep into any file); grouping by file type (all tests in one folder).
**Trade-off:** Deeper paths and more folders for a small app.

### D-021 · Agents' own status lines, our words for the user's moments
**Status:** Accepted · **Milestone:** M3 · **Area:** UX

**Decision:** A row shows the agent's status line as the orchestrator sends it ("Searching Slack and Jira…"), except where the interface knows more than the stream: "Waiting for your approval", "Waiting for your answer", "Preparing revision 2…", "Approved. Carrying on…", "Starting attempt 2…".
**Why:** Status lines are agent content and would come from a real backend in its own words, so rewriting them would mean a brittle lookup table. The moments where the user is involved are ours, and they need consistent wording that matches the Needs you cards and changes the instant the user acts.
**Alternatives:** Rewrite every status line into house style (consistent tone, but tied to the mock's exact strings); show the stream's lines everywhere (the row would say "Paused — waiting for your approval" even after the user approved).
**Trade-off:** Two voices on screen: the agents' lines (with their em dashes) and the interface's.

### D-022 · Traces start closed and open only when asked
**Status:** Accepted · **Milestone:** M3 · **Area:** UX

**Decision:** Every agent's trace starts collapsed, including a failed agent's. It opens and closes only when the user presses the row's steps button, and stays open while new steps stream in.
**Why:** Nothing on the page moves on its own (the stability rule from D-008), so the user is never reading a row that jumps. The failure is already explained in the row's status line and in Needs you, so the trace is supporting detail, not the message.
**Alternatives:** Open a failed agent's trace automatically (shows the evidence at once, but shifts everything below it mid-read).
**Trade-off:** One extra click to see the steps behind a failure. A long trace opens on its latest steps only (D-035).

### D-023 · Handled items stay as receipts
**Status:** Accepted · **Milestone:** M4 · **Area:** UX

**Decision:** When the user approves, answers or retries, the card leaves Needs you once the agent moves on, and a one-line receipt stays in a "Handled" group at the bottom of the panel ("Approved: Northwind renewal… (revision 2)", "Answered: Week of 9 Mar"). Receipts stay for the rest of the run.
**Why:** The user can always see what they agreed to, which matters most for the irreversible email. The M0 motion plan had receipts fade after 1.5 seconds, which is easy to miss and leaves no record.
**Alternatives:** Receipts that fade after 1.5 s (as drawn in M0); no receipts, relying on the agent rows.
**Trade-off:** The panel grows by one short line per decision; fine for a run of a handful of decisions, would need collapsing for long runs.

### D-024 · New cards wait while the user is in the panel
**Status:** Accepted · **Milestone:** M4 · **Area:** UX

**Decision:** While the pointer or keyboard focus is inside Needs you, cards that arrive are held back behind a "2 new items · Show" button instead of being inserted above what the user is reading. They appear when the user presses it or moves out of the panel. Screen readers hear about each new card at once through a polite live region, and the heading count is always current.
**Why:** This is how D-008's stability rule ("nothing moves under the pointer or focus") is enforced. In the real run the failure card arrives first and the email approval lands above it 0.7 s later, exactly when the user may be reaching for Try again.
**Alternatives:** Insert in place with a layout animation (smooth, but still moves the target); append new cards at the bottom while interacting (breaks the consequence order).
**Trade-off:** For a moment the panel shows fewer cards than the heading counts; the marker explains the difference.

### D-025 · The edit sheet is a native modal dialog
**Status:** Accepted · **Milestone:** M4 · **Area:** Accessibility

**Decision:** Edit draft opens a `<dialog>` with `showModal()`. Focus moves into the message, Tab never reaches the page behind (it cycles through the sheet and the browser's own toolbar), Esc or Cancel closes it without changes, and the page behind is inert. After saving, focus moves to the approval card, since its Edit button is replaced by "Preparing revision…". Save is disabled until something changes.
**Why:** The browser provides focus trapping, Esc, inertness and the backdrop correctly, with no library and nothing hand-rolled to get wrong.
**Alternatives:** A custom modal with a focus-trap library; editing inline in the card (D-007 rejected it).
**Trade-off:** jsdom has no modal dialog, so unit tests use a small stand-in; the real focus behaviour is checked in a real browser by the e2e suite (D-032), which caught `showModal()` overriding React's `autoFocus`.

### D-026 · The Result takes the panel's place, and carries its own problem
**Status:** Accepted · **Milestone:** M5 · **Area:** UX

**Decision:** When a result arrives and nothing is left to decide, the right column crossfades from Needs you to the Result. A failure that only made the result partial does not keep Needs you open: it moves into a "Partial result" banner at the top of the Result, with its own "Try {agent} again" button. While the retry runs, the banner says so and the badge reads "Updating…"; when the new result lands, the badge reads "Updated after retry". A "What you decided" list sits under the result, carrying the receipts from D-023.
**Why:** It finishes D-002 (the panel becomes the Result). Keeping the problem next to the answer it affects is more honest than a result with a separate warning somewhere else, and the user can fix it without leaving the result.
**Alternatives:** Keep Needs you open until the failure is fixed (hides a usable result behind a problem the user may accept); show the result below the panel (two things competing for the same column).
**Trade-off:** The retry button exists in two places across the run (the failure card, then the banner), so they must behave the same; both call the same store action.

### D-027 · Cancelling says what it can't undo
**Status:** Accepted · **Milestone:** M5 · **Area:** UX

**Decision:** After Cancel, the panel says: "You cancelled this run. Nothing more will happen, but anything already done, like a sent email, stays done."
**Why:** Cancelling stops the agents, but it cannot unsend an email that was already approved. Saying so plainly is part of being trustworthy about irreversible actions (D-021 tone).
**Alternatives:** "Run cancelled." (shorter, but implies everything was undone).
**Trade-off:** A longer message at a moment when the user wants to move on.

### D-028 · Buttons wrap instead of overflowing
**Status:** Accepted · **Milestone:** M5 · **Area:** Visual

**Decision:** Button labels wrap onto a second, balanced line in narrow columns instead of staying on one line, and the horizontal padding is slightly smaller.
**Why:** At 400px, labels like "Try Drafting again" pushed past the card edge. Wrapping keeps every action fully visible and tappable without truncating its meaning.
**Alternatives:** Truncate with an ellipsis (hides the agent name, the part that says what the button does); shorter labels everywhere (loses clarity at wide sizes).
**Trade-off:** A two-line button now and then on small screens.

### D-029 · Contrast is checked by a test
**Status:** Accepted · **Milestone:** M5 · **Area:** Accessibility

**Decision:** A test computes the WCAG contrast ratio of every text colour on every background it is used on, in both themes, and fails below 4.5:1. All 15 pairs pass today; the lowest is subtle text on the sunken background in light mode, 4.61.
**Why:** A token change that quietly breaks contrast in one theme is easy to miss by eye, especially in the theme the designer isn't looking at.
**Alternatives:** Check once by hand with a contrast tool (correct today, unguarded tomorrow).
**Trade-off:** The list of pairs is maintained by hand, so a new pairing has to be added to it.

### D-030 · A panel swap puts lost focus on the new heading
**Status:** Accepted · **Milestone:** M5 · **Area:** Accessibility

**Decision:** When the right column swaps panels and focus has fallen to the page body (the button the user pressed went with the old panel), the new panel's heading takes focus, without scrolling. If focus is anywhere else (the request box, an agent row), it stays there. Needs you only does this mid-run, never on first load.
**Why:** Without it, a keyboard or screen reader user who answers the last question finds themselves back at the top of the page, with no idea a result arrived. The heading is the natural landing point and is announced.
**Alternatives:** Always focus the Result when it arrives (pulls the user away from wherever they are); a live-region announcement only (says it arrived, but Tab still starts from the top).
**Trade-off:** It relies on detecting lost focus (focus on body), which is a browser convention rather than an event; a small hook in `src/hooks/` with its own tests.

### D-031 · Focus stays in Needs you as cards are handled
**Status:** Accepted · **Milestone:** M5 · **Area:** Accessibility

**Decision:** The panel remembers which card holds keyboard focus. If the user's button is swapped for a pending one ("Approved. Drafting is carrying on…") or disabled, focus moves to the card itself. When the card leaves, focus moves to the card that takes its place, or the one above it if it was last, then the "new items" button, then the heading. Focus moves without scrolling. Clicking anywhere outside a card makes the panel forget, so it never pulls focus back from somewhere the user chose. Cards can take focus (tabIndex -1) but are not in the Tab order.
**Why:** Without it, approving or answering by keyboard drops focus to the top of the page every time, which is the moment the user most needs to carry on to the next decision. It completes D-030 for single cards.
**Alternatives:** Always focus the heading (predictable, but the user loses their place in a list of three); leave it to the browser (focus lost).
**Trade-off:** It runs a small check after every render of the panel and relies on detecting lost focus; covered by two app tests that walk the real flow.

### D-032 · A small end-to-end suite for what jsdom can't show
**Status:** Accepted · **Milestone:** M5 · **Area:** Tooling

**Decision:** Ten Playwright tests in `e2e/`, run with `npm run e2e` in Chromium, each against two builds: the production bundle as handed in, and the dev server. They cover only what the unit suite can't: a whole run by keyboard with focus kept in place (D-030, D-031), the native edit dialog (D-025), saving an edit forcing a fresh approval, the no-flash theme script, the 400px layout, the partial result updating after a retry, and an axe scan (WCAG 2.1 AA) of the empty, waiting and finished screens in both themes. Unit tests render everything in React's StrictMode, as development does.
**Why:** Every item on the checkpoint's "needs a click-through" list was a real-browser question, and jsdom had already misled once (focus left on a disabled button). Each test layer has a blind spot, and two bugs showed it. The e2e suite's first run found `showModal()` moving focus to the close button, overriding the Message box's `autoFocus`, which jsdom's stand-in dialog couldn't show. Then a click-through found Edit draft doing nothing in development only: StrictMode closed and reopened the dialog, and the browser's late `close` event shut the sheet. The production build doesn't double-mount, so the e2e suite (then production-only) passed, and the unit tests weren't in StrictMode and fired `close` instantly. Now the unit tests run in StrictMode with a `close` event that arrives late like a browser's, and the e2e suite runs against both builds; with that bug put back, both layers fail.
**Alternatives:** Re-run the unit flows in a browser (slow, and adds nothing); keep clicking through by hand (unrepeatable); e2e against production only (misses dev-only bugs, as it did).
**Trade-off:** A browser download and a second, slower command (about 8 s for both builds). Chromium only, and it still can't judge feel: flicker and the crossfade remain a human check.

### D-033 · Multi-turn refinement keeps the run it refines
**Status:** Accepted · **Milestone:** M5 · **Area:** UX

**Decision:** Once a run has output (a result, even a partial one) or was cancelled, the request heading offers **Refine request**. It reopens the request pre-filled; **Run again** starts a new run with the changed text, and the run before it is kept under **Earlier runs** in the Result, with its request and summary, so the two can be compared. **Keep this result** or Esc leaves everything as it was. **New request** still starts from nothing. Earlier runs live in the run state (`history`), carried over only by a refinement.
**Why:** The brief's stretch goal is "the user modifies the request after first output". The value is in comparing: refining without seeing what came before means remembering it.
**Alternatives:** Edit the request in place and replace the run (loses the comparison); a full history sidebar (more than one-request sessions need).
**Trade-off:** The mock runs the same script whatever the request says, so a refined run produces the same result; the interaction is real, the difference in output isn't. Only the request and summary are kept, not each run's agents or receipts.

### D-034 · Live conversation answers from the run's events only
**Status:** Accepted · **Milestone:** M5 · **Area:** UX

**Decision:** An **Ask the orchestrator** box under the agents takes typed messages and three starter suggestions, and replies after a short pause. The mock has no chat, so a stand-in (`src/state/orchestratorChat.ts`) writes the replies, using only what the events already say: how the run is going, what an agent is doing and its latest step, why it failed, what needs the user. It can retry a failed agent, through the same guarded action as the Try again button. It never approves, edits, answers a question or cancels: those stay on their own controls, and it says so if asked. The box is labelled "Answers come from this run's events".
**Why:** The brief's stretch goal is chatting with the orchestrator mid-run, but it also rules out writing orchestration logic. Answering from the run's state stays honest, and keeping irreversible actions off the chat keeps the trust model of D-018: nothing irreversible happens from a sentence.
**Alternatives:** Canned replies that pretend to change the plan (looks like a feature, isn't one); leaving it cut (D-004).
**Trade-off:** It understands keywords, not language: anything else gets a short list of what it can do. A real orchestrator would replace the one function; the interface wouldn't change.


### D-035 · Long runs: traces drawn a page at a time, cards skip other agents' events
**Status:** Accepted · **Milestone:** M6 · **Area:** Architecture

**Decision:** An open trace draws only its latest 50 steps, with "Latest 50 of 3,334" and a **Show 50 earlier steps** button that adds a page at a time and moves focus to the earliest step it revealed. New steps keep the latest in view. The three Needs you cards are memoised like the agent rows, so one agent's events don't re-render another agent's card.
**Why:** A stress test against the production build (a stand-in orchestrator sending up to 2,000 events a second, CPU slowed 4×) held 60 fps for any event rate and drew a 5,000-event burst in one frame, because React batches events that arrive together. What broke was length: opening a trace after 30,000 events put 20,000 elements on the page, took 2.5 s and dropped streaming to 11 fps. With the cap, the same trace opens in about 0.1 s with 200 elements and streams at 60 fps. The memo removes wasted renders the test counted: every research step re-rendered the scheduling question card.
**Alternatives:** Virtualize the whole trace (keeps one long scroll, but adds a library and fights the variable-height rows); collapse old steps into a summary line (hides the audit trail); leave it (fine for this mock's 40 events, not for real runs).
**Trade-off:** Reading far back takes several clicks; a full audit trail would belong in an export, not the row. The page shell, request form, conversation and panel still re-render on every event, because components read the whole state (D-017); measured, that costs nothing visible, so per-slice subscriptions stay on the list for later.
