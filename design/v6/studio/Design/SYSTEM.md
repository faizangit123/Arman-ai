# Screen and component specification

**[Product vision](../../../../GOAL.md#product-vision)** · [Architecture](../../../../docs/INTELLIGENCE.md#shared-intelligence-architecture) · [automatic provider and model selection](../../../../docs/INTELLIGENCE.md#automatic-provider-and-model-selection)

Map real listening, processing, speaking, permission, partial success, offline and recovery states to accessible components. Keep source details available and technical configuration off the main path.

Use separate states for permission denial, local-only help, delayed online service, missing evidence and failed playback. Keep the answer visible and offer only the recovery relevant to the failed step.

Reserve one responsive mascot area and keep the central voice control accessible. Let generated captions wrap without hiding a critical control, payment boundary or pending correction.

**[Voice-first execution](../../../../docs/NATURAL_CONVERSATION.md#voice-first-execution)** Bind microphone, companion, caption and task receipt to one active turn. Preserve responsive layout across scripts, large text, app transitions and floating return.

**[Reasoning, memory and dynamic tasks](../../../../docs/REAL_EXECUTION.md#reasoning-memory-and-dynamic-tasks)** Support variable task counts with individually addressable status and recovery controls. A local clarification cannot hide a verified result from an unrelated branch.

For [natural conversation and implied requests](../../../../docs/NATURAL_CONVERSATION.md), reuse the same voice controls for a clarification, a correction and a completed answer. Distinguish an inferred check from a confirmed external effect.

For [LLM-01 through LLM-05](../../../../docs/NATURAL_CONVERSATION.md#proving-the-model-improves-understanding), drive transcript, active selection and feedback from the same task revision. Support mixed-script clarifications and distinguish model suggestions, pending approval and confirmed outcomes.

For [LLM-06 through LLM-10](../../../../docs/NATURAL_CONVERSATION.md#shared-semantic-decisions-and-generated-replies), distinguish interface labels and platform consent notices from generated conversation. Bind the latter to the current task revision, evidence status and shared speech stream.

For [MODEL-06 through MODEL-09](../../../../docs/ADAPTIVE_MODELS.md#android-qualification-and-automatic-selection), maintain separate states for installed, qualifying, eligible and active engines. Use real observations for assistant responses and keep static system controls accessible.

For [MODEL-10 through MODEL-13](../../../../docs/ADAPTIVE_MODELS.md#android-voice-qualification), separate voice eligibility, active listening, reply validation, audible speech and fallback states. Maintain accessibility and stop controls throughout.

For [automatic free model selection](../../../../docs/ADAPTIVE_MODELS.md), distinguish selecting, downloading, verifying, active and recovered states. Identify the engine actually serving the turn. Keep optional settings separate from ordinary voice use.

For [independent Android operation](../../../../docs/INTELLIGENCE.md#independent-android-use), distinguish unavailable internet, missing speech resources and optional engine setup. Keep unrelated phone controls enabled in each state.

For [intelligence, natural voice and autonomous execution](../../../../docs/INTELLIGENCE.md), represent clarification, partial progress and confirmed effects using approved V6 components. Keep voice controls accessible while work continues.

For [open-web voice research](../../../../docs/WEB_RESEARCH.md), keep links, checked times and uncertainty legible as content reflows. Give the spoken answer priority.

## Reading the reference

Open the local HTML with JavaScript enabled. Tap the opening to skip. First launch runs A02 → A03 → A05 → A10 → A11 → A18 → Home in the viewer. Tap the menu for Design index, Expressions, Plan a trip, Tasks and activity, My desk or Settings. The index allows direct inspection of every screen, including alternatives that do not belong in the default path. Use URL fragments such as #A03, #B01, #B20, #I06, #X13, #M14 or #index when reviewing locally. The prototype resets on reload. A device permission grant, a provider receipt and a purchase cannot originate here.

## Geometry and visual hierarchy

- Measure the real app window in dp. Deduct system bars, cutouts and IME once. Anchor the Home layout against full-window measurements in Viewer/homeMeasures.ts and Reference/B01_LAYOUT.json. Keep one vertical rail in both orientations. Never switch to a mascot column plus a separate text column.
- The B01-A board measures approximately 209.89 × 234.45 dp for the body, centered at 205.85 × 436.72 dp on 412 × 892. Voice disc center is 206 × 801.12 dp, diameter approximately 68.4 dp. The shadow is separate. The transparent or ivory art canvas is larger than the visible body. Scale uniformly and preserve the slight lower right eye. The y origin in the square projection is 0.516 of its side.
- Match body, eyes, satellites and shadow as a unit. The B01 active stage uses the same geometry while plain Listening is visible. The stage can compact when there is a decision card or the font size requires scrolling. Keep controls reachable while text scrolls. The header uses one ribbon wordmark. In conversation an accessible End action replaces the leading menu. The middle button pauses, resumes or interrupts according to actual audio state.
- A03, A05 and A10 come from the latest separate 1152 × 2048 boards. At 360 × 640 dp the side margin is 24 dp. A03 has an approximately 163 × 181 dp visible body centered near (180,311). Button bounds are approximately (24,555) to (336,604). The title and subtitle centers sit at y=486 and y=520. A05 has its title around y=384, question near y=458, pill from y=479 to 524, Continue from y=536 to 581 and helper at y=600. A10 uses a centered title near y=209, account card from y=286 to 474, action from y=490 to 536 and secondary action near y=562. Expand touch hit boxes to 48 dp. On taller phones keep the button group low and distribute surplus space above the content. Keyboard and accessibility take precedence over empty space.
- See tokens.json for palette, type ramps, radii, shadows and component sizing. The warm #FAF5EC ground matches the baked edges. The older #FAF7F0 proposal remains in the historical layout measurements. Match views over the actual baked background. Gaps, typography and controls use native dp and sp. Use the bundled Jost Regular and Bold files under OFL. Use the bold file for headings and strong actions. Check Android font metrics before sign-off. Use a font with the required currency and script coverage.
- Brand orange on ivory or white may have insufficient text contrast. Reserve it for shape, imagery and selected states. Use measured high-contrast text and a deeper coral filled button where required. Evaluate the bright onboarding actions against the reference and record any accessibility adjustment. Use approved provider marks at release. Small marks in the viewer are schematic.

## V6 layout rules

Read Viewer/viewport.js and then Viewer/finish.css for final geometry. The desktop viewer uses a single centered portrait window. The phone layout fills the viewport. Deduct cutout, navigation and keyboard insets only once. Welcome reserves measured text height, the action and its bottom margin before sizing the mascot. Name and account screens keep the spare space above the content. On compact or larger-text displays switch Welcome to a scrollable stack. All controls remain in reading order.

Expressions share one square canvas across all twenty cues. Keep the stage centered even when the label wraps. Preserve the running character when the caption slides in. The review controls, numbering and sample scenarios are for design inspection only. On fare lists keep the price on its own trailing edge. On the permissions, desk and settings lists match the 34 dp tinted icon wells, 19 dp strokes and the 60 dp minimum row in finish.css. The account card uses a more compact 48 dp minimum.

## Component families

| Family | Construction and behavior |
| --- | --- |
| Welcome, name, connect, intro, mic, finish | Bottom-biased stack with generous clear upper region. Leading Back after Welcome. 24 dp outer space, 52–56 dp primary and 48 dp secondary. Keep fields above the keyboard. Display observed grant status separately from actions. |
| Home, voice, focus | White three-control dock, status beneath the projected shadow, one line for a recent phrase and full transcript behind a named button. Full-height direct state links isolate individual cues. The normal Home voice button runs a connected scripted exchange. |
| Drawer, sheet | Leading panel about 84% width, 344 dp cap in review, 26 dp outside rounding. Keep all destinations through native search and grouping. Sheet uses 14 dp gutter, 20 dp inner padding and 25 dp radius. Trap modal focus and return it to the opener. |
| Lists, pickers, agenda | Title at leading edge, optional search and date strip. Rows have a full-width hit area, leading identity, title, one supporting line and clear trailing action. Expand long text vertically. Preserve list position on detail return. |
| Chat, compose, camera, photo | Trailing user text uses peach, leading assistant text uses paper. Set a 91% maximum bubble width. Allow selection. Place the composer above the IME and preserve focus. Fit images without cropping faces. Retake or clear before submission. |
| Tasks, progress, forms | One semantic group per card. Place destination, current step, editable values, limitations and primary decision in reading order. Preserve a failed step inline. Use progress determinate only where verified. |
| Journey | Compact 3D stage above one scrollable decision. Local time and currency visible. White voice, type and stop controls stay above the bottom inset. The sample command sheet represents recognition events. |
| Launcher, floating, overlay, widget, notice | App-owned content only. Keep a 48 dp minimum target around a small mascot. Drag after 6 dp slop and respect left/right cutouts. Snap to a safe edge. Keep the reply card clear of the keyboard. The sample layout does not open Gmail or request overlay access. |

## Data contract

Each record in screens.json carries its own fragment, component family, strings, ordered child components, action targets, animation, real Android entry, related references and acceptance check. Paths in references are relative to Design. Text in braces is runtime data. The viewer defines example values in Viewer/system.js. For production use typed state and localized strings. The editable source screens.txt uses ID, family, title, description, rows, primary, secondary and take separated by vertical bars. Rows split on semicolons. A tilde introduces a secondary line or binding, a greater-than sign selects the destination. The first character can select field (!), toggle (+), group (#), query (?) or money (=). The compiler turns those into explicit JSON types. Uppercase IDs are screens. Other destination names refer to navAction in the viewer. Use the equivalent Android handler after checking capabilities.

## Required variants for every relevant screen

| Situation | Visual treatment | Safe next action |
| --- | --- | --- |
| Loading | Keep the title and a stable content footprint. Mark busy once. | Allow Back or Stop until committed. |
| No data | Plain explanation with a relevant action. Hide empty groups. | Start a new item or clear the filter. |
| Restricted, unsupported or denied | State the blocked capability in context. Show permission rationale once. | Offer Settings when necessary and a working alternative. |
| Bad input | Associate an error with its field. Keep all entered data. | Focus the invalid field. Revalidate before continuing. |
| Stale | Show last verified time and what changed. | Refresh. Require another decision. |
| Partial or uncertain | Retain successful steps and distinguish unsubmitted from unknown. | Retry only verified failed steps. Check status before retrying uncertain work. |
| Offline or quota exhausted | Mark saved information as older and identify available local tools. | Offer explicit retry with no automatic paid fallback. |
| Canceled or revoked | Remove any pending authorization. Preserve the appropriate reversible draft. | Confirm the resulting state. Avoid implying undo after submission. |
| Success | Show a verified source, precise status and durable receipt when available. | Inspect, continue or return. |

## Voice continuity

For the meeting journey interrupt a spoken answer with “Where is it?” and request an alert 15 minutes before the same occurrence. Recheck the event after permission. For the travel example preserve a single adult, Delhi to Dubai, evening preference and the selected offer ID. Friday 18 December 2026 can change to Saturday 19 December. A new search clears the prior quote. The sample second offer includes ₹18,800 fare and taxes plus ₹400 booking fee. FLY1200 removes ₹1,200, leaving ₹18,000. A subsequent ₹500 change makes ₹18,500 and needs a new decision. I08 is a handoff. I09 is unknown, I10 shows a fictional issued receipt and I12 keeps refund eligibility distinct from refund confirmation. Real supplier identity and results remain dependencies.

Clarify ambiguous people and times. Keep temporary conversation text out of durable history, logs and fact stores. A provider request must show the minimum data and obtain required consent. An OS or provider panel must be invoked through its actual interface. Do not draw credential, biometric or payment forms.

**[Voice coverage and delivery](../../../../docs/ADAPTIVE_MODELS.md#voice-coverage-and-delivery)** Define shared accessible states for a missing detail, pending review, verified result, muted output and failed voice delivery. Preserve consistent behavior across the app and overlay.

**[Conversation accuracy](../../../../docs/NATURAL_CONVERSATION.md#reply-accuracy-and-conversation-memory)** Keep listening, clarification, pause, pending action, confirmed result and unavailable speech distinguishable through labels and accessible state, including on narrow screens.

**[Hinglish, memory and first response](../../../../docs/NATURAL_CONVERSATION.md#hinglish-memory-and-first-response)** Distinguish engine preparation, a missing value, clarification, resumption and unavailable speech in the accessible state model. Expose a single current task.
