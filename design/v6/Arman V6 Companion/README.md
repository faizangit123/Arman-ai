# Arman AI · V6 floating companion

**[Product vision](../../../GOAL.md#product-vision)** · [Architecture](../../../docs/INTELLIGENCE.md#shared-intelligence-architecture) · [automatic provider and model selection](../../../docs/INTELLIGENCE.md#automatic-provider-and-model-selection)

Carry task identity, revised constraints and speech through floating handoff. Allow drag, dismiss and return. Keep gaze local to available touch input and show a single mascot.

Keep the action receipt when switching apps mid-reply. The floating mascot should resume the pending step without replaying the introduction or issuing a second reminder.

Keep the same personality, scoped memories and task in the full app and the floating companion. Preserve continuity through app changes and offer an accessible return when an overlay is unavailable.

**[Voice-first execution](../../../docs/NATURAL_CONVERSATION.md#voice-first-execution)** Connect listening, working and speaking to real microphone, task and playback events. Respect reduced motion and avoid playing a second response after handoff.

**[Reasoning, memory and dynamic tasks](../../../docs/REAL_EXECUTION.md#reasoning-memory-and-dynamic-tasks)** Keep corrections scoped to the selected task when switching from the bubble to the app. An interrupted reply cannot restore an old subject or speak over a new one.

Support [natural conversation and implied requests](../../../docs/NATURAL_CONVERSATION.md) through compact follow-ups after handoff. Keep the current task and prevent stale results from replacing a corrected answer.

For [LLM-01 through LLM-05](../../../docs/NATURAL_CONVERSATION.md#proving-the-model-improves-understanding), test a follow-up after the assistant floats over another app. Preserve the task reference within granted scope and reflect corrected results in both voice and compact status.

Use [LLM-06 through LLM-10](../../../docs/NATURAL_CONVERSATION.md#shared-semantic-decisions-and-generated-replies) to verify continuous generated dialogue across floating and expanded states. Opening the companion must never restart a scripted response.

Under [MODEL-06 through MODEL-09](../../../docs/ADAPTIVE_MODELS.md#android-qualification-and-automatic-selection), verify the overlay continues a generated response once, even if model qualification completes while another app is foregrounded.

Use [MODEL-10 through MODEL-13](../../../docs/ADAPTIVE_MODELS.md#android-voice-qualification) to verify that an interrupted floating response stops on both surfaces and that only the revised answer resumes.

For [automatic free model selection](../../../docs/ADAPTIVE_MODELS.md), retain compact voice input and the task receipt when a local engine is released. The overlay must share its model state with the app.

For [independent Android operation](../../../docs/INTELLIGENCE.md#independent-android-use), retain a responsive local floating companion in supported editions. Keep pending online actions distinct from completed phone work.

Apply [intelligence, natural voice and autonomous execution](../../../docs/INTELLIGENCE.md) to the compact companion. Retain task identity during an external launch, accept a correction and distinguish a payment handoff from a confirmed result.

Use [open-web voice research](../../../docs/WEB_RESEARCH.md) to review transitions from a spoken comparison to a source page and back to the compact session.

Open **Arman V6 Companion.html** in a browser. Select a scene, then press **Play request**. Select **Next turn** for the follow-up. Switch to Hinglish and turn voice on to hear an available local English voice. Drag Arman to either side, tap to collapse or expand, or press the arrow keys with Arman focused. Escape pauses. The eye control reduces motion. Captions still appear when speech is unavailable. The preview runs scripted examples without microphone input, network calls, purchases, file changes or outgoing messages.

The design accompanies the existing V6 Atlas. The reference implementation is in the private V7 Android working copy under mobile/personal. This branch integrates the React Native, Kotlin, shader and layer changes directly into mobile/personal. Review helpers are in design/v6. Local signing material, accounts, dependencies and model weights are excluded.

## Try in the full Android build

Enable spoken replies and choose English or Hinglish. Android must provide a recognizer and an appropriate voice. Allow display over other apps and notifications for the floating assistant. Enable it once in Connections. Hide or quit stops it following new launches until you enable it again. Arman follows supported launches initiated from Arman. Android may hide overlays on protected screens. Tap the orb to reopen compact Arman.

| Say | What happens |
| --- | --- |
| “Mera calendar kholo” or “Open example.com” | Open an available app or site. Android can ask which app to use. |
| “Aaj ka schedule” then “Agli meeting kab hai?” | Routes common mixed-language requests to existing calendar tools. |
| “Choose workspace” | Android asks you to pick a folder. Arman can only search its granted subtree. “Forget workspace” disconnects it. |
| “Make an Excel sheet named Budget with rows Item,Price next row Trip,5200” | Creates a draft. “Change cell B2 to 4800” revises it. “Create folder Trips” then “Save here” saves the copy. |
| “In Budget.xlsx change cell B2 to 4700” | Targets an existing simple workbook. Say “Save in Trips” to write a new version. The original stays intact. |
| “Create a Word document named Launch saying We open on Friday” | “Append Thank you” then “Save here” creates a DOCX. “In Launch.docx append See you there” starts a revision. |
| “Write a PDF called Itinerary saying Meet at the station” | “Save here” or “Trips mein save kar do” writes a new PDF. “Open it” requests a viewer. |
| “Open folder Trips” or “Mera Studio folder kholo” | Finds a unique folder by name and asks Android to display it. “Open PDF Itinerary” searches for Itinerary.pdf. |
| “Find headphones on Flipkart” or “Amazon par headphones ki offers dekho” | Opens the marketplace search. Search pages do not establish a verified price. |
| “Check price” followed by a full HTTPS product URL on Amazon India or Flipkart | Best entered by pasting the link. Reads a single eligible in-stock INR offer if the page exposes structured data. Say “show it to me” within two minutes. |
| “Check train tickets” or “Check train tickets to Jaipur” | Opens IRCTC or a route-specific web search. The existing flight flow opens a search after gathering trip details. |
| “When Maya next messages, auto reply with I’ll call after four” | Requires Full, an unlocked phone, notification access, status notifications and an identifiable existing direct WhatsApp alert offering reply. Say “enable this auto reply” within one minute of review. “Auto reply status” checks it. “Stop auto replies” cancels it. |

### File boundaries

A recent draft lives in the current assistant session for ten minutes. Restarting Arman or recreating its activity can end the session. Choose a workspace before starting a draft. Names must be unique within a bounded search of 160 folders and 6,000 entries. Draft workbooks support up to 26 columns and 500 rows. Use commas between fields and “next row” between rows. The generated cells are numbers or plain text. Text beginning with a formula sign stays text. Read-back compares the new file byte for byte. It does not validate rendering by Word, Excel or a PDF reader.

Existing-file changes support appending paragraphs to compatible DOCX files and replacing one populated cell in a simple, single-sheet XLSX. Revision reads at most 8 MiB of expanded content, rejects certain complex layouts, and never writes back to the original. Check the new copy in its editor before relying on it. Existing PDF content, legacy DOC/XLS, formula recalculation, arbitrary cross-app typing and unrestricted storage traversal are outside this implementation.

### Speech and overlays

Android speech range events supply word positions. When those are unavailable, progress is estimated from the selected rate. The in-app 3D stage responds to pointer movement inside the Arman window. The floating icon uses seven transparent C02 layers, a ring and a vector badge. Dragging offsets both eyes and the icon docks on release. No camera, global touch capture or screen-reading service is used. A supported voice handoff may play a short fixed acknowledgement while the floating icon is visible. Longer conversation resumes in the app or compact panel. Access, mute, lifecycle, voice data and audio focus can prevent playback. Hinglish is a set of mixed-language commands with Indian English and Hindi voice selection. It does not guarantee free-form bilingual recognition.

### Messaging and results

A rule stays in memory for up to 15 minutes and is consumed before the first matching reply attempt. It checks the package, shortcut, contact, direct-conversation metadata, time, current notification and reply action. Missing metadata, groups, ambiguity or a disconnected listener prevent automatic submission. Say “stop auto replies” if you change your mind. A submission receipt does not prove delivery. This build does not independently conduct ongoing conversations or initiate arbitrary WhatsApp sends. The preview never activates a rule.

All shopping, travel and payment examples in the preview use fixtures. A website launch, a public product listing, an available seat, a paid transaction and an issued ticket are distinct results. The build does not include live rail or flight inventory, guaranteed cross-store prices or automatic payments.

## Visual handoff

- The reference phone uses a warm ivory stage, charcoal text, clay actions, Jost Regular and Bold, 44-point tap areas and rounded paper surfaces. Use system insets on device. The preview shell and simulated third-party pages stay outside the app.
- The gallery provides 16 state SVGs and four directional poses. Each contains its own transparent art. Source also includes the original individual layers. Share layer bitmaps across states. Exclude the ivory background plate. Native Android chooses badges from phase and task signals. The gallery includes design states for future providers.
- For a native 56 dp bubble, scale the layers uniformly from a 1280-unit crop around the face. Drag changes gaze by up to 46 horizontal and 28 vertical source units. Restore neutral after release. Support the accessibility actions for alternate edge and height, plus reduced motion.
- The welcome screen remains the existing V6 ribbon and 3D sequence. The preview starts in a spreadsheet so the floating controls are immediately visible. Select Talk to Arman for the in-app stage.
- Companion parser checks can run with Node 24 from the Checks folder. The test loads the packaged TypeScript source. The project’s TypeScript and Android builds require the complete private app.

See the repository GOAL.md and PLAN.md for acceptance criteria and remaining device and integration work.

### Android review on 18 December 2026

The Full x86_64 build installed and launched on an API 37 emulator in read-only mode. Using typed input with the overlay permission enabled for the test profile, “Open Clock” opened Android Clock. The 147-pixel Arman overlay appeared on the right. Dragging moved it to the left edge and tapping reopened compact Arman. No microphone, linked account, real checkout or outgoing message was used. TypeScript, build, signature and simulated bridge checks passed. Physical-device audio, Office round trips and the live integration cases above remain open.

**[Voice coverage and delivery](../../../docs/ADAPTIVE_MODELS.md#voice-coverage-and-delivery)** Keep the floating companion attached to the active voice turn. Synchronize heard words, gaze and captions, discard superseded output and preserve the receipt on return.

**[Conversation accuracy](../../../docs/NATURAL_CONVERSATION.md#reply-accuracy-and-conversation-memory)** Let the user pause, correct and return by voice. Preserve the current task through app switches and stop superseded narration immediately.

**[Hinglish, memory and first response](../../../docs/NATURAL_CONVERSATION.md#hinglish-memory-and-first-response)** Reflect a corrected subject in the floating companion. Keep earlier turns out of the new captions and release obsolete playback when the user interrupts.
