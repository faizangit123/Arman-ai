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
