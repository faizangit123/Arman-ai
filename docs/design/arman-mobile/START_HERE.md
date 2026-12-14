# Historical mobile design material

This document is archived. For current Android work start with the [V2 design guide](../../mobile-v2/README.md) and [implementation plan](../../../PLAN.md). Earlier design, prompt and publishing instructions below are preserved for context only.

---

# Start here — Arman AI mobile redesign

This is the complete design package requested by the owner on 6 December 2026: eight final screen boards, a transparent floating-assistant icon, four supplied references, generation prompts and specifications for 30 app surfaces.

The design audit used source commit `536abd8`. Compare its capability notes with the current source before implementation. These files define the target experience; they do not mean the redesign has already shipped in an APK.

## Read in this order

1. Read the current repository [AGENTS.md](../../../AGENTS.md), [Android handoff](../../../HANDOFF.md) and [capability audit](../../capability-audit.md).
2. Read [Arman_AI_Design_Handoff.md](Arman_AI_Design_Handoff.md) for every screen, measurements, interaction states, accessibility, feature boundaries and acceptance criteria.
3. Open [Board 01](boards/01-signature-experience.png) for Welcome, Home, Listening and Speaking.
4. Open the **final [Board 08](boards/08-motion-and-floating.png)** for startup and floating behavior. It ends the introduction at Welcome, then shows Home after setup.
5. Use [the gallery](README.md) and Boards 02–07 for the remaining screens.
6. Read [CODEX_PROMPT.md](CODEX_PROMPT.md), then implement from the current source.

The written handoff governs behavior and measurements when a generated board differs. Welcome holds until **Meet Arman** is selected. Personalization and permissions wait for explicit user choices. Mockup account names, versions and status indicators are illustrative and must come from real runtime state.

## Implementation priorities

- Establish shared colors, typography, spacing, buttons, fields, sheets and status controls. [Design tokens](design-tokens.json) are provided as a reference.
- Build Welcome, the spacious voice Home and one continuous voice/text conversation.
- Connect visible listening, speaking, thinking and task states to real events.
- Complete calendar, contacts, communication review, tasks, notes, memory, connections and utility pages using the same system.
- Preserve saved conversations, partial requests, selected contacts/messages and valid permission consent.
- Reuse the full edition's native floating implementation and accurately represent full/shared edition availability.
- Produce a reviewable APK with its source commit, version, edition, screenshots and observed verification results.

## Asset roles

- `boards/`: flattened visual references. Build real components; do not display entire boards as the app UI.
- `assets/arman-floating-icon.png`: separate RGBA artwork candidate with transparent surroundings. Prepare appropriate runtime sizes during implementation.
- `references/`: the four owner-supplied references, mapped in the handoff. Reference 03 records the previous UI; it is not the target.
- `source/`: generation briefs and the final storyboard revision, useful for later visual work.
- `archive/`: the superseded first Board 08. It is retained for completeness and must not guide implementation.
- [ASSET_MANIFEST.json](ASSET_MANIFEST.json): byte counts, dimensions and SHA-256 hashes for package files.

The package contains no APK, executable animation, editable Figma file, signing credentials or connected-account data. The startup sequence is documented through a storyboard and motion specifications.
