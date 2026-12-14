# Historical mobile design material

This document is archived. For current Android work start with the [V2 design guide](../../mobile-v2/README.md) and [implementation plan](../../../PLAN.md). Earlier design, prompt and publishing instructions below are preserved for context only.

---

# Arman AI — Mobile UI/UX Design Handoff

**Design proposal · 6 December 2026**
**Code reference inspected:** `faizangit123/Arman-ai`, commit `536abd8`
**Scope:** visual identity, screen layouts, interaction states and motion direction for the Android personal assistant.

This package proposes a new experience around Arman’s existing capabilities. It is not a repository implementation, a new APK or evidence that a connected account/action works on a phone. Names, messages, appointments, counts, version labels, accounts and status text in the visual boards are illustrative. Runtime-dependent text must come from the installed build, selected account, actual permissions and observed task/provider state; do not hardcode those mockup values.

## 1. Design brief and reference interpretation

The goal is an elegant, warm personal assistant with a clear voice-first home, a recognizable companion and useful controls. The assistant supplies the visual character; reading, editing and review surfaces stay calm and precise.

| User reference | What carries into this proposal |
|---|---|
| Image 1 — color reference | Luminous navy and cobalt, moving through magenta into coral and amber, with cyan highlights. The warm field replaces the gloomy quality of the current interface. |
| Image 2 — welcome reference | A refined, friendly glass companion with a headphone-like silhouette, a confident headline and one clear introductory action. |
| Image 3 — current Arman UI | A record of the rejected layout. Its boxed hero, crowded dashboard and repeated orbital-A treatment are not the new design template. |
| Image 4 — home hierarchy | Spacious assistant presence, restrained header and a dominant microphone, with keyboard and recent-conversation controls nearby. |

The original Arman companion is a folded glass ribbon forming an open loop around a soft illuminated core. On first introduction it briefly has restrained friendly eyes and a headphone-like silhouette. The eyes dissolve as the same material becomes the Home loop. Home, startup, voice states and the floating icon share this identity. It is not an “A” lettermark or a decorative science-fiction control panel.

## 2. Board index and implementation authority

The eight generated boards communicate composition, material, atmosphere and screen relationships. **The written typography, component, state, accessibility and feature rules in this handoff are authoritative when an illustrative board differs.** Generated text and control geometry must be replaced with real text and native components; the boards are not pixel-perfect implementation files. Board 08 contains animation keyframes, not a running animation.

| Board | Coverage |
|---|---|
| **01 — Signature experience** | Welcome, Home, Listening and Speaking. |
| **02 — Conversation and action** | Conversation, calendar detail collection, contact selection/call review and email review. |
| **03 — Your day and execution** | My day, briefing detail, Tasks and meeting brief. |
| **04 — Personal knowledge** | Notes, note detail, Reminders and Memory. Note detail uses normal editable body text and optional small artwork in implementation. |
| **05 — Connected communication** | Connections, Email, WhatsApp previews and scheduled mail. |
| **06 — Settings and tools** | Settings, Voice, AI mode, Desktop link, Tools and message check. |
| **07 — Setup and recovery** | Personalize, voice access, menu/recent conversation and connection recovery. |
| **08 — Motion and floating** | Opening storyboard, collapsed floating icon, compact panel and expanded assistant. |

The detailed specification covers 30 surfaces and reusable state families. A board may group related surfaces; no capability is considered implemented merely because its proposed screen is illustrated.

## 3. Visual foundation

### Color and surface tokens

| Token | Value | Role |
|---|---|---|
| Background | `#101642` | Luminous midnight navy foundation |
| Cobalt | `#283BE7` | Depth, selected controls and ambient blue |
| Magenta | `#D82F95` | Ribbon highlights and focused moments |
| Coral | `#FF735F` | Warm illumination and controlled attention |
| Amber | `#FFB367` | Small warm reflections |
| Cyan | `#8DEBFF` | Listening light and fine glass highlights |
| Primary text | `#FAF8FF` | Headings, labels and body text |
| Secondary text | `#C5C9E3` | Supporting copy and metadata |
| Surface | `#19204D` | Opaque reading surfaces |
| Raised surface | `#242B5D` | Sheets and menu surfaces |
| Primary button fill | `#A31970` | Stable high-contrast base under a light button label |

