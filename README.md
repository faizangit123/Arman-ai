# Arman AI

A local-first personal secretary for a laptop or desktop. Type or dictate a command, watch its progress, and review drafted messages before handing them to your mail app or clipboard.

![Arman’s desktop command studio with an animated planetary horizon, request history, and voice and text dock](docs/command-studio.webp)

## Set up once

Install Git, Python 3.11 or later, uv, and Node.js 22 LTS or later with npm. Run these commands from the repository root. The backend uses one server process and creates its SQLite database on first startup.

```sh
uv sync --project backend --locked --extra voice
npm --prefix frontend ci
```

For a smaller, text-only installation, omit `--extra voice`. The three built-in quick actions work without an AI key. Natural-language commands require a configured provider.

Copy the example configuration on **macOS or Linux**:

```sh
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

On **Windows PowerShell**:

```powershell
Copy-Item backend/.env.example backend/.env
Copy-Item frontend/.env.example frontend/.env
```

In the running workspace, choose **Connect Gemini** under the admin profile, paste your AI Studio key, and choose **Test and save**. Arman tests one short request and switches the running provider after a successful reply. The key is saved in the local backend environment file. This explicit local provider selection takes precedence over an older shell key and provider selection.

For guided Gemini setup, run `uv run --project backend --no-sync python backend/setup_gemini.py` from the repository root and enter your Google AI Studio key at the hidden prompt. Existing unrelated settings are preserved. Restart the backend afterward.

For manual configuration, open `backend/.env` in a text editor. For Gemini, set `GEMINI_API_KEY` to your own key. The primary model is `gemini-3.8-flash`, with `gemini-3.5-flash-lite` as fallback for model availability, rate limits, and selected provider errors. Model IDs are configurable. To use Ollama, start your local Ollama service, pull a tool-calling model (for example, `ollama pull qwen3:8b`), and set `LLM_PROVIDER=ollama` and `OLLAMA_MODEL=qwen3:8b`. Restart the backend after changes.

## Start the workspace

Open two terminals **at the repository root**. Run one command in each.

**Terminal 1 — Python backend**

```sh
uv run --project backend --no-sync python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000
```

**Terminal 2 — desktop interface**

```sh
npm --prefix frontend run dev -- --host localhost --port 5173
```

Open [the workspace](http://localhost:5173). The first profile, **Me**, has the admin role. Use the profile menu to add a regular family profile. Stop each terminal with Ctrl+C.

## Try the five skills

| Try saying | What happens |
|---|---|
| “Open YouTube and search for beginner guitar lessons.” | Opens an encoded search URL on the backend desktop and offers a link in the workspace. |
| “Find dosa places near Connaught Place.” | Opens a places search. Related menu and recipe searches are available as links. |
| “Remind me to call the engineer tomorrow at 10.” | Saves the reminder under the active profile. Ask to list, complete, or delete it. V1 tracks reminders in the inspector. Scheduled notifications are a future feature. |
| “Save Ana as Mom, email ana@example.com.” | Saves contact information locally for that profile. |
| “Draft an email to Mom saying I’ll arrive late.” | Resolves the saved destination and shows the subject and body. Edit, approve, or cancel. After approval, choose the email or clipboard handoff. You send the message yourself. |

Tap the microphone to record and tap again to stop, or press and hold. Arman places the transcript in the command field for review. Recordings end after 60 seconds. The first voice command downloads the configured Whisper model (`base` or `small`, set through `WHISPER_MODEL`). Allow extra time and disk space on first use. The voice package uses PyAV for decoding. Missing dependencies, denied microphone permission, or download failures leave typed input available.

## Profiles, privacy, and pause

- Profile selection is designed for people sharing a trusted local desktop. Anyone with access to that desktop can select **Me**. Role checks protect application operations within the selected profile. Keep both servers bound to loopback. Add real authentication before exposing them to a network.
- Contacts, reminders, conversations, approvals, and activity belong to individual profiles. Admin controls manage profiles, global skill toggles, and pause/resume. Plan gating runs before model discovery and again before dispatch or approval.
- Speech transcription runs locally. Gemini receives command text and tool context, which may include personal information you type. Ollama runs inference on the configured server. Browser searches go to the selected external service.
- The pause switch blocks new commands and further tool dispatch, cancels outstanding model tasks, and blocks approval execution. An external action already launched may have completed. Pending approvals persist and can be cancelled while paused. Use a **single Uvicorn worker** for this desktop version.
- Local state lives in `backend/arman.db`. Stop the server before copying it for a backup. JSON diagnostic activity includes operation names, timing, run IDs and outcomes. The database also contains the command and draft text needed by the workspace.

## Where to make changes

| Path | Purpose |
|---|---|
| `backend/main.py`, `backend/migrations/` | FastAPI lifespan, migrations, seeding, startup recovery, and shutdown. |
| `backend/core/agent.py`, `llm.py` | Bounded agent loop, manual dispatch, durable approval decisions, async Gemini and Ollama adapters. |
| `backend/core/database.py`, `auth.py`, `logger.py`, `events.py`, `voice.py` | Owned records, local profile resolution, JSON diagnostics, per-profile event streams, and CPU transcription. |
| `backend/skills/` | Trusted, auto-discovered Python plugins. Each skill declares a name, description, Pydantic argument schema, risk level and minimum plan. |
| `backend/api/` | REST commands, workspace snapshot, approvals, voice, profiles, skills, system pause and WebSocket updates. Interactive API docs are available locally at port 8000 under `/docs`. |
| `frontend/src/components/`, `hooks/`, `lib/` | React command studio, Three.js presence with static fallback, GSAP transitions, recording, typed REST client and live state. |
| `frontend/src/styles.css` | Workspace layout, keyboard focus and reduced motion. The writing surface and DM Sans / Instrument Serif typography are in `orbit.css`. |

To add a trusted skill, add a Python module under `backend/skills/` containing a concrete `BaseSkill`. Its async `execute(args, ctx)` returns a `Result`. Always scope stored records to `ctx.user_id`. Declare `risk_level="requires_approval"` for gated actions and use a side-effect-free `prepare` to build the preview. V1's review card supports message/email drafts. A new approval payload shape also needs a matching review card. Disabled skills are excluded for every role. Regular unlimited users receive pro skills, while admin-only skills require the admin role.

## Verify

```sh
uv run --project backend --no-sync pytest -q backend/tests
npm --prefix frontend run build
```

The tests use temporary databases and controlled provider responses. They exercise discovery, CRUD, isolation, admin/plan gates, pause during a command, concurrent approvals, draft recovery, WebSocket origins, and voice failure handling. The frontend production build runs strict TypeScript checks. For hardware acceptance, test the microphone and animated core on the laptop you intend to use.

If the workspace shows **offline**, check that both terminals are running on their documented ports. If the browser opens but free-text commands fail, check provider settings; **Check reminders** can verify the local command path independently.

### Planner, messages and connected accounts

Arman reads `backend/.env` at startup. With a configured Gemini key the workspace opens directly. Choose **Planner** to see appointments, deadlines, imported text files and account connections. Local calendar bookings stay on this laptop. Name Google or Outlook in your request to use that calendar.

- “Find a free half hour on my local calendar tomorrow between 2 and 5, then book a project review.” Arman previews the times and checks for overlaps again on approval.
- “Draft a WhatsApp to Mom saying I'll arrive at 6.” Save Mom with her international number or supply a number starting with +. Review or edit the draft, approve, then choose **Open draft in WhatsApp** and press **Send** there. To summarize a personal WhatsApp conversation, import a UTF-8 text export in Planner or paste an excerpt.
- “Read the latest Outlook thread about the migration, summarize the action items and remind me to follow up on Friday.” When a cloud model is selected, content read for the request is passed to that model. Use Ollama for local inference.
- “Compare two prices with links and save the comparison under Purchases.” Gemini uses Google Search grounding. With Ollama, set `BRAVE_SEARCH_API_KEY` to enable web research. Prices reflect the sources available at search time.
- Import text or Markdown into a profile notebook, move it between folders by asking Arman, and download a copy in Planner. Imported files are copies. Workspace operations leave the originals on disk intact.
- Planner flags local reminders due within an hour and appointments starting within 15 minutes while the workspace is open. Use dated reminders for follow-ups. Enable **Watch inbox for new messages** on a connected account for minute-by-minute checks while the backend runs. A new message triggers a local notice. Reading a thread, sending mail or booking an appointment is a separate request.

**Optional Google and Outlook registration**

1. For Google, enable Gmail, Calendar, Drive, Docs and Tasks APIs in one Cloud project. Configure the OAuth consent screen and add your account as a test user if required. Create a Web application OAuth client with the exact redirect URI `http://localhost:8000/api/connections/google/callback`. Set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` in `backend/.env`.
2. For Outlook, register a Microsoft Entra app supporting the account types you use, add a Web redirect for `http://localhost:8000/api/connections/outlook/callback`, and set `OUTLOOK_CLIENT_ID` and `OUTLOOK_CLIENT_SECRET`. Allow delegated Mail.ReadWrite, Mail.Send, Calendars.ReadWrite, Tasks.ReadWrite and offline_access. An organization may require admin consent.
3. Restart FastAPI. From the intended local profile, select **Planner → Connect Google** or **Connect Outlook** and sign in on the provider's page. Disconnect removes that profile's saved refresh token. To revoke the grant at the provider, use your Google or Microsoft account permissions page.

