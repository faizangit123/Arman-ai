# Real conversation and verified execution

These are open requirements for the approved V6 Android app. Use the existing TALK, LLM, INT, MULTI, MODEL, LIVE and WEB work. Keep the current code and earlier evidence. The [resume record](../ASTRA_CHECKLIST.md#resume-record) tracks each outcome separately.

## REAL-01 · Make decisions that survive corrections

Start in App.resolveContext, App.resolveQuestion and onDevice.resolveDecision. Trace the rejected Hindi clock proposal to the final action and reply. When a proposal fails, re-evaluate the authorized meaning of this turn against current context. Preserve exclusions, particularly requests that prohibit a call. Allow a safe clock read only when the request warrants it. Resolve an ambiguous target with a short question. A rejected proposal must never implicitly authorize a different action.

Carry the user's language, script preference, subject, recipient, requested value and corrected target through the same decision system for speech, text, overlay and follow-ups. Preserve proper names across language switches. Recover after an interruption without reusing an expired destination or another task's facts. Check novel Roman Hindi, Hindi and Hinglish, implied requests, indirect speech, quoted instructions and topic changes. Remove phrase-specific intent shortcuts and canned conversation in the paths being changed. Keep deterministic controls for permission, cancellation, validation and committing actions.

## REAL-02 · Require evidence before announcing an outcome

Trace every claim from the executed tool to persistence, generated speech, captions, history, task counts and overlay. Bind evidence to the goal, revision, authorized target, operation and time. Store only necessary details locally. Require a valid typed outcome for each action. A nonempty string or the absence of a suspicious phrase cannot prove execution. Replace reliance on wording filters with evidence checks before the first unsupported clause can be played or saved. Apply the same rules to local and connected models and fallbacks.

| Observation | What Arman can report |
| --- | --- |
| Successful query with zero matches | The checked scope and the absence of matches |
| Timeout, blank response, missing access or provider error | What remains unknown, with a useful recovery step |
| Partial success | Verified parts separately from unresolved parts |
| Opened app, file picker or checkout | Handoff only, with the outstanding step |
| Provider accepted a request | Acceptance only, until delivery, settlement, booking or persistence is independently confirmed |
| Interrupted write with an uncertain outcome | Reconcile against the target before any retry |

Keep test doubles, scripted replies and simulated providers outside normal entry points and shipping bundles. Preserve isolated tests. Test paraphrases that evade known patterns, negations, questions, drafts and conditional speech. Confirm no invented completion reaches audio, memory or a later summary. Keep the user in control of sensitive actions and payment. Never perform a real purchase or send a message for evaluation.

## REAL-03 · Run independent work concurrently

Exercise the actual Android path with independent approved local reads and public web retrieval in one request. Start eligible work while a slow source waits. Prevent a later request from overtaking another on a shared resource. Keep write and handoff ordering, account boundaries and one interruptible speech stream. Recheck authorization and revision before applying late results. Correct or cancel one branch while another completes, then restore after process death. Resume only missing authorized reads. Reconcile uncertain writes before continuing.

Record distinct jobs, sources, peak simultaneous operations, queue delay, first useful result, failed and cancelled branches, and persisted outcomes. A 100-goal history and a three-worker host measurement answer different questions. Tune bounded concurrency to measured device resources and speech responsiveness. Never start 100 workers simply to match a backlog target.

## REAL-04 · Verify changing facts through live sources

Complete a connected non-news request from discovery to source reading, comparison, spoken answer, source selection and refresh. Record retrieval time, source identity and disagreements. Check that a follow-up uses the selected source and corrected goal. Respect access limits. State when live inventory is inaccessible. Search snippets, cached results and a browser opening cannot establish current price, availability, booking or payment. Continue other useful authorized work when one provider fails.

## REAL-05 · Measure what the user hears

On a qualifying ARM64 phone with the PC off, identify the engine actually serving each turn after a cold start, automatic selection, fallback and restart. Preserve a free independent local path. Measure model loading, decision, first useful text, first audible answer and interruption separately. Avoid filler, double playback, stale audio and overlapping speakers. Speak validated clauses as matching captions appear. Verify speech, interruption, corrections, retention and deletion across app and floating companion. Respect microphone consent and device limits. A successful build or queued speech event leaves audible delivery open.

## REAL-06 · Prove improvements on new requests

After a connected production change, use a fresh, disjoint multilingual set with matched context, task facts, model settings and time budgets across the previous revision, current code and model-disabled control. Record actual engine, cold and warm timings, intended and executed tool and target, final outcome, unsupported claims, withheld replies and naturalness by language. Count failures and timeouts in the denominator. Review meaning, role direction and fluency separately from automated acceptance. Keep private prompts, raw speech, model files and device identifiers off GitHub.

Label results as synthetic fixture, saved-decision replay, fresh workstation inference, emulator, physical Android or live provider observation. Record the actual combination when a test uses more than one. Never infer live coverage or model quality from replay. If a blocker persists, document its prerequisite, move to independent implementation and return when the condition changes. Do not repeat unchanged suites or downloads.

## Starting evidence

The [contrast comparison](PHONE_MODEL_CATALOGUE.md#contrast-comparison-and-wrong-destination-regression) recorded 6/12 validated Qwen3 decisions and 9/12 timely wording checks, including 2/4 mixed-language replies, on a workstation. Revision 23 reached 11/12 using saved decisions. A fresh comparison is outstanding. The host scheduler read 100 local files with synthetic source labels and a measured peak of three. These figures do not establish phone performance, voice quality, simultaneous provider access or a complete product.