Concentrate warm gradients around the companion or the outer edges. Keep paragraphs over stable opaque indigo. Reserve glass for the hero, floating control and occasional elevated accent. Notes, task lists, account forms and utilities do not carry giant decorative illustrations. Use the deeper primary button fill beneath light labels; keep brighter coral illumination toward the perimeter or outside the label zone. Do not place white button text over the brightest coral merely because a visual board shows that effect. Validate normal text at a minimum 4.5:1 contrast and large text at 3:1 in the rendered states; these are acceptance targets, not claims that every token pairing passes.

### Typography and dimensions

Use a **Manrope-like display face** for headings and an **Inter-like neutral body face**, both with a platform sans-serif fallback. These are visual directions, not a claim that either font is an installed repository dependency. Keep body copy regular, headings medium/semibold and labels in sentence case.

| Role | Size / line height | Weight |
|---|---:|---:|
| Welcome headline | 34 / 40 sp | 600 |
| Home greeting | 28 / 34 sp | 500 |
| Page title | 24 / 30 sp | 600 |
| Section title | 18 / 24 sp | 600 |
| Body, transcript and editable note | 16 / 24 sp | 400 |
| Button | 16 / 22 sp | 600 |
| Supporting metadata | 13 / 18 sp | 400 |

Use a 390 × 844 logical-pixel reference frame and actual Android-safe insets. Horizontal gutters are **24 dp**, reducing to 20 dp on narrow displays. The spacing scale is 4, 8, 12, 16, 20, 24, 32, 40 and 48 dp. Standard interactive targets are **at least 48 dp**. Primary text buttons are 56 dp high; the **main microphone is 76 dp**; the **floating control is 56 dp**. Decorative glow does not replace a reliable touch target.

Use 18 dp button corners, 20 dp cards and 24 dp sheets, with restrained borders and shadows. Use one consistent rounded line-icon family. Support large text and wrapping instead of clipping names, action details or permission explanations. Do not encode an iPhone notch, Dynamic Island or false system indicators into the Android interface.

## 4. Navigation and all screen surfaces

The main Home is a voice canvas, not a dashboard. It has no conventional bottom navigation. The header opens the menu on the left and Tasks on the right; the right-hand bell receives an attention dot only when a real task needs the user. Profile and settings remain in the menu. The lower dock contains Type, microphone and Recent. Richer information belongs in dedicated pages reached through the menu or contextual result cards. At most one relevant continuation card appears on Home.

### 01. Launch and returning-user opening

Begin with a luminous navy field and a small warm reflection. On first launch, the friendly glass companion resolves into the Welcome composition, which holds until the user selects **Meet Arman**. Personalization and permission choices advance only through explicit user actions. After optional setup is completed or skipped, the headphone-like halo folds into the Home loop. Returning users receive a 180–250 ms transition and can interact as soon as Home is ready. Respect reduced motion with a dissolve. Never use a fabricated loading percentage or repeat onboarding.

### 02. Welcome

Place the small Arman wordmark above the canonical headline **“Your day, with a little help.”** Center the refined headphone-like companion, using cyan rim light, violet glass and a subtle coral reflection. The supporting copy is **“Talk, plan, and get things done.”** Anchor **Meet Arman** near the bottom. The illustration is friendly and polished; avoid exaggerated toy expressions or unsupported financial claims. Hold this screen until **Meet Arman** is selected. That action opens optional personalization; it does not grant permissions.

### 03. Personalize

Use the title “Make Arman yours,” a preferred-name field, language row and optional spoken-greeting toggle. Offer **Continue** and **Skip for now**. Show a small companion beside a short preview greeting. English (India) and Hindi (India) are valid selectable examples; do not present Hinglish as a separate fully supported speech engine. Persist the chosen name and allow later changes in Settings.

### 04. Enable voice

Use a microphone illustration, “Let’s hear you,” and one concise explanation of microphone access. **Enable microphone** opens the actual Android prompt; **Use typing** remains available. If system speech processing needs separate consent, present it as a distinct, understandable step with a revocable choice. Never simulate an Android permission dialog. Denial leads to usable text entry, not a blocked welcome screen.

### 05. Voice-first home

Remove the dashboard and conventional bottom navigation. Top left opens the menu; the center shows **Arman** and truthful mode/status; top right opens Tasks with an accurate attention indicator. A large folded glass loop sits in open space above a short greeting. A single compact continuation card appears only when useful. The bottom dock contains **Type**, a 76 dp microphone and **Recent**. One tap starts voice; the loop itself is optional decoration, not the only control.

