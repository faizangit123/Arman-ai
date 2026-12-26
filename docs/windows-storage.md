# Windows storage for Arman V6

**[Product vision](../GOAL.md#product-vision)** · [Architecture](INTELLIGENCE.md#shared-intelligence-architecture) · [automatic provider and model selection](INTELLIGENCE.md#automatic-provider-and-model-selection)

Keep the checkout, dependencies, models, SDKs, emulator images, caches, builds and sanitized test evidence on D using scripts/Use-ArmanD.ps1. Check resolved locations before large downloads. Do not fall back to C. Verify Android works when this PC is off.

Keep audit screenshots and sanitized event timings on D outside Git. Use an isolated emulator for fresh installs. Record the tested package identity and audio availability. Never store service secrets with evidence.

**[Voice-first execution](NATURAL_CONVERSATION.md#voice-first-execution)** Preserve the 108, 116, 120 and 136 source snapshots, completed model diagnostics, dependencies, builds, SDK, emulator and caches on D. Reuse verified files and keep weights, local reports and signed artifacts outside the public repository.

**[Reasoning, memory and dynamic tasks](REAL_EXECUTION.md#reasoning-memory-and-dynamic-tasks)** Use D for temporary model artifacts, benchmarks and build caches. Record contention explicitly. Keep raw transcripts, private identifiers and weights outside Git and avoid competing large model processes.

For [natural conversation and implied requests](NATURAL_CONVERSATION.md), keep synthetic evaluation sets, local inference artifacts and redacted comparison logs on D. Keep private transcripts, credentials and personal voice recordings out of Git.

For [LLM-01 through LLM-05](NATURAL_CONVERSATION.md#proving-the-model-improves-understanding), keep local model comparisons, frozen test inputs, temporary model caches and redacted traces on D with the existing storage setup. Publish only sanitized summaries. Keep private speech and downloaded weights outside Git.

Under [LLM-06 through LLM-10](NATURAL_CONVERSATION.md#shared-semantic-decisions-and-generated-replies), keep stronger-model downloads, conversion files, evaluation artifacts and runtime caches on D during development. Verify free space before trials and keep model weights, private transcripts and recordings out of Git.

For [MODEL-06 through MODEL-09](ADAPTIVE_MODELS.md#android-qualification-and-automatic-selection), reuse the [verified development artifact](PHONE_MODEL_CATALOGUE.md#qwen3-4b-android-artifact) on D. Keep model caches and redacted trial outputs there. Android must resolve its own app-private file without a workstation dependency.

For [MODEL-10 through MODEL-13](ADAPTIVE_MODELS.md#android-voice-qualification), keep development speech-test fixtures and sanitized measurements on D. Store eligibility privately on the phone. Keep microphone recordings, personal transcripts, model weights and device evidence outside Git.

For [automatic free model selection](ADAPTIVE_MODELS.md), store development weights, conversion tools, caches and benchmark logs on D. Keep runtime selection, optional downloads and rollback on the handset. Exclude weights and private evaluation data from Git.

Under [independent Android operation](INTELLIGENCE.md#independent-android-use), the D drive rule applies to Windows development and review assets. The installed Android app keeps runtime models and state on the phone. Never require a Windows path, shared drive or development machine at runtime.

For [intelligence, natural voice and autonomous execution](INTELLIGENCE.md), place candidate weights, runtime binaries, model caches, evaluation outputs and temporary downloads on D. Check space, licensing and compatibility before fetching a candidate. Keep the verified fallback available and exclude sensitive traces from Git.

For [open-web voice research](WEB_RESEARCH.md), keep provider dependencies, temporary page data and permitted caches on D. Limit retention and preserve original retrieval times. Exclude private input, raw response captures and credentials from Git.

On the owner's Windows workstation, start every terminal or Codex shell command that runs tools with the following lines. Use the physical checkout even when the sidebar opens through a directory junction.

~~~powershell
Set-Location -LiteralPath 'D:\Projects\Arman-AI-V6' -ErrorAction Stop
. .\scripts\Use-ArmanD.ps1
~~~

The script sets process variables for child tools. Use it again in each new shell. The build and model scripts also invoke it in this checkout. The generic repository remains portable for contributors on other machines. If the drive is offline, full, redirected or unwritable, stop the affected operation and report it. Never create a replacement cache in the Windows profile or fall back to C. Restore access to D before continuing.

| Files | Location |
| --- | --- |
| JavaScript dependencies | Each package's `node_modules` in the D checkout |
| Backend dependencies | `backend\.venv` in the D checkout |
| Verified mobile GGUF | `.arman-android\models` in the D checkout |
| JDK, Gradle wrapper distributions and artifacts, local Maven artifacts | `D:\AV7-build\toolchain`, `gradle` and `m2` |
| Android SDK including NDK and CMake | `D:\AV7-build\sdk` |
| Android Studio SDK, emulator binaries and system images | `D:\AV7-build\studio\Sdk` |
| Emulator definitions, disks and snapshots | `D:\AV7-build\avd` and `D:\AV7-build\emulators` |
| Build temporary files and Metro cache | `D:\AV7-build\tmp` |
| npm, Electron, Python, uv, browser downloads and model caches | `D:\AV7-build\cache` |
| Ollama models and Whisper snapshots | `D:\AV7-build\cache\ollama` and `D:\AV7-build\cache\huggingface\hub` |

Use the existing toolchain. Inspect the effective paths before installing anything. Check project and user configuration for overrides, including `local.properties`, `.npmrc`, Gradle init scripts, alternate virtual environments and custom model directories. Keep per-machine paths out of tracked application settings. Use D explicitly for new tools and redirect their download, extraction, package, compilation and model caches. Do not change Windows-wide temporary folders, relocate credentials or copy signed releases into source control.

~~~powershell
Get-PSDrive -Name D
npm.cmd config get cache
uv cache dir
python -c "import tempfile; print(tempfile.gettempdir())"
Get-Item Env:JAVA_HOME,Env:GRADLE_USER_HOME,Env:ANDROID_HOME,Env:ANDROID_AVD_HOME,Env:HF_HOME,Env:OLLAMA_MODELS
emulator.exe -list-avds
~~~

Run only missing setup steps or repeat them after relevant lockfile changes. Use `npm.cmd ci --prefer-offline --no-fund --no-audit` in `mobile\personal`, `frontend` and `desktop`. At the root run `uv sync --project backend --locked --all-extras` and `& .\mobile\personal\prepare-model.ps1`. Check the exit code after each command. Use the checked-in Gradle wrapper in `mobile\personal\android`. Preserve the pinned model revision and hash. For an existing Ollama server, check its own model directory before pulling. Restart the server with the D environment if needed.

Some old paths in the user profile are compatibility junctions. Check `Get-Item -Force` and its `Target` before changing anything. Deleting files through a junction deletes the live D data. Never run recursive cleanup through these paths. Keep ADB trust files, signing keys, logins and unrelated Windows data in their original private locations. The app's Android sandbox lives inside the emulator disk or on a physical device.

**[Voice coverage and delivery](ADAPTIVE_MODELS.md#voice-coverage-and-delivery)** Keep model files, standalone probe results, build logs and Android caches on D. Record only redacted measurements and source references in the checklist. A D-drive model download supplies workstation evidence only.

**[Conversation accuracy](NATURAL_CONVERSATION.md#reply-accuracy-and-conversation-memory)** Store frozen comparisons, warm and cold timings and synthetic evaluation logs on D. Keep private recordings, model weights and generated test artifacts outside Git. Record only redacted results and reproducible fixture descriptions.

**[Hinglish, memory and first response](NATURAL_CONVERSATION.md#hinglish-memory-and-first-response)** Keep timing traces, model caches and diagnostic snapshots on D. Preserve redacted aggregate timings in Git. Separate workstation model load time from Android speech latency.
