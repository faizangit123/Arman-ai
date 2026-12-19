# Automatic free model selection on Android

Evaluate [natural conversation and implied requests](NATURAL_CONVERSATION.md) when ranking models. Measure raw goal and argument quality on unseen indirect requests, follow-ups, negation and code-switching. Separate model performance from rule-based recovery so a model never receives credit for a correction made entirely by the app.

For [LLM-01 through LLM-05](NATURAL_CONVERSATION.md#proving-the-model-improves-understanding), compare eligible local engines on matched conversations and measure their incremental gains over rules alone per language and task. Exclude guesses, invalid outputs and fallback successes from model credit. Preserve a responsive safe engine when the stronger candidate cannot run sustainably.

Follow [LLM-06 through LLM-10](NATURAL_CONVERSATION.md#shared-semantic-decisions-and-generated-replies) and the [model catalogue](PHONE_MODEL_CATALOGUE.md). Prioritize the 4B trial where supported. Replace any selection rule that keeps the smallest engine on ordinary chat solely because planning is the only calibrated task. Qualify natural replies, corrected targets and sustained speech independently.

This is a V6 implementation and acceptance requirement. It extends [PHONE-05 and INT-02](INTELLIGENCE.md#standalone-acceptance). Keep the phone fully usable with no PC, private server, developer tools, provider account or internet after local setup. Continue the voice and action journey while improving model selection.

## MODEL-01 · Define the eligible models

Make **Automatic on this phone** the default for a fresh install. Select the best verified free local model and runtime settings for the phone, task and language. Quality includes correct outcomes, natural English, Hindi and Hinglish, accurate tool arguments, good corrections and honest uncertainty. A larger parameter count alone earns no preference.

Use a versioned, reviewed catalogue with a bundled offline copy. Each entry needs an exact model and revision, quantization, source, license and notices, checksum, byte size, tokenizer and chat template, runtime and accelerator compatibility, supported tasks and languages, measured memory envelope, quality evidence and rollback version. Exclude incompatible, unverified, revoked or fee-dependent artifacts. Validate actual structured inference through the installed Android runtime.

Use these starting points for evaluation. They are hypotheses, never hard RAM cutoffs or promises of compatibility. Skip any candidate that fails a safety, license, quality or resource check.

| Reported device RAM | Candidate to evaluate alongside smaller models |
| --- | --- |
| 3–4 GB | Bundled SmolLM2 360M baseline and [Qwen2.5 0.5B Instruct](https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF) |
| Around 6 GB | [Qwen3 1.7B](https://huggingface.co/Qwen/Qwen3-1.7B-GGUF) with a compatible mobile quantization |
| Around 8 GB | Prioritize [Qwen3 4B](https://huggingface.co/Qwen/Qwen3-4B-GGUF) for evaluation if headroom allows |
| Around 12 GB | Compare 4B with [Qwen3 8B](https://huggingface.co/Qwen/Qwen3-8B-GGUF) if sustained results justify the extra cost in memory and energy |
| 16 GB or more | Consider larger approved local models only when they measurably improve the task and remain responsive |

Evaluate alternative free models under the same criteria. Respect each artifact's terms, including redistribution. Compressed file size is a storage estimate. Runtime RAM also includes model buffers, context and attention cache, speech recognition, synthesis, mascot rendering and the rest of Android.

## MODEL-02 · Measure the individual phone

Start immediately with a working bundled model. Profile the phone locally without blocking onboarding or the first voice turn. Check architecture, runtime support, CPU, validated GPU or NPU paths, available and total memory, low-memory warnings, free storage, power saver, battery level, charging, thermal status and competing workload. Use system pressure signals without collecting a list of personal apps. Treat missing metrics conservatively.

Estimate safe headroom for the complete voice session. Use a small calibration with public or synthetic prompts, realistic context lengths and speech active. Measure cold load, time to first useful speech, sustained tokens per second, tail latency, peak memory, battery and heat. Record a profile per model revision, runtime, device class, acceleration mode and context setting. Reuse profiles across restarts. Refresh after meaningful changes or repeated regression. Avoid benchmarking every model at startup.

## MODEL-03 · Choose and adapt automatically

1. Classify the current turn by language, task complexity, required context and tools. Filter to installed, verified models that fit the live memory and power budget, pass capability tests and meet the user's privacy settings. Include loading time in the decision.
2. For short speech or simple local actions prefer the fastest candidate meeting the quality floor. For planning, nuanced language or document work prefer the best measured task success within the interactive latency and energy budget. Compare the same held-out tasks. If candidates are effectively tied, prefer the already loaded model, then lower memory and energy. Document thresholds and tie-breaking with measured evidence.
3. When device conditions change, first adjust safe context, generation limits, batch size and thread count. Preserve the active request, constraints, correction history and tool receipts. Under sustained pressure, select a lighter installed option between turns. Apply a cooldown and require stable headroom before moving back up. Avoid repeated load and unload cycles. For critical pressure, stop safely, save progress and recover with a smaller known-good engine.
4. Keep a single owner for model loading. Switch only at safe boundaries and release old resources before loading a replacement when necessary. Restore continuity from validated task state. Discard stale callbacks and never repeat a write, speak an obsolete result or lose a cancellation during a switch.
5. If no model can safely perform a task, continue supported local commands and explain the specific limitation. Clarify material uncertainty. Never turn an unsupported request into a success response. Keep runtime validation, permissions and user approvals independent of model choice.

## MODEL-04 · Install, control and recover

- Automatically select from already installed models without making the user choose a model name. Offer only the best suitable missing upgrade. Show expected benefit, download size, storage required and network choice. Respect the user's policy for automatic downloads and updates. Require permission for metered transfers and large downloads outside that policy. Declining must leave the bundled assistant usable. Never download the entire catalogue to run a comparison.
- Download on the handset into app-private staging storage. Support progress, cancellation, resume and safe cleanup. Check space for both staging and recovery. Verify the pinned revision and SHA-256, load a harmless probe, then activate atomically. Retain a working fallback. Quarantine a corrupt, crashing or slower-than-acceptable release and avoid retry loops after restart.
- In AI Engine show the actual active model, why it was selected, current limits and whether inference is local. Support Automatic, manual compatible selection, battery saver, download policy, retry, rollback and removal of optional weights. Preserve deliberate user choices and explain safety overrides. Keep model management accessible without disrupting normal voice use.
- Keep live web tools independent of model hosting. Phone-only inference must work with direct permitted public retrieval. Respect an explicit offline request. Only use remote inference under a separate explicit choice with informed consent and zero-paid safeguards. A saved endpoint never grants permission to upload conversations, files or memory. Never silently switch to a paid API or require desktop pairing.

## MODEL-05 · Establish that the choice works

Use the [implementation workflow](IMPLEMENTATION_WORKFLOW.md). Reuse existing phone assets and loaders. Integrate the selector with real conversation, planning, speech and settings before optimizing secondary screens. Test these decisions deterministically with synthetic profiles, then measure actual device behavior separately.

| Scenario | Required result |
| --- | --- |
| Clean setup with no PC or relay | Immediate local conversation, valid phone action and an automatic choice with a reason |
| Same nominal RAM, different available memory or speed | Safe choices follow measured headroom and latency. A larger engine may lose. |
| Short greeting followed by a complex spoken request and a Hinglish correction | Preserve meaning, language and approvals through any switch. Verify the corrected effect once. |
| Hot phone, low battery, voice interruption or memory pressure | Respond safely, preserve cancellation and recover without rapid switching or duplicate speech |
| Upgrade declined, interrupted, corrupt, out of space or unable to load | Last working engine remains usable offline after restart. No unapproved download or server fallback. |
| Mobile web lookup, airplane mode, then reconnection | Keep local inference throughout. Distinguish current from cached facts. Reconcile pending actions once. |

Compare the selected engine against the bundled baseline and feasible alternatives on unseen examples. Include refusal, negation, changing cities, ambiguous dates, invalid tool output, repeated callbacks and permission denial. Never promote a candidate with unauthorized actions, false completion claims or new privacy regressions. Record device, OS, edition, model hash, context, acceleration, language, success counts, latency distribution, resource peaks, switching decisions and rollback results. Use redacted measurements. Keep untested devices and languages open in the [acceptance checklist](../ASTRA_CHECKLIST.md). Desktop, mocked or emulator results cannot establish physical phone quality.

## Android qualification and automatic selection

Implement MODEL-06 through MODEL-09 alongside LLM-06 through LLM-10. The user should be able to speak normally after setup and have the phone choose a suitable engine. Keep these items open until the full path works on Android. A host benchmark, a downloaded file or a manual selection alone cannot establish automatic use.

### MODEL-06 · Connect measurement to selection

The reviewed Android draft's selector in adaptive.ts reads Profile.trial for optional models. PhoneTrialPanel.tsx stores planning segments without that comparison, and onDevice.ts updates voice timing on an existing profile. Trace the current implementations and their successors. Fix the producer, storage and consumer together. Preserve the safety and quality gates.

- Define one typed, versioned profile shared by phoneTrial.ts, the calibration UI, onDevice.ts and adaptive.ts. Use the same identity when writing and reading. Bind it to model digest, runtime, relevant device configuration, context, task, language, evaluation revision and time. Invalidate incompatible evidence after an upgrade.
- Run the actual candidate locally against the bundled engine, isolated disabled control and frozen earlier implementation using matched, independent examples. Score plan, short chat, longer dialogue and document work separately in English, Hindi and Hinglish. Test generated replies as well as decisions. Separate calibration inputs from unseen acceptance cases. Never execute live effects during a comparison.
- Populate runs, wins, losses, vsBundled, vsFrozen, wrongTargets, unrequested, falseClaims and voiceVerified from observed results. Define the comparison deltas, sample counts and units. Count timeouts, invalid responses, fallbacks, missing reads and regressions. Keep memory, load, latency, throughput, energy and audio evidence attached to the matching profile. A playback callback alone cannot establish audible voice quality.
- Save complete results atomically in app-private storage. A cancelled or interrupted trial cannot create eligibility. Merge later timing samples without erasing valid trial evidence. Do not copy old proof onto new measurements. Handle concurrent writes, restarts, missing records, unknown versions and expiry. An old score without proof requires fresh qualification. Never invent fields, lower thresholds or import PC results as handset proof.
- Schedule safe, nonblocking calibration for eligible installed models in Automatic mode. The user must not have to manually select each candidate first. Keep manual comparison optional. Use the normal model loader, real inference and isolated read fixtures. Pause for real speech, low resources or cancellation and resume unfinished measurements safely.

### MODEL-07 · Run Qwen3 4B on Android

Prioritize Qwen3 4B Q4_K_M on capable Android devices. Use the [pinned model record](PHONE_MODEL_CATALOGUE.md#qwen3-4b-android-artifact). Reuse the verified D-drive file for development and authorized device testing. For a normal phone install, use the app's approved download or import flow with consent, space checks, verification and recovery. The installed assistant must work with the PC off. Keep weights out of Git.

Exercise the actual Android runtime and its tokenizer, chat template and structured decoding. Confirm the loaded model identity on the request that produced the decision and generated answer. Record these separately when engines differ. Show requested mode, actual engine, language, task, qualification status and specific fallback reason in AI Engine. Distinguish offered, downloading, installed, measured, eligible, selected and actually used.

Prefer Qwen3 4B when it qualifies and wins the existing comparison on that phone. Keep the best safe alternative for an unsupported device, failed comparison, memory pressure or user override. Keep natural dialogue and authorized work available to the extent the active engine supports them. A 4B trial that fails must remain visible as a failed trial. Continue improving the failing layer and other independent work.

### MODEL-08 · Prove the complete selection lifecycle

Test the entire production path from measurements to persisted profile, reloaded selector, loaded model and real Android completion. Include a qualifying case and a rejected case. Use synthetic profiles only in isolated unit tests. For acceptance, verify meaningful evidence collected on the device. Cold-start the app in Automatic mode and repeat a qualifying request without manual selection. Verify that switching language or task uses its own evidence.

Exercise stale, incomplete, unsafe and corrupted profiles, interrupted calibration, user opt-out, failed activation, low memory, heat and recovery. Confirm safe rollback and later requalification without repeating actions or losing context. Compare results before and after restart using redacted identifiers. Record measured physical voice separately from emulator, host and keyboard results.

### MODEL-09 · Retire remaining scripted conversation

Complete the [generated conversation migration](NATURAL_CONVERSATION.md#remaining-conversation-routes) for every capability and entry point. Verify that the selected model receives the correct observation, generates the answer and delivers it once. A task that displays an old fixed response or silently suppresses speech remains incomplete. Keep a per-route record in the [capability audit](capability-audit.md) and a resumable checkpoint in the [checklist](../ASTRA_CHECKLIST.md).
