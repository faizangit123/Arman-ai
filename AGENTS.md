# Arman AI development

Read [GOAL.md](GOAL.md), [PLAN.md](PLAN.md) and [the Android handoff](HANDOFF.md) before changing Android presentation. Use [the V2 guide](docs/mobile-v2/README.md) for current design decisions. Earlier boards, design prompts and release notes describe history. Never infer approval from an upload, filename, example screen or generated asset.

## Publishing

This is a public repository. Work on a separate branch for this migration. Review the staged file list and diff. Keep original art, backup ZIPs, personal data, credentials, signing keys, private manifests and build products outside Git. Load reference files from a separate local directory. Do not put private images into commits, issues, logs, CI artifacts or screenshots. Use only explicitly cleared assets for distribution. Preserve history and unrelated changes. Do not publish a release as part of documentation work.

## Development and delivery

Organize a change around a user goal that can be completed through the real application. Trace its normal entry point, reuse verified tools and carry the implementation through native execution, persistence, recovery and a usable interface. Refactor or replace code that obstructs this. Preserve existing user data and compatible callers.

Spend the bulk of a session on production code. Read relevant instructions and source once and return to them when a specific dependency changes. Batch related changes before type checks, compilation and targeted device checks. Build and sign a release when a meaningful workflow is ready. Keep the handoff concise and distinguish observed Android results from provider acceptance and recipient delivery.

Keep sensitive actions tied to a reviewed destination and scope. Recheck real Android access, respect background limits, keep model credentials outside the APK and retain the zero-paid default. Persist verified results so a retry or restart cannot silently repeat an external action.

## Codex delivery scope

The owner handles design decisions separately. When assigned implementation, build complete voice-first workflows in the order in PLAN.md. Continue past the first component or test into connected work. Use targeted checks during development and integrated checks after substantial changes. Preserve user controls, local memory, the free default and real outcome reporting. Never conduct a live purchase as a test. Make a checkout handoff explicit where a provider requires it.
