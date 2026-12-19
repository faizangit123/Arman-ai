# Arman AI

The V6 target includes [open-web voice research](docs/WEB_RESEARCH.md). Ask a natural question on any public topic and hear a sourced answer without choosing websites or tapping Play. Coverage depends on accessible evidence and provider availability.

## Online-first Android target

Arman should check changing facts live and speak sourced, time-stamped results in English or Hinglish. Private on-device tasks remain usable offline. The [online-first requirements](docs/ONLINE_FIRST.md) define the target for live search, shopping, travel, voice and responsive V6 layouts. Check the [handoff](HANDOFF.md) for observed support and remaining limitations before relying on a capability.

Arman is my personal AI assistant for Android and Windows. I use it for conversation, meeting preparation, reminders, notes and work with documents. Sensitive actions can require my approval.

## Android · approved V6 design

Start with the [Codex implementation prompt](ASTRA_PROMPT.md), [current handoff](HANDOFF.md), [goal](GOAL.md) and [plan](PLAN.md). Work in [mobile/personal](mobile/personal). The app source incorporates the previously separate V6 implementation work. Matching every reference and verifying live providers are still in progress.

Open the [V6 guide](design/v6/README.md) for the offline viewers, editable artboards, character assets and voice behavior. Download this branch or clone it to view the interactive HTML locally. GitHub's file viewer displays source. The route map and acceptance requirements in [docs/mobile-v2](docs/mobile-v2/README.md) remain useful for features absent from individual artboards.

The release history below predates this work. This branch does not publish a new release.

## Ownership and distribution

I maintain this repository for my own use. I do not grant permission to copy, redistribute, publish or build a separate assistant using my original code or assets. Third-party components remain subject to their respective licenses.

## Android 1.25.1 reference

The default branch is `main`. Android 1.25.1 uses version code 38. Both APK editions come from the same source commit and use the owner's release certificate. [Downloads, checksums and installation](docs/install-personal.md)

Home has keyboard, microphone and voice controls. The bell opens activity. Use the top-right menu for conversation history, memory, calendars, recurring work, connected accounts and phone tools. Setup requests microphone access only if you choose voice. [Existing Android entry points](docs/mobile-v2/ANDROID_ENTRY_POINTS.md)

The Android app uses React Native and TypeScript. The Windows app uses Electron, React and a bundled Python backend.

For people I invite to test the app, I can share the signed **Arman-share.apk** directly. It works with text I explicitly share, reviews communication drafts and exports my calendar to Excel. The full personal edition adds opt-in priority notifications, supported WhatsApp notification replies, single-segment SMS sending and a floating conversation panel. Tester distribution grants access to the app binary only. The repository is publicly visible. The owner keeps the working design package separately.

Try **What is my next meeting?**, then **Aur woh kahan hai?** during the same conversation. You can also say **Schedule a meeting tomorrow** and supply the title and time in later turns. Settings includes voice language and system-speech consent.

Windows starts with local inference enabled and paid AI usage locked. Android supports a configured private online service, the bundled offline model on compatible phones and Ollama on the paired PC over USB.

- [Installation and release checks](docs/install-personal.md)
- [Capability summary and remaining work](docs/capability-audit.md)
- [Android handoff and next steps](HANDOFF.md)
- [Historical desktop MVP plan](Plan.pdf) · For Android use [PLAN.md](PLAN.md).

Personal API keys, signing credentials, local databases and generated release files stay outside Git.
