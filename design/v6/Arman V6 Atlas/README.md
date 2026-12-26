# Arman AI V6 · React Native design handoff

**[Product vision](../../../GOAL.md#product-vision)** · [Architecture](../../../docs/INTELLIGENCE.md#shared-intelligence-architecture) · [automatic provider and model selection](../../../docs/INTELLIGENCE.md#automatic-provider-and-model-selection)

Review first launch, conversation, correction, task progress and recovery as one path through the approved boards. No provider setup page belongs on the everyday route.

Review the path from first Talk through consent, useful advice, task approval and one confirmed result. Add permission denial, local recovery and voice interruption to the same review.

Map everyday speech to the actual states of each board. Capture interruptions, partial results, ambiguity, recovery and external handoffs as well as successful answers.

**[Voice-first execution](../../../docs/NATURAL_CONVERSATION.md#voice-first-execution)** Use the Atlas states to review real reminder correction, source selection, floating handoff and return. Preserve task identity as the companion changes size.

**[Reasoning, memory and dynamic tasks](../../../docs/REAL_EXECUTION.md#reasoning-memory-and-dynamic-tasks)** Map one utterance to multiple independently tracked results. Show which task needs a detail and which has a verified answer. Preserve the original task identity when the user replaces a target.

Map [natural conversation and implied requests](../../../docs/NATURAL_CONVERSATION.md) to the existing conversation and clarification variants. Keep known details when asking for a missing location, time or target.

Map [LLM-01 through LLM-05](../../../docs/NATURAL_CONVERSATION.md#proving-the-model-improves-understanding) to the existing views for ambiguous references, corrected selections and verified results. Confirm that a changed target replaces stale content at every supported width.

For [LLM-06 through LLM-10](../../../docs/NATURAL_CONVERSATION.md#shared-semantic-decisions-and-generated-replies), verify every mapped surface can display generated answers of varying length and language. Keep board transcripts out of production routing and assistant replies.

For [MODEL-06 through MODEL-09](../../../docs/ADAPTIVE_MODELS.md#android-qualification-and-automatic-selection), map current engine, measurement progress and fallback reason to existing settings views. Validate long model names and mixed-language responses without clipping.

For [MODEL-10 through MODEL-13](../../../docs/ADAPTIVE_MODELS.md#android-voice-qualification), distinguish text readiness, pending voice checks and actual voice use in AI Engine. Show the active speech state using existing responsive settings layouts.

Map [automatic free model selection](../../../docs/ADAPTIVE_MODELS.md) to the approved engine settings, storage, progress, confirmation and recovery surfaces. Preserve access to the first local conversation.

Review the onboarding, conversation and task variants for [independent Android operation](../../../docs/INTELLIGENCE.md#independent-android-use). A missing desktop connection should never block the first local request.

Use [intelligence, natural voice and autonomous execution](../../../docs/INTELLIGENCE.md) to trace a spoken request across the existing screen variants. Show a correction or a missing permission without losing the task context.

During [open-web voice research](../../../docs/WEB_RESEARCH.md), apply these layouts to arbitrary source titles and comparison lengths. The offline Atlas illustrates geometry only.

Open **Arman V6 Atlas.html** in a modern browser. This private, offline review file includes 741 boards. The 598 product screens use seven size presets. The remaining boards cover components, brand and character studies. The new Android flow families add 206 product states to the previous 392. The owner's approved V6 look remains the reference. The new screens and interactions are proposed extensions.

## How to inspect it

- Start at B01 for the quiet home, B13 for a live voice session or NAV01 for the complete menu. Choose **Show targets** to highlight interactive areas. Select a control on the artboard or open **Linked actions**. Arrow keys move through the current group. Escape returns to the gallery.
- **Voice examples** shows example requests. Choose one to preview listening, working and response. **Preview voice turn** replays that progression. Each step can also be inspected separately. An approval, permission, clarification or handoff is a stopping point. On a board with an After approval state, select that step to inspect the illustrative verified result.
- **Journeys** provides ordered examples. **Full pages** shows vertical content beyond the device window. The action map includes reference links between states as well as primary interface actions. These are design paths, not executable commands. Review actions in the side panel are separate from the intended in-app controls.
- The demo uses fixed examples, mock provider records and local interactions. The mic never captures speech here. Placeholder fields, switch selections, data, timestamps and sample confirmations are illustrative and reset on navigation. Some existing V6 boards remain inspection views. Do not interpret an illustration as a live check or an order.

## Where the designs came from

The main [Android source](https://github.com/faizangit123/Arman-ai/tree/d671a73b469499a0d271795f20232abb3d451243/mobile/personal) determines the source references. The [handoff branch](https://github.com/faizangit123/Arman-ai/tree/4c3652382259407b4125cd963545436eb9ed58bb/docs/mobile-v2) supplied additional requirements for navigation, recovery, payments, privacy and voice. The approved V6 artwork determines visual direction. Use the new voice dock in place of the legacy text entry bar and tab strip.

The inventory records all 25 declared Android menu destinations, including the conditional WhatsApp entry. It covers App.tsx and 26 imported TSX modules in this review. Source labels.csv contains 298 literal labels or prefixes associated with their modules. It is an aid for cross-checking migration. Dynamic strings, runtime combinations, OS-owned dialogs and vendor screens cannot be exhaustively established from those labels. Scope references show a related implementation or design proposal. They do not establish production availability or exact device parity. Desktop examples are phone-side proposals for connected tools.

## Start with these files

| File | Purpose |
| --- | --- |
| Android menu.csv | Menu destination, corresponding source line and target board |
| React Native surfaces.csv | Source component to family mapping and pinned GitHub links |
| Source labels.csv | Static control text from the reviewed TSX modules |
| Index.csv | ID, content, voice, scope, pose, source and seven page heights |
| native-design.json | Layout units, theme, component sizes, routes, target rectangles, source modules and voice labels |
| Action index.csv and routes.json | Named preview paths. Use Interaction rules.csv for real event conditions |
| targets-412.json | Rectangles for the 206 new designs in full-page 412 dp coordinates, ordered left, top, width, height |
| Interaction rules.csv and interaction-rules.json | State, event, prerequisite, intended response, reference screen and boundary |
| scenarios.json and journeys.json | Sample utterances, response templates, content and review sequences |
| Components and Icons | 100 separate component examples and 92 vector symbols, including selected, waiting and recovery variants |
| Assets and Asset inventory.csv | Original artwork, font license, adaptive Android resources, layer coordinates, motion assets and checksums |
| Standard, Compact, Short, Tall, Tablet, Landscape, Large type | Full-length editable reference artboards. The board height includes scrollable content |
| Turns | Separate standard-size listening, working and review references |
| voice-dock.json and tokens.json | Revised control geometry and the base system |
| opening.csv and motion.txt | Timing reference. Motion IDs and screen IDs are separate namespaces |

## Implementation priorities

1. Recreate native text, controls and lists with the supplied Jost fonts. Use system fallbacks for currency and multilingual text. Component SVGs are visual references. Keep actual controls accessible and stateful. Install the font files when using an editor that needs local fonts.
2. Use a single square character stage. Assets contains Arman.blend, three progressively lighter GLBs, individual body, eye, sphere and shadow layers and their coordinate manifest. The older layer breakdown is a reference for placement. Keep the V6 character and lighting as a unit. The original WebP masters are available in Motion. Use one rendering path per state. Never place a composite board, a second mascot or an extra shadow behind the active stage. The stored opening master is the existing artwork. No new video was produced.
3. Header, body and voice dock use one centered rail. Keep the body scrollable between the safe areas. Use 24 dp gutters, 18 dp on the smallest fixture and a 480 dp content limit. Position camera and keyboard at the sides. The center waveform becomes Pause, Stop or Resume by state. The current designs use 58 dp on compact action pages, 64 dp on result pages and 68 dp at standard Home. Interaction targets should be at least 48 dp. Center coordinates in targets-412.json describe the full board. For a fixed footer, anchor to the bottom inset instead of scrolling to the recorded document y value. The large-type fixture enlarges body and key controls. System chrome and some data graphics remain schematic.
4. During typing keep the focused field above the keyboard. Back dismisses the keyboard first. Preserve the pending goal when switching modes. Keep one active microphone owner. Stop capture on permission loss, backgrounding or merchant authentication. Respect reduced motion. The user's follow-up preference and the recognition controller's actual timeout are distinct. Validate the live controller before exposing duration choices.
5. Let Arman do available work in order. Keep independent reads running. Reuse confirmed results and ask one short question for a missing detail. Never let a stale correction, a combined fragment, silence or background conversation authorize an action. Preserve the approval scope. Record an attempt before dispatch. Recover unknown outcomes by reading the original provider status. A draft, a handoff, a submitted action and a verified result have different speech.
6. Keep secrets in secure native entry. The private service may receive the current message and up to three recent exchanges from that online session under the reviewed source. Keep temporary chat history separate from action records. Check user, device, provider, grant and edition before each protected operation.
7. Read availability from the actual build. Full Android has additional overlay, notification and direct-SMS paths. The Share edition uses supported system handoffs. Real web research, vendor inventory, phone-to-desktop commands and paid purchases need their own supported integrations. No automatic paid service fallback is implied.

## Suggested inspection paths

| Task | Screens |
| --- | --- |
| Select a tool from a spoken request | B01 → B05 → NAV01 → NAV02 → CON01 |
| Recover microphone access | VOC08 → VOC09 → VOC15 → VOC13 → VOC14 → VOC12 |
| Recheck a moved appointment | DAY04 → DAY06 → DAY07, or DAY08 after declining |
| Work after partial failure | WRK02 → WRK04 → WRK06 → WRK15 |
| Note into checklist | LST09 → LST19 → LST22 |
| Avoid a duplicate email | MSG06 → MSG08 → MSG15 → Q10 |
| Recover a purchase | BUY04 → BUY05 → BUY06 → BUY11 → BUY12 → BUY14 → BUY15 |
| Distinguish a cancellation and refund | BUY21 → BUY22 → BUY25 |
| End an overlay safely | OVR02 → OVR03 → OVR06 → OVR05 → OVR07 |

The gallery was checked in a local browser with 51 assertions covering representative control paths and viewport changes. The archive check verifies referenced files, SVG parsing and archive integrity. Native accessibility, rendering, audio, real speech interruption, permissions, provider results and persistent state require separate validation in the running app.

**[Voice coverage and delivery](../../../docs/ADAPTIVE_MODELS.md#voice-coverage-and-delivery)** Annotate every voice journey with pending, partial, approved, interrupted and recovered states. Reuse the approved visual language across short and document tasks.

**[Conversation accuracy](../../../docs/NATURAL_CONVERSATION.md#reply-accuracy-and-conversation-memory)** Map correction, clarification, pause, return and failed speech to the active task. Show only the latest target in the foreground journey and overlay.

**[Hinglish, memory and first response](../../../docs/NATURAL_CONVERSATION.md#hinglish-memory-and-first-response)** Mark pending, corrected, paused, loading and resumed states on the relevant journeys. Check that only the current subject reaches a result screen.
