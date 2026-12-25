# Automatic free model selection on Android

## Model selection after revision 120

Apply [online and local AI](INTELLIGENCE.md#online-and-local-ai) for the [product vision](../GOAL.md#product-vision). Follow [automatic provider and model selection](INTELLIGENCE.md#automatic-provider-and-model-selection). Filter by destination consent, enforceable zero spend, capability and available quota before comparing language and task quality, availability and time to useful speech. Keep online evaluations separate from phone RAM and thermal qualification. Use the local selector below for offline, sensitive, quick and fallback work. Treat its historic scores as local evidence only. Preserve installed engines and explicit choices. If neither route is available, disclose the limit and continue supported device work. Use [ROUTE-13 and ROUTE-14](INTELLIGENCE.md#spoken-answers-and-task-execution). Compare candidate models against the same unfamiliar Hinglish advice and correction cases on the target device. A model that echoes the question, translates it without answering or loses the corrected choice fails that case. Preserve a known working option after memory pressure or failed qualification.

For ARCH-04 in the [shared intelligence architecture](INTELLIGENCE.md#shared-intelligence-architecture), use the integrated 136 handler and Qwen3 4B as controls. Compare a different multilingual instruction model family and a higher-capacity candidate from the catalogue where supported. Use native chat templates, verified official or authorized weights, documented quantization and matching test conditions. Verify licensing, free local use, integrity and runtime compatibility before adoption. Reuse completed diagnostics. An older failure under a different template or handler is evidence to investigate.

Evaluate raw understanding and complete delivered language independently. Measure corrected recall, cross-person leakage, tool confusion, natural Hinglish, open-ended reasoning and response time. Then qualify a candidate on Android with measured RAM headroom, storage, startup, sustained latency, thermal behavior, interruption and audio quality. Use the best demonstrated eligible option per phone, remember the selected model and verify the loaded identity after restart with the PC off. Revert safely on load failure or memory pressure. Never silently send personal conversations to a remote service. A workstation win alone grants no automatic promotion.

Apply the [generation and memory priorities](NATURAL_CONVERSATION.md#generation-and-memory) to model selection. Compare fresh compound recall, spontaneous speech, explanations and constraint following on the same context. Separate missing evidence and dropped drafts from base model errors. Rank only eligible phone models using measured quality, memory, thermal load and time to useful speech. Identify bundled, installed, selected and actually loaded weights separately. Keep PC-off and restart qualification open until measured.

## Multilingual comparison

Use the current pinned Qwen3 4B Q4_K_M as the baseline. The following are candidates for free local inference. Their relative Hinglish quality, Android compatibility and sustained performance remain unverified.

| Candidate and publisher reference | Question to answer |
| --- | --- |
| [Qwen3 4B Instruct 2507](https://huggingface.co/Qwen/Qwen3-4B-Instruct-2507) | Does a different instruction-tuned release improve conversational quality within a similar memory budget? |
| [Phi-4 mini Instruct](https://huggingface.co/microsoft/Phi-4-mini-instruct) | Does a different model family follow informal bilingual requests and changes of intent more faithfully? |
| [Qwen3 8B GGUF](https://huggingface.co/Qwen/Qwen3-8B-GGUF) | On hardware with sufficient measured headroom, does extra capacity justify the cost in startup, energy and memory? |

1. Verify the exact release, applicable terms, tokenizer, model template, quantization, conversion provenance, runtime support, size and digest. Check if a candidate duplicates the installed baseline. Prefer verified publisher artifacts. Keep weights, conversion outputs and caches on D outside Git. Respect existing download consent and phone storage controls. Do not enable paid endpoints or require a PC for regular use.
2. Compare at least two distinct eligible alternatives when possible. If one is unavailable or incompatible, record the specific reason and continue with other eligible engines and production work. Never fill an unavailable row with results from another model. Use each model's supported chat template with equivalent semantic instructions, conversation state, response budget and tool permissions.
3. Separate the existing Qwen3 4B path, the same model with revised wording constraints and each candidate on the revised path. Run fresh matched English, Hindi and Hinglish trials. Include startup time, first useful speech, peak memory, sustained responsiveness, thermal behavior and failures. Label any missing device measurements. Record ratios and failure examples in the [model catalogue](PHONE_MODEL_CATALOGUE.md#revision-53-independent-check).
4. Apply existing qualification and rollback rules. Promote only after repeatable gains in useful natural answers and contextual accuracy on the actual device without regressions in privacy, safe execution or responsiveness. Recheck restart selection, interruption, captions and fallback with the PC off. A desktop run cannot write phone eligibility.

**[Voice-first execution](NATURAL_CONVERSATION.md#voice-first-execution)** Keep both completed 8B trials as workstation evidence. Address repeated calls, wrong focus and missed deadlines before changing the default. Require useful speech on actual eligible hardware for model selection.

**[Reasoning, memory and dynamic tasks](REAL_EXECUTION.md#reasoning-memory-and-dynamic-tasks)** Evaluate the real serving model on unseen recall, correct speaker perspective, Hinglish quality and independent task planning. Record cold readiness and first audio separately.

Evaluate [natural conversation and implied requests](NATURAL_CONVERSATION.md) when ranking models. Measure raw goal and argument quality on unseen indirect requests, follow-ups, negation and code-switching. Separate model performance from rule-based recovery so a model never receives credit for a correction made entirely by the app.

For [LLM-01 through LLM-05](NATURAL_CONVERSATION.md#proving-the-model-improves-understanding), compare eligible local engines on matched conversations and measure their incremental gains over rules alone per language and task. Exclude guesses, invalid outputs and fallback successes from model credit. Preserve a responsive safe engine when the stronger candidate cannot run sustainably.

Follow [LLM-06 through LLM-10](NATURAL_CONVERSATION.md#shared-semantic-decisions-and-generated-replies) and the [model catalogue](PHONE_MODEL_CATALOGUE.md). Prioritize the 4B trial where supported. Replace any selection rule that keeps the smallest engine on ordinary chat solely because planning is the only calibrated task. Qualify natural replies, corrected targets and sustained speech independently.

This is a V6 implementation and acceptance requirement. It extends [PHONE-05 and INT-02](INTELLIGENCE.md#standalone-acceptance). Keep the phone fully usable with no PC, private server, developer tools, provider account or internet after local setup. Continue the voice and action journey while improving model selection.

## MODEL-01 · Define the eligible models

Within the local branch, use **Automatic on this phone** unless the user selected a compatible override. Select the best verified free local model and runtime settings for the phone, task and language. Quality includes correct outcomes, natural English, Hindi and Hinglish, accurate tool arguments, good corrections and honest uncertainty. A larger parameter count alone earns no preference.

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
- Keep live web tools independent of model hosting. Phone-only inference must work with direct permitted public retrieval. Respect an explicit offline request. Use online inference first for eligible turns after informed provider consent and verified free access. A saved endpoint never grants permission to upload conversations, files or memory. Never silently switch to a paid API or require desktop pairing.

## MODEL-05 · Establish that the choice works

Use the [implementation workflow](IMPLEMENTATION_WORKFLOW.md). Reuse existing phone assets and loaders. Integrate the selector with real conversation, planning, speech and settings before optimizing secondary screens. Test these decisions deterministically with synthetic profiles, then measure actual device behavior separately.

| Scenario | Required result |
| --- | --- |
| Clean setup with no PC or relay | Immediate local conversation, valid phone action and an automatic choice with a reason |
| Same nominal RAM, different available memory or speed | Safe choices follow measured headroom and latency. A larger engine may lose. |
| Short greeting followed by a complex spoken request and a Hinglish correction | Preserve meaning, language and approvals through any switch. Verify the corrected effect once. |
| Hot phone, low battery, voice interruption or memory pressure | Respond safely, preserve cancellation and recover without rapid switching or duplicate speech |
| Upgrade declined, interrupted, corrupt, out of space or unable to load | Last working engine remains usable offline after restart. No unapproved download or server fallback. |
| Mobile web lookup, airplane mode, then reconnection | Check the authorized online path, switch to local inference and mark stale data. Return online for the next eligible turn. Reconcile pending effects once. Repeat with local-only inference. |

Compare the selected engine against the bundled baseline and feasible alternatives on unseen examples. Include refusal, negation, changing cities, ambiguous dates, invalid tool output, repeated callbacks and permission denial. Never promote a candidate with unauthorized actions, false completion claims or new privacy regressions. Record device, OS, edition, model hash, context, acceleration, language, success counts, latency distribution, resource peaks, switching decisions and rollback results. Use redacted measurements. Keep untested devices and languages open in the [acceptance checklist](../ASTRA_CHECKLIST.md). Desktop, mocked or emulator results cannot establish physical phone quality.

## Android qualification and automatic selection

Implement MODEL-06 through MODEL-09 alongside LLM-06 through LLM-10. The user should be able to speak normally after setup and have the phone choose a suitable engine. Keep these items open until the full path works on Android. A host benchmark, a downloaded file or a manual selection alone cannot establish automatic use.

### MODEL-06 · Connect measurement to selection

Keep the comparison producer, profile storage and selector in sync. Preserve the safety and quality gates. A planning score alone cannot satisfy the comparison contract. Verify that onDevice.ts preserves matching trial evidence during later voice timing updates.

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

## Android voice qualification

Implement MODEL-10 through MODEL-13 as the voice extension of MODEL-06 through MODEL-09. Preserve the existing safety, quality, latency and resource gates. Use the [pinned Qwen3 4B artifact](PHONE_MODEL_CATALOGUE.md#qwen3-4b-android-artifact) on compatible phones. Keep all four rows open until their distinct evidence is available.

### MODEL-10 · Give candidates a way to qualify for speech

The reviewed code initializes trial.voiceVerified to false in qualification.ts. The selector requires verified voice evidence, while observeUsefulSpeech records timing. A model that cannot serve a normal voice turn until qualified needs a separate path to demonstrate that it works.

1. Start from an installed, integrity-checked candidate with matching nonvoice results. In Automatic mode schedule bounded, local speech evaluation through the same Android model loader. Exercise the candidate explicitly inside the trial without selecting it for ordinary user turns. Never require the user to choose a model manually or edit a profile.
2. Keep idle evaluation silent and free of external actions. Use isolated fixtures and existing download and microphone permissions. For physical voice evaluation use an opted-in foreground check with the microphone and current output route. Never start background recording or surprise playback. Respect mute, audio focus, accessibility settings and stop requests. A skipped or declined check preserves the working engine.
3. Exercise a real spoken input, final recognition, contextual decision, isolated observation or dialogue, candidate-generated answer, factual validation, local speech synthesis and playback. Include correction, interruption and a new follow-up. Use fresh turns in English, Hindi and Hinglish. Keep planning, short conversation, longer conversation and documents separate. Only qualify the task and language actually measured.
4. Associate every sample with the turn revision, actual loaded engine, model digest, task, language, runtime configuration, synthesis voice and output route. Record decision and answer engines independently. If a different model produced the reply, it cannot establish Qwen3 reply quality. A fallback, static prompt, progress sound or stale playback cannot count as a successful candidate answer.

### MODEL-11 · Validate and persist voice evidence

Use a single producer of validated voice evidence. Measure from end of speech and final recognition to the first useful audible phrase, with separate recognition, inference, synthesis, playback, completion and interruption timings. Use a monotonic clock. Separate cold and warm samples. Keep the existing minimum sample and latency checks. A synthesis request, text completion, playback callback or simulated success alone cannot establish that the answer was audible or intelligible. Document the physical verification method, such as a consented listening check with known test facts. Report callback timing separately when accurate acoustic timing is unavailable.

Validate the observed language, meaning, source facts and intelligibility. Reject unsafe targets, incorrect units, false completion, duplicate speech and missed interruption. Count failures and timeouts in the comparison. A cancelled trial cannot qualify a model. No trial may send a message, commit a purchase, edit a real document or expose private data. Store redacted measurements and verification provenance only. Do not persist microphone audio or transcripts as qualification data.

Derive voiceVerified from complete matching evidence. Never set it merely because text passed or a model is installed. Merge evidence atomically with the matching comparison in app-private storage. Preserve valid proof when a new timing sample arrives. Reject late writes from cancelled or superseded turns. Invalidate incompatible or expired proof after a model, speech engine, voice, route or runtime change. Recheck the affected scope without destroying unrelated profiles. Protect against concurrent timing writes, interrupted saves, malformed records and app restarts.

### MODEL-12 · Verify Qwen3 4B in normal Android voice use

After qualification, cold-start the installed app in Automatic mode with the PC off. Speak through the normal microphone and floating companion. Confirm the selected model actually completed each eligible stage. Qwen3 4B interprets language and generates text. The recognizer converts audio to text and the speech synthesizer renders the approved reply. Record those engines separately. A Qwen3 label in settings cannot establish what generated or spoke an answer.

Prefer Qwen3 4B when it qualifies and wins for the current device, task and language. Show actual usage, pending checks, fallback reason and recovery in AI Engine. Verify a cold voice turn, a warmed follow-up, code-switching, correction during speech, return from another app and interruption on a real phone. Measure sustained latency, heat, memory and battery with the mascot and speech stack running. Preserve the best safe alternative under pressure, after opt-out or when evidence is incomplete. Never silently use a PC or hosted provider.

Test both promotion and rejection through the production loader. Cover missing evidence, timing-only callbacks, wrong engine, voice changes, stale task versions, denied access, failed playback, wake from background, resource pressure and rollback. Confirm a valid profile survives restart, an invalid profile cannot promote and a later successful trial restores eligibility. Keep host, emulator and physical results distinct.

### MODEL-13 · Close every remaining conversational route

Apply [the voice completion audit](NATURAL_CONVERSATION.md#voice-completion-audit) across all V6 surfaces. Track real generated speech, failures and remaining shortcuts per route. Preserve the user's ability to stop, review and decline. Continue independent implementation if the required hardware is unavailable.

## Voice coverage and delivery

Treat MODEL-14 through MODEL-19 as the next implementation batch within MODEL-10 through MODEL-13. This refines the existing V6 goal. Continue the full product backlog alongside these fixes. Keep each hardware, provider and language claim open until its own evidence exists.

### MODEL-14 · Match the task actually served

Trace requested, routed and completed task, inferred language, model ID, eligibility decision and fallback reason separately for interpretation and generation. Cover plan, chat, short and document across English, Hindi and Hinglish in both the app and floating companion. Check both sides of 40 and 650 characters and test equivalent requests with different lengths. Resolve language from context, recognizer and meaning, including Romanized Hindi without familiar keywords. Avoid using the language label or serialized prompt length as the task.

Start in mobile/personal/adaptive.ts (classify, decide), onDevice.ts (timedDecision, auditionAnswer, readProfile, localChat) and audioEvidence.ts (restoreAudio). Today the foreground exercise pairs plan with chat and restoration accepts only those tasks. Give each genuinely distinct route a bounded trial and a matching persistence and reload path. If multiple callers use an identical measured path, make that correspondence explicit and verify it. Never relabel an unmeasured task, copy a voice flag between tasks or let one valid pair erase another. Keep an exact record of which model completed each stage even if a load fails or selection changes.

Derive eligibility from two distinct intelligible, correct listener reviews with the required timing, integrity, safety, language and device checks. Distinguish cold from resident samples and retain both for inspection. Two warm trials cannot establish cold startup performance. Verify independent invalidation when the route, speech pack, model, runtime, profile, device state or language changes. Enforce the existing 3200 ms voice threshold including recognition. Preserve explicit manual preferences and truthful, recoverable fallback under memory, battery and thermal pressure.

### MODEL-15 · Check the meaning of the answer

Carry the intended speech act, requested field, known facts, speaker, recipient, timing, units, polarity, approval status and action receipt through the shared generation and validation path. Compare the answer with that contract before captions or speech. A question requesting a station must elicit the station name. Asking what the term means, reversing requester and recipient, inventing permission, asking for information already supplied or presenting a draft as sent must fail. Accept faithful paraphrases and local date forms when unambiguous. Use independent semantic evaluation alongside deterministic checks on facts and execution. Keep examples in tests. Never patch production with a blacklist of these phrases or a library of canned replies.

Compare model-enabled and disabled runs on matched contexts. Use fresh withheld utterances, changed evidence and negative controls for English, Hindi and Hinglish. Report independent meaning review, automated acceptance, false acceptance, latency and end-to-end usefulness separately. Include first attempt and at most one wording repair within the turn budget. Count cold starts, missed deadlines, rejected generations and unavailable replies. A passing text validator alone is insufficient.

### MODEL-16 · Replace residual scripted conversation

Inventory actual entry points, branch conditions, approval callbacks, return values and delivery sinks. Start with App.tsx reviewLead, recheckReminder, processReminder, resumePhoneAction, memory decisions, rename, travel cancellation, Google search, navigation, article handoff, inbox summaries and WhatsApp access recovery. Include success, no results, partial results, revoked access, cancellation, stale review, ambiguity, unsupported actions and failures. Replace phrase-driven dialogue and button-to-fake-utterance bridges with shared semantic decisions, typed commands and grounded observations. Keep explicit controls, accessibility labels, verbatim requested content, safety constraints, permission checks and receipt verification deterministic. Bind approvals to the visible revision and recheck the target before execution.

### MODEL-17 · Deliver one useful voice outcome

Trace finishReply, approvedText, speak, saved replies and overlay handoffs. Every eligible voice turn needs a validated spoken result, a focused clarification or a truthful generated explanation of what remains. Keep the same validated words, captions and mascot timing across surfaces. For missing observations, invalid wording, timeout or unavailable synthesis, preserve the verified result and expose the precise recovery state. Try safe language recovery within budget when available. If no verified utterance is possible, show an accessible status and count the missing speech as a failure. Never vocalize unchecked tool output or fabricate completion. Respect explicit mute, privacy, audio focus, interruption and cancellation. Distinguish intentional silence from failure. Resume from the receipt without repeating an action.

### MODEL-18 · Prove Android execution

On a supported physical ARM64 phone verify the pinned Qwen3 4B file, Automatic mode, matching measurements, post-restart choice and actual inference with the PC off. Keep Qwen3 as the language model when qualified and winning. Identify recognition and synthesis providers independently. Record real first useful audio, correctness, completion, interruption, route continuity and resource pressure across all task classes and languages. Exercise spoken corrections, floating mode, returning from another app and a valid fallback and recovery. Run network-dependent checks using the phone connection with current sources. Separate phone, emulator, simulated selector and workstation results. Keep sensitive transcripts, weights, signed packages and private recordings out of Git.

### MODEL-19 · Keep the full V6 implementation moving

Deliver connected production changes across selector, model, voice and task handlers. In the same work cycle advance independent V6 UI, responsive layouts, live research, tool execution, overlay and recovery work from the active checklist. Use nonblocking builds where resources permit. During a build, work on another independent item, record the source revision and check whether edits made the build stale. Avoid concurrent heavy jobs on a constrained machine. Run focused checks for affected paths, integrate once per meaningful batch and investigate real failures. Record changed files, evidence, blockers and the next executable step. Continue after each milestone while authorized work remains. Hardware, credentials or unavailable services block only the checks that require them. Never simulate a production success, bypass approvals or repeat an uncertain side effect to make progress.

## Reply quality in automatic selection

Apply [TALK-07 through TALK-12](NATURAL_CONVERSATION.md#reply-accuracy-and-conversation-memory) alongside the existing selection criteria. Measure the model that actually completed each stage and the correct action or clarification on the next turn. Count missing, stale, rejected and late replies as separate outcomes. A second model call can itself introduce errors. Include its elapsed time and false rejections. Keep versioned, device-specific evidence and invalidate incompatible measurements after changes to prompts, runtime or validators. Do not promote a model on a desktop score, one fluent sample or a warm run alone.

## Cold start and first useful speech

Implement TALK-17 with [TALK-13 through TALK-18](NATURAL_CONVERSATION.md#hinglish-memory-and-first-response). The workstation probe measured 55,422 ms loading plus 31,127 ms to the first result. That runtime and the Android loader differ. Establish the phone baseline before selecting a device optimization.

1. Use monotonic timings for launch, foreground readiness, model selection, file verification, context creation, readiness probe, first decode, semantic review, synthesis, first meaningful audio and completion. Report end-of-speech to first useful audio separately from process launch. Record cancelled, failed, timed-out and fallback paths. Include the actual selected and serving engines.
2. Trace onDevice.ts startModel, ownContext, useModel, evictWhenIdle and native model access. Check for repeated verification, loading, probes, prompt processing, model swaps and waits behind cancelled work. Share initialization for compatible requests. Keep one decoder owner and reject late results from superseded tasks. Preserve integrity checks and quarantine on genuine failure. Distinguish cancellation, temporary pressure, slow initialization and corruption.
3. Prepare eligible resources only when appropriate in the foreground. Keep startup UI interactive. Respect memory headroom, thermal and battery limits, manual choice, model identity, private mode and app lifecycle. Do not record, play speech, contact a provider, download weights or start tasks just to warm a model. Avoid parallel heavy model loads. Release safely on backgrounding or pressure.
4. When a candidate cannot meet budget, use an eligible local fallback under the existing policy, identify the engine and explain any limitation. Keep context and receipts intact. Never extend deadlines to turn a miss into a pass, force Qwen3 eligibility or retry an external effect. Measure energy and peak memory alongside latency.
5. Verify fresh process launch, warm follow-up, first turn after eviction, offline PC-off use, low memory and interruption on physical ARM64 hardware. Keep cold and warm denominators, thresholds and listener evidence separate. Preserve the 3200 ms voice requirement and actual audible checks. Compare identical task and language settings before and after changes.