Local profiles are for trusted people sharing one laptop. OAuth refresh tokens and imported documents live in the local SQLite database; protect the machine and database backups. Keep FastAPI bound to loopback. External actions use the profile’s approval settings and the permissions granted to each connection. If a provider response is interrupted, check that service before attempting the action again.

### Automatic actions

In **Planner → Connected accounts**, connect your Google or Outlook account and enable **Automatically execute my email, calendar, task and document requests** for that account. Arman can then carry out supported requests without an approval card. Disconnecting or replacing an account clears this permission.

For unattended work, try “Every 24 hours starting tomorrow at 9 am, send a Gmail to [address] with the subject Check-in and the message Ready for today's meeting?” Review the exact schedule, destination and content once. The backend runs the saved action while the laptop is awake, even when the browser is closed. Planner shows the outcome and a **Stop routine** button. The global Pause switch suspends delivery. After downtime, the scheduler runs at most one overdue occurrence and advances to the next interval. Daily and weekly intervals are fixed elapsed hours; local clock time can shift across daylight-saving changes. Scheduled routines carry their own authorization and can be stopped separately from automatic on-command execution.

### Send to a person you specify

Give Arman a saved contact name, relationship, email address or international number on each request. For example, “Email Mom that I arrived,” “Text +12025550123 that the meeting moved to 4,” or “Call Sam and say the delivery is at reception.” An ambiguous name requires a more specific destination. Calls play your supplied message using text to speech.

