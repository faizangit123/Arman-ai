# Arman AI

Arman is my personal AI assistant for Android and Windows. I use it for conversation, meeting preparation, reminders, notes and work with documents. Sensitive actions can require my approval.

## Android V2 design handoff

The [voice-first product brief](docs/mobile-v2/VOICE_JOURNEYS.md) covers natural follow-ups, live web research, tickets, discounts, approved purchases and on-device memory. These are planned Android capabilities.

[Product goal](GOAL.md) · [Implementation plan](PLAN.md) · [Design decisions](docs/mobile-v2/README.md) · [Route map](docs/mobile-v2/ROUTES.md) · [Acceptance checks](docs/mobile-v2/ACCEPTANCE.md)

Start with [the current handoff](HANDOFF.md) on `docs/android-v2-handoff` or a branch that includes it. Use the owner’s private reference pack separately. The public repository contains no current V2 design pack.

This branch prepares the Android redesign. The release described below still uses the earlier interface. The original desktop plan remains available. Earlier mobile design boards are preserved in Git history.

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