### 06. Live conversation

Keep the home composition while changing its state. Listening displays live words and microphone-responsive movement; thinking shows the actual task; speaking presents a short readable answer and accessible stop control. Mute and end controls become explicit. Longer answers expand into a transcript sheet. Interruption feedback acknowledges what was heard. No-speech, paused and unavailable-recognizer states offer clear recovery. Do not imply unrestricted background listening or universal interruption reliability.

### 07. Text conversation

Use a quiet indigo reading surface with a compact loop in the header. Messages have generous spacing and restrained bubbles; tool results use distinct cards with source and outcome. The composer supports typing, microphone and supported attachments. Keep send above the keyboard. Switching from voice preserves the same conversation and pending task. A result such as “Draft ready” must remain distinct from “Message sent.”

### 08. Recent conversation

Open a full-height sheet from the home’s Recent control. Show the existing rolling transcript grouped by date, with a search affordance only if backed by implemented search. A selected entry returns to its context. Use “Recent conversation,” not a fabricated library of independently named chats. Include an empty state and a visible save-failure message. Export, unlimited history and arbitrary thread management are outside the current capability claim.

### 09. My day

Present a date header, next meeting, upcoming reminders and a **Prepare my briefing** action. Use a calm chronological layout rather than many equally weighted tiles. A source selector identifies which connected sources the briefing will use. Missing calendar or mailbox access creates a precise inline setup card. Surface completed local results even if another source is unavailable. This page belongs in the menu and contextual home continuation, not inside the default voice hero.

### 10. Briefing and task detail

Lead with the requested goal and an honest count such as “2 of 3 sources checked.” Each source has its own completed, running or needs-attention row and expandable result. Use **Resume briefing**, **Retry this source** or **Save as note** according to state. Retain successful results across restart. Do not invent completion estimates. A missing mailbox remains a pending source and does not invalidate the useful notes or reminder results already gathered.

### 11. Activity and tasks

Use sections for **In progress**, **Needs you** and **Recent results**. Every row shows an understandable task title, time and explicit outcome. Task detail contains evidence, remaining steps and relevant recovery actions. Prioritize an action awaiting approval over decorative statistics. Scheduled mail and source-based briefings can have persistent states; ordinary app handoffs should not masquerade as tracked autonomous workflows. Reserve completion indicators for observed outcomes.

### 12. Calendar creation and review

Combine natural conversation with a compact event card containing title, date, time, duration and calendar. Highlight the field Arman still needs and ask one focused question. Once complete, show **Review event** and then the appropriate save action. Calendar selection and conflicts use reusable sheets. Restart restores the partial draft. Explicit cancellation clears it. Recurring-event editing and a full calendar replacement are not implied by this design.

### 13. Meeting brief

Show event title, date/time, location and agenda in a readable hierarchy. Place related saved notes beneath the event, with their source labels. Offer **Read aloud**, **Remind me before** and a follow-up composer. Include no-upcoming-event, unavailable-calendar and no-related-notes states. Importing a selected text file for preparation is available. Do not fabricate travel estimates or pretend external documents are automatically synchronized.

### 14. Reminders

Display upcoming reminders in time order, with recurrence and notification status as secondary labels. **Add reminder** opens a simple text-and-time composer with a natural-language option. Each reminder exposes cancellation and its current schedule. If editing is later implemented, it must update the underlying scheduled notification; do not render a cosmetic Edit action now. Handle past times, notification denial, empty lists and resumed permission requests without losing the original requested time.

### 15. Notes

Use a search field, concise note previews and a prominent **New note** action. Derive preview titles from the first line when the stored record has no title. Detail uses a real editable **16 sp / 24 sp body**, with reading, saving and confirmed deletion. Keep any illustration small, nonessential and at most 72 dp tall; do not reproduce oversized artwork or display-sized note paragraphs from a generated board. Voice creation returns to the same note. Include empty, no-results, saving and save-failure states. A successful save should represent the verified local write rather than simply dismissing the editor.

### 16. Memory and commitments

Separate **Preferences**, **People** and **Commitments** using compact sections. Each item shows what Arman remembers and, where available, the source wording or deadline. Provide correction/removal through supported flows. Keep remembered facts distinct from active reminders and completed tasks. The page is a new presentation of existing fact and relationship mechanisms, so unavailable provenance or metadata must be omitted instead of invented.

