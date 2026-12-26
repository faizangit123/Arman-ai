# Android comparison and acceptance

**[Product vision](../../../../GOAL.md#product-vision)** · [Architecture](../../../../docs/INTELLIGENCE.md#shared-intelligence-architecture) · [automatic provider and model selection](../../../../docs/INTELLIGENCE.md#automatic-provider-and-model-selection)

Compare each spoken claim with its attached evidence and the current question. Verify Hinglish pronunciation and caption timing after automatic search. Interrupt or revoke access to check that obsolete results never reach audio or motion. Confirm payment separately. Compare the heard Hinglish reply to the meaning of the original passage. Test faithful paraphrases and reversed explanations.

Verify one 3D character from welcome to home, responsive gaze in both surfaces, speech-synchronized motion and interruption. Include small screens, large text and reduced motion.

**[Voice-first execution](../../../../docs/NATURAL_CONVERSATION.md#voice-first-execution)** Confirm a complete voice journey reaches a verified result, a correction updates the right task and an interruption prevents late speech. Record actual evidence separately from preview behavior.

**[Reasoning, memory and dynamic tasks](../../../../docs/REAL_EXECUTION.md#reasoning-memory-and-dynamic-tasks)** Fail review when an answer recalls a replaced topic, attributes the listener’s plan to Arman or presents a pending branch as complete. Verify interruption on actual audio.

Review [natural conversation and implied requests](../../../../docs/NATURAL_CONVERSATION.md) on an interrupted follow-up. The prior spoken line and its animation must stop together while the revised request stays active.

For [LLM-01 through LLM-05](../../../../docs/NATURAL_CONVERSATION.md#proving-the-model-improves-understanding), require evidence that the displayed selection, spoken target and actual tool arguments agree after a correction. Check both full-screen and floating modes with unfamiliar wording.

For [LLM-06 through LLM-10](../../../../docs/NATURAL_CONVERSATION.md#shared-semantic-decisions-and-generated-replies), review a real generated utterance and its source observation. Check factual values, speech synchronization and live cancellation independently of scripted previews.

For [MODEL-06 through MODEL-09](../../../../docs/ADAPTIVE_MODELS.md#android-qualification-and-automatic-selection), verify physical speech, actual engine identity and corrected content through both app and companion. A successful preview cannot close the Android checklist.

For [MODEL-10 through MODEL-13](../../../../docs/ADAPTIVE_MODELS.md#android-voice-qualification), verify the current answer is heard once and that interruption immediately stops audio and corresponding movement. Check intentional silence separately.

During [automatic free model selection](../../../../docs/ADAPTIVE_MODELS.md), verify the character stays responsive under inference load and stops stale speaking cues when interrupted. Include frame timing alongside phone measurements.

Include [independent Android operation](../../../../docs/INTELLIGENCE.md#independent-android-use) in the character review. Confirm offline launch, actual phone playback cues and the transition from a pending web step to local speech.

Check [intelligence, natural voice and autonomous execution](../../../../docs/INTELLIGENCE.md) during a real spoken interruption. Verify that stale captions and speaking motion stop together and that the corrected outcome is shown.

During [open-web voice research](../../../../docs/WEB_RESEARCH.md), compare mascot motion and captions with audible playback. Verify a new question stops the prior reply.

## Evidence recorded for V6

The pinned GitHub handoff and relevant source files were inspected. The package uses a local reconstruction of the touched files for patch tests. The 57 original reference hashes match the earlier manifest under Boards. The six recent boards are retained separately at the top of Boards. The generated contract covers 132 unique screen and journey IDs, 26 motion entries and eight distinct character or brand catalog entries. The 20 expressions have dedicated takes. Twelve opening checkpoints cover 10,000 ms without a timeline gap.

Host checks cover setup, controller behavior, geometry, recognition, interruption, guarded reply review, reminder follow-ups and invalidated events. The notification adapter runs against simulated providers. The offline viewer test uses a simulated document. It visits every screen and checks control destinations, launch, gestures, pause, text, mail review, price invalidation, uncertain checkout, memory clearing and the motion registry. Its 64 geometry scenarios measure the Home and voice stage. They do not render 132 screens in a real browser.

The offline graphics check compiled the two stage shaders in an OpenGL ES 3 context and rendered the 20 labeled expressions. Viewer/test-performance.cjs samples 2,600 switches including interruptions during the turn. Its bound applies to yaw sampled at 60 Hz, never to a device performance guarantee. The review video is 900 × 1600, 60 fps and 3,384 frames. The first 600 samples show launch. Compare the 12 keys to Direction/Opening.mp4 and the film's labeled states to Design/chapters.json.

The reference B01-A body is 209.89 × 234.45 dp. Recheck against a 412 × 892 dp capture. Both visual and functional Android acceptance remain open. No Android SDK build, release signing, live service, physical device or full browser layout test is represented by this report.

## Evidence to collect

Use a private test checkout and synthetic accounts. For each checked route record catalog ID, reference version, app commit, edition, Android version, model, window dp, density, insets, font scale, motion preference, locale, permission state, service result, playback milliseconds, actual capture path, expected capture path, pixel report and reviewer. Do not check screenshots or private media into the public repository.

1. Verify clean install, skipped setup, saved-stage restoration, process restart and upgrade with existing data. Confirm returning Home never repeats setup. Deny each permission. Allow it later and check that granted access does not prompt again.
2. Capture 360 × 640, 412 × 892, 432 × 960, 600 × 960 and 892 × 412 dp windows plus a 320 × 568 compact stress case. Include keyboard, landscape, gesture navigation, cutouts, standard and 2× text. Keep targets at least 48 dp, focused inputs visible and TalkBack traversal meaningful.
3. Record cold launch and interruptions. Compare shot boundaries, contact shadows, eye recesses, longitudinal highlights, occlusion, subtitle baselines, dock centers and end pose. Check reduced motion, no flash before first draw, no stale audio, no input delay and no idle playback off-screen. Measure actual memory and frame pacing on a lower-end phone.
4. Run the meeting, email, connection, partial-task, travel, memory and outage scenarios in GitHub/mobile-v2/ACCEPTANCE.md. Require a mock or vendor-approved sandbox for sensitive actions. Test no duplicate submission after restart. Check both Android editions. Do not mark fixture receipts as production results.
5. Compare at matched resolution and time. Run the commands below from the package root. Measure Home at rest only. Pixel comparison skips no content by default and exits nonzero if any pixel exceeds the selected tolerance. An explicit system-only crop requires documentation. Never resize a screenshot to hide drift.

~~~sh
python measure_home.py /private/ready.png A
python compare_pixels.py /private/expected.png /private/android.png --report /private/delta.json
~~~

Use the first command for broad placement. The default 5 dp heuristic is a review alert. It does not represent pixel identity. Use a matched approved capture for the second command. Resolve disagreements between measured visual fidelity, accessibility and platform requirements explicitly. No browser or physical Android visual sign-off is recorded in this package.

**[Voice coverage and delivery](../../../../docs/ADAPTIVE_MODELS.md#voice-coverage-and-delivery)** Check legible Hindi and Hinglish captions, compact screens and large text during speech, permission return and interruption. Reject duplicate playback and false completion states.

**[Conversation accuracy](../../../../docs/NATURAL_CONVERSATION.md#reply-accuracy-and-conversation-memory)** Check Hindi and Hinglish line wrapping, short corrections and interrupted playback. A revised value must replace stale content without showing a false completion.

**[Hinglish, memory and first response](../../../../docs/NATURAL_CONVERSATION.md#hinglish-memory-and-first-response)** Verify first-use controls before the first model result. Check correction, cancellation, language switching and resumption on narrow screens and at large text scales.
