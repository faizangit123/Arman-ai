# Android screen implementation

Android 1.17.0 (28) uses the existing React Native app, native Android services and encrypted session checkpoint. Screen numbers refer to the [design handoff](Arman_AI_Design_Handoff.md). Several screens are sheets or contextual steps in a conversation. The table lists their entry points and behavior. Current device evidence and unresolved checks are in [HANDOFF.md](../../../HANDOFF.md).

| Screen | Where to open it | Behavior in the signed source |
|---|---|---|
| 01 · Opening | Cold launch | Restores setup, conversation, pending tools and speech consent together. The companion uses native transforms and observes Android reduced motion. |
| 02 · Welcome | New Android profile | Waits for Meet Arman or keyboard entry. |
| 03 · Personalize | Welcome → Meet Arman | Shows a name preview and saves the chosen name, language and spoken-reply preference. |
| 04 · Enable voice | Personalize → Continue | Offers Android microphone authorization or typing. System speech processing has separate consent. |
| 05 · Home | Open Arman after setup | Type, Talk and Recent share the conversation. Pending work supplies the continuation card and activity indicator. |
| 06 · Live voice | Talk | Shows listening, processing and playback states. Transcript expands without ending the session. Pause, interrupt or switch to typing. |
| 07 · Conversation | Type | The composer stays above the keyboard. Tool responses retain their task and outcome when recorded. |
| 08 · Recent | Home → Recent | Search the dated rolling transcript. A result returns to its position in conversation. Undated older messages retain their original text. |
| 09 · My day | Menu → My day | Today and Tomorrow combine Android calendar instances and scheduled reminders. Tap a timed event for its details, location and preparation. |
| 10 · Briefing | My day → Prepare my briefing | Pick sources, inspect results, resume missing reads, retry a source or save checked results as a note. |
| 11 · Tasks | Home → Activity bell | Lists ongoing work, requests awaiting input and dated outcomes. Older activity rows load as the list scrolls. |
| 12 · Event review | Ask to schedule a meeting | Collects missing fields; reviews calendar, start and duration; rechecks conflicts before writing. |
| 13 · Meeting brief | Menu → Meeting brief → Open latest meeting brief | Shows the saved sections, reads the brief aloud and links reminders and questions to the exact event behind the displayed brief. |
| 14 · Reminders | Tools → Reminders | Lists the Android queue chronologically with recurrence; starts conversational collection; verifies cancellation against the queue. |
| 15 · Notes | Menu → My notes | Search, read, create, edit or delete SQLite notes. Updates check the original and final values. |
| 16 · Memory | Tools → Personal memory | Browse facts by type and saved relationship by role. Edits and removal use the original memory identity. |
| 17 · Contacts and calls | Ask to call a contact | Resolves supported names and numbers, shows ambiguous matches and reviews the selected destination. |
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
| 28 · AI mode | Settings → AI Engine | Select Automatic, on-device, paired desktop or a configured private endpoint. A saved configuration is distinguished from a successful live connection. |
| 29 · Desktop link | Menu → Link a desktop | Pair, check battery, exchange supported requests or forget pairing. Requires the existing USB connection and desktop service. |
| 30 · Floating assistant | Full edition → Connections → floating assistant | Opens compact conversation; expand, minimize, hide, show, quit or drag to an edge. Android accessibility actions also move it between edges or heights. |

Voice quality depends on the installed Android recognizer and audio route. Mail reads and submissions require authorized accounts. Live WhatsApp replies require a current notification with a reply action. The sharing APK omits the notification listener, direct SMS and overlay.
