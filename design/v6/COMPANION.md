# Arman AI · V6 floating companion

**[Product vision](../../GOAL.md#product-vision)** · [Architecture](../../docs/INTELLIGENCE.md#shared-intelligence-architecture) · [automatic provider and model selection](../../docs/INTELLIGENCE.md#automatic-provider-and-model-selection)

Allow the user to interrupt research or change one detail on the floating companion. Preserve source identity and task version, retire late speech and avoid duplicate lookup on return. A page opened for payment never counts as a completed purchase. Test a spontaneous Hinglish correction and a single attributed result in the floating state. Retire the superseded caption and speech together.

Give the single mascot responsive gaze, idle motion and context-appropriate reactions. Preserve speech and interruption on authorized floating handoffs. Show a payment handoff distinctly from a confirmed purchase.

**[Voice-first execution](../../docs/NATURAL_CONVERSATION.md#voice-first-execution)** Keep one animated mascot with responsive gaze, listening and speaking states. Drive gestures from the active task and actual playback. Cancel speech motion immediately on interruption.

**[Reasoning, memory and dynamic tasks](../../docs/REAL_EXECUTION.md#reasoning-memory-and-dynamic-tasks)** Allow the user to stop one task while other results continue. Keep one speech owner and discard delayed playback, captions and answers for the superseded revision.

During [natural conversation and implied requests](../../docs/NATURAL_CONVERSATION.md), resolve “that one” against the user's active selection. If multiple items fit, ask one short question. Keep the companion silent about private content until permitted.

For [LLM-01 through LLM-05](../../docs/NATURAL_CONVERSATION.md#proving-the-model-improves-understanding), preserve the active task and permitted references when switching to the floating companion. An interruption cancels stale speech and captions on both surfaces. Resume only the current answer without repeating completed actions.

Under [LLM-06 through LLM-10](../../docs/NATURAL_CONVERSATION.md#shared-semantic-decisions-and-generated-replies), the floating mascot shares the active turn and model with the app. Continue only pending speech on handoff. Generate the next response from the current task without launching a separate conversation script.

Under [MODEL-06 through MODEL-09](../../docs/ADAPTIVE_MODELS.md#android-qualification-and-automatic-selection), the overlay inherits the active task and qualified engine. Preserve interruption and pending payment across handoff. Never replay a completion phrase on returning to the app.

For [MODEL-10 through MODEL-13](../../docs/ADAPTIVE_MODELS.md#android-voice-qualification), keep the same active utterance across floating and expanded modes. Stop stale audio on correction. Never replay an approved answer when a window gains focus.

Under [automatic free model selection](../../docs/ADAPTIVE_MODELS.md), share the current session with the floating assistant. Never load a second model just for the overlay. Preserve interruption and return during a resource-driven change.

During [independent Android operation](../../docs/INTELLIGENCE.md#independent-android-use), preserve the floating task and its local controls when connectivity drops. Announce only the affected remote step. Restore the same task on return.

For [intelligence, natural voice and autonomous execution](../../docs/INTELLIGENCE.md), keep the floating assistant tied to the active task. Preserve corrections, stop stale audio and announce the exact handoff or confirmed outcome. Respect mute and overlay access.

During [open-web voice research](../../docs/WEB_RESEARCH.md), speak findings in place. When the user requests a source, preserve citation order and conversation in the floating assistant.

## Live conversation continuity

Follow [the real-time voice requirements](../../docs/ONLINE_FIRST.md#live-07--keep-speech-captions-and-the-mascot-together). Keep one turn across the app, orb and panel. Synchronize gaze, speech and captions. Interrupt obsolete speech on correction and ignore its late results. Reposition safely on rotation and folding. Explain what remains at payment, pause capture for private input and report only verified provider status on return.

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

**[Voice coverage and delivery](../../docs/ADAPTIVE_MODELS.md#voice-coverage-and-delivery)** When the user opens another app, carry the current request and verified result into the overlay. Cancel obsolete speech, keep one playback owner and show an accessible recovery state if delivery fails.

**[Conversation accuracy](../../docs/NATURAL_CONVERSATION.md#reply-accuracy-and-conversation-memory)** On a correction, stop stale speech and dismiss obsolete captions. Keep the confirmed task revision across overlay changes. A pause leaves the companion available without initiating a lookup.

**[Hinglish, memory and first response](../../docs/NATURAL_CONVERSATION.md#hinglish-memory-and-first-response)** Preserve the active task when entering another app. Hide private details on sensitive surfaces. Cancel stale speech and resume only the current revision.