Google and Outlook handle email. For unattended SMS, voice or WhatsApp Business, enter your Twilio account SID and auth token in backend/.env. Set TWILIO_SMS_FROM and/or TWILIO_VOICE_FROM to provisioned sender numbers, including country code. Set TWILIO_WHATSAPP_FROM to a registered WhatsApp Business sender and TWILIO_WHATSAPP_CALL_FROM only for a sender enabled for WhatsApp Business Calling. Use bare international numbers, without the whatsapp: prefix. Bind these credentials to your local profile with TWILIO_PROFILE_ID. Set TWILIO_AUTOMATIC=true to execute your commands without individual approval, then restart FastAPI. Planner lists configured channels. Twilio usage charges and regional sender restrictions apply.

Personal WhatsApp keeps its reviewed draft handoff. Business free-form messages require the recipient's opt-in and an open customer-service window. This version sends free-form text; it does not initiate conversations with message templates. WhatsApp business calls require the recipient's prior call permission. A provider's accepted response means the request was submitted; delivery, call pickup and conversation are separate outcomes.

### Spreadsheet workspace

Open **Planner → Spreadsheets** to import an XLSX, legacy XLS or UTF-8 CSV. Each local profile has its own files and immutable revisions in SQLite. Download the original bytes, the current XLSX, a values-only XLS copy, or the active sheet as CSV. The download API also accepts a revision and a sheet name. CSV/XLS conversion is data-oriented. Keep the original for layout, formulas and formatting specific to the source format.

Speak or type requests in English, Hindi or Hinglish through the regular command dock. Examples:

