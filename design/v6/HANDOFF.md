# V6 Android implementation notes

**[Product vision](../../GOAL.md#product-vision)** · [Architecture](../../docs/INTELLIGENCE.md#shared-intelligence-architecture) · [automatic provider and model selection](../../docs/INTELLIGENCE.md#automatic-provider-and-model-selection)

Use approved source assets and real components. Match the first spoken request, interruption and correction across normal and floating layouts. Keep provider tooling outside the everyday flow. Record missing device proof explicitly.

Reproduce the [Android audit](../../HANDOFF.md#android-audit-214) before closing the corresponding boards. Confirm natural advice, the correct time interval and spoken delivery with an actual build.

Use the opening, a natural conversation, a corrected task and an external checkout as a continuous review. Link each visible state to live task progress and each speaking cue to current audio.

**[Voice-first execution](../../docs/NATURAL_CONVERSATION.md#voice-first-execution)** Carry the same task and approved response through app, floating assistant and return. Preserve interruption, voice preference and privacy. Use a supported in-app fallback when overlays are unavailable.

**[Reasoning, memory and dynamic tasks](../../docs/REAL_EXECUTION.md#reasoning-memory-and-dynamic-tasks)** Pass the current goal, owner, fact revision and evidence status into the overlay. On return, reconcile superseded actions before displaying a completion state.

For [natural conversation and implied requests](../../docs/NATURAL_CONVERSATION.md), include the clarification, interruption, corrected task and grounded answer states. Preserve the same voice session across the main stage and floating companion.

For [LLM-01 through LLM-05](../../docs/NATURAL_CONVERSATION.md#proving-the-model-improves-understanding), hand off a trace from spoken turn to visible and audible result. Identify the current goal, corrected target, pending authorization and observed receipt. Label sample copy and any unverified states.

For [LLM-06 through LLM-10](../../docs/NATURAL_CONVERSATION.md#shared-semantic-decisions-and-generated-replies), mark example transcripts as design references only. Hand off state bindings for generated speech, cancellation, verified results and unavailable inference. Keep mandatory platform disclosures intact.

For [MODEL-06 through MODEL-09](../../docs/ADAPTIVE_MODELS.md#android-qualification-and-automatic-selection), include the actual selected model, observed reason for fallback, unfinished spoken routes and current approval state. Reference transcripts remain design fixtures only.

For [MODEL-10 through MODEL-13](../../docs/ADAPTIVE_MODELS.md#android-voice-qualification), provide each surface’s actual speech state, outstanding voice evidence and any return path that still falls silent or replays audio.

Record the AI Engine states for [automatic free model selection](../../docs/ADAPTIVE_MODELS.md). Include automatic choice, manual override, download consent, low memory, failure recovery and the active model after restart.

Include [independent Android operation](../../docs/INTELLIGENCE.md#independent-android-use) in visual handoff. Record which speech, model, offline and reconnect states were observed on a real phone with no paired computer.

For [intelligence, natural voice and autonomous execution](../../docs/INTELLIGENCE.md), connect the existing character, voice dock, captions and floating state to real session events. Preserve the approved composition and record physical speech evidence separately from visual previews.

Use the [implementation handoff](../../docs/IMPLEMENTATION_WORKFLOW.md) to record which build covers each changed journey, what remains unverified and which independent task can proceed while a device check runs.

Track [open-web voice research](../../docs/WEB_RESEARCH.md) from spoken findings to the selected page, compact assistant and return. Check that superseded answers cannot resume after correction.

For each [online-first handoff](../../docs/ONLINE_FIRST.md), preserve the current selection and checked time. Record whether Android opened the destination, the overlay was permitted, the conversation resumed and the provider confirmed an outcome. Keep these findings distinct.

Production code lives in [mobile/personal](../../mobile/personal). This branch integrates the changes based on 4c36523. See the [current handoff](../../HANDOFF.md) and [V6 approval](DESIGN_REVIEW.md).

## Implementation

| Area | Changes and ownership |
| --- | --- |
| Layout and motion | `Ivory.tsx` measures the Home and plain Listening anchors. `VoiceArt.tsx` uses the V6 character. `useReducedMotion.ts` combines Android motion settings with a saved still-pose option. Jost and higher contrast actions continue through setup. |
| Chat and tools | `design.ts`, `AssistantUI.tsx`, `AssistantMenu.tsx` and `Dashboard.tsx` share colors, drawer rows, sheets, larger targets and navigation. `App.tsx` supports photo and history shortcuts, starter actions, selectable bubbles and resuming automatic scrolling. |
| Settings and Android | `ControlCenter.tsx` and `PhonePermissions.tsx` expose settings, Android access, alert categories and privacy. The native widget, floating assistant and notification resources use the updated styling. Edition guards remain in place. |
| Search and trip planning | `searchReview.ts` handles clarification, corrections, passenger count, date checks and the encoded query. `SearchReviewCard.tsx` separates editing from opening Google. Only a reviewed query can be opened. `MemoryLibrary.tsx` lets the user edit or forget their departure city. A reviewed draft can survive restart. |
| Headlines | `NewsModule.kt` keeps the existing BBC News and Guardian feeds for world, technology and business, with cancellation. Chat displays the actual publisher, source link, publication date if present, retrieval time, refresh and retry. General search still opens a browser. |
| Protected notes | `NoteTransfer.tsx`, `noteArchive.ts`, `NotesFile.kt` and `NotesEnvelope.java` support up to 500 saved notes through the local Android file picker on Android 8+. A passphrase protects the file with PBKDF2 and AES-GCM. Preview comes before the SQLite merge. Identical notes are skipped. |

## Evidence

- All 297 package manifest hashes and 57 reference files matched in the original review. The viewer checks covered 132 routes, 64 geometry cases, 20 expressions and 26 motion links. These are scripted examples.
- TypeScript passed. Node ran 125 tests with no failures. The corrected reminder fixture includes the permission reader used by the app. Separate Java checks exercised a Unicode round trip, different ciphertext on repeat export, wrong passphrase, byte changes and truncation.
- The local model matches the project SHA-256. The [build instructions](BUILD.md) cover the two emulator variants and private cache.

## Limits

The emulator cannot establish physical microphone performance, handset frame pacing, launcher compatibility or delivery through real provider accounts. Sourced headline feeds cover three topics. There is no general research synthesis, verified fare inventory, payment or ticket issuance in this pass. Note transfer excludes chats, accounts and preferences. Keep all unverified journeys open in the [Android review sheet](ANDROID_REVIEW.csv). See [PLAN.md](PLAN.md) for the next acceptance work.

## Voice and floating companion · 18 December 2026

The newest interactive design is Arman V6 Companion.html. The companion code is integrated in the app. The standalone design uses examples. The Android implementation and outstanding integrations are described in COMPANION.md.

**[Voice coverage and delivery](../../docs/ADAPTIVE_MODELS.md#voice-coverage-and-delivery)** Bind design states to actual recognition, inference, speech and tool receipts. Mark synthetic demonstrations and pending hardware coverage explicitly. Continue independent design integration while device access is pending.

**[Conversation accuracy](../../docs/NATURAL_CONVERSATION.md#reply-accuracy-and-conversation-memory)** Connect clarification, pause, correction and resumption to live task state. Share only the verified utterance with captions and mascot animation.

**[Hinglish, memory and first response](../../docs/NATURAL_CONVERSATION.md#hinglish-memory-and-first-response)** Bind startup and recovery components to actual readiness, language and task state. Ensure a waiting state never implies the model is listening, speaking or finished.
