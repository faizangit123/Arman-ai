# Android V2 implementation plan

Start from the existing checkout. Preserve the desktop implementation, release evidence, package names, signing continuity and user data. The current work covers documentation and design intake. Implementation and release remain open.

| Stage | Work | Exit evidence |
| --- | --- | --- |
| 1. Reference review | Resolve the character turnaround against Home. Review previously delivered layers in place. Check logo and dock consistency. | Owner decision on C01 and a versioned private asset inventory. Further character production waits for C01. |
| 2. Foundation | Measure the approved layouts, decide fonts, define reusable colors, spacing, typography and control states. Split view code from existing controllers without changing behavior. | Reference comparison at one matching viewport, plus compact and landscape checks. |
| 3. First usable flow | Native launch, optional onboarding, session restore, Home, camera, voice, keyboard and interruption. | Fresh install, denied permission, re-entry with an existing grant, interruption and text fallback work. |
| 4. Conversation and actions | Transcript, attachment review, plan, approvals, execution, partial completion, retry and history. | Demonstrate one editable action through a truthful receipt and safe restart. |
| 5. Remaining destinations | Wire the drawer and grouped destinations, preserve existing screens and permission recovery. | Every reachable legacy action has a working path or an explicit edition restriction. |
| 6. Android integration | Character renderer, floating assistant, widgets, notifications and launch resources. Develop the character in parallel with UI after approval. | Verify real renderer, gestures, reduced motion, lifecycle, overlay revocation and performance. |
| 7. Release | Check both editions against the previous installation, verify signatures, accessibility and real provider boundaries. | Record tested revision, comparisons, limitations and signed artifact evidence in HANDOFF. |

Use [the route map](docs/mobile-v2/ROUTES.md) to scope each change. Run relevant checks after coherent changes. Keep legacy runtime assets until their callers are migrated. Never mix a rejected design into a missing state. Preserve historical documents and tests.