- “Open Attendance.csv. Count distinct employees whose Status was Absent in December 2026.” Arman can inspect headers, filter dates and count distinct employees across attendance rows.
- “Meri attendance sheet mein exact duplicate rows hata do, phir monthly report bana do.” Review the workbook ID, current revision and operation before the edit. Ask for revision history or restore a specific revision. Restoring creates a new revision.
- “Create an expense tracker,” “compare Hours across these worksheets,” or “build a dashboard grouping revenue by representative.” Dashboards include a filterable data table, summary and chart. While the backend runs, the monitor rebuilds a linked dashboard after its source workbook revision changes.
- “Create a report of this week's completed Arman activities and email it to my manager.” Reports use Arman's activity log. Google and Outlook support verified workbook attachments up to 2.5 MB. Scheduled email can include an existing workbook or a fresh activity report for the day, trailing week or month to date.
- “Log new Outlook messages from this sender into a spreadsheet.” After approval, the monitor stores timestamp, sender, subject, excerpt and source ID. Planner provides a stop control. Gmail, Outlook and a configured Twilio WhatsApp Business inbox are supported. Polling checks up to 50 messages per poll; high-volume mailboxes require provider-side history sync for complete archival. Import selected spreadsheet attachments by message ID, then merge matching headers by workbook ID.
- “Import B2:F20 from this Google Sheet,” or “fill the empty range in this OneDrive workbook.” Supply the file ID, worksheet and range. Reconnect Google after enabling the Sheets API and reconnect Microsoft with delegated Files.ReadWrite permission. Cloud writes target an empty range, recheck for data and formulas and read back the results. Local version history covers local workbooks. Collaborative cloud changes can race with a write.

**Calculation and file limits.** Local imports accept 12 MB per file and 500,000 cells per worksheet. Pandas computes statistics on saved values. openpyxl stores formulas and formatting. For formulas with no cached result, recalculate the workbook in Excel before analyzing it. XlsxWriter creates new reports. The optional Windows native PivotTable path requires desktop Excel and `uv sync --project backend --extra excel-desktop`. It opens only an Arman-generated values report in a dedicated Excel process with macros and external-link updates disabled. Imported macros and encrypted workbooks require a separate unlocked, macro-free copy. Structural edits to complex formula or object-bearing workbooks can be refused to protect their references. The laptop backend must run for monitoring and scheduled delivery.

### Hands-free voice, memory and workflows

Open **Settings** in the sidebar to manage each profile’s saved preferences, quiet hours, trusted recipients and autonomy level. “Suggest only” previews actions. “Review each action” pauses tool execution. The automation levels enable approved account permissions, with a longer step budget at the highest level. The Activity panel includes notices and execution timings. The model connection test sends a small live probe to the configured provider. Supplying a valid Gemini key in `backend/.env` and restarting the backend configures Gemini for all sessions on this laptop.

Use the hands-free control in the command dock on a browser with speech recognition support. Choose English or Hindi and start a request with “Hey Arman”. The browser may process this audio online. You can interrupt spoken playback with the on-screen control. For local transcription use the regular record button with the voice extra installed. Text input works independently of microphone permissions.

Ask Arman to schedule a workflow for a time and weekday, or run it on new mail from a watched Google or Outlook inbox. Review the proposed workflow. Open Planner to inspect runs, change the schedule or disable it. Keep the laptop awake and the backend running. Inbox polling observes the newest message at each check and may coalesce bursts. Calendar availability queries need renewed consent after upgrading. Shared availability also depends on each attendee’s calendar permissions.

### Desktop and phone controls

Set `DESKTOP_FOLDER` to the working directory for document creation and file operations. Screen inspection sends an approved screenshot to your configured vision-capable model. Local time and resource checks can run without a language model.

For Android 8 or later, open `mobile/android` in Android Studio with Android SDK 35 and install the debug build on your phone. Connect by USB, authorize USB debugging, and run `adb reverse tcp:8765 tcp:8765`. In desktop Settings choose **Create pairing code**, then enter the code in the companion. Keep the companion open to receive handoffs or report battery status. It opens the phone’s SMS composer or dialer, where you complete the action. Use Android’s Share menu to send selected text to Arman.

An iPhone can use the web companion through a user-managed, authenticated private HTTPS tunnel to the laptop’s loopback port 8765. Open the tunnel URL in Safari and pair with the code. Forward only the companion port. Revoke paired devices from Settings. The companion does not ingest a personal WhatsApp inbox. Automatic outbound delivery uses a separately connected provider as described above.

OAuth refresh tokens are encrypted during startup and on subsequent writes. Back up the local database together with the wrapping key in the current user's ArmanAI data directory (`%LOCALAPPDATA%/ArmanAI/oauth.key` on Windows), or configure a persistent Fernet key using `ARMAN_VAULT_KEY`. Store the key separately from database backups. Documents, profile memory and history are ordinary SQLite data. Secrets explicitly configured in `backend/.env` remain local to that file.
