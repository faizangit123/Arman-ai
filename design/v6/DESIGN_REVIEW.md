# Arman AI design review

**[Product vision](../../GOAL.md#product-vision)** · [Architecture](../../docs/INTELLIGENCE.md#shared-intelligence-architecture) · [automatic provider and model selection](../../docs/INTELLIGENCE.md#automatic-provider-and-model-selection)

Review automatic search, a manual recheck, source conflict and offline recovery at narrow widths and large text sizes. Confirm a natural Hinglish reply starts without a Play tap. Check cancellation, permission withdrawal and payment handoff without exposing private information. A single cited fact must look different from independent agreement. Review each state with long Hinglish captions on a small display.

Review the entire approved matrix. Compare opening, welcome, voice dock and floating return on real layouts. Inspect duplicate art, missing mascot, clipped controls, playback timing, visible recovery and the evidence behind completion.

**[Voice-first execution](../../docs/NATURAL_CONVERSATION.md#voice-first-execution)** Check ribbon, mascot, voice dock, captions and results against the approved references at compact, tall and large-text sizes. Record any duplicate art, clipping, overlap or incorrect action state.

**[Reasoning, memory and dynamic tasks](../../docs/REAL_EXECUTION.md#reasoning-memory-and-dynamic-tasks)** Review whether a correction is reflected in every visible and spoken answer. Flag wrong actors, stale subjects, ignored requests and missing replies even when validators pass.

Review [natural conversation and implied requests](../../docs/NATURAL_CONVERSATION.md) with incomplete speech, a change of mind and a correction. Check that captions, tool progress and the character reflect the latest turn consistently.

Review [LLM-01 through LLM-05](../../docs/NATURAL_CONVERSATION.md#proving-the-model-improves-understanding) with a new paraphrase and a mid-answer correction. Check that the right result replaces the old one, that the mascot stops obsolete speech and that any clarification asks only for the missing detail.

Review [LLM-06 through LLM-10](../../docs/NATURAL_CONVERSATION.md#shared-semantic-decisions-and-generated-replies) with unfamiliar user wording and variable generated answers. Interrupt at a surface change and confirm obsolete captions and audio disappear without replay.

For [MODEL-06 through MODEL-09](../../docs/ADAPTIVE_MODELS.md#android-qualification-and-automatic-selection), review actual generated speech, fallback transparency and selection after restart. Flag fixed replies or silent task completions even if the corresponding card looks correct.

Under [MODEL-10 through MODEL-13](../../docs/ADAPTIVE_MODELS.md#android-voice-qualification), review variable-length natural replies with a real speaker. Check interruptions, incorrect language and silent outcomes alongside visual alignment.

Review [automatic free model selection](../../docs/ADAPTIVE_MODELS.md) on compact screens and at large font sizes. Check that the reason for selection, upgrade size, cancellation and recovery remain readable without hiding voice controls.

Review [independent Android operation](../../docs/INTELLIGENCE.md#independent-android-use) with no paired host. Confirm the character, live captions, local controls and recovery messages fit compact and large screens when speech resources or internet are unavailable.

Review [intelligence, natural voice and autonomous execution](../../docs/INTELLIGENCE.md) with a real interrupted conversation. Check that the visible action, spoken status and live result agree across mobile widths and floating handoff.

Review [open-web voice research](../../docs/WEB_RESEARCH.md) with long multilingual titles, conflicting results, missing images and several citations. Check captions and dock controls remain usable.

Apply the [responsive matrix](../../docs/ONLINE_FIRST.md#live-08--adapt-every-android-surface) per screen and state. Compare loading, partial results, offline recovery and live answers. Record window dimensions, posture, font scale, keyboard and any blocked controls. Preserve the approved reference assets.

15 December 2026 · Private V7 export based on Git revision `4c36523`

**The V6 design is approved for implementation. Android still needs visual and functional review.** The package records approval of the B01 Home direction, B01-A portrait layout, C01 v2 character turnaround and C02 eight-layer assembly. The earlier request to wait for C01 and obtain a background is obsolete. Screen IDs C01 and C02 describe task flows, separate from the character IDs.

The private V7 package contains the design system, fonts, 3D model, renderer, motion tracks, a ten-second opening and the offline viewer. Preserve the approved silhouette, three spheres, lighting, motion timing and ivory ground. Keep controls native and show actual microphone, access and task state.

## Coverage

| Evidence | Interpretation |
| --- | --- |
| 132 screen and journey definitions | All resolve in the scripted viewer. Each has an interaction specification and an acceptance check. |
| 41 entries link reference images, 91 have no linked image | Use the component rules and interactive examples for the latter. Check material design gaps during implementation. A missing image link alone does not require a new board. |
| 26 motion entries, 20 expressions, 8 character or brand records | The package includes 27 animated takes including launch. The motion catalog and the take list serve different purposes. |
| 29 rows selected for the first Android review | The package flags 21 rows with related code. The V7 checklist adds 11 focus rows with three overlaps. The other 103 need inspection against existing features. |
| 0 of 132 rows with recorded Android acceptance | The original device sheet marks every row untested. Earlier releases and viewer tests cannot answer how V7 looks and behaves on a phone. |

The matrix singles out B01 for explicit layout approval and labels other rows proposed. V6 approval authorizes implementation as a whole. It does not establish individual sign-off on every device size, provider screen or Android behavior.

## Where the app stands

| Area | Found in the private source | Next check |
| --- | --- | --- |
| A · Launch and setup | Opening, name, account choices, access, speech sample and keyboard path | Restore the saved stage. Check denied access, skip, first draw and reduced motion. |
| B · Home and conversation | Measured Home, shared character, search drawer, quick settings, paper and peach chat bubbles, photo and history shortcuts, jump to latest | Compare Home and Listening at the same size. Check interrupted speech, scrolling and camera return. |
| C–E · Tasks, communications and daily tools | Shared lists, sheets, editors, activity and tools navigation, prepared reply and meeting reminder review | Check empty, loading, edit, cancel, offline, retry and interrupted states for each tool. |
| F–G · Settings and Android surfaces | Persistent still poses, refreshed Android access and channel state, compact controls, revised widget, overlay and notification resources | Check motion overrides, system revocation, overlay dragging, notification privacy and edition limits. |
| H–I · Research and travel | Local editable draft, date and time clarification, saved departure option, explicit Google handoff | Live research, sourced comparisons, supplier quotes, payment and tickets still require integrations. Viewer offers are examples. |
| J · Memory | Saved city controls, temporary chat, protected note files, import preview and checkpointed search | Verify separate retention rules, restore on a fresh device and deletion. A note file covers saved notes only. |

## How to use the review sheet

Filter [ANDROID_REVIEW.csv](ANDROID_REVIEW.csv) by status or ID. The review groups preserve the original priorities. The source column points to code for inspection. Record edition, device, OS, build, viewport, insets, text scale, motion preference, observed result and private evidence. Duplicate a row for a different configuration. An observation covers only the recorded path. Keep untested rows open and state any provider, edition or device limits.

Start at 412 × 892 dp. Check the Home body near (206, 437) with a 210 × 234 dp silhouette and voice control near (206, 801). Compare at the same animation time. Repeat at 320 × 568, 360 × 640, 432 × 960, 600 × 960 and 892 × 412 dp. Check TalkBack, 2× text, 48 dp targets, keyboard, cutouts and rotation. Distinguish the system bars from app content.

Sources in the private archive include `Reference/DECISIONS.md`, `V7_STATUS.md`, `Design/SYSTEM.md`, `Design/MOTION.md`, `Design/ANDROID_MATRIX.csv` and `V7_DEVICE_CHECKS.csv`. The GitHub snapshots inside the archive predate approval.

**[Voice coverage and delivery](../../docs/ADAPTIVE_MODELS.md#voice-coverage-and-delivery)** Review the first useful spoken phrase, caption timing, interruption, readable fallback and return to the correct task in compact and expanded layouts. Check English, Hindi and Hinglish.

**[Conversation accuracy](../../docs/NATURAL_CONVERSATION.md#reply-accuracy-and-conversation-memory)** Compare the requested meaning, visible result and heard words. Reject language drift, wrong-role questions, stale targets and speech implying an unverified result.

**[Hinglish, memory and first response](../../docs/NATURAL_CONVERSATION.md#hinglish-memory-and-first-response)** Check that the listener can answer a clarification without guessing who is asking. Verify natural phrasing, corrected destinations and responsive first use on compact screens.