### 17. Contact selection and call review

Show matched contacts with names, relationship labels when saved, and usable numbers. For ambiguity, use a short selectable list. The call review places the chosen destination above **Call** and **Open dialer** actions. Existing phone contacts and Arman-saved numbers both participate. Avoid asking for a country code when a valid stored destination already exists. If lookup fails, explain the missing information and preserve the original calling request.

### 18. Email reading

Show the selected mailbox in the header, then unread or requested messages with sender, subject and a restrained preview. Message detail presents source/account and readable content before reply actions. Switching accounts must be explicit. Provide unavailable-body, empty-inbox, authorization-expired and loading states. The screen uses existing Gmail/Outlook adapters; live access still requires provider configuration and account consent. Do not imply that notification previews are equivalent to complete mailbox access.

### 19. Communication review

Use one adaptable review layout for email, SMS, WhatsApp and calls, while retaining channel-specific labels. Show destination, account or notification source, editable content and attachment where supported. The primary action is precise: **Send email**, **Send SMS**, **Reply in WhatsApp**, **Open draft** or **Place call**. Secondary actions include read aloud, edit and cancel. Keep submitted, provider-accepted and recipient-delivered outcomes distinct.

### 20. Scheduled mail and reply checks

List the subject, sending account, scheduled time and current job state. Detail explains the next check or necessary recovery. Offer cancel for waiting jobs and retry for eligible failed reply checks. A message with uncertain send status displays **Check Sent** and avoids automatic duplicate sending. Background scheduling can be delayed by Android or connectivity; display the actual status instead of an exact delivery promise.

### 21. WhatsApp previews

Use a source-labeled list of currently accessible notification previews. A selected conversation retains its identity through “next,” selection and dictated reply. The reply composer shows the source again before submission. Explain empty-preview and missing-reply-action states with a useful next step. Full-edition notification access is required; the sharing edition instead offers **Share text to Arman**. Never present this as unrestricted access to historical WhatsApp conversations.

### 22. Connections hub

Organize services into **Accounts**, **Phone access** and **Devices**. Rows show icon, capability summary and one clear state: Connected, Needs setup, Permission off or Unavailable. Gmail, Outlook, WhatsApp previews, calendar, contacts and desktop have different mechanisms and should not share a misleading universal switch. Tapping a row opens its detail. The hub also exposes floating-assistant availability and installed-app discovery without crowding the home screen.

### 23. Connection detail

Lead with what the connection enables, the selected account/source and a specific setup or reconnect action. Show access controls and disconnect as secondary options. Handle cancellation and return from system settings while retaining the pending user goal. Outlook can be unavailable when the build lacks its registered mobile client. WhatsApp requires notification access and an active compatible alert. A green Connected badge appears only after the real state confirms it.

### 24. Tools and inputs

Use a compact list grouped by purpose: **Capture** for selected text/photo input, **Organize** for notes/reminders/meeting preparation, and **Act** for contacts/apps. Each entry explains one concrete action. A selected-file view identifies supported type and source. Current Android file handling is selected plain text, not unrestricted document editing; photo handling is limited. Do not add attractive but disconnected tool buttons solely to fill the layout.

### 25. Shared text and message check

Show the shared content in a quiet preview with **Summarize** and **Check message**. The result separates a short summary from any specific warning signs and suggested verification steps. State when processing runs on the phone. Provide edit-input and clear-input actions. Avoid absolute safety badges or invented numerical scam scores. This feature processes explicitly supplied content and does not silently monitor all conversations.

### 26. Settings

Use clear groups: **Personal**, **Voice**, **Connections**, **Privacy and permissions**, **Appearance**, and **About**. Keep controls as labeled rows with current values. Put version, edition and diagnostic information inside About, reading the version and edition from the installed build. Reduced motion and larger text follow system behavior unless an implemented override exists. Do not expose relay credentials or low-level provider configuration in the everyday assistant flow. Back navigation returns to the prior task or conversation.

### 27. Voice and language

Offer installed recognition locales, speaking speed, spoken replies, greeting behavior and follow-up listening duration. Provide a voice preview only where the selected voice can actually be played. Keep the saved speech-service consent control separate from Android microphone access. Explain unavailable languages beside the affected choice. English/Hindi switching should not imply perfect mixed-language recognition. A changed locale ends the current recognizer session cleanly and preserves the conversation.

### 28. AI connection mode

