# Arman capability summary

Audit [open-web voice research](WEB_RESEARCH.md) separately from headline feeds. Record dynamic discovery, page reading, source comparison, automatic playback and failed access per provider.

Classify [live capabilities](ONLINE_FIRST.md) by the strongest observed result per provider and edition. Distinguish connected retrieval, source comparison, browser launch, provider confirmation and offline recovery. For each unsupported outcome give the missing dependency. Track real microphone evidence independently from typed input.

This summary separates the existing Android 1.25.1 baseline from the [V2 target](../GOAL.md). The baseline describes the source and prior release records. No new app behavior was tested during design preparation.

| Area | Existing baseline | What still needs evidence in V2 |
| --- | --- | --- |
| Voice and conversation | Speech sessions, typed fallback and meeting follow-ups. Earlier virtual microphone checks covered clipped speech and a follow-up. | Natural corrections across tasks, physical interruption, recovery from silence and conversation continuity across surfaces. |
| Local data | The app uses SQLite for chat, memory and other records. Saved facts and task state also use device storage. | Upgrade existing records safely. Verify forget, export, restore, temporary sessions, user separation and limits on remote context. |
| Personal work | Calendar, meeting preparation, reminders, notes, lists, reviewed routines and resumable goals have existing paths. | Recheck each path, denial recovery, partial failure, restart and correct task receipts through the new UI. |
| Communication | Contact review, mail adapters and an Android handoff exist. Full edition includes supported notification replies and single-segment SMS. | Verify permission scope, destination, provider result and edition restrictions separately. A prepared draft is still a draft. |
| Research | Android has a native headline reader. The backend offers a separately configured web research skill with provider controls. | General live Android search, source retrieval, current prices and follow-up comparisons need their own integration and verification. |
| Booking and payment | Calendar scheduling is separate from commercial reservations. | No end-to-end ticket merchant, discount, payment or ticket issuance is verified. Use authorized test facilities and never charge a real account during testing. |
| Visuals and ambient UI | Earlier Android visuals, the native companion, widget and full-edition overlay have existing code. | Confirm the V2 renderer, character, safe areas, drag and hide, revocation, motion quality, resource use and accessibility on real devices. |
| Distribution | Earlier releases have full and sharing editions with a common app identity. Windows has its own installation path. | Preserve data, signing continuity and edition boundaries. Test an actual upgrade and inspect each package before release. |

## Evidence and next steps

- [Earlier capability records, including Windows](https://github.com/faizangit123/Arman-ai/blob/f7742e930a73617fb09b2f62a966a0d386797984/docs/capability-audit.md) and [release observations](https://github.com/faizangit123/Arman-ai/blob/f7742e930a73617fb09b2f62a966a0d386797984/HANDOFF.md) preserve prior limitations and results. Use them for a specific historical question.
- [Existing Android entry points](mobile-v2/ANDROID_ENTRY_POINTS.md) and [V2 routes](mobile-v2/ROUTES.md) connect current behavior to planned work.
- [Acceptance checks](mobile-v2/ACCEPTANCE.md) define the evidence to collect. Update a row only with the source revision, test environment, edition, outcome and open limitations. Keep secrets and personal data out of the record.
