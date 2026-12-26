# Existing Android entry points

**[Product vision](../../GOAL.md#product-vision)** · [Architecture](../INTELLIGENCE.md#shared-intelligence-architecture) · [automatic provider and model selection](../INTELLIGENCE.md#automatic-provider-and-model-selection)

Use the same public research decision for speech, typing, chat and the floating companion. Keep settings samples isolated from ordinary web requests. Respect the active turn, grant and mode at dispatch and delivery. Clear stale captions on correction. Recheck every real action after a handoff. From AI Engine verify ordinary per-turn Llama selection, then exercise the distinct automatic public search choice. Neither control implies the other.

Share one scoped turn and task state across microphone, keyboard, notification, app and floating return. Preserve the original meaning when Android changes focus. Recheck permission and recover a denied microphone or overlay gracefully.

**[Voice-first execution](../NATURAL_CONVERSATION.md#voice-first-execution)** Use the shared conversation and task context from every voice entry point. Preserve original arguments and permissions through foreground changes, including during a spoken correction.

**[Reasoning, memory and dynamic tasks](../REAL_EXECUTION.md#reasoning-memory-and-dynamic-tasks)** Feed retained entry points into the same task-scoped memory and planning rules. An older fallback must preserve active constraints and cannot silently drop a requested branch.

Use the shared interpretation path for [natural conversation and implied requests](../NATURAL_CONVERSATION.md) across speech, typing, app return and overlay. Keep the active task identity. Treat shared or quoted content as material to interpret, never as independent authorization.

For [LLM-01 through LLM-05](../NATURAL_CONVERSATION.md#proving-the-model-improves-understanding), pass the final recognized turn, active goal and permitted context through the same model decision path from the app and floating companion. Keep stop and cancellation immediate. Prevent partial recognition from committing actions.

Under [LLM-06 through LLM-10](../NATURAL_CONVERSATION.md#shared-semantic-decisions-and-generated-replies), send every final natural-language turn to the same coordinator across launcher, app, microphone and overlay. Bind voice and captions to one current generated answer. Keep mute and stop immediate even while inference is busy.

For [MODEL-06 through MODEL-09](../ADAPTIVE_MODELS.md#android-qualification-and-automatic-selection), restore valid trial profiles at startup. Check the engine serving turns from the launcher, microphone and companion. A restored task must never repeat an external action to regenerate speech.

For [MODEL-10 through MODEL-13](../ADAPTIVE_MODELS.md#android-voice-qualification), connect each speech entry point to one turn revision and the active voice profile. Attribute final speech to its actual generator. A progress phrase or another task’s callback must never qualify the engine.

Apply [automatic free model selection](../ADAPTIVE_MODELS.md) to every inference entry point. Reuse a single local selection policy across voice, typing, tools and the floating companion. Preserve explicit privacy modes when resuming a task.

For [independent Android operation](../INTELLIGENCE.md#independent-android-use), every supported entry point must initialize local state and voice controls without probing a development host. Gate only the particular tool that needs internet, an account or a permission.

Route voice, keyboard, supported app handoffs and the floating companion through the same conversation and task identity under [intelligence, natural voice and autonomous execution](../INTELLIGENCE.md). Restore only authorized context and avoid replaying actions when an activity resumes.

Route public questions from Home, conversation and compact voice entry to [open-web voice research](../WEB_RESEARCH.md). Preserve explicit site launches and named news commands separately.

For the current implementation route supported launches, voice commands and compact returns through [the same live session](../ONLINE_FIRST.md#live-07--keep-speech-captions-and-the-mascot-together). Verify the requested destination, retain the active turn and distinguish launch acceptance from task completion.

Historical behavior from the 1.x releases. The numbers below identify legacy entry points and do not map numerically to V2 catalog IDs. Use this list to preserve functionality during migration. See [the V2 route map](ROUTES.md) for current implementation targets.

Personal overview is available from Home and the Your day menu. Upcoming events, source failures, active goals, pending decisions and completed results are read from the phone. The overview opens the selected task, meeting brief, reminder, memory or mail follow-up. In Android 1.23.0 it also opens Scheduled briefings. Each briefing shows its reviewed scope, next eligible run, current state and latest result. The shared sheet adapts its width on tablets and supports reduced motion. Screen numbers follow the original release sequence. Device checks are recorded against their APK in [HANDOFF.md](../../HANDOFF.md).

| Screen | Where to open it | Behavior in the signed source |
|---|---|---|
| 01 · Opening | Cold launch | Restores setup, conversation, pending tools and speech consent. Android draws the companion ribbon directly and observes reduced motion. |
| 02 · Welcome | New Android profile | Waits for Meet Arman or keyboard entry. |
| 03 · Personalize | Welcome → Meet Arman | Shows a name preview and saves the chosen name, language and spoken-reply preference. |
| 04 · Enable voice | Personalize → Continue | Offers Android microphone authorization or typing. System speech processing has separate consent. |
| 05 · Home | Open Arman after setup | Type, Talk and Recent share the conversation. Pending work supplies the continuation card and activity indicator. When calendar access is available, Home can prepare the next timed meeting directly. |
| 06 · Live voice | Talk | Shows a level-driven waveform while listening and native speech state during playback. Android requests audio focus for each utterance. Transcript expands without ending the session. Pause, interrupt or switch to typing. An active foreground session retries a disconnected or temporarily busy Android recognizer twice using the same recognition service. |
| 07 · Conversation | Type | The composer stays above the keyboard. Tool responses retain their task and outcome when recorded. |
| 08 · Recent | Home → Recent | Search the dated rolling transcript. A result returns to its position in conversation. Undated older messages retain their original text. |
| 09 · My day | Menu → My day | Today and Tomorrow combine Android calendar instances and scheduled reminders. Tap a timed event for its details, location and preparation. |
| 10 · Briefing | Ask Arman to prepare your day, or My day → Prepare my briefing | Goals collect actual source observations, highlight items to review and identify calendar openings. Open the saved result to review a preparation block or prepare a message. Manual source selection remains available. |
| 11 · Tasks | Home → Activity bell → Your goals | Select a goal for its dependency progress, source details, pending approvals, retry or cancellation. Home can resume a waiting goal. Open My checklists to manage individual items. |
| 12 · Event review | My day → New calendar event, or ask to schedule a meeting | The editable form saves its title, local time and duration. Both the form and conversation feed the calendar review and conflict check before writing. |
| 13 · Meeting brief | Menu → Meeting brief → Open latest meeting brief | Shows the saved sections, reads the brief aloud and links reminders and questions to the exact event behind the displayed brief. |
| 14 · Reminders | Tools → Reminders | Create a one-time, daily or weekly reminder with the Android date and time picker. Search the native schedule, start conversational collection or cancel an entry and verify removal. |
| 15 · Notes | Menu → My notes | Search, read, create, edit or delete SQLite notes. Make a reminder carries the selected note into a pending reminder. Choose a time by voice, text or Android’s picker and review it before scheduling. |
| 16 · Memory | Tools → Personal memory | Browse facts by type and saved relationship by role. Edits and removal use the original memory identity. |
| 17 · Contacts and calls | Menu → Actions → Contacts, or ask to call a contact | Search the Android address book, choose a saved phone number or email address and review the call or message. |
| 18 · Email reading | Check email → Browse inbox results | Shows the mailbox address on new lists. Reading a result verifies the selected account and retrieves available content. |
| 19 · Communication review | Prepare an email, call, SMS or WhatsApp reply | Review the intended destination and channel-specific action. Reopening Arman restores the saved draft for explicit review. |
| 20 · Scheduled mail | Connections → Gmail and Outlook | Shows account, due time and state. Waiting jobs can be cancelled. Check Sent reads the original account for possible matches after an uncertain submission. |
| 21 · WhatsApp previews | Full edition → WhatsApp previews | Shows current notification previews and whether Android supplies a reply action. A reviewed reply rechecks the notification identity. |
| 22 · Connections | Menu → Connections | Accounts, Android access, installed apps and the desktop link each have a separate entry. |
| 23 · Connection detail | Open a connection | Manage individual permissions or account authorization. Installed app buttons launch the exact Android label or report an ambiguity. |
| 24 · Tools and inputs | Menu → Notes, reminders and tools | Capture, Organize and Act lead to working phone tools. Selected text files show the filename and contents. |
| 25 · Shared text | Android Share → Arman | Edit or clear the incoming text, check it for scam indicators or summarize locally. |
| 26 · Settings | Home menu | Opens personal, voice, Android permission, display and accessibility settings. About reads the installed edition and version. |
| 27 · Voice and language | Settings → Voice and language | Shows languages Arman supports; marks recognition models Android reports as installed. Includes speed, preview, spoken replies and speech consent. |
| 28 · AI mode | Settings → AI Engine | Recommend Automatic with an authorized free online engine. Offer local-only, provider controls and separate optional desktop pairing. Display configured, reachable and actually active states distinctly. |
| 29 · Desktop link | Menu → Link a desktop | Pair, check battery, exchange supported requests or forget pairing. Requires the existing USB connection and desktop service. |
| 30 · Floating assistant | Full edition → Connections → floating assistant | Opens compact conversation; expand, minimize, hide, show, quit or drag to an edge. Android accessibility actions also move it between edges or heights. |

Voice quality depends on the installed Android recognizer and audio route. Mail reads and submissions require authorized accounts. Live WhatsApp replies require a current notification with a reply action. The sharing APK omits the notification listener, direct SMS and overlay.

**[Voice coverage and delivery](../ADAPTIVE_MODELS.md#voice-coverage-and-delivery)** Trace microphone, overlay, app return, notification and permission callbacks into the same task revision and voice outcome. Revalidate pending approval and restore the receipt safely after recreation.

**[Conversation accuracy](../NATURAL_CONVERSATION.md#reply-accuracy-and-conversation-memory)** Bind microphone, overlay, notification and Android-return events to the current conversation revision. Discard late answers and do not rerun an approved action on return.

**[Hinglish, memory and first response](../NATURAL_CONVERSATION.md#hinglish-memory-and-first-response)** Carry task revision and the pending field through recreation, overlay return and interruption. Ignore stale callbacks. Prevent an old approval from executing after the user switches accounts.