Use plain labels: **Automatic**, **On this phone**, **Paired computer** and **Private online service**. Show the active choice and availability. Advanced connection setup holds the HTTPS address and temporary pass fields; mask secrets. Explain the actual data flow at the decision point. Reconnection, offline fallback and disconnect states should be visible. Do not invent model options, paid subscriptions or hosted infrastructure that the project does not provide.

### 29. Desktop link

Show pairing-code entry first, then a paired-computer card with connection status. Available actions include battery check, sharing text to desktop notes and checking pending phone requests. Provide **Forget pairing** and recovery guidance. Keep USB requirements within setup and troubleshooting. A pending dial/SMS request opens its corresponding review or handoff. Do not portray the existing USB connection as seamless wireless synchronization or general remote computer control.

### 30. Floating assistant

Replace the small “A” with a simplified, recognizable folded-loop mark. Its collapsed edge state has a calm rim and an explicit microphone indicator only when active. Tapping opens a compact panel containing the same conversation, one input and clear expand/minimize controls. Dragging snaps to a reachable edge; hide/show/quit remain accessible. Full edition and Android overlay permission are required. Background voice restrictions remain truthful; a floating icon alone never implies that the microphone is listening.

## 5. Opening and transition motion

The first-run identity animation lasts approximately 1.4 seconds and occurs once. This timing covers visual motion only; it does not time or automatically advance Welcome, personalization or permissions. If the user engages an available control, complete the visual transition promptly instead of making them wait for a decorative sequence.

| Time | Proposed beat |
|---|---|
| 0–120 ms | Render the navy foundation and quiet brand presence immediately. |
| 120–480 ms | Coral light and a cyan rim reveal the folded glass companion. |
| 480–850 ms | The core rises slightly and shows a subtle friendly eye expression. |
| 850–1,140 ms | The ribbon settles around the friendly core in its Welcome pose. |
| 1,140–1,400 ms | The Welcome headline and Meet Arman action settle into place. |

Welcome holds until **Meet Arman** is selected. Personalization is optional, and microphone setup appears only through the explicit voice-enable action. After the user completes or skips optional setup, use a 220 ms morph into Home: the eyes dissolve and the loop unfolds into its abstract signature. Returning launches use a 180–250 ms crossfade and small positional settle. Never replay first-run onboarding at the start of a conversation or automatically accept setup choices.

Proposed motion tokens: immediate feedback 90 ms; fast feedback 160 ms; control transition 220 ms; sheet transition 320 ms; large layout transition 420 ms; quiet idle cycle approximately 4 seconds. Keep text and actionable controls stable while the companion moves.

## 6. Voice-state interaction contract

The interface changes state only when the underlying voice or task subsystem confirms that state. Keep one conversation surface across voice, typing and follow-ups.

| State | Visual treatment | Interaction and copy |
|---|---|---|
| Ready | Quiet core, restrained breathing | “Tap to talk”; microphone visibly inactive. |
| Starting microphone | Brief edge illumination | “Starting microphone…” until recognition starts. |
| Listening | Cyan rim; movement driven by measured input level | Show interim words; provide mute and end controls. |
| Thinking | One slow highlight, steadier silhouette | Name actual work, such as “Checking your calendar.” |
| Speaking | Warm interior light and gentle movement | Keep spoken text readable; show stop/pause. |
| Interrupted | Movement and light settle promptly | Preserve the new request and previous task context. |
| Paused | Stable companion, subdued rim | “Paused”; provide an explicit Resume control. |
| Needs detail | Smaller companion and prominent question | Ask one specific missing detail; preserve the draft. |
| Needs review | Calm background and readable action sheet | Show exact destination, content and action button. |
| Blocked | Neutral stable state | Preserve work and offer the relevant permission or connection action. |
| Finished | Brief, subtle completion response | Show a concrete receipt and the verified outcome. |

Use actual playback level only when it is available. Otherwise speaking animation represents the state, not an invented audio waveform. A task taking time can display an accurate update and cancellation control; do not invent completion percentages or estimated times.

Tap-to-interrupt is always discoverable. Show spoken-interruption hints only when the active configuration supports them. If a new request arrives while a previous action is completing, acknowledge it and preserve its place. Never duplicate a message send or other side effect to make the UI seem responsive.

Screen readers should announce meaningful state changes politely, without narrating every audio-level update. English and Hinglish content must wrap correctly. A recognition failure should preserve editable words where available.

