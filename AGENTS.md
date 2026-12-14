# Arman AI development

Read [GOAL.md](GOAL.md), [PLAN.md](PLAN.md) and [the Android handoff](HANDOFF.md) before changing Android presentation. Use [the V2 guide](docs/mobile-v2/README.md) for current design decisions. Earlier boards, design prompts and release notes describe history. Never infer approval from an upload, filename, example screen or generated asset.

## Working context

Start from the V2 branch or its implementation descendant. Use HANDOFF.md for status, GOAL.md for the intended experience and PLAN.md for sequencing. The private design package supplies visual references. The existing Android source defines the behavior to preserve. The original desktop Plan.pdf, previous release notes and image-generation prompts are context only.

Keep the character review separate from the screen catalog. Character C01 approval affects subsequent character production. It does not block work on conversation, storage, controls, accessibility or provider integration. If an approved asset is missing, report the affected surface and continue independent work.

## Publishing

This is a public repository. Work on a separate branch for this migration. Review the staged file list and diff. Keep original art, backup ZIPs, personal data, credentials, signing keys, private manifests and build products outside Git. Load reference files from a separate local directory. Do not put private images into commits, issues, logs, CI artifacts or screenshots. Use only explicitly cleared assets for distribution. Preserve history and unrelated changes. Do not publish a release as part of documentation work.

## Development and delivery

Organize a change around a user goal that can be completed through the real application. Trace its normal entry point, reuse verified tools and carry the implementation through native execution, persistence, recovery and a usable interface. Refactor or replace code that obstructs this. Preserve existing user data and compatible callers.

For an implementation request, spend the bulk of the session on production code. For a design or documentation request, keep changes within that scope. Read relevant instructions and source once and return to them when a specific dependency changes. Batch related changes before type checks, compilation and targeted device checks. At an implementation milestone, prepare a review build when possible. Preserve the owner’s signing setup. Keep merging, distribution and release publication separate from local verification. Keep the handoff concise and distinguish observed Android results from provider acceptance and recipient delivery.

Keep sensitive actions tied to a reviewed destination and scope. Recheck real Android access, respect background limits, keep model credentials outside the APK and retain the zero-paid default. Persist verified results so a retry or restart cannot silently repeat an external action.

## Codex delivery scope

The owner handles design decisions separately. When assigned implementation, build complete voice-first workflows in the order in PLAN.md. Continue past the first component or test into connected work. Use targeted checks during development and integrated checks after substantial changes. Preserve user controls, local memory, the free default and real outcome reporting. Never conduct a live purchase as a test. Make a checkout handoff explicit where a provider requires it.
