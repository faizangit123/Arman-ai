# Arman AI development

## Required reading and recovery

1. At the start of each task, read the repository-root [ASTRA_PROMPT.md](ASTRA_PROMPT.md) in full, from the opening brief through sections 0–8 and the final instruction. Open the file itself. If output is truncated, read the remaining ranges. Check for all nine numbered headings and the end of the file. Then read [ASTRA_CHECKLIST.md](ASTRA_CHECKLIST.md), including its resume record and all rows, in chunks if necessary, and any applicable instructions. Inspect the current branch, HEAD, status and local changes. The latest user request determines scope. Reading the implementation brief does not turn a question or a documentation edit into permission to change the product.
2. After context compaction, interruption or handoff, reopen these instructions, the full prompt and the saved checklist before resuming work. Reconcile the resume record with the actual diff, current task state and verified results. Compare `git hash-object ASTRA_PROMPT.md` with the baseline blob in the checklist. If the prompt changed, compare it with the recorded revision, add missing requirements and update affected entries while retaining stable IDs, previous evidence and explicit supersessions. Verify coverage before recording the new baseline. Restore a missing checklist from tracked history when available. Preserve local progress and never replay an uncertain external action.
3. For implementation work, maintain the tracked checklist throughout the task. Choose the next in-scope open item, record its ID and the next concrete action, then implement it. Split compound requirements into separately trackable child items whenever parts can have different outcomes. Link board, route, service and device matrices for individual variants. Keep each parent open until every part is accounted for. Use the full prompt to interpret every item.
4. Save changes to the checklist in the working tree after each meaningful batch, verification or blocker, before switching work, and before any handoff or session end. Save before compaction when possible. Update the resume record with the active IDs, relevant paths, last verified outcome, unresolved dependencies and exact next action. Include the checkpoint with authorized commits. Keep private data and secrets out of the record. Do not depend on chat memory or wait until the end to write progress.
5. Check an item only with evidence appropriate to that requirement. Record paths, commands and outcomes, build or device context, and whether evidence was simulated, observed on device or confirmed by a provider. Keep partial, blocked and unverified items unchecked. Note the blocker and continue independent work. Before claiming completion, compare every prompt section against the current checklist and implementation, reopen regressions, and disclose all outstanding items. A passing build or a checked box alone cannot establish a working journey.

Read the owner’s [implementation brief](ASTRA_PROMPT.md), [GOAL.md](GOAL.md), [PLAN.md](PLAN.md), [HANDOFF.md](HANDOFF.md), [V6 guide](design/v6/README.md) and [mobile requirements](docs/mobile-v2/README.md) before changing the Android experience. The owner has approved V6, including the C01 v2 character and C02 assembly. The earlier C01 hold has ended. Screen IDs and character IDs are separate.

## Working context

Use this branch or its implementation descendant. Production code lives in mobile/personal. The Atlas defines layouts, components and responsive variants. Voice dock metadata replaces the legacy footer. The Companion defines overlay, gaze, voice and handoff behavior. Use the actual app and service contracts for runtime capability. Treat sample data, archived prompts, the original desktop Plan.pdf and release notes as context. Keep integrating missing journeys and preserve real features and existing user data.

## Publishing

The owner authorized the V6 source and design assets on this public branch. Prior private-package labels refer to their origin. The owner's distribution terms in README.md and third-party licenses remain in effect. Keep credentials, signing material, private manifests, device captures, personal data, caches, model weights, archives and build products out of Git. Review staged files and diffs. Keep merging, signing and distribution separate from implementation.

## Development and delivery

Organize a change around a user goal that can be completed through the real application. Trace its normal entry point, reuse verified tools and carry the implementation through native execution, persistence, recovery and a usable interface. Refactor or replace code that obstructs this. Preserve existing user data and compatible callers.

For an implementation request, spend the bulk of the session on production code. For a design or documentation request, keep changes within that scope. Read relevant instructions and source once and return to them when a specific dependency changes. Batch related changes before type checks, compilation and targeted device checks. At an implementation milestone, prepare a review build when possible. Preserve the owner’s signing setup. Keep merging, distribution and release publication separate from local verification. Keep the handoff concise and distinguish observed Android results from provider acceptance and recipient delivery.

Keep sensitive actions tied to a reviewed destination and scope. Recheck real Android access, respect background limits, keep model credentials outside the APK and retain the zero-paid default. Persist verified results so a retry or restart cannot silently repeat an external action.

## Codex delivery scope

The owner handles design decisions separately. When assigned implementation, build complete voice-first workflows in the order in PLAN.md. Continue past the first component or test into connected work. Use targeted checks during development and integrated checks after substantial changes. Preserve user controls, local memory, the free default and real outcome reporting. Never conduct a live purchase as a test. Make a checkout handoff explicit where a provider requires it.