## 7. Floating interaction contract

The collapsed floating control has a 56 dp visual diameter and a simplified glass ribbon surrounding the soft core. Use a recognizable silhouette without tiny facial detail or an “A.” Keep decorative glow modest so the control does not obscure underlying apps. Tap opens the panel; drag moves it; edge snapping and saved placement reduce repeated adjustment.

The compact panel uses the same identity, a truthful voice-status line, recent messages and the 76 dp microphone control. Include keyboard, expand and minimize controls with at least 48 dp targets. Its width fits the usable display, and its content scrolls without hiding the microphone. Opening the full app restores the same conversation and pending task. Typing uses the actual Android system keyboard. The panel responds to keyboard insets; do not build an illustrated keyboard into the overlay.

Distinguish idle, listening, task running and needs-attention states with both appearance and accessible labels. A pending task may justify a small indicator; do not invent unread counts. Consequential reviews expand into a readable sheet or full app so recipients and message text are never squeezed into the bubble panel.

Minimize, hide and end have distinct outcomes. Make microphone behavior clear when leaving the foreground. The design does not promise unrestricted background listening. Offer the floating feature’s setup where the user enables it, and accurately explain an edition restriction if the installed build lacks it.

## 8. Reusable states, permissions and outcomes

Use one family of rounded bottom sheets for permission explanations, account selection, contact disambiguation, calendar conflicts, final action review, attachment selection and destructive confirmations. Use full-height sheets for long transcripts and complex forms. System permission/account UI remains system-controlled.

Every meaningful surface needs loading, empty, partial-result, recoverable-error and unavailable states where relevant. Preserve the user's words and completed work during recovery. Label errors with the specific problem and one useful action: **Reconnect**, **Open settings**, **Retry source**, **Use typing** or **Cancel request**. A source failure should not erase the other sources' results.

Differentiate **Ready**, **Listening**, **Thinking**, **Speaking**, **Waiting for you**, **Draft ready**, **Submitted**, **Completed** and **Needs attention**. Pair visual state with text and accessible announcements. Do not use warm celebratory motion for an action awaiting approval. Do not show an always-green online badge, inaccessible low-contrast captions, indefinite decorative spinners or controls that only work through gestures.

Use “Ready on device” when local assistance is ready; use a provider-connected label only after authorization and connectivity are established. “Online” must not be a permanent decorative badge.

Microphone denial offers Open settings and Use keyboard. A restored permission returns to the saved request. Missing mailbox access offers the specific connection needed to finish the pending step. Unavailable WhatsApp previews explain the supported next step without implying access to all chat history.

Keep permissions separate from action review. Consent already stored and still valid does not generate a repeated introduction. Reviews name the action: Call, Send or Save event. Completion labels distinguish saved, submitted, waiting and failed. “Submitted to WhatsApp” is different from “Delivered”; delivery requires corresponding evidence.

## 9. Accessibility, older Android and feature boundaries

Reduced motion uses a static companion and 120–180 ms fades, with no continuous rotation or deformation. On an Android 10 class device, prefer layered or pre-rendered artwork and native transform/opacity animation. Limit simultaneous effects and avoid full-screen live blur. Keep a static rendering available while resources load. Profile the actual phone before claiming smooth performance.

The visual states do not override runtime capability. Current continuous-listening behavior differs by Android version; background transitions must report the real microphone state. Gmail/Outlook require provider setup and mailbox consent. WhatsApp access is limited to supported authorized previews and reply actions. The shared edition excludes the full edition’s notification listener and floating assistant. Screen designs should explain these boundaries only where relevant, rather than crowding the Home with technical detail.

Current conversation history is a rolling transcript, not a complete system of independent named threads. Current reminders support scheduling and cancellation; editing needs real scheduling work. Mobile selected-file/photo functions are limited and do not imply unrestricted document editing or vision. App-store requests are handoffs to supported listings/searches; an opened store does not mean an app was installed. These boundaries must remain visible in action wording and receipts.

## 10. Codex implementation order

