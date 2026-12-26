# Android implementation plan

**[Product vision](../../GOAL.md#product-vision)** · [Architecture](../../docs/INTELLIGENCE.md#shared-intelligence-architecture) · [automatic provider and model selection](../../docs/INTELLIGENCE.md#automatic-provider-and-model-selection)

Start B01 and B05–B09 with a live Llama question and Hinglish correction. Connect H05 research before speech and G02–G03 floating return. Continue E07–E08 draft recovery and remaining boards while waiting for provider access. Keep all permission and payment boundaries. Review a generated Hinglish response, a correction and a supported partial answer on both surfaces before marking the voice journey complete.

Start at the V6 ribbon and welcome, continue through B01 and B05–B09, then verify E07–E08 corrections, H05 sources and G02–G03 floating return. Continue across every pending board, including failures and accessible fallback states.

**[Voice-first execution](../../docs/NATURAL_CONVERSATION.md#voice-first-execution)** Prioritize the B01 and B05–B09 conversation states, E07–E08 reminders, H05 research and G02–G03 floating handoff. Continue the full Android review matrix after those journeys.

**[Reasoning, memory and dynamic tasks](../../docs/REAL_EXECUTION.md#reasoning-memory-and-dynamic-tasks)** Exercise a request with three goals and one dependency. Show one unresolved branch, cancel a second and verify the remaining result through spoken delivery and restart.

Implement [natural conversation and implied requests](../../docs/NATURAL_CONVERSATION.md) through the existing conversation, tool progress, correction and handoff surfaces. Keep secondary controls available without making taps necessary for routine authorized work.

Integrate [LLM-01 through LLM-05](../../docs/NATURAL_CONVERSATION.md#proving-the-model-improves-understanding) into existing V6 states for listening, deciding, clarifying and reporting. Walk a correction across the full screen and floating surfaces, then repeat the interaction in another domain with unfamiliar wording.

Apply [LLM-06 through LLM-10](../../docs/NATURAL_CONVERSATION.md#shared-semantic-decisions-and-generated-replies) to listening, anticipation, speaking and interruption states. Drive transitions from real model, tool and speech events. Exercise variable utterance lengths across app and floating layouts.

Implement [MODEL-06 through MODEL-09](../../docs/ADAPTIVE_MODELS.md#android-qualification-and-automatic-selection) through existing AI Engine, voice and floating states. Check qualification in progress, model change, rejected wording, recovery and the final generated response at supported screen sizes.

For [MODEL-10 through MODEL-13](../../docs/ADAPTIVE_MODELS.md#android-voice-qualification), connect qualification, fallback and recovery to existing settings, then verify generated speech across all full-screen and floating states.

Deliver [automatic free model selection](../../docs/ADAPTIVE_MODELS.md) through existing Settings and voice surfaces. Cover the first local turn, optional upgrade, safe switch, thermal slowdown and return to normal operation together.

For [independent Android operation](../../docs/INTELLIGENCE.md#independent-android-use), connect onboarding and the first local voice interaction before optional service setup. Preserve the approved design while adding honest offline and reconnect feedback.

Implement [intelligence, natural voice and autonomous execution](../../docs/INTELLIGENCE.md) through one complete spoken journey before secondary refinements. Cover listening, clarification, tool execution, cancellation, recovery and verified completion across the app and companion.

Group related screens, component states, native actions and recovery into [implementation batches](../../docs/IMPLEMENTATION_WORKFLOW.md). Select independent work before starting each review build. Reuse valid comparisons and recheck affected variants together.

Carry [open-web voice research](../../docs/WEB_RESEARCH.md) through listening, checking, speaking, comparison and source views. Exercise interruption and a new topic during playback.

## Connected review sequence

Apply [LIVE-07 through LIVE-09](../../docs/ONLINE_FIRST.md#live-07--keep-speech-captions-and-the-mascot-together) to every affected screen. Compare listening, checking, partial, verified, stale, retry and handoff states against the approved Atlas. Resize during speech and again during payment handoff. Keep each untested route open after Home passes.

The working app is in [mobile/personal](../../mobile/personal). The [review sheet](ANDROID_REVIEW.csv) tracks evidence for each journey.

## Implemented in the private build

- Applied the V6 palette to chat, reviews, daily tools, settings, compact controls and Android resources. Reused the animated character and added an option for still poses.
- Added Quick settings, permission status refresh, editable search and trip drafts, and a departure city the user can save, change or forget.
- Added encrypted transfer of saved notes with a preview and duplicate protection. Kept other personal data outside these files.
- Prepared repeatable Full and Shared emulator builds with the verified local model. See [the build notes](BUILD.md).

## Next acceptance work

1. Compare Home and Listening at the reference size. Check small screens, rotation, keyboard, 2× text, TalkBack, animation timing and interruptions on physical hardware. Inspect widget and overlay controls in both editions.
2. Run the [meeting journey](GOAL.md) with a synthetic calendar. Verify permission recovery, correction, a moved occurrence, refusal, duplicate taps and recovery after restart. Check scheduled alerts separately from delivery.
3. Exercise saved notes through Android file selection, cancel, invalid files, preview, merge and restore on a fresh profile. Check temporary sessions for durable writes. Keep broader backup and restore open until each data category has a migration and deletion test.
4. Add source-backed research when a permitted provider is available. For travel, use a supported supplier sandbox to exercise price changes, invalidated approval, interrupted payment, receipts and cancellations. Keep unsupported actions unavailable.
5. Check edition boundaries, app upgrades, low-memory fallback and existing integrations. Resolve defects and record any limitations before release review. Keep all captures and signing material private.

## Voice and floating companion · 18 December 2026

Implemented in the private Android source

- Render touch-directed gaze on the GL stage and a layered floating icon. Share the V6 pose palette with the design handoff. Use Android utterance ranges for captions, estimated progress when ranges are missing, and a short fixed spoken handoff when the overlay is visible.
- Route common Hinglish phrases, app and website launches, marketplace queries and public product link checks. Offer a next turn to open the checked page.
- Connect a user-selected Android folder. Search, open, create and verify new files. Revise simple XLSX cells and append DOCX paragraphs into separate copies. Generate PDFs from text.
- Limit a pre-authorized WhatsApp notification reply to a single direct conversation, one eligible incoming message and 15 minutes. Allow cancellation and report submission separately.

Remaining work

1. Check mixed-language speech recognition, interruption, word timing and overlay behaviour on physical devices with different speech engines. Cover screen lock, device rotation, process restart and accessibility.
2. Round-trip representative DOCX, PDF and XLSX files through independent readers. Confirm source preservation on failed writes. Add more complex editing only with equivalent preservation tests.
3. Test the reply rule on a dedicated test account with consent. Exercise expiry, group and same-name rejection, updates, cancellation, duplicate delivery and status notification privacy. Keep general autonomous conversations out of the current release.
4. Connect permitted travel inventory and marketplace providers. Demonstrate timestamps, route and fare constraints, changed prices, payment handoff and independently verified receipts before describing those examples as live.
5. Keep an explicit distinction between the V6 preview and the Android build. The interactive design uses fictional transactions, example amounts and simulated host applications.

### Android review on 18 December 2026

The Full x86_64 build installed and launched on an API 37 emulator in read-only mode. Using typed input with the overlay permission enabled for the test profile, “Open Clock” opened Android Clock. The 147-pixel Arman overlay appeared on the right. Dragging moved it to the left edge and tapping reopened compact Arman. No microphone, linked account, real checkout or outgoing message was used. TypeScript, build, signature and simulated bridge checks passed. Physical-device audio, Office round trips and the live integration cases above remain open.

**[Voice coverage and delivery](../../docs/ADAPTIVE_MODELS.md#voice-coverage-and-delivery)** Implement responsive AI Engine, permission recovery, reminder review and overlay continuity alongside model fixes. Verify layout, accessibility and motion with short and long generated content.

**[Conversation accuracy](../../docs/NATURAL_CONVERSATION.md#reply-accuracy-and-conversation-memory)** Implement correction and recovery across app and overlay in the same batch as the shared language fixes. Use independent layout work to keep delivery moving during comparison runs.

**[Hinglish, memory and first response](../../docs/NATURAL_CONVERSATION.md#hinglish-memory-and-first-response)** Pair first-use, interruption and task-resumption design with the engine work. Exercise long names, code-switching and retained context without adding extra navigation.
