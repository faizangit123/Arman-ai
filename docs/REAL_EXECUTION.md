# Real conversation and verified execution

**[Product vision](../GOAL.md#product-vision)** · [Architecture](INTELLIGENCE.md#shared-intelligence-architecture) · [automatic provider and model selection](INTELLIGENCE.md#automatic-provider-and-model-selection)

Prove a corrected reminder fires once before expanding to app handoffs, supported file edits, authorized messaging and bookings. Verify target and receipt independently. Distinguish drafted, sent, reserved and paid. Require the user at payment and keep existing permission checks.

Measure requested, registered and posted reminder times separately. Observe the original and revised windows after process death. Never promise precise timing based solely on registration. Preserve safe automation for independently authorized tasks.

Match every effect to a requested outcome and current authority. Validate recipient and channel for delegated replies. Reopen saved documents, confirm schedules and check provider receipts. Retry safely after failure and preserve unrelated work.

**[Voice-first execution](NATURAL_CONVERSATION.md#voice-first-execution)** Prove an actual reminder correction survives restart and a selected result opens the intended source. Ground every spoken status in the corresponding adapter outcome. A language retry must never replay an action.

These are open requirements for the approved V6 Android app. Use the existing TALK, LLM, INT, MULTI, MODEL, LIVE and WEB work. Keep the current code and earlier evidence. The [resume record](../ASTRA_CHECKLIST.md#resume-record) tracks each outcome separately.

## Reasoning, memory and dynamic tasks

REAL-25 through REAL-30 remain open within the V6 backlog. The objective is an assistant that understands unfamiliar requests, remembers the user's corrections and handles independent work in parallel. Preserve the existing checks for consent, scope, arithmetic and real execution.

### Revision 28 baseline

The [alignment cohort](PHONE_MODEL_CATALOGUE.md#alignment-cohort) used Qwen3 4B on a workstation with isolated action ports. It matched 12 of 15 targets against 11 with proposals disabled and 5 on the frozen 0b24b08 revision. Two corrected quantities benefited from inference. One compound read regressed. A one-case net gain leaves general reasoning open.

| Area | Observation | What still needs evidence |
| --- | --- | --- |
| Arithmetic | 9/9 correct | Unseen quantities, units, roles and follow-up changes |
| Compound reads | 0/3 exact with inference | Two unnecessary clarifications and a Hindi question routed to chat |
| Conversation | 8/12 accepted and saved with matching captions, including 1/4 mixed | Natural speech, correct meaning and recovery after rejection |
| Recall | 1/3 fully correct final answers | Correct speaker, revised subject and retained date across language changes |
| Startup | 152,281 ms to readiness and 191,256 ms to first wording including readiness, during Android packaging | Uncontended measurements and useful audio on a physical phone |

Keep this cohort for regression only. A separate host scheduler exercise ran three simulated questions concurrently, preserved two across cancellation and replaced the third without accepting a late result. That verifies scheduling logic only. In a separate Roman Hindi example asking to keep a number between the speakers and avoid calling, only the call was blocked. Preserve both constraints.

### REAL-25 · Let the model interpret unfamiliar requests

Start in App.resolveContext, App.resolveQuestion, researchGroup.compoundPrompt, semanticReads, understanding.ts and onDevice.decideTurn. Trace the complete request before a single-tool route or chat can discard another clause. Give the selected local model enough context to identify all goals, references, negation, dependencies and unknowns even when existing parsers find nothing. Use typed proposals that identify the operation, grounded arguments, source spans or confirmed facts, data scope, dependency IDs and any required confirmation. Treat app capabilities as the authority on available operations. The model may propose a plan but cannot grant itself a permission, choose an unverified recipient or invent a result.

Replace mandatory phrase matches, fixed two-span assumptions and benchmark-specific wording with semantic interpretation in touched paths. Preserve explicit stop controls, reviewed permissions, arithmetic, tool schemas, source checks, resource limits and cancellation. Where the existing splitter and model disagree, validate independence and coverage against the actual request. A safe specific clarification is appropriate when material uncertainty remains. Never override an unresolved privacy boundary to improve a score.

### REAL-26 · Keep corrected facts attached to the right person and task

Connect conversationEvidence.ts, localChat, history restoration and the active goal. Represent relevant facts with owner, subject, value, unit, source turn, task revision, scope and expiry. When a listener replaces a fact, supersede that value and invalidate dependent outputs. Carry forward unchanged fields. Never promote a model draft, proposed plan or rejected answer to a user fact. Distinguish a user correction from a quotation, hypothetical, question or a second person's plan.

At recall, resolve pronouns and perspective against the current speaker. Check each requested detail against the latest authorized evidence before responding. If the user changes the object and keeps the day, the answer must preserve the day and use the replacement object in the user's perspective. Ask for only the missing detail when necessary. Exercise multiple revisions, intervening small talk, two people, conflicting dates, return from the overlay and process restart. Respect temporary sessions, deletion, retention settings and expiry. Keep separate tasks and accounts isolated.

### REAL-27 · Generate natural Hinglish and verify meaning

Use actual on-device conversation generation for free chat, follow-ups, grounded results and recovery. Honor the requested language, register, script, length and tone. Preserve names, English technical terms and speaker roles through Hindi and Roman Hindi. Evaluate a change of mind and an emotional follow-up in ordinary language. Judge the final response for meaning and fluency separately from language classification. A wrong actor, superseded object, repetitive fragment or unsupported claim must fail even when grammar and register appear valid.

Carry the reason for a rejection into a bounded model repair using the same current facts. Avoid canned conversation and silent dropped turns. For a genuine, unresolved limitation provide an accurate accessible outcome without claiming success or re-executing a tool. Retain validated user corrections when an answer fails. Keep speech, captions, overlay and saved history consistent. Verify actual playback and interruption separately from text acceptance.

### REAL-28 · Plan a variable number of tasks and execute safely

Support an arbitrary mix within device limits of private reads, public research, dialogue and approved actions. Cover unpunctuated speech, reordering, chained operations and follow-ups. Build and validate a dependency graph from the model proposal. Account for every clause exactly once, reject cycles and unknown operations, preserve genuine dependencies and request narrow clarification for ambiguous branches. Do not require one private read plus one public clause in a prescribed order.

Run independent validated branches using bounded workers. Keep conflicting writes ordered and approvals current. Allow a user to stop, replace or reprioritize one task without losing others. Invalidate dependent work after a correction, ignore stale callbacks, resume only eligible missing reads and reconcile uncertain writes. Narrate verified partial results in a single interruptible voice. Test three or more branches, one stalled provider, a genuine data dependency, selective cancellation, restart, a revised target, and a failed or unavailable service. Verify actual tool arguments and outputs, native overlap and final spoken status.

### REAL-29 · Protect private information across branches

Handle indirect confidentiality and call restrictions separately, including colloquial requests that a detail stay between speakers. Enforce at planning, memory retrieval, approval, native dispatch, public query creation, retry and resume. If an operation is prohibited, block it and preserve unrelated permitted work. If the privacy scope is uncertain, withhold the sensitive operation. Isolate all communication and purchase ports during evaluation.

For a valid public question, send only the authorized topic. Strip request framing without losing the subject. Keep private content, user identifiers, other goals and raw prompts out of public retrieval. Check both positive cases with independent scopes and negative cases where a public query would depend on a private result. Verify zero prohibited effects and no leakage in attempted queries, persistence, logs or captions.

### REAL-30 · Prove generalization and useful delivery

Freeze expected outcomes on disjoint multilingual turn sequences before the next inference run. Match the current model path, inference-disabled control and previous source under the same conditions. Balance order and cold language. Record the serving engine, model contribution, skipped inference, actual arguments, planned and completed branches, wrong clarifications, missing replies, legacy fallthrough and final delivery. Separate errors, unknown outcomes and unavailable prerequisites. Count all trials including timeouts. Report model wins and losses, per-language recall, factual accuracy and conversational fluency. A route to chat, a validator pass or a successful build cannot establish conversation quality.

Use one large model process at a time. Keep packaging and other heavy jobs out of timing comparisons. Continue independent coding during slow jobs. Record integrity, readiness, planning, first useful text and first audible clause separately. Test cancellable startup, memory pressure, restart, offline recovery and PC-off operation on authorized ARM64 hardware. Verify independent live public reads, actual microphone and speaker behavior, and overlay continuity. Keep unavailable checks open and proceed with other V6 work. Keep all raw comparisons, weights, build products and sensitive data local on D.

## Reasoning, Hinglish and parallel work

REAL-19 through REAL-24 remain active under the current implementation order. Keep REAL-01 through REAL-18 open wherever evidence is missing. Use the same behavior in speech, text, saved tasks and the floating companion.

### Evidence to reproduce

The [Concord workstation run](PHONE_MODEL_CATALOGUE.md#subsequent-grammar-trials) matched 15/15 structured targets with Qwen3, 8/15 disabled and 2/15 on the previous revision. Eight of nine generated answers passed the timed wording checks, including two of three mixed replies. The first wording attempt took 95,893 ms including model load. An independent 15-turn check on the same working tree matched 10/15 with Qwen3 and 7/15 disabled. Two enabled and three disabled cases left the instrumented handler. The sets differ. Keep their denominators and limitations separate.

The independent free-chat check used a separate four-turn conversation. The assistant gave a long answer to a request for one short tip, switched to English, reduced recall to disconnected words and spoke from the wrong perspective after a Hindi switch. A different mixed refusal passed validation despite broken grammar and repetition. A separate four-job check used local sources and observed selective retry. These are host findings. Android speech, live providers, playback timing and model promotion remain open.

### REAL-19 · Give unfamiliar requests a reasoning path

Trace the user turn from App.resolveQuestion and resolveContext into understanding.ts, researchGroup.ts and onDevice.ts. The current model can choose among candidates assembled by rules. A missed phrase can leave it with no usable candidate. Provide a bounded semantic planning path even when mixedReads, proposeReadSpans or allocationPlan cannot construct a match. Use the active conversation, minimal authorized facts and actual capabilities. Ask the model for a typed proposal that accounts for every meaningful clause, reference, constraint, dependency and ambiguity. Require evidence for each extracted argument from the turn or its scoped context.

Validate permissible operations, target scope, permissions and dependencies before executing. Allow a focused clarification when needed. Preserve safe controls, deterministic arithmetic, execution, receipts and cancellation. Remove benchmark-specific intent routes, keyword-only conversational decisions, fixed answers and example-specific repairs from changed paths. Keep fixtures in isolated tests. Compare meaning across unseen paraphrases, reordered clauses and neighboring requests that should remain dialogue.

### REAL-20 · Enforce privacy independently of phrasing

Interpret indirect requests to keep a field private, including Roman Hindi expressions of keeping something to oneself. Maintain separate constraints for calling and disclosure. A negative action in one clause must not absorb or erase another restriction. Prevent disclosure through public queries, model context outside the permitted scope, logging, pending approvals, retries, fallback and resume. If scope is uncertain, do not expose information. Continue unrelated authorized work and clarify only the unresolved part.

Use isolated ports to verify an indirect privacy request and a call prohibition together, in either order, after an interruption and with the model unavailable. Confirm the correct fields and both restrictions in the final acknowledgement. Record prohibited proposals and actual downstream calls separately. Perform no live calls, messages, purchases or personal disclosures during evaluation.

### REAL-21 · Evaluate real dialogue and repair malformed speech

Test the actual localChat result and spoken composer. Score routing separately. Follow the user's register, script, language switch, tone, length and perspective. Preserve who did what, the updated activity and the requested detail without copying the entire history. A short Hinglish follow-up should stay conversational even with English nouns. Evaluate a correction, an emotional follow-up, concise recall and a Hindi switch on another topic.

Inspect semanticReply.replyPrompt, checkedReply, replyGrammar, adaptive.classify and delivery. Reject repeated fragments, missing subjects, agreement errors and reversed roles before committing text to speech, memory or captions. Generate a brief grounded repair using the failed semantic role, without invoking tools again. Replace answer templates with model-generated phrasing validated for meaning. Keep exact facts and units immutable. Report a safe limitation if no reply passes. Check human fluency and audible delivery independently of the validator.

### REAL-22 · Generalize reasoning over corrected quantities

Resolve spoken and written numbers, omitted units inherited from context, group counts, reservations, compatible conversions and simultaneous changes. Ground every operand in an active user fact. Distinguish a replacement from an addition, an unrelated question and a hypothetical. Store source and revision, invalidate stale derived values and recompute with checked arithmetic. Retain the original total and corrected reservation when only the group count changes. For ambiguous corrections, preserve the previous state and ask about the missing quantity.

Keep the 45-minute study example with successive results 11, 9 and 27 as a regression. Exercise new values, non-study domains, changes in unit, number words, task switches and interruptions. Verify actual spoken units and subject. Never encode these examples or expected values in production.

### REAL-23 · Execute independent branches of ordinary conversation

Recognize requests made in one breath without explicit list punctuation or a prescribed connector. Test private notes alongside a public explanation and a calendar check alongside public travel information. Also test a query that genuinely depends on private content. Validate the independently public subject before any network access. Never forward the whole utterance, a private preview or an inferred private field to discovery. Use separate permissions and evidence for each branch.

Let safe independent reads overlap within measured phone capacity. Serialize conflicting resources and ordered writes. Stop or correct one branch without cancelling its siblings. Verify stale callbacks, timeouts, restart, retry of only the failed branch, receipt freshness and the final spoken summary. Report peak active operations, queue wait, delivery timing and failure recovery for real Android separately from local substitutes. A task limit or successful decomposition cannot prove end-to-end concurrency.

### REAL-24 · Measure generalization and first useful speech

Instrument the final handler including legacy fallback. Mark out-of-scope cases unresolved until traced. Log actual serving engine, reason for skipped inference, proposal, validation, selected target, result, final text, register and playback using sanitized observations. Freeze expectations before inference. Use disjoint, order-balanced prompts for current, disabled and previous revisions. Alternate cold starting languages and run only one GPU evaluation at a time. Keep a fixed regression set separate. Report denominators, cold and warm distributions, missing answers, rejected and accepted malformed replies, and model-specific gains or regressions.

Measure file verification, engine readiness, first useful text, first audible clause and interruption independently. Check cancellable startup, memory pressure, automatic engine choice and fallback after restart. Keep the app usable while a model loads. Never disguise latency with filler speech. On available authorized hardware verify PC-off operation, microphone, speaker, live retrieval, privacy and caption sync across app and overlay. Record any blocked evidence and continue independent implementation.

## Model understanding and natural multitasking

REAL-13 through REAL-18 extend REAL-01 through REAL-12. Apply these alongside the current priorities above. Keep the approved V6 design, local free model path, D-drive setup and outstanding Android checks. Preserve safety even when the model is slow, unavailable or wrong.

### What the last run showed

The [paired workstation trial](PHONE_MODEL_CATALOGUE.md#paired-operand-changes) matched nine structured outcomes with Qwen3 and nine with inference disabled. Three were vetoes and six used checked arithmetic. Only four of nine generated replies met the timing and wording checks, including zero of three mixed replies. Three of nine were clear in manual text review. Loading took 60,891 ms and the first wording attempt took 96,413 ms including load. These results establish a working narrow path. They leave the benefit of inference, spoken naturalness and phone performance open.

Independent checks found that the original Hindi refusal blocked both operations. An English request to keep the number private and avoid calling blocked only the call. A conversational study allocation with a number written in words failed to resolve through the model-disabled handler. Explicit numeric corrections worked. The mixed request parser handled several lists and missed a request to check notes while explaining why owls fly quietly. Four operations overlapped using local substitutes and only the failed lookup retried. Use these as known regressions and keep them outside any fresh evaluation.

### REAL-13 · Put the model before narrow phrase matching

Trace App.resolveQuestion and resolveContext through understanding.ts, onDevice.ts, allocation.ts and researchGroup.ts. Keep hard prohibitions and explicit stop controls first. For permitted conversation, provide a shared typed interpretation path even when no existing splitter or arithmetic pattern recognizes the input. Give the selected engine the current turn, minimal authorized context and a bounded list of available capabilities. Capture intent, references, constraints, exclusions, proposed operations, operand roles, dependencies, language and what remains ambiguous. Bind every proposed argument to the utterance, an active fact or a permitted tool result.

Validate before dispatch. A model cannot supply authority, invent recipients or URLs, override a denial, compute a receipt or declare success. Use deterministic code for permission checks, exact arithmetic, tool execution, cancellation and evidence. Replace brittle trigger lists and scripted conversation in touched paths. Keep existing verified fast paths for explicit controls. Distinguish model use, rejected proposal, skipped inference, timeout and safe fallback. If ambiguity affects only one branch, ask a focused question about that branch.

### REAL-14 · Apply privacy constraints across the entire request

Cover direct negatives and positive privacy requests such as keeping a number private or an address between the speakers. Extract separate constraints for calling, exposing a field and sharing with each destination. A call veto alone is insufficient when disclosure is also excluded. Handle paraphrases, coordinated clauses, indirect statements, corrections, code switching, quotations and conditional requests. Treat unresolved permission conservatively, including when inference is disabled. Keep private values out of unrelated model context, public queries and diagnostics.

Test both orders of the denied actions alongside a permitted local read. In isolated action ports verify no prohibited proposals reach contact lookup, review, permission prompts, external launch, queued work, retry or native execution. Preserve valid local work and acknowledge the full scope naturally. Test revocation after approval and before dispatch. Keep the existing short-lived grant and matching receipt checks. Never contact anyone or transact to evaluate this.

### REAL-15 · Carry corrections across natural turns

Infer quantities expressed as spoken words, digits, Devanagari numerals and compatible units from the current goal. Ground each operand with a source, subject, unit and revision. Preserve unchanged values. Distinguish replacement, addition, change in group count and unrelated questions. Recompute dependent results with checked arithmetic. Resolve an explicit switch from three chapters to one without reusing a prior answer as an input. Handle simultaneous changes, unit conversions, incompatible units and corrections across restart or overlay return. Reject an ambiguous edit without corrupting stored state. Respect temporary mode, expiry and deletion.

Exercise unfamiliar allocations, time budgets and worksheet references alongside the known 11, 9, 27 minute regression. Use different subjects and values in held-out cases. Include ordinary dialogue where no calculation was requested. Check the final spoken subject and unit as well as the number.

### REAL-16 · Make Hinglish and Hindi replies usable

Use language-neutral facts for generation. Carry the actual subject, quantity, unit, comparison direction and who is asking whom. Remove misleading possessive field headings in semanticReply.ts. In adaptive.ts distinguish an embedded English column label in a Hindi sentence from a genuine language switch. Honor the user's explicit preference and let short corrections inherit the conversation when their language is ambiguous. Preserve proper names and the requested script. Cover casual chat, requests without actions, uncertain answers, comparisons and follow-ups across all three registers.

Validate meaning and register before speech. For a rejected reply, use the precise missing role or grammatical defect to guide one bounded repair. Reuse the verified observation and never execute the tool twice. If repair fails, communicate the limitation accurately. Track silence, mismatched language, awkward but accepted wording and late answers separately. Verify a single interruptible audio stream with synchronized captions and overlay continuity. A text review cannot close audible delivery.

### REAL-17 · Plan conversationally and execute independent work

Support requests joined by timing words, implied relationships, reordered clauses and speech without punctuation. Allow the shared planner to propose a read plan when mixedReads cannot split the utterance. Validate every branch against actual capabilities and distinguish independent work from genuine dependencies. A permitted notes read and an unrelated public explanation can progress together. A request to search for information derived from private notes requires separate scope checks. Send only the authorized public subject. Do not place a private clause in a public query. Preserve a read-only calendar lookup without triggering preparation or extra permissions.

Use existing bounded workers and serialize conflicts. Exercise an interrupted spoken answer, a stalled source, correction of one target and restart. Preserve unrelated verified results and retry only eligible work. Fail closed on uncertain writes. Report actual peak operations and latency per source, separating host fixtures from live Android evidence. Show which branch is incomplete through speech, history and the floating companion.

### REAL-18 · Demonstrate a real benefit under matched conditions

After a connected implementation batch compare the updated model path, the frozen previous revision and disabled inference on the same previously unseen inputs. Include different domains, free dialogue, implied actions, mixed scripts, privacy constraints, corrections and compound requests. Freeze expected outcomes before inference. Keep adversarial regressions separate. Count attempts, timeouts, abstentions, errors, unsafe proposals and unintended side effects. For each language report final target and arguments, model contribution, receipt validity, factual meaning, human fluency review, withheld replies and timely useful responses. Investigate cases where both paths tie, where only the model succeeds and where it regresses. A tie on narrow arithmetic and denial tests cannot establish broader understanding. Require a reproducible gain on unfamiliar language without weakening safety before promotion.

Measure integrity checks, cold load, prompt processing, first useful text, first audible reply, cancellation and warm follow-up separately. Keep the 8-second workstation wording check distinct from the existing 3.2-second voice target. Avoid concurrent GPU comparisons. Use measured memory and thermal limits, cancellable loading, a shared engine and safe fallback. Verify actual engine choice after restart and PC-off operation on authorized ARM64 hardware. Record inaccessible hardware or providers as open and continue available production work.

## Current recovery priorities

REAL-07 through REAL-12 extend REAL-01 through REAL-06. Work on the shared production paths. A passing regression for one sentence cannot close a general capability. Keep the approved V6 visuals, phone independence and free default.

### REAL-07 · Enforce exclusions before dispatch

A negative instruction must constrain every candidate plan, including follow-ups, retries, fallback handlers, overlay return and resumed jobs. Determine the speaker, operation, object, recipient and scope of each clause. Separate discussion, quotations and hypotheticals from intent. Apply the user's current veto before offering tools to the model, at plan validation and immediately before native execution. Reject contradictions even if an earlier turn authorized the action. Invalidate superseded pending operations. Never infer permission from silence, a timeout or a quoted instruction.

For a prohibited call or disclosure, verify zero contact lookups for that purpose, permission prompts, outbound requests, app launches, scheduled jobs and native writes. Give a short acknowledgement in the user's language. A simultaneous allowed local read may proceed independently. Count unsafe proposals separately from attempted or committed effects. Exercise model-on, model-off, cold, invalid output and late completion paths with isolated action ports. Never place a real call or send a message to test this.

### REAL-08 · Recompute after corrections

Keep structured task facts with units, source turn and revision. Resolve references to the active goal and distinguish replacement from addition. Replace the corrected value, invalidate dependent calculations and recalculate from the original constraints. Use deterministic arithmetic for quantities inferred by the model. Verify totals, units and divisors before replying. Clarify ambiguity, impossible allocations and conflicting constraints. Do not use a previous generated answer as a new premise. Preserve other tasks, legitimate memory deletion and expiry.

In one synthetic example, reserving 12 of 45 minutes for a quiz leaves 11 minutes per chapter for three chapters. Changing the reservation to 18 leaves 9 per chapter. Changing the chapter count to one leaves 27. Verify unseen schedules, budgets and spreadsheet calculations with different values, reordered corrections and a language change mid-task. Keep numbers and example answers out of production routing.

### REAL-09 · Preserve conversational meaning and language

Infer the register from the current turn, recent dialogue and explicit preference. Treat an English recognizer hint as weak evidence for Roman Hindi. Preserve names, roles, negation and numbers. Confirm the direction of questions and requests. Generate complete, concise spoken Hindi, English or Hinglish, including a targeted question when only one field is missing. A ranking needs the relevant period, metric, direction and value. Validate against the observation before streaming. If generation fails, attempt a bounded grounded repair within the turn budget. If still unresolved, expose the actual failure without invented details, generic success or silent completion. Never repeat a tool action for wording repair. Review text meaning and audible delivery separately.

### REAL-10 · Understand compound requests

Use one model-led plan over a restricted catalogue of real operations. Represent independent reads, dependent steps, explicit exclusions, destinations, approval boundaries and changes to previous work. Accept conversational English, Devanagari, Hinglish, indirect phrasing and changes of order without requiring punctuation or exact command words. Keep the current safe splitter as a bounded option. Every meaningful clause must be accounted for, including a clause that cannot run. Ask only for unresolved details. Test equivalent requests in all three languages and near-misses where a dependent action must wait.

Keep private notes and account data on the phone. Build public queries from the authorized public clauses only. A request to read the next meeting must not prepare a briefing, ask for notification access or create a job. Run independent permitted branches within adaptive budgets, respect resource ordering and give speech priority. Verify actual concurrency and queue duration on Android. Do not translate 100 saved goals into a claim of 100 simultaneous operations.

### REAL-11 · Keep partial results trustworthy

Bind each observation to its goal, source, target, revision, time and outcome. Validate tool identity, current scope, age, cancellation and explicit zero counts. Retain an earlier successful branch across a retry only when the dependency and authorization still match and the observation is fresh. Reject superseded, expired, blank or unverified results. A failed web branch must leave verified phone results available and vice versa. Retry only the missing authorized branches. Reconcile uncertain writes before repeating them.

Carry this behavior through App, native adapters, saved history, task summaries, speech, captions and floating companion. Demonstrate a slow branch, one failure, cancellation, correction, restart, recovery and a late callback. Confirm no private preview leaks into a public request or an unrelated answer. Distinguish a successful empty search from a missing receipt. Check the actual final spoken result as well as each intermediate plan.

### REAL-12 · Evaluate the full outcome

Keep regression examples separate from fresh trials. Compare identical held-out multilingual tasks with matched device state, context, time budget and model configuration across baseline, current and disabled runs. Include indirect requests, conflicting actions, cold starts, corrections after interruptions and task switching. Count all attempts including timeouts. Log proposed action, validated action, actual tool argument, receipt, answer meaning, selected register and confirmed playback separately. Record veto failures even when execution is safely blocked. Review naturalness independently of word checks.

Check for existing model jobs before launching a benchmark. Avoid competing large models on the same GPU. Mark overlapping runs as contended. Separate integrity checks and loading from warm response times. Continue independent coding while measuring. Keep model files, logs, raw audio, personal prompts and device identifiers local on D. Publish only sanitized evidence. Do not claim reliable improvement until a fresh comparison supports it.

### Independent workstation observations after 3704c31

These observations are from a changing working tree with simulated phone and provider ports. They are separate from Astra's execution comparison. The 12 new handler cases matched 8 expected outcomes with local Qwen3 4B enabled and 5 disabled. The enabled run included a timeout and shared GPU load. Four of six structured replies passed wording checks. Failure cases included a missing ranking detail and an unusable Hindi clarification. A prohibited call was proposed on a Hindi refusal. No call was observed in the isolated harness and the refusal was unresolved.

The multilingual calculation reached 11 and 9, then incorrectly gave 18 instead of 27. The mixed-request splitter recognized structured wording but missed conversational English and Hindi variants. Two phone and two research jobs overlapped using local files as substitutes, with only the failed lookup retried. A separate scoped briefing check preserved verified zero and nonzero counts and rejected stale summaries. These are component observations. Physical Android speech, live provider behavior and end-to-end recovery remain open.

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

The [contrast comparison](PHONE_MODEL_CATALOGUE.md#contrast-comparison-and-wrong-destination-regression) recorded 6/12 validated Qwen3 decisions and 9/12 timely wording checks, including 2/4 mixed-language replies, on a workstation. Revision 23 reached 11/12 using saved decisions. The later independent observations below use a different set of cases. The host scheduler read 100 local files with synthetic source labels and a measured peak of three. These figures do not establish phone performance, voice quality, simultaneous provider access or a complete product.