1. **Establish the shared system.** Read current `AGENTS.md`, `HANDOFF.md` and the capability audit. Create shared color, spacing, typography, surface, button, field, sheet and status components. Preserve existing native actions, saved data and recovery behavior.
2. **Build the signature flow.** Implement the welcome companion, morph direction, spacious Home and the same voice/text conversation surface. Use the written dimensions and canonical copy. Connect the visual states to actual microphone, playback and task events.
3. **Connect action and recovery surfaces.** Restyle chat, task detail, calendar collection, contact selection, communication review and permissions around real data. Make each consequential action’s destination and outcome readable.
4. **Complete the utility pages.** Implement the remaining catalog using consistent list/detail/form components. Keep notes editable at 16 sp body size. Expose only controls backed by a working operation or clearly identified setup state.
5. **Complete the floating and lifecycle behavior.** Reuse the full edition’s native overlay/service, apply the simplified loop identity and preserve expand/minimize/hide/quit behavior. Verify actual microphone behavior during app switches and restoration.
6. **Package a reviewable build.** Check the representative acceptance flows below on the available Android versions, including the owner’s phone class. Produce the intended signed edition, identify source commit/version/edition, and record concrete remaining blockers and observed results in the handoff. State explicitly what was not verified.

## 11. Acceptance criteria

Acceptance is based on visible behavior and correct native outcomes, not on screenshots or passing a large number of isolated tests.

- **Identity and layout:** welcome, voice Home and floating control share the same companion. Home has one dominant microphone action and no dashboard grid. Utility pages prioritize content and standard-size editable text.
- **Usability:** the main microphone is 76 dp, the floating control is 56 dp and other interactive targets are at least 48 dp. Keyboard-safe actions, text scaling, screen-reader labels and contrast hold in actual rendering. Reduced motion retains every control and state.
- **Voice:** the visible Listening state begins with actual recognition. Stop/interrupt acts on real playback. A new turn preserves the conversation; unsupported configurations receive truthful recovery rather than a decorative listening animation.
- **Calendar and notes:** a meeting request missing information asks a useful follow-up, survives a restart and reaches the real review/save path. A dictated or typed note is visibly saved and readable after restart.
- **Contacts and communication:** matching a stored contact reaches the correct destination review. The selected mailbox or WhatsApp notification remains bound to its reply. Submission status is reported accurately and uncertain sends are not replayed automatically.
- **Resumable work:** a briefing with an unavailable source retains completed results, identifies the missing access and resumes that source without repeating completed effects. Home surfaces the relevant continuation.
- **Permissions:** a valid stored speech consent is reused, revocation is honored and returning from Android settings restores the pending request. Permission access and action approval remain separate decisions.
- **Floating:** on a supported full build, the icon drags, opens compact conversation, expands, minimizes, hides/restores and quits. Its microphone indication matches the real state and its position remains usable after rotation.
- **Edition and delivery:** the provided APK contains the capabilities shown for its edition. The release points to the reviewed source commit and identifies device/account checks still outstanding.

## 12. Research and source references

These references informed composition and interaction decisions; they are not templates to copy pixel-for-pixel or proof of Arman’s capabilities.

- [Gemini Live controls and conversation flow](https://support.google.com/gemini/answer/15274899?hl=en-gb): reference for spoken interaction controls, interruption and continuity.
- [Google I/O 2026 — Gemini interface updates](https://blog.google/innovation-and-ai/technology/ai/google-io-2026-all-our-announcements/): reference for fluid expressive motion, vibrant color, streamlined tools and an inline voice experience.
- [Apple Intelligence and conversational Siri](https://www.apple.com/in/newsroom/2025/03/apple-intelligence-features-are-now-available-in-india/): reference for clear active-assistant feedback, switching between voice and typing, and retaining conversational context.
- [Voice AI Assistant — Liquid Glass Button](https://dribbble.com/shots/27070369-Voice-AI-Assistant-Liquid-Glass-Button): visual reference for sculptural glass, a focused voice action and restrained surrounding controls.
- [Android accessibility defaults](https://developer.android.com/develop/ui/compose/accessibility/api-defaults): reference for accessible interaction targets and semantics. The Android implementation may use different UI technology while preserving those usability requirements.
- [Inspected Arman source at `536abd8`](https://github.com/faizangit123/Arman-ai/tree/536abd89c642ed1e013ff04c055e26e461bf4899): feature grounding for the screen catalog, including `App.tsx`, `Dashboard.tsx`, `MailConnections.tsx`, `MobileEngine.tsx`, `DesktopLink.tsx` and `HANDOFF.md`.

The user’s four supplied images remain the primary brief for color, welcome character and Home hierarchy. Generated boards are original design proposals. The repository audit and this handoff establish the feature boundaries and the work required to turn those proposals into a real mobile interface.
