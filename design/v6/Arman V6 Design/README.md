# Arman AI · V6 design handoff

**[Product vision](../../../GOAL.md#product-vision)** · [Architecture](../../../docs/INTELLIGENCE.md#shared-intelligence-architecture) · [automatic provider and model selection](../../../docs/INTELLIGENCE.md#automatic-provider-and-model-selection)

Show the exact Llama 3.3 70B trial separately from qualified automatic selection. Keep public web permission distinct. Make sources accessible without forcing a tap to get a spoken answer. Preserve responsive bilingual layouts and the approved V6 mascot. Identify manual Llama selection and automatic search as independent choices. Keep the source link inspectable without blocking spoken follow-ups.

Keep the approved composition fluid from small phones to tablets and landscape. Test long bilingual replies, the keyboard, large type, permission sheets and reduced motion without obscuring the mascot or controls.

**[Voice-first execution](../../../docs/NATURAL_CONVERSATION.md#voice-first-execution)** Adapt the approved native composition to insets, keyboard, safe areas and text scale. Maintain a single foreground mascot and allow short facts and full Hinglish answers to fit.

**[Reasoning, memory and dynamic tasks](../../../docs/REAL_EXECUTION.md#reasoning-memory-and-dynamic-tasks)** Verify the approved V6 layout with an unpunctuated multi-part request, a short Hinglish clarification and a corrected Hindi answer on small and large screens.

For [natural conversation and implied requests](../../../docs/NATURAL_CONVERSATION.md), present a direct answer, brief uncertainty or a focused clarification. Keep tool details available without forcing the user to type a command.

For [LLM-01 through LLM-05](../../../docs/NATURAL_CONVERSATION.md#proving-the-model-improves-understanding), allow natural replies and short clarifications to wrap with larger text and mixed scripts. Show the corrected entity and actual action state using the approved components.

Under [LLM-06 through LLM-10](../../../docs/NATURAL_CONVERSATION.md#shared-semantic-decisions-and-generated-replies), keep stable navigation labels while rendering generated dialogue as accessible, reflowable content. Never bake an assistant response into artwork.

For [MODEL-06 through MODEL-09](../../../docs/ADAPTIVE_MODELS.md#android-qualification-and-automatic-selection), distinguish the available model from the engine serving the current turn. Keep model status labels separate from the generated transcript.

For [MODEL-10 through MODEL-13](../../../docs/ADAPTIVE_MODELS.md#android-voice-qualification), keep localized interface labels distinct from generated conversation. Accommodate different voice lengths and mixed-script captions at large text sizes.

Use the existing V6 controls for [automatic free model selection](../../../docs/ADAPTIVE_MODELS.md). Show a short selection reason, optional download size and a clear way to keep the installed model.

Use [independent Android operation](../../../docs/INTELLIGENCE.md#independent-android-use) to review engine setup and connectivity states. Keep the ordinary voice path prominent and remote setup optional.

For [intelligence, natural voice and autonomous execution](../../../docs/INTELLIGENCE.md), preserve the approved layout as captions grow, tools report partial results and the user interrupts. Keep the next voice action reachable on compact screens.

Apply the approved result layouts to [open-web voice research](../../../docs/WEB_RESEARCH.md) across arbitrary topics and publishers. Keep the gallery as a visual reference.

Open **Arman V6 Gallery.html** in a browser. The gallery works offline. Select a family, search by screen ID, or choose a sequence under Journeys. Select a board to inspect it, then move with the arrow keys or return with Escape. The framing control switches between the device opening and the complete scrolling page. Use Save standalone SVG to embed both Jost weights in a single reference.

## What is included

| Range | Contents |
| --- | --- |
| A01–A19 | Cold start, ribbon, onboarding, account and permission choices |
| B01–B21 | Home, voice turns, navigation, quick settings, history, conversation, keyboard and camera |
| C01–C16 | Clarification, review, execution, partial results, routines and goals |
| D01–D13 | Contacts, call handoff, messaging, inbox and drafting |
| E01–E14 | Day view, conflicts, reminders, notes, checklists and desk |
| F01–F15 | Profile, preferences, accounts, accessibility, model routing, permissions and recovery |
| G01–G10 | Android launcher, floating assistant, overlays, widget, lock screen and notifications |
| H01–H06 | Time clarification, source checks, disagreement and stale answers |
| I01–I12 | Travel planning, offers, totals, approval, provider handoff, order status and cancellation |
| J01–J06 | Preference consent, correction, temporary conversations, transfer and task recovery |
| K01–K24 | Added spoken journeys, host overlays, payment, verified ticket, reminders and interruption |
| L01–L32 | Added access, empty, failed, pending, destructive, import and recovery states |
| M01–M24 | Foundations, control variants, component anatomy, touch targets and microcopy |
| N01–N37 | Twelve existing opening frames and 25 still samples from the supplied character takes |

The V6 inventory provided 132 screen definitions. A–J are designed from those definitions, taking the approved V6 artwork and spatial direction as the reference. K–M are proposed additions. The approval of V6 does not imply separate approval of every new layout. The sample travel provider, host screen, contacts, payments and message statuses describe intended behavior. System and provider visuals are illustrative. There is no live account, assistant, permission request, camera capture, payment or booking in this library.

## Handoff files

- Standard contains 249 editable SVG boards. Compact, Short, Tall, Tablet, Landscape and Large type each contain the 188 product screens, for 1,377 board files. They keep text, vector controls and embedded character references separate. Install the two supplied Jost files when editing in a tool that requires system fonts. Keep OFL.txt with the fonts. For the rupee symbol, use a fallback with Indian currency coverage.
- Icons contains individual vector symbols. Assets includes the supplied brand, font, ribbon and character material. Use the resolved Android or provider artwork for those platform-owned surfaces at release.
- Index.csv maps each board to its group, pose, spoken direction, journeys and full page height. The viewport map uses width, height and text multiplier. The system indicators and keyboard are layout references.
- boards.json records layout, title, supporting line, content rows, design action labels and take for each ID. The visual board determines which fields are shown. Some labels describe a voice event rather than a visible button. journeys.json gives the ordered design sequences. voice.json and design-intent.json describe the interaction. Motion references use the original M01–M26 IDs in motion.txt, independently of the M component board IDs.
- tokens.json is the original V6 token set. opening.csv gives times in milliseconds for the ribbon. No new animation is included.

## Geometry

| Layout | Window in dp | Text |
| --- | --- | --- |
| Standard | 412 × 892 | 100% |
| Compact | 320 × 568 | 100% |
| Short | 360 × 640 | 100% |
| Tall | 432 × 960 | 100% |
| Tablet | 600 × 960 | 100% |
| Landscape | 892 × 412 | 100% |
| Large type | 360 × 800 | 200% body and action text |

Use a single centered rail. Standard gutters are 24 dp, with 18 dp on the smallest fixture and a 480 dp content limit on wide displays. Keep system insets, keyboard and cutout deductions separate and apply each once. The SVG document includes scroll overflow. Its full height is not the physical device height. Keep essential voice and stop controls reachable while a long body scrolls. Sheets scroll internally if the action would pass the bottom inset. At large type, let labels and prices wrap, remove decorative wells where necessary and preserve reading order. Simulated Android chrome, dates, navigation and some compact controls use fixed sizes in these illustrations. Check real font metrics, keyboard behavior, accessibility focus order and platform insets in the later native pass.

Keep the ivory field #FAF5EC clear. There is one square character projection with its own satellites and shadow. Never use a full phone mockup or another character layer as wallpaper. Preserve the square and the eye asymmetry. At 412 × 892 the neutral body center is about (206, 437) and the neutral diameter of the voice button is 68 dp at (206, 801). The active pose can move within that square. At setup, reserve the action and title before calculating available figure height. At a decision, reduce the stage to leave room for one choice. For reduced motion, show one still in the same footprint. Keep the opening skippable. Resume active work directly.

Primary controls are deep coral with light type. Use bright coral for imagery and selection accents. Standard buttons are 54 dp tall. Minimum interactive area is 48 × 48 dp even when the visible icon is 19 dp. Preserve the person's text-size and motion preferences. Announce a confirmed state once. Do not rely on color alone.

## Voice behavior

1. Start at B01. After activation and microphone permission, move through B04 to B05. Never indicate listening before capture starts. Show a short caption and provide a transcript. Speech interruption ends playback before listening resumes. Pause stops capture.
2. Use available context to fill known details. Ask for one unresolved choice at a time. Accept natural corrections without requiring users to repeat the whole task. In K01–K04, interpret the request, confirm an ambiguous origin or time if necessary, compare fares and apply eligible discounts.
3. For routine, reversible work, show the result after the underlying action succeeds. For a message, confirm the recipient and content. Distinguish submission from delivery. Keep a draft after an interruption.
4. For travel, read the flight, terms and total. A changed quote invalidates the previous decision. K06 gives one short explanation and K05 keeps the assistant at the edge. The provider owns all payment entry and authentication. Leave the pay control visible and avoid speaking sensitive data. If overlay access is off, return through the system handoff.
5. I09 represents an uncertain order. Reconcile the existing reference before any retry. K07 is payment received with no ticket yet. Only K08 and I10 announce a booking after the airline confirms the ticket. Cancellation and refund also have distinct statuses.
6. Temporary conversation, local-only fallback and account access are separate. Show the exact scope before sharing or deleting. On a locked screen, suppress the personal details and require unlock.

The gallery is a design review surface. Voice lines, source results and transitions are written direction for the later Arman AI V1 and React Native work.

**[Voice coverage and delivery](../../../docs/ADAPTIVE_MODELS.md#voice-coverage-and-delivery)** Preserve the approved V6 layout at small widths and larger text scales. Keep voice status and recovery readable when a long result or permission panel appears.

**[Conversation accuracy](../../../docs/NATURAL_CONVERSATION.md#reply-accuracy-and-conversation-memory)** Exercise compact and large-text layouts with naturally phrased Hindi questions, Romanized corrections and revised place names. Keep recovery actions visible.

**[Hinglish, memory and first response](../../../docs/NATURAL_CONVERSATION.md#hinglish-memory-and-first-response)** Review localized content with narrow widths and large text. Keep the microphone, cancellation and recovery reachable during cold initialization and long answers.
