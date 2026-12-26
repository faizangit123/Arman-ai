# Arman AI · V6 Voice

**[Product vision](../../../GOAL.md#product-vision)** · [Architecture](../../../docs/INTELLIGENCE.md#shared-intelligence-architecture) · [automatic provider and model selection](../../../docs/INTELLIGENCE.md#automatic-provider-and-model-selection)

Review four connected Hinglish turns on real audio. Start captions with speech, stop both on interruption and never replay the answer after generation. Keep typing secondary and accessible.

Separate failure to understand, failure to generate and failure to play sound. Verify that only an actual audio problem offers voice recovery and that readable captions remain available.

Conversation should continue without typing. Start approved speech and captions together, track the spoken range, interrupt without overlapping voices and resume the updated thought only once.

**[Voice-first execution](../../../docs/NATURAL_CONVERSATION.md#voice-first-execution)** Begin speech with approved text and advance captions using actual playback. Check natural phrasing, genuine interruptions and follow-up continuity with the same voice across surfaces.

**[Reasoning, memory and dynamic tasks](../../../docs/REAL_EXECUTION.md#reasoning-memory-and-dynamic-tasks)** Listen for the right speaker, revised topic and preserved date after the user switches languages. Check pronunciation, brevity and natural code switching independently of text validation.

Verify [natural conversation and implied requests](../../../docs/NATURAL_CONVERSATION.md) with hesitation, mid-sentence language changes, natural pauses and interruption. Never commit an external action from partial recognition.

For [LLM-01 through LLM-05](../../../docs/NATURAL_CONVERSATION.md#proving-the-model-improves-understanding), test spontaneous English, Hindi and Hinglish speech. Interrupt with a correction and verify the next audible sentence and synchronized captions refer to the revised result.

For [LLM-06 through LLM-10](../../../docs/NATURAL_CONVERSATION.md#shared-semantic-decisions-and-generated-replies), bind captions and speech to the same verified stream. Stop obsolete chunks immediately and verify the final text does not trigger a second reading.

Under [MODEL-06 through MODEL-09](../../../docs/ADAPTIVE_MODELS.md#android-qualification-and-automatic-selection), listen for a generated response after reminders, navigation and message drafts. Ensure a rejected draft stays silent while a corrected response is generated without replaying the task.

Apply [MODEL-10 through MODEL-13](../../../docs/ADAPTIVE_MODELS.md#android-voice-qualification) to the first audible phrase, language changes, correction and final playback. Verify one generated stream drives speech and captions without a second reading.

Measure [automatic free model selection](../../../docs/ADAPTIVE_MODELS.md) with speech running. Keep recognition, caption timing, language and playback cancellation consistent when moving between local models.

Apply [independent Android operation](../../../docs/INTELLIGENCE.md#independent-android-use) to recognition and playback. Keep speech packs and recovery accessible from the handset. Indicate missing local speech support without directing users to a PC.

Apply [intelligence, natural voice and autonomous execution](../../../docs/INTELLIGENCE.md) to recognition, speech, captions and interruption. Drive speaking cues from actual playback and let the user correct one detail without repeating the full goal.

For [open-web voice research](../../../docs/WEB_RESEARCH.md), start the supported answer automatically and distinguish listening, retrieval and interrupted playback.

Open **Arman V6 Voice.html** in a recent browser with JavaScript enabled. This local design library replaces the interface shown in the previous gallery. Choose a voice scenario and use Preview voice turn to step through the request, working state and proposed response. Use arrow keys to move through a family. Escape returns to its overview. No live speech, app access or account connection is used.

## What to build from

| Location | Use |
| --- | --- |
| Standard | 412 × 892 reference layouts. Each SVG has selectable text, vector controls and embedded image references. |
| Compact, Short, Tall, Tablet, Landscape, Large type | The same product screens reflowed to 320 × 568, 360 × 640, 432 × 960, 600 × 960, 892 × 412 and 360 × 800 with enlarged text. |
| Turns | 412 × 892 examples for the listening and processing phases of O–Y. The final state is in Standard. |
| Components and Icons | Individually exported transparent SVGs. Read dimensions from component-sizes.json or the viewBox. Preserve hit regions when reusing small symbols. |
| Assets | Jost font files and license, brand lockups and Android resources, original character rig and Blender scene, expression masters, pose references and timing tracks. The supplied opening is represented by stage samples and timing rather than a newly produced movie. |
| Index.csv | One row per board, with original screen ID, surface type, utterance, speech direction, state, scope, Git reference for new scenarios and page heights. |
| scenarios.json | Request, response, detail values, presentation, dependency and reference by ID. Use these as design fixtures. |
| journeys.json | Ordered journeys for core and advanced tasks. Repeated listening is handled by the session. |
| boards.json | Layout, title, prompt, rows, available action labels and character take. Visible behavior is defined by the SVG and interaction notes. |
| tokens.json, voice-dock.json | Original V6 foundation values and the revised dock. Where values differ, use voice-dock.json for voice controls. |
| opening.csv and motion.txt | Existing opening timeline and motion registry. M motion numbers are independent of M component board IDs. |

Install the supplied Jost Regular and Bold files for vector editors. Keep Indian currency and multilingual system fallbacks. The gallery's individual SVG downloads embed fonts. Keep native text live, create real controls and put the character on its own stage. A composited board is a reference for inspection. Never set a composite screen as a background.

## Voice as the interface

Home opens quietly after setup. B13 shows the activated foreground session. Request microphone permission and the relevant speech consent first. Start the listening indicator only after audio capture starts. The camera and keyboard stay optional. Type entry exists only in the explicit keyboard state. The previous bottom text field and Home, Chat, Activity and Tools bar are retired. The header and drawer carry secondary navigation. Keep a single visible session owner when switching between full screen and overlay.

1. Hear the whole request, including short silences. Resolve pronouns against the selected event, thread, task or document. Recheck the underlying item if it changed.
2. Resolve available sources and continue allowed operations automatically. Ask one short question if a missing detail affects the outcome. Accept a natural spoken correction or cancellation. Return to listening only while the foreground voice session remains active.
3. Keep ordinary reads, reversible personal actions with standing permission and background progress quiet until there is something useful to say. For long work, announce the current activity once. Use live progress only when measured. One failed source can leave other results usable.
4. Ask before sensitive disclosure, destructive changes, sending, fresh commitments or any operation requiring approval in the underlying skill. Bind approval to the exact recipient, scope, contents, account and price. A change invalidates the decision. Accept voice where supported and provide accessible alternatives. Follow platform authentication requirements.
5. The action receipt determines what Arman says. Distinguish a draft, a handoff, provider acceptance, recipient delivery and an unknown outcome. Read-only retries can reuse recorded steps. Check the original order or Sent folder before considering a repeat submission. A screen labelled After approval illustrates the result once the required decision and tool verification have happened. For these actions the voice preview stops at Review. Select After approval to inspect the verified outcome design. No tool is invoked.
6. The assistant collapses at a provider payment screen. Keep it away from form fields and the pay action. Pause capture during authentication. Only a provider ticket confirmation supports a booking announcement. A link handoff confirms only that the destination opened.

## Screen map

| Family | Purpose |
| --- | --- |
| A–B | Setup, cold opening, character, live voice, history, conversation, camera and optional keyboard |
| C–F | Tasks, communications, agenda, desk, settings and permissions |
| G–J | Android surfaces, web sources, travel and memory |
| K–L | Spoken actions, payment boundaries, failures and recovery |
| M–N | Component studies, ribbon sequence and character poses |
| O | Day overview, live calendar follow-ups and preparation |
| P | Notes, reminders and checklists |
| Q | Inbox, contacts, notification replies, scheduled mail and uncertain submission |
| R | Android intents, research, local sharing, Excel export and combined work |
| S | Documents, presentations, notebook and desktop files |
| T | Thirty spreadsheet tool actions plus import and invalid range examples |
| U | Connected calendars, tasks, Docs and spreadsheet workflows |
| V | Desktop status, USB pairing and phone handoffs |
| W | Persistent goals, dependencies, partial results, scheduling and restart |
| X | Speech recovery, private service, model selection and temporary sessions |
| Y | Floating voice controls, handoffs, collapse and exit |
| Z | Individual component inspection boards |

## Native layout

Use the measured full window in dp. The reference text and spacing use Jost. The canvas may extend past one viewport to show all the content in a static file. Keep the status area and bottom interaction area fixed on the device. Scroll the middle region, preserving focused controls when the keyboard appears. On compact heights, shrink the single square character stage before removing information. Respect cutouts, keyboard and system bars exactly once. Secondary controls target 48 dp or more. Provide semantic names for changing voice controls and announce state changes once. Keep reduced motion and secure lock-screen redaction.

For the compact dock, anchor each side button at the center plus or minus the smaller of 118 dp and 32.4% of the content width. Draw a 50 dp paper button carrying a 22 dp symbol. The core voice control is 68 dp on Home and 64 dp on result pages. The outer ring adds 7 dp per side. Match visual states using dock-ready, dock-listening, dock-processing and dock-resume. On the 412 × 892 Home board the center is near y 801. Result pages place the control 82 dp above the bottom edge. B13 uses 84 dp. Preserve the body, eye asymmetry, shadow and three satellites as one projection. Render the native stage or the still fallback once. Keep the approved V6 ivory background clear.

## Scope and source

The visual direction is the owner's approved ivory and coral V6. The GitHub project's former visual themes are historical. This library uses its functional scope. Reference paths are relative to the private repository faizangit123/Arman-ai on main. Relevant sources include README.md, HANDOFF.md, docs/capability-audit.md, docs/design/arman-mobile/implementation.md, mobile/personal/goalPlan.ts, actionProgram.ts, goalRunner.ts, deviceIntent.ts, communication.ts and backend/skills. A path identifies related behavior, not verification of the illustrated result.

Android, full-edition, provider and desktop capabilities have different prerequisites. Windows tools appear here as phone-side designs for a connected assistant. No new bridge or live service is included. Provider mockups, example personal data, timings, proposed Arman AI V1 routing and travel automation are design fixtures. The original full-edition notification listener, direct SMS and overlay require the appropriate edition and permissions. Verify device and account support before exposing those capabilities. The gallery's large-text boards enlarge the main content, with selected charts, controls and system chrome kept schematic. Native text metrics and speech behavior still need implementation validation.

**[Voice coverage and delivery](../../../docs/ADAPTIVE_MODELS.md#voice-coverage-and-delivery)** Drive speech and captions from validated content. Demonstrate a spoken clarification, a correction and a long document answer, including interrupted and unavailable speech.

**[Conversation accuracy](../../../docs/NATURAL_CONVERSATION.md#reply-accuracy-and-conversation-memory)** Check whether a spoken question elicits the right missing detail. Review language, tone, direction and short follow-ups as well as caption alignment.

**[Hinglish, memory and first response](../../../docs/NATURAL_CONVERSATION.md#hinglish-memory-and-first-response)** Evaluate realistic multilingual clarification and follow-up lengths. Keep the current speaker, listener and missing field clear in audio and captions.
