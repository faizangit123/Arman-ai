# Arman AI

Arman is my personal AI assistant for Android and Windows. I use it for conversation, meeting preparation, reminders, notes and work with documents. Sensitive actions can require my approval.

## Private personal project

I maintain this repository for my own use. I do not grant permission to copy, redistribute, publish or build a separate assistant using my original code or assets. Third-party components remain subject to their respective licenses.

## Owner’s reference

The Android app uses React Native and TypeScript. The Windows app uses Electron, React and a bundled Python backend.

For people I invite to test the app, I can share the signed **Arman-share.apk** directly. It works with text I explicitly share, reviews communication drafts and exports my calendar to Excel. The full personal edition adds opt-in priority notifications, supported WhatsApp notification replies, single-segment SMS sending and a floating conversation panel. Tester distribution grants access to the app binary only. The source repository stays private.

Windows starts with local inference enabled and paid AI usage locked. In Settings, AI Engine shows which Ollama models this PC can run. Android includes its own offline chat model and can also use Ollama on my paired PC over USB.

- [Installation and release checks](docs/install-personal.md)
- [Verified capabilities and remaining limitations](docs/capability-audit.md)

Personal API keys, signing credentials, local databases and generated release files stay outside Git.
