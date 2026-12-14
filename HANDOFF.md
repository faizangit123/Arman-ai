# Android V2 handoff

## Current state · 14 December 2026

The owner is reviewing the design. This branch prepares the Android implementation. The app source is still the [1.25.1 baseline](https://github.com/faizangit123/Arman-ai/commit/d671a73b469499a0d271795f20232abb3d451243), version code 38. No V2 APK, runtime artwork, device acceptance or provider checkout has been verified here.

| Decision | Current instruction |
| --- | --- |
| Starting point | Use the latest V2 branch or a descendant that includes this handoff. The default branch can contain earlier instructions. Preserve unrelated work and live Android integrations. |
| Design | The owner approved the B01 Home direction and B01-A layout. Match the private reference files and check each export. The other viewport adaptations require separate review. |
| Next design decision | The owner reviews character C01 against Home. Hold later character production until approval. The independent screen C01 concerns task clarification. |
| Missing resources | C02_08 is the plain background. C02_09 is an assembled comparison. Check the seven layer edges, obtain real fonts and vector assets, and validate an actual rig. Listening and Gmail reply need new designs. |
| Scope | The private catalog covers 132 screen and journey entries, 26 motion entries and 8 character or brand entries. A catalog entry describes an intended state. Counts do not measure completion. |

## When Codex receives the implementation task

1. Use [the plan](PLAN.md) and [design guide](docs/mobile-v2/README.md). Inspect only the relevant references and existing code. The owner manages design generation separately.
2. Carry a real request from first launch through conversation, interruption, correction, execution and recovery. Preserve camera, keyboard and existing permissions. Work on independent parts while character approval or external access is pending.
3. Continue through [voice, search, booking and memory](docs/mobile-v2/VOICE_JOURNEYS.md). The existing news feed covers headlines. General mobile research, live fares, discount validation, payment and ticket issuance still need provider evidence.
4. Use [acceptance checks](docs/mobile-v2/ACCEPTANCE.md) at meaningful milestones. Record the tested revision, edition, observed results, remaining dependencies and next action. Keep this handoff short.

## Existing release evidence

[Current capability summary](docs/capability-audit.md) · [Installation and signing](docs/install-personal.md) · [Earlier Android release notes](https://github.com/faizangit123/Arman-ai/blob/f7742e930a73617fb09b2f62a966a0d386797984/HANDOFF.md)

Keep historical results attached to their original build. A successful emulator run does not establish physical audio interruption, current provider access or recipient delivery.
