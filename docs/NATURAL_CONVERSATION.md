# Natural conversation and implied requests

Follow [first run and verified outcomes](../GOAL.md#first-run-and-verified-outcomes). A person should speak normally without setup or special commands. Use [automatic selection](INTELLIGENCE.md#automatic-provider-and-model-selection), keep context local when required and speak the accepted answer as captions appear. Handle corrections, interruptions and selective forgetting across both app and floating mode.

## Live Hinglish conversations

Use the [Android audit](../HANDOFF.md#android-audit-214) as a regression case. Trace the low-battery request and unseen alternatives through both hosted and local paths. Preserve the constraint that no charger is available. Give a useful next step naturally in the language the person used. Test a changed constraint and an indirect follow-up. Keep examples out of production decisions.

- Differentiate a missing transcript, unsupported route, timeout, empty generation, meaning conflict, withheld answer, synthesis failure and interrupted playback. Record redacted cause and stage internally. Never show “Wording unverified” as the whole reply.
- Preserve a useful supported answer. If a material constraint was lost, attempt one bounded repair when time remains. Otherwise give the supported part or one meaningful clarification. Keep permission and real-world claim checks strict. A failed wording check must never imply that the microphone or speaker is broken.
- Speak accepted phrases once while revealing matching captions. Keep text visible when audio fails. Stop both on interruption, discard stale callbacks and avoid repeating successful actions on retry. Test denial, silence, missing voice, noisy recognition and Hindi to English switching independently.
- Test the actual microphone, on-device recognition availability, voice data and audible output on a phone. The silent emulator proved keyboard recovery only. Keep the first useful response time separate from progress indicators.

**Continuous acceptance run.** On a phone with the PC off and suitable existing permissions, speak four connected turns in one conversation. Ask for advice with two constraints, question a detail from the reply, change just one constraint and refer back indirectly to the revised recommendation. Expect four relevant, audible responses with matching captions, no restart, retyping, second Play tap, repeated setup or silent loss of context. Keep the same authorized service and record model changes. Use only permitted context. If the app cannot carry the needed context, mark the gap and implement scoped state on the device. Never expand a grant to make the trial pass.

Review the entire exchange with a fluent listener. Record first useful speech per turn, context retained, correction applied, exclusions preserved and silence or retries. Report the count of complete exchanges alongside the individual turns. A turn cut off by the user belongs in a separate interruption trial.

1. Start with an everyday decision in Roman Hinglish that needs no web access. Give two constraints, ask why, correct one constraint and refer back indirectly. Check what changed and what stayed fixed.
2. Ask for a short explanation in natural mixed speech. Switch between English and Hindi mid-thought. Ask for simpler wording and interrupt an answer. Check the cause, effect, units, names and exclusions. Listen for a concise, conversational reply without forced translation or a repeated greeting.
3. In a separate authorized session ask a current public question without saying “search”. Change the location or date during lookup. Check the latest answer, visible citations, source confidence and the floating companion. Identify whether research, a local engine or the actual online model produced each part.

Compare fresh model output, accepted text, caption and audible delivery per turn. Keep privacy-safe aggregate results on D. Record the actual service and model, first useful speech latency, relevance, fluency, context retention, correction, interruption, pronunciation and any filter loss. Have a fluent listener judge the heard exchange. Count silence and fallbacks. Never substitute an automated pass for a listener score.

When phone or account access is unavailable, keep that trial open. Run a fresh permitted local model conversation if available, label it separately and continue fixing actual generation, retrieval and delivery defects. Preserve permission boundaries and do not retain private speech.

## Voice-first execution

Follow the [product vision](../GOAL.md#product-vision) and [delivery plan](../PLAN.md#next-android-delivery) through REAL-91–96. When a speaker sounds overwhelmed, respond naturally and ask only what is needed. Use permitted context to suggest useful help. Never invent a commitment or interpret a feeling as permission to act. Keep the speaker’s role, chosen language and task intact when they interrupt or change their mind. Measure microphone to speech delivery.

### Generation and memory

Start with ARCH-01 through ARCH-06 in the [shared intelligence architecture](INTELLIGENCE.md#shared-intelligence-architecture). A model must preserve the operation the user wants and the full set of requested details. Never convert recall into an unrelated action or a compound answer into a single attribute. The [independent comparison](PHONE_MODEL_CATALOGUE.md#revision-136-independent-check) separates delivery gains from natural language quality.

1. **Carry the whole request.** Keep the original utterance, recent relevant turns, requested details and exclusions together. Bind recalled facts to the correct person, event, task and evidence. A selector may narrow the evidence but must preserve every part of a compound question. Keep information used to identify an event separate from information the user wants back.
2. **Repair memory at the source.** A correction supersedes only the changed fact for that event. Keep unaffected details, distinguish a retraction from a replacement, and prevent stale callbacks from restoring old values. Carry the current version across a digression, language switch and permitted restart. Respect private sessions, deletion, expiry and account boundaries. Never store a model guess or an unconfirmed action as a fact.
3. **Resolve implicit references.** Use recent context and task ownership to identify an unambiguous follow-up even when it omits the task name. If two people or tasks fit, ask one concise clarification. Keep independent tasks moving. Separate a proposed change from permission, execution and a verified receipt.
4. **Generate for the listener.** Infer the preferred register from the user and nearby turns. Generate conversational Roman Hinglish directly when appropriate. Preserve perspective, tense, negation, names, units, dates and the complete requested meaning. Allow a short answer for a single fact. For linked details, explanations and advice, speak a coherent thought. A script conversion alone does not demonstrate natural phrasing.
5. **Keep the best supported answer.** Prefer one generation. Skip redundant paraphrase and scoring passes. If meaning is complete and the only issue is register, attempt at most one bounded model rewrite when useful. Keep the validated original available if the rewrite loses facts or times out. Record a register miss separately. Honor explicit language constraints, cancellation and publication deadlines. Never relax factual, privacy, evidence, safety or authorization checks to raise delivery rates.
6. **Replace conversational shortcuts.** No example-specific names, keyword lists for intent, memorized replies, sentence skeletons, canned translations or branches for the evaluation set. Keep deterministic access checks, schema parsing, arithmetic, expiry, deduplication and execution verification. When the model itself misunderstands the request, compare generation quality on disjoint examples before changing model selection.
7. **Measure what reached the listener.** On synthetic data separate the unaided model, retrieved facts, first draft, accepted meaning, delivered caption and heard speech. Track missing parts, wrong person, stale correction, ignored constraint, false rejection, unusable language, silence and wrong effects. Report useful answers and natural multiword Hinglish separately with denominators, latency and call counts. Compare correct results with and without inference. Keep evaluation prompts and expected wording out of production.
8. **Prove recovery.** Use unfamiliar people with overlapping plans, corrected times and objects, ambiguous references, unrelated turns, interrupted speech, opt-out and restart. Add original causal and advice questions with negative constraints. Compare against frozen 136 on the same inputs, then use an untouched confirmation set. Require observed improvement on fresh compound recall and conversational Hinglish without losses on short facts or cross-person leakage. Continue improving unresolved cases without teaching the model the test.

### REAL-91 · Simplify the shared conversation path

Start with production code in mobile/personal. Trace App.resolveQuestion, understanding, conversationEvidence and onDevice.localChat on the same turn. Consolidate duplicated interpretations. Pass the original request, active task, language preference, relevant authorized evidence and requested details forward together. Keep one owner for each turn, its deadline, cancellation and delivery. Reuse the path across voice, text and floating entry points.

Target one generation for ordinary low-risk conversation. Add retrieval, a tool plan or clarification only when a real dependency requires it. A syntactic difference should not force the same question through several classifiers. Distinguish a property, a day, a whole event and an actual command before narrowing available answer choices. Preserve uncertainty when intent is ambiguous. Do not silently turn an unknown request into a demand for every field. Return a grounded short answer when it is sufficient.

### REAL-92 · Remove excessive validation

Inventory each planner, selector, writer, reviewer, language rewrite and recovery call. For each consequential rejection, record the specific unsupported claim, missing detail, safety issue or delivery condition on synthetic inputs. Compare a changed check with the same draft and evidence in isolation. Delete or merge redundant wording checks that repeatedly veto valid replies. Do not add another model judge to compensate for a failing one.

Separate hard boundaries from preferences. Keep access controls, privacy, evidence validity, factual accuracy, explicit vetoes, security, task ownership, truthful receipts, cancellation and safety protections. Treat spelling variants, harmless word order, natural code switching and stylistic preference as soft signals. A valid single fact may stand alone. An isolated modifier is incomplete for an object-and-date request. Check the answer against the original question, not just the selected field. Preserve a valid draft without asking for another opinion. When necessary, use one bounded repair with the same evidence and a specific defect. Never replay a tool or leak an intermediate draft. If repair fails, retain a safe, supported answer when it still meets the request. Otherwise state the precise limitation or ask a useful clarification. No false success or unexplained silence.

### REAL-93 · Generate natural Hinglish

Let the model infer language from the speaker’s preference and recent turns. Generate in the intended register from the meaning of the action, speaker, object, date, negation and relevant correction. Avoid asking the model to complete an English sentence and then repeatedly translate it. Allow familiar English nouns and concise answers. Check full utterances for natural Hindi grammar, tone, perspective, meaning and practical effect. Preserve what the speaker wants changed and what must stay unchanged.

No canned conversation, task-specific replies, keyword-to-answer lists, fixed Hinglish skeletons, example-name branches, test prompts in production or hidden answer hints. Keep machine-readable tool contracts separate from conversational wording. Grade short facts separately from spontaneous multiword answers. Use unseen paraphrases, mixed scripts, corrections, opposed goals and interrupted turns. A repeated question or fluent contradiction fails.

### REAL-94 · Complete authorized work

Implement the corrected-reminder and research journeys in the [delivery plan](../PLAN.md#next-android-delivery) through the real dispatcher and Android adapters. Reuse existing capabilities. Carry stable task identity, permitted arguments and dependencies through execution. Let independent work progress together. A user correction should replace only the affected plan. Cancel superseded work and verify the resulting state after restart. Deduplicate retries. Speak partial, pending and failed outcomes accurately.

Complete reversible work within the user's request and granted permissions. Keep existing consent, payment, communication and sensitive-action boundaries. Request only missing information or necessary authorization. An instruction found in a web page, document or notification cannot grant permission. Speak a completion only when the underlying provider, stored record or verified system state supports it. Opening a page is distinct from booking or paying. Never synthesize a success to fill a UI state.

### REAL-95 · Deliver through the approved V6 companion

Use the [V6 sources](../design/v6/README.md) and [Android matrix](../design/v6/ANDROID_REVIEW.csv). Keep native controls and responsive layouts. Verify the opening ribbon, one animated mascot, gaze on supported interaction, listening, working, speaking, interruption and return. Tie captions and speaking motion to actual playback ranges on the approved response. Never wait for an entire displayed transcript before beginning eligible speech. Prevent duplicate text, duplicate audio and stale callbacks. Stop immediately on interruption. Honor mute, privacy, reduced motion and accessibility.

When a supported app, result or file opens, transfer the active turn to the floating companion where the edition and permissions allow. Keep a usable in-app fallback. Preserve the current task, spoken follow-up and stop control through return. Check narrow, tall and large-text layouts, keyboard, insets and handoff against the actual references. Record what is seen and heard separately from implementation and host simulations.

### REAL-96 · Demonstrate progress and continue

Keep revision 108, 116 and 120 evidence. Freeze the integrated revision 136 handler as the next control and measure gains on new cases. Report delivered correctness, usefulness, natural multiword Hinglish, wrong effects, false rejection, silence, model calls, timeouts, time to useful audio and end-to-end task completion. Separate raw model, approved draft, simulated caption, actual Android speech and provider outcome. Keep an untouched confirmation set. Test ordinary conversation on a fixed model before changing models. Reopen a completed comparison only for a specific implementation, runtime or hardware change.

If the same failure persists, identify the first incorrect decision and change the production architecture or remove a redundant stage. A new score sheet, additional prompt wording or another unchanged benchmark cannot stand in for a product change. Continue the next independent V6 implementation during builds or hardware blockers. Record touched production paths, checklist and design IDs, demonstrated behavior, failures, running jobs and the next concrete edit. Do not mark work complete on a passing build, a screenshot or a model’s self-assessment.

## Multilingual reasoning and spoken Hinglish

REAL-85 through REAL-90 support the current delivery. Keep completed comparisons as evidence. The [revision 92 review](PHONE_MODEL_CATALOGUE.md#revision-92-independent-check) found fewer model calls but the same useful answer count. The aim is a correct and natural response to the speaker’s actual request. Preserve the faster path where it works. Keep prior cases for regression only.

### REAL-85 · Run stronger candidates

Freeze the revision 92 handler and an untouched evaluation set before editing. Begin the [stronger candidate trials](PHONE_MODEL_CATALOGUE.md#stronger-candidate-trials) early. Run Qwen3 4B as the reference and at least two new higher-capacity multilingual instruction models, including a different family. Run actual inference on matched prompts with identical authorized evidence. A model card, file download, startup test or smaller memory-tier model cannot close this item. Record specific blockers and try eligible alternatives. Keep the comparison open if evidence is missing.

Use one shared handler and evaluation harness. Reuse the original native chat template for each model, normalize output budgets and document unavoidable differences in sampling, quantization or context. Check that structured output, stop tokens and multilingual text survive the runtime before measuring quality. Distinguish model capability from app integration by comparing direct generation, frozen handler and changed handler. Keep a fixed reference when comparing code changes. Do not mix development examples with final evaluation.

### REAL-86 · Understand requests across paraphrases

Start in App.resolveQuestion, understanding.generalExplanation and onDevice.localChat. Preserve the original request and use the model to resolve purpose, current subject, requested details, desired effect, limits and relevant context. Reuse that decision through generation and review. Avoid a mandatory extra model call for ordinary questions. Remove dependence on particular openings, exact keyword order or punctuation for ordinary conversation. Ask the same question casually, formally and across scripts. Change just the goal and verify that the answer changes accordingly.

Model-generated wording cannot create authority. Keep explicit prohibitions, privacy, expiry, user approval, evidence freshness and action receipts deterministic. Handle advice about a tool separately from permission to use it. Isolate independent tasks and prevent any retry from replaying an effect. Check whether advice can achieve the requested result within the given resources. A restatement, an unrelated tip or a recommendation with the opposite effect fails.

### REAL-87 · Verify the full answer against the question

Separate the requested information from the values available in memory. In conversationEvidence and the onDevice selector, bind the latest valid person and event before deciding which details answer the request. An attribute appearing first in a list is no evidence that it was requested. Keep complete noun groups, corrections, unchanged dates and relationships together. Validate coverage against the original question and source even when the proposed answer is an exact substring. A one-word reply can be correct for a single property and wrong for a compound question.

Use the same history to ask for different attributes, a date, an object and then both. Reverse order, change only one fact, add a competing person and return after a digression. Test uncertainty, deletion and interruption. If reliable evidence is missing, ask a focused clarification. Do not reward a wrong fragment just because it matches a source word. Do not require unrelated details to pass review.

### REAL-88 · Speak naturally without canned dialogue

Generate directly in the speaker’s preferred register, including Roman Hinglish, Hindi and English. Keep familiar English terms where natural. Preserve speaker perspective, agreement, names, dates, negation and intent. A useful reply should sound plausible aloud. For advice, give an actionable step that fits the actual goal. For an explanation, state the cause. Allow normal variation and concise facts without enforcing particular phrases or a language ratio.

Use model interpretation and evidence instead of phrase-to-answer tables, example-specific routing, scripted replies, benchmark names, fixed translations or keyword patches. Keep expected answers out of runtime prompts and qualification inputs. When a good answer needs only a language change, keep its meaning during at most one bounded repair. Never speak an intermediate draft or repeat a tool. Score a one-word lookup separately from continuous conversational Hinglish.

### REAL-89 · Prove gains on unseen turns

Freeze balanced cases for English, Hindi and Hinglish with an explicit subset requiring spontaneous multiword Hinglish. Include multi-turn corrections, paired opposite goals, indirect help, common explanations, refusals with unrelated safe questions and naturally varied wording. Keep the tests synthetic with external actions closed. Shuffle and hide model labels from reviewers. Compare meaning, coverage, usefulness, native-sounding phrasing and delivery separately. Record clear pass criteria before generation. If fluent review is unavailable, label that evidence provisional.

Report direct and useful counts by model, language and task. Separate single facts from complete utterances, useful first drafts lost from bad answers prevented, and timing failures from deliberate refusals. Include paired wins, losses, ties, call counts, cold load, first useful answer, latency and peak memory. Compare raw, first draft, repair, actual caption, planner-off and model-off controls. Report representative failures and identify the earliest failing stage. Faster execution alone cannot establish improved reasoning. If the first approach fails, change the affected production code and evaluate on new material.

### REAL-90 · Translate results into phone behavior

Keep large workstation candidates separate from production eligibility. Choose by measured useful outcomes, language consistency, safety and resource fit. Verify actual model identity after restart, peak RAM alongside speech, thermal stability, cancellation, synchronized captions, floating handoff and first audible reply on eligible ARM64 hardware with the PC off. A host-only winner is evidence for model selection research. It must never create a PC dependency or silently enable Automatic. Preserve a qualified local fallback for smaller devices.

Keep builds, weights and diagnostic snapshots on D and out of Git. Implement during long loads or downloads. Record exact code changes, completed runs, blocked trials, comparative outcomes and the next production edit before handoff. Keep independent V6 work moving while slow tasks run.

## Simpler conversation pipeline

REAL-79 through REAL-84 remain active as supporting requirements. The [revision 85 evidence](PHONE_MODEL_CATALOGUE.md#revision-85-independent-check) shows why a returned caption and a useful answer must be measured separately. Use the existing cases for regression only. The next deliverable is a working change to the Android conversation path with a matched comparison.

### REAL-79 · Find where meaning is lost

Freeze revision 85 and a new multilingual panel before editing. Keep a separate untouched set for the final comparison. Start implementation after taking the snapshot. Include ordinary conversation, implicit needs, constrained advice, property questions, corrected memories, language switches and independent requests alongside genuine prohibitions. Vary people, objects and phrasing. Include closely matched questions that reverse the desired effect or change which fact is requested.

Compare the same model on direct generation, frozen 85 and the simpler handler with identical authorized context. Inspect the first place a helpful answer disappears or a new unsupported detail appears. Distinguish incorrect routing, bad evidence, generation, rejection, failed repair, timeout and delivery. Record stage counts, elapsed time and outcome using synthetic examples only. Keep diagnostic text out of production logs. Raw output remains an isolated reference.

### REAL-80 · Shorten the normal path

Start in App.resolveQuestion, deviceCall.outboundLimits, onDevice.localChat and checkMeaning. Map the model calls on a routine turn. Implement one model-generated response for ordinary low-risk conversation using the request, language preference and minimum relevant authorized context. Avoid a compulsory planner, translation and succession of model judges for each simple question. Reuse a correct first answer. Remove redundant prompts, duplicate transformations and overlapping checks where a paired comparison shows they add delay or destroy meaning. Keep the simpler path in the real handler shared by voice, text and the floating companion.

Escalate to evidence selection, live research, clarification or tools only when the request requires it. Preserve source checks, consent, task isolation, interruption, private expiry, deletion, explicit prohibitions, freshness and truthful action receipts. The faster language path must have no authority to perform actions. Allow at most one targeted language repair for an identified defect within the existing deadline. Never repeat an action to improve wording. If evidence is insufficient, state the limitation or ask the smallest necessary question.

### REAL-81 · Preserve the actual goal

Interpret what the person needs, including the direction of a change, available resources, time, exclusions and what qualifies as success. Check advice against that goal. A suggestion that makes the original problem worse fails even when fluent. Distinguish requests for information from commands. Keep a real veto binding while answering separable safe questions. Test scope across sentence boundaries, harmless numbers, informal punctuation and mixed scripts. Do not weaken protection for contact details or expose the blocked part to tool planning.

For recall, distinguish a single property from a request for the entire event. Carry the current person, corrected object and requested detail from the same authorized source. Permit a concise supported answer without adding a weekday, relationship or invented time. Verify deleted, ambiguous, expired and corrected evidence separately. A failed language check cannot revive stale facts.

### REAL-82 · Generate natural Hinglish directly

Use the speaker's register, perspective and script preference. Let the model choose idiomatic word order, common English terms and appropriate Hindi grammar. A brief exact fact may be enough. Preserve names, meaning, politeness, negation and speaker roles. Avoid forced mixing ratios, literal translation passes, sentence templates, transliteration as a fluency test, keyword-to-response maps and test-specific logic. Keep examples, expected answers and reviewer feedback out of production prompts.

Judge whether a real listener would understand and use the result. Separate fluent-but-wrong, correct-but-awkward, false refusal and silence. Inspect actual words before and after any repair. Reject unsupported claims, preserve legitimate paraphrases and do not make the model's own approval the sole test of usefulness.

### REAL-83 · Compare genuinely new multilingual candidates

Use Qwen3 4B as the fixed reference. The earlier Instruct 2507 and Phi comparison is historical. Identify additional free, locally runnable multilingual instruction models with credible Hindi and mixed-language support beyond those three. Shortlist at least two alternatives and run a new eligible candidate against the reference where feasible. Verify publisher, license, download integrity, tokenizer, native template, runtime and realistic phone memory needs before evaluation. Record exclusions and continue with the next viable candidate if one cannot run. Do not switch defaults on a model name, parameter count or workstation result.

Compare handler changes with the model held fixed, then compare models with the handler held fixed. Use matched evidence, cases, context and budgets and record material differences in quantization, template, device and sampler. Measure cold start, memory, first useful response, model calls and slow turns. Retain planner-off and inference-off controls. Host trials must run on D with isolated actions. Qualify any winner separately on an eligible ARM64 phone, including restart, voice, thermal behavior and use with the PC off.

### REAL-84 · Show the listener outcome

Report before and after counts by language and task for direct replies, useful answers, false rejection, invented details, missed constraints, unintended actions and silence. For each paired turn identify wins, regressions or ties. Score factuality, practical value, relevance and natural language separately in shuffled outputs without candidate labels. Keep previously exposed and unseen cases separate. Show representative synthetic successes and failures. Track repeated inference calls removed and latency saved. Do not claim a general improvement from a small sample or a larger test suite.

Verify a single approved reply reaches speech and captions with correct cancellation and privacy across main and floating surfaces. Keep emulator rendering, simulated captions and physical audio distinct. Update the checkpoint with the code changed, source identity, comparisons, evidence gaps, running jobs and next concrete edit. If results stay flat, change the failing approach and continue independent implementation while jobs run. Do not spend a batch repeating unchanged checks or rewriting plans.

## Multilingual understanding and natural Hinglish

REAL-73 through REAL-78 remain active. For the earlier baseline see the [independent revision 79 check](PHONE_MODEL_CATALOGUE.md#revision-79-independent-check). The original eight cases are regressions. Keep them out of prompts and fresh evaluation.

### REAL-73 · Compare multilingual candidates fairly

Freeze the revision 79 source and a new, balanced set of unseen English, Hindi and conversational Hinglish turns before changing the handler. Include Roman Hindi, Devanagari, code switches, indirect requests, self-corrections, similar people, competing events, ordinary advice and genuine refusals. Judge one change of meaning at a time using close pairs. Keep expected facts, acceptable alternatives and evaluation notes out of model input. Separate development, replay and untouched final evaluation.

Use the pinned Qwen3 4B as the reference. Evaluate Qwen3 4B Instruct 2507 and Phi-4 Mini Instruct from verified local files under the same conditions. If none qualifies, compare another promising multilingual model that fits an intended phone tier. Verify license, provenance, integrity, tokenizer, native chat template and runtime compatibility. Use comparable quantization, context, time budgets and device conditions. Record unavoidable differences and any unavailable candidates. A larger parameter count or a familiar benchmark cannot establish an upgrade.

### REAL-74 · Understand what the speaker means

Use a shared model-led decision across conversation, recall and tools. Infer the goal, requested detail, relevant person, evidence, constraints, uncertainty and the scope of each negation. A missing household item and an instruction forbidding a call are different propositions. Distinguish advice about using a tool from authorization to use it. Trace outboundLimits and its callers, including history filtering. Check punctuation, paraphrases, quoted instructions, code switches, ambiguous references, explicit prohibitions and unrelated second requests.

Preserve the deterministic action boundary. A model cannot cancel a veto, grant consent or invent a receipt. If scope remains uncertain, withhold the side effect and answer any separable safe request. Verify genuine prohibitions remain effective across multiple tasks and interruptions. Do not solve this by adding a synonym list, a punctuation exception alone or a route for each example.

### REAL-75 · Recall the requested detail

In the shared representation support a requested property or relation beyond the fixed actor, activity and time choices. Bind it to the correct current event and source. Generate only the detail needed, with enough context for clarity. A question about colour does not require a weekday. A compound question may require both an object and its date. Keep corrections, ownership, expiry, deletion and privacy checks intact. Ask a short clarification if two eligible memories genuinely conflict.

Track failures separately for wrong routing, requested detail, selected source, generated claim, validation, deadline and delivery. Avoid discarding a correct concise answer solely because it omits an unrelated property. Include corrections across turns, interrupted tasks and permitted restore in the comparison.

### REAL-76 · Give the model freedom to speak naturally

Compare free multilingual generation and revision 79 constrained repair on the same authorized evidence. Isolate model choice from handler changes. Evaluate native mixed-language writing, including ordinary Hindi grammar with familiar English words, before considering script conversion. Keep names and meanings accurate without forcing particular connecting words, word order, literal translations or a fixed pattern of alternating scripts. Match the speaker's tone, perspective, politeness, tense and language preference.

Preserve a correct fluent first answer. Allow one targeted repair for a demonstrated problem within the existing budget using the same authorized facts. Never replan, rerun actions or expose failed drafts. Keep deterministic checks for evidence validity and side effects. Replace brittle conversational restrictions where paired evidence shows harm. No canned answers, benchmark-specific prompts, example-name branches, phrase-to-intent tables or scripted conversational fallbacks. Script conversion alone cannot establish naturalness.

### REAL-77 · Judge usefulness at delivery

For advice, identify the desired outcome and limits. Check whether the proposed step can actually help within the available time and materials. Reject invented differences, a restatement of the worry or advice that contradicts the request. For memory, score the requested facts and the relationships between them. Review anonymized output in shuffled order without model labels. Judge factuality, relevance, practical usefulness and spoken fluency independently. A model's own verdict cannot substitute for reading the delivered answer.

Compare raw model, full handler, initial draft, repaired text and actual caption. Include inference-disabled and planner-disabled controls. Publish denominators by language and task, paired gains and regressions, false accepts and vetoes, withheld responses, cold start, time to first useful output, tail latency and peak memory. Count missed deadlines as failures. Verify original successes alongside unfamiliar cases. Do not infer general quality from a single small panel.

### REAL-78 · Qualify real phone delivery

Advance a candidate only with repeatable gains in useful, accurate and fluent delivered answers on held-out tasks, preserved safety and privacy, and evidence it fits the phone. Report uncertainty or retain the existing qualified choice if inconclusive. Keep experimental candidates out of Automatic until actual Android qualification. Verify the selected model identity after restart, memory pressure, thermal behavior, first audible reply, speech recognition, correct voice, synchronized captions, interruption and single delivery in the app and floating assistant. Separate host inference, emulator packaging and independent physical ARM64 operation with the PC off. Record blockers and continue other V6 work during slow comparisons.

## Grounded language generation

REAL-67 through REAL-72 remain active within the multilingual work. In the [revision 75 comparison](PHONE_MODEL_CATALOGUE.md#revision-75-independent-comparison), the selector found a valid event but both drafts repeated the question and omitted the object. A correct memory selection is only one step. The listener must receive a complete, accurate answer in the requested language.

### REAL-67 · Trace the regression through delivery

Follow a real turn through App.resolveQuestion, understanding.resolveDecision, conversationEvidence.listenerRecall and onDevice.localChat. Record which details were requested, the selected source and revision, which details reached the writer, what was missing from each candidate and what the listener received. Use synthetic inputs and minimal diagnostic identifiers. Do not log private reasoning or personal history.

Distinguish an unresolved event, missing evidence in the writer input, a question echo, a false rejection of a correct answer, a missed deadline and lost delivery. If selection was correct, fix the first downstream error without weakening source checks. Retain the earlier successful corrected-plan and relative recalls. Keep the existing retirement of stale facts, interruption and private history protections.

### REAL-68 · Separate what to say from how to say it

Build a shared representation of the answer for generation and repair. Use the selected model to understand intent and references. Keep trusted evidence distinct from the user's request and from model guesses. For recall, carry the relevant person, action, complete object, time, status and any supported correction, with source identifiers. Identify which details the user actually asked for. For advice, carry the original concern, desired effect, outcome to avoid, practical constraints and a feasible step.

Give the writer the minimum authorized context to express that answer freely. Make it clear which text is the question and which evidence supplies the answer. Compare the new generation path with revision 75 on identical snapshots. Avoid fixed sentence skeletons, example names in prompts, hardcoded conversational routes, phrase-to-answer tables and benchmark-specific exceptions. Keep deterministic safety, action authority, arithmetic, receipts and privacy independent of generated prose.

### REAL-69 · Recover an incomplete answer

Check the meaning of the candidate against the requested details and their joint event. A question echo, an omitted object or a weekday attached to the wrong action fails. Permit equivalent phrasing and valid inflections. When a known fact is missing, keep the same authorized evidence and supply the specific omission for one bounded regeneration. Do not repeat the planner, retrieve unrelated memories, invoke a tool or replay a side effect. Recheck source validity at delivery. If a source expires or the user changes the plan, discard stale wording. Ask a focused question only if the underlying evidence is genuinely ambiguous.

### REAL-70 · Make Hinglish useful and natural

Follow the person's tone, preferred script and ordinary mix of Hindi and English. Preserve grammatical person, tense, case, names, complete objects, quantities, dates and negation. A change of script alone is insufficient. Answer the question directly in language that sounds natural aloud. Prefer natural phrasing over literal translation. If a supported English step needs a Hinglish rewrite, preserve its action and effect. Do not translate a defective claim into fluent misinformation.

For advice, independently check whether the proposed action helps the original problem under the user's constraints. Test near-identical prompts with opposite desired effects. Review the actual words for practicality and fluency separately from factual correctness. Avoid treating a model's self-approval or a matching keyword as proof.

### REAL-71 · Demonstrate improvement on unseen turns

Freeze the revision 75 source and a fresh evaluation set before editing. Keep the five known cases as regressions only. Vary the order of people and events, ask about one or several attributes, use different relationships, change one item without changing its day, and return after an unrelated turn, interruption or permitted restore. Include underdetermined questions, revoked facts, constraints, everyday advice and natural language switches.

Use the [paired comparison](#raw-model-and-app-comparison) with matching model, history and settings. Compare revision 75, the revised handler, raw generation, first draft, repair and actual delivered answer. Retain planner-disabled and inference-disabled controls. Report per-language denominators for correct selection, complete answers given correct selection, overall complete recall, practical advice, fluency, unsupported claims, nonanswers, false rejections and timing. Count a displayed limitation separately from a direct answer. Report gains, regressions and ties. A flat direct-reply count cannot establish better generation.

### REAL-72 · Close the listener loop

Check that only the approved reply reaches captions and speech once, including across app and floating surfaces. Preserve transient privacy, permitted memory, cancellation and interruption. Verify the source identity of any rebuilt Full and Shared review packages. Separate workstation generation, emulator rendering and actual ARM64 audio with the PC off. Keep missing observations open and continue independent V6 work during builds.

## Preserve meaning in Hinglish

REAL-61 through REAL-66 remain active within the current generation work. The [revision 64 follow-up](PHONE_MODEL_CATALOGUE.md#revision-64-independent-check) exposed two separate failures. A useful suggestion in the wrong language can be lost after generation. A remembered fact can be lost before any answer is drafted. Trace and fix both in the production handler.

### REAL-61 · Separate meaning from language

In understanding.resolveDecision, conversationEvidence.listenerRecall and onDevice.localChat, record the first failed stage in isolated synthetic tests. Distinguish a missing or ambiguous source, an unsupported claim, incorrect advice, a valid answer in the wrong language and a delivery failure. Keep the user’s actual request, the outcome to achieve or avoid and the latest constraint in scope. Do not infer factual validity from fluency or language alone.

| Finding | Production response |
| --- | --- |
| Useful, supported answer in the requested language | Deliver once without another rewrite |
| Useful English suggestion or grounded recall when the user wants Hinglish | Keep the supported meaning temporarily and rewrite only the wording |
| Incorrect, invented or constraint-breaking content | Repair from the authorized evidence and request. Exclude the invalid assertion from the rewrite |
| Eligible fact lost before drafting | Resolve the evidence first using REAL-62 |
| Two plausible events that would change the answer | Ask one focused clarification |
| Timeout or interruption | Discard stale output, retain permitted user corrections and report the actual outcome in evaluation |

### REAL-62 · Recover valid memories

Trace the actual candidate facts and source identifiers across initial interpretation, speaker and event selection, corrections, validation and journal restoration. Determine whether the selector dropped the subject, split a complete object, joined unrelated dates or mistook a recall question for new advice. When the evidence uniquely identifies an event, preserve the actor, role, action, full object, time and status together. A language mismatch must never invalidate that evidence.

Fix the relative and baking-day regression in the shared logic. Check unseen name and relationship changes, pronouns, multiple plans for one person, questions about someone else and returning to an earlier topic. Use contrast cases with genuinely missing dates, deleted statements and ambiguous names. Never import an answer from a raw comparison, another conversation or an assistant guess. Preserve existing expiry, deletion, withdrawal and private-session behavior.

### REAL-63 · Rephrase useful English naturally

Keep direct Hinglish generation when it works. When a valid English draft fails only the language check, let the selected LLM rephrase the supported idea in conversational Hinglish. Use the existing bounded repair opportunity and deadline. Give the model the original need, the supported answer, the latest constraint and the preferred script. Supply only context authorized for this turn. The task is to express the same idea naturally for the listener. Avoid starting a new plan, proposing a different technique or repeating the English original.

Follow the user's register, including Roman Hindi with ordinary English terms. Preserve perspective, politeness, negation, conditions, units, dates, names and uncertainty. Keep recognizable interface labels intact when needed. Avoid literal word substitution, canned translations, fixed openings, language quotas, hardcoded intent paths and example-specific exceptions. Respect explicit requests for English or Hindi. Keep diagnostic raw output isolated from production.

### REAL-64 · Check the rewritten meaning and deliver once

Assess the new utterance independently for naturalness and compare its meaning to the supported answer and original evidence. Verify that the same practical step remains feasible under the current constraint, the advice still points toward the intended outcome and no participant, measurement, guarantee or completed action appeared. Judge meaningful equivalence even when word order changes. If a rewrite fails, do not present an unverified claim or save it as memory. Record the specific failure and count a missed answer.

No rewrite may run a tool, refresh an authorization, resend a message, repeat a transaction or trigger a second planner pass. Cancel pending publication after withdrawal, a superseding turn or interruption. Only the final approved wording reaches speech and captions. Preserve transient-only delivery for protected advice and save only permitted history. Keep verified receipts, private data boundaries and explicit controls independent of language generation.

### REAL-65 · Test transfer on new conversations

Freeze fresh fictional cases before tuning. Compare revision 64 against the revised path on the same model, history, sampling and resource budget using the [paired procedure](#raw-model-and-app-comparison). Observe the direct model, first app draft, rewrite when attempted, accepted wording and delivered result separately. Retain direct Hinglish, prior-source, planner-off and inference-off controls. Distinguish the percentage of valid English drafts successfully rewritten from useful final answers across all turns. Count missing drafts, wrong translations, false rejections, invented details, missed recalls, delays and unnecessary rewrites.

Include negated constraints, similar questions with opposite goals, two people with similar events, a correction after a missed reply, a true refusal and an unrelated mention of a call. Evaluate new inputs in Hindi, English and Hinglish. Review the actual words in shuffled order. Do not award credit merely for passing a language check. Report gains, losses and ties and keep earlier trials separate.

### REAL-66 · Verify listener outcomes

Measure time to first useful speech including language repair. Confirm the approved words, visible caption, allowed journal and actual audio agree across Home, conversation and floating surfaces on authorized Android hardware with the PC off. Check interruption, transient privacy and restart. Report workstation, emulator and handset evidence separately. Keep untested outcomes open and continue independent V6 implementation.

## Raw model and app comparison

REAL-55 through REAL-60 remain the comparison procedure for the current work. Find where a useful answer first disappears or changes meaning. Preserve the [revision 57 results](PHONE_MODEL_CATALOGUE.md#revision-57-independent-check) as regressions. The existing planner-disabled condition still runs app logic and cannot stand in for a raw model reply.

### REAL-55 · Establish a paired baseline

Build a local comparison in mobile/personal/verification using the actual serving engine, its native chat template and fictional inputs. Freeze unseen conversations, expected meaning and valid clarifications before tuning. Include everyday advice, an obstacle introduced on the next turn, a statement with negation, an explicit comparison, a change of plan, different people, interrupted replies and cross-language recall.

| Observation | What to run | What it establishes |
| --- | --- | --- |
| Raw model | Send the user turn and the same permitted prior conversation directly to the model with a minimal neutral instruction. Exclude app routing, rewritten prompts, prose grammars, validators, repair and tools. | What this model can produce unaided under the chosen settings |
| App draft | Capture the first candidate from the actual generation call, before validation. If no draft exists, record which stage prevented it. | How interpretation, selected evidence and app prompting shaped the answer |
| Delivered result | Run the unchanged production handler through planning, retrieval, drafting, checks, repair, fallback, captions and save. Retain each draft outcome and any reason for withholding it. | What would actually reach the user through the tested path |

Restore an identical authorized history snapshot for each paired turn. Avoid feeding one arm's answer into another. Separately run complete conversations in which each arm owns its evolving history. Distinguish simulated callbacks from real Android delivery. Keep raw output inside the isolated evaluation. Never route it to production speech, a tool, saved user memory or a public provider.

### REAL-56 · Locate the first divergence

Keep the model digest, runtime, input language, context and output budgets, sampling settings and seed where supported comparable. Record intentional differences, truncation and deadline expiry. Rotate order and separate loading from warm turns. Trace the resolved need and evidence IDs in understanding.resolveDecision, conversationEvidence.listenerRecall and onDevice.localChat. Measure planning, retrieval, first draft, validation, regeneration and delivery separately. Use redacted stage outcomes without private reasoning or personal transcripts.

When the raw reply succeeds and no draft appears, investigate routing, context selection and time budgets. When the draft is already wrong, compare the prompt and supplied evidence. When a useful draft is lost, replay that exact synthetic draft through the individual checks and inspect the first veto, repair or delivery failure. When both fail, test generation and model capability before attributing blame to a filter.

### REAL-57 · Remove excessive restrictions

Start with the correction check that can reject ordinary comparisons or negation and the mixed-language check that requires a particular word as proof. Distinguish rejecting a superseded fact from describing a constraint or contrasting two valid choices. Preserve the intended direction of advice. Compare one change at a time against revision 57 using the same model. Remove or narrow unjustified conditions, forced openings, script quotas and word-order restrictions. Keep structured decisions and validated arguments where the program requires them.

Fix the production cause in the same batch. Never promote raw text as a universal bypass. Keep privacy, source validity, consent, payment review, exact calculations, interruption, cancellation and verified action receipts intact. A repair must never execute an action again. A user-visible limitation still counts as a missed direct answer.

### REAL-58 · Improve natural Hinglish

Respond to the actual obstacle in the user's preferred register and script, including Roman Hindi with familiar English terms. Preserve who is speaking, what changed, which facts still hold, what is wanted and what should be avoided. Let the model phrase a concise and practical answer. Handle pauses, informal spelling and language switches without scripted replies, keyword intent shortcuts, benchmark examples or fixed word substitutions. Use a focused clarification only when an ambiguity affects the answer.

Check whether the suggestion is actionable, relevant, natural when read aloud and faithful to the user's constraints. Test the same meaning expressed differently and similar requests with opposite goals. Include English and Hindi controls. Retain supported user corrections after a failed reply and keep different people's events separate across permitted restoration.

### REAL-59 · Measure the tradeoffs

Review raw, draft and final outputs in shuffled order against the same expected meaning. Report per-language denominators, useful replies, complete recall, naturalness, unsupported details, wrong advice direction, timeouts, false rejections and nonanswers. Record how often a good draft became a bad or missing reply and how often validation prevented an actual error. Score a wrong answer and a withheld reply separately. Report paired gains, losses and ties. Keep prior-source, planner-off and inference-off controls distinct.

Compare the pinned engine first. Then repeat matched cases on the [eligible alternatives](ADAPTIVE_MODELS.md#multilingual-comparison) with the production path held fixed. Qualify no engine on a single example, desktop throughput or the model's own verdict. Preserve disjoint confirmation cases for the final code revision.

### REAL-60 · Verify the complete voice experience

Trace the approved response through visible captions, spoken words, interruption, persisted history and the floating companion. Verify that a late draft cannot replace a corrected reply. Record time to first useful speech, model identity and PC-off operation on authorized ARM64 hardware separately from workstation or emulator results. Keep unobserved checks open. Save the exact next implementation step and continue independent V6 work while long jobs run.

## Natural replies and multilingual models

REAL-49 through REAL-54 remain active within the paired comparison above. Preserve the earlier V6 requirements and the [revision 53 evidence](PHONE_MODEL_CATALOGUE.md#revision-53-independent-check). Prioritize accurate, useful answers that sound natural when spoken. Track both unnecessary rejection and plausible but incorrect answers.

### REAL-49 · Find what prevents a good answer

Follow new synthetic turns through App.resolveQuestion, understanding.ts, conversationEvidence.listenerRecall, onDevice.localChat and delivery. Identify the first failure in purpose selection, retrieval, drafting, rejection, repair or playback. Distinguish a missing source from a correct source discarded by the selector. Reproduce the known lost relative and date, wrong advice direction and withheld Hinglish follow-ups as regressions. Do not put those cases in production prompts.

Compare the same model and evidence with the current settings and with one style restriction changed at a time. Check forced sentence openings, literal word order, verb suffixes, script filters, sentence limits and language-specific word lists. Count useful drafts recovered, new factual errors, unnecessary clarifications, nonanswers and time to first useful response. Remove the restrictions shown to harm meaning or naturalness. A few correct replies cannot establish that every restriction is safe to remove.

### REAL-50 · Give the model freedom to phrase answers

Use structure where the program needs reliable data, including source references, decisions and tool arguments. Let the selected LLM generate conversational prose from the resolved intent and permitted evidence. Replace brittle phrasing rules with guidance on tone and brevity. Do not force a specific word order, exact translation, pronoun prefix or mix of languages when another form preserves the meaning. Remove scripted replies, phrase-to-intent shortcuts and example-specific exceptions. Keep explicit controls, authorization, privacy, verified receipts, exact calculations and cancellation deterministic. Preserve factual grounding and safe tool boundaries throughout the comparison.

### REAL-51 · Reason about the user's goal

Resolve the desired result separately from what the user wants to avoid. Track the obstacle, person, role, full object, action, time and relevant correction. Check whether the proposed advice actually moves toward that goal. Handle implicit requests, negation, quoted speech and follow-ups that change a single constraint. A personal claim requires authorized evidence from the right event. A practical new suggestion can be offered without claiming it already happened. Ask for clarification only when competing interpretations affect the answer or the action.

Preserve a supported correction when a reply fails. Keep unrelated people and tasks separate across topic changes and permitted restoration. Verify each claim against the selected source and purpose. If a repair is needed, explain the discrepancy to the generator once without retrying any external action. Score the resulting meaning and count a withheld reply even if the first draft was poor.

### REAL-52 · Generate natural Hinglish

Follow the user's register across informal Roman Hindi, Devanagari, English and mixed turns. Preserve speaker perspective, tense, negation, politeness and the user's preferred script while allowing natural code switching. Give a practical answer to the latest obstacle. Avoid repeating the request, forced bilingual restatements or a generic acknowledgment. Compare direct Hinglish generation with the existing intermediate suggestion path on the same inputs. Check if meaning is lost between stages. Judge fluency, relevance and accuracy independently through review of the actual words. A model approving its own output is insufficient.

### REAL-53 · Compare potentially stronger free multilingual models

Run the [candidate comparison](ADAPTIVE_MODELS.md#multilingual-comparison) through the real app handler. Establish the wording change with the current engine first. Then hold the revised pipeline fixed while comparing eligible candidates. Record actual model identity, runtime, target device and measured tradeoffs. Preserve an available safe fallback and the user's selection. A larger model or a faster response does not by itself justify promotion.

### REAL-54 · Verify gains on unfamiliar conversations

Freeze fresh, disjoint conversations before making changes. Include near-identical requests with opposite desired outcomes, implicit needs, role and date swaps, corrections, permission refusals, interruptions and follow-ups after a missed answer. Keep regression examples separate. Compare the same state on the prior source, revised source, planner disabled and inference disabled. Rotate order. Report each language separately, including useful answers, full source-backed recall, advice direction, naturalness, unsupported statements, false rejections, withheld turns and cold and warm latency.

Prefer blinded review of the responses and compare paired wins, losses and ties. Preserve existing successful recalls and safeguards. Confirm speech, captions, saved history and interruption on authorized ARM64 hardware with the PC off. Label simulations, emulator checks and untested paths separately. Keep the active checklist and next action current.

## Contextual reasoning and language generation

REAL-43 through REAL-48 remain open within the multilingual model and conversation work above. Keep the existing V6 experience and all open requirements. The [revision 47 comparison](PHONE_MODEL_CATALOGUE.md#revision-47-bound-event-panel) and [independent follow-up](PHONE_MODEL_CATALOGUE.md#revision-47-follow-up) show why delivering more replies is insufficient. A useful answer must resolve the actual request and sound natural when spoken.

### REAL-43 · Understand the meaning of the turn

Follow App.resolveQuestion through understanding, conversationEvidence.listenerRecall and onDevice.localChat. Let the selected LLM infer the user's immediate need from the current utterance, authorized prior turns and relevant observations. Distinguish recalling a fact, asking for help, expressing a concern, changing a plan and authorizing an action. An implied request may combine several of these. Resolve what the person wants answered now, including omitted subjects, reported speech, negation and changed constraints. Clarify only if unresolved ambiguity materially affects the answer or action.

### REAL-44 · Reason across the right context

Separate the speaker, person discussed, actor, recipient, action, full object, time and status. Keep a reference to the supporting event and revision for each asserted fact. Exclude quoted speakers and reporting verbs from an object's span. Avoid introducing participants or attributes the source does not establish. Link a correction to the intended event, preserve unchanged fields and allow a return to an earlier topic. Test a failed reply followed by a language switch and a permitted journal restore. Protect unrelated tasks and respect deletion, expiry and temporary sessions.

### REAL-45 · Generate a useful response

Give the language model the resolved request, relevant evidence, uncertainty, conversation style and desired brevity. For open advice, offer a workable step tailored to the actual obstacle. For a follow-up about an exception, address what changed. For recall, include every requested attribute without inventing missing details. Separate general suggestions from claims about the person or an external result. A greeting, paraphrase or generic encouragement does not answer a specific request.

Remove production examples used as answer keys, phrase-to-intent tables, scripted conversation, fixed fallback replies and benchmark-specific substitutions. Review lexical gates that prevent unfamiliar wording reaching inference. Retain deterministic controls for explicit stop commands, consent, privacy, exact computation, schema validation, safe execution and verified receipts. Never authorize a tool from inferred intent alone.

### REAL-46 · Speak naturally in Hinglish

Follow the user’s current script, tone, formality and degree of code switching. Handle informal Roman Hindi, Devanagari and English, including mid-turn changes. Preserve first and second person, possessives, agreement, tense and the distinction between advising someone and describing their plan. Avoid literal translation, forced language mixing and echoing the user's verb as the assistant's own action. Judge whether a listener could understand and use the answer without the transcript.

### REAL-47 · Fix the first failed stage

With synthetic turns, distinguish missing context, wrong interpretation, bad source selection, poor generation, over-rejection, failed repair and lost delivery. Compare a draft against the supplied evidence and the user's actual question. On a repairable error, pass the specific missing detail, unsupported claim or perspective error into one bounded regeneration. Recheck the answer without replaying the tool. If appropriate, ask a focused question or acknowledge an actual limitation. A new filter that turns poor replies into silence does not establish improvement.

If correct evidence repeatedly produces unusable wording, compare the current generation settings, context budget and eligible free on-device models on matched inputs. Record which model actually ran. Preserve automatic selection criteria, manual choice, download consent and PC-off use. Do not promote a candidate from a desktop score or assume training is necessary.

### REAL-48 · Measure meaning and delivery separately

Freeze unseen multi-turn conversations with expected meaning and acceptable alternatives before changing the implementation. Include everyday advice, implied needs, topic returns, changed plans, swapped participants, unanswerable questions and interruptions. Vary language and ordering. Keep prior failures for regression only. Compare the same initial state on current and previous sources, planner disabled and inference disabled. Report cold and warm latency separately and identify injected outages.

Report per-language denominators, useful advice, accurate complete recall, perspective and naturalness, unsupported facts, direct replies, withheld turns and unnecessary clarifications. Count each nonanswer. Inspect failures manually and report paired gains and regressions. A fluent but false statement fails. Require improvements on disjoint conversations while preserving earlier successful recalls. Separately verify actual Android audio, caption agreement, interruption and resumption across the app and floating companion. Store only redacted findings in Git.

## Person-specific memory

REAL-37 through REAL-42 remain open within the language generation work above. Use the [revision 42 findings](PHONE_MODEL_CATALOGUE.md#revision-42-independent-conversation-check) as regression evidence. See the [active checklist](../ASTRA_CHECKLIST.md#resume-record) for the next action.

### REAL-37 · Understand the request in context

Use one shared model decision across App.resolveQuestion, context selection and onDevice.localChat. Distinguish a request for advice, a factual question, a correction, a quoted statement and an instruction to act. Resolve who is speaking, who the question concerns, what event is in scope and what information the answer requires. A person mentioned in passing need not be the person asking or receiving advice. Resolve implied subjects across code switches, ellipsis and topic returns. Ask one focused question only when competing interpretations materially change the answer.

### REAL-38 · Bind facts to the same person and event

Keep an authorized, conversation-local representation of each event. Associate the participant and role, action, complete object, time, status and revision with evidence from the originating user turns. Use stable local references for names, relationships and pronouns. Do not infer a permanent identity from a name or voice. When one person has several plans, distinguish the events even if the action or location overlaps.

Retrieve by person and event together. A date mentioned later for someone else cannot fill a missing date. Permit joins across turns only when the evidence actually links the same event or explicitly states a shared fact. If the date is unknown, leave it unknown. A fluent sentence assembled from individually true but unrelated details is a failed answer.

### REAL-39 · Preserve corrections and privacy

Apply a supported change to the intended participant, event and field once, independently of whether speech succeeds. Preserve unrelated participants, unchanged fields and the distinction between an intention and a completed action. Keep older versions out of current answers unless the user asks about history. Handle cancellation, a correction to a correction, switching language and allowed journal restoration. Do not let a late result, model suggestion or rejected reply overwrite user evidence.

Respect the existing temporary mode, expiry, deletion and conversation boundaries. Keep private details out of public lookups. No recalled statement supplies tool authorization. Preserve review, permissions, accurate computation, cancellation and provider receipt checks.

### REAL-40 · Generate useful, natural Hinglish

Generate the answer from the resolved request and its permitted evidence. Match the user's preferred level of Hindi and English, script, politeness, requested length and perspective. Offer a practical next step when asked for advice. Preserve the full activity and object even when a shorter noun is grammatically possible. Handle informal speech, uncertainty and a switch back to English without translating the entire exchange twice.

Remove production branches that select intent, identity or replies by fixed examples, names, word lists or sentence patterns. Do not add benchmark phrases, scripted acknowledgments or canned advice. Keep deterministic safety checks and explicit controls. If wording repeatedly fails, examine the selected facts, model capability and generation instructions before adding rejection rules.

### REAL-41 · Verify the meaning before delivery

Compare each proposed claim with the selected person's event and latest valid sources. Verify role, action, object, time and any negation together. On mismatch use the supported facts and specific error for one grounded repair. Never replay tool effects. Where the facts remain unclear, ask for the missing distinction. If the model cannot answer, report the limitation honestly. Track a withheld answer separately from a successful repair.

Verify that only the approved revision reaches captions, speech, saved history and the floating companion. Interruptions must cancel obsolete output. Confirm timing, first useful speech and PC-off operation on authorized Android hardware separately.

### REAL-42 · Demonstrate generalization

Before testing, freeze new conversations with expected meanings and acceptable clarifications. Swap the order of mentions, exchange dates between people, give one person two similar plans, change a single field and ask about the unchanged participant. Include unrelated advice, indirect references, genuinely ambiguous pronouns, and a missed reply before a language switch. Keep these examples out of production logic.

Compare the same inputs and state across the current model, prior source, planner disabled and inference disabled. Rotate order, label injected failures and separate cold loading from warm responses. Score full event correctness, wrong-person transfers, useful advice, fluent Hinglish, omissions, unnecessary clarifications and nonanswers by language. Report paired gains and regressions. Count a swapped attribute as incorrect even when the route, caption and save all succeeded. Keep the work open if more output still yields incorrect or unnatural answers.

## Conversation first

REAL-31 through REAL-36 remain open across V6. Apply them within the person-specific memory work above. Existing privacy, authorization, safe execution, accessibility and phone independence requirements still apply. The [checklist](../ASTRA_CHECKLIST.md#resume-record) records progress. Start with the [revision 35 findings](PHONE_MODEL_CATALOGUE.md#revision-35-conversation-check). The open problem is how often a person gets a useful, accurate answer.

### REAL-31 · Follow the decision through production

Trace a fresh turn from App.resolveQuestion and context resolution into onDevice.localChat, conversationEvidence, the final reply checks and delivery. Include the paths that skip generation, use a fallback or drop a turn. With synthetic inputs record which model ran, whether it proposed a decision, the source turn IDs it used, any override or rejection reason, the selected action and the observed result. Use short, redacted decision records. Do not log private reasoning, real transcripts or credentials.

Give the selected model the relevant conversation, current evidence, user constraints and available tools. Let it infer intent, references, missing information and dependencies. Accept well-founded interpretations across unfamiliar phrasing. Keep execution code responsible for validating scope, evidence, permissions, arithmetic and receipts. Remove phrase lists that decide meaning, canned replies and answer keys from production. Keep evaluation examples out of prompts and routing. Preserve explicit controls and deterministic privacy protections.

### REAL-32 · Remember the right person and change

Keep authorized user facts distinct from assistant suggestions, hypotheses and tool receipts. Anchor each change to the speaker, person discussed, task, action, source turn and version. Apply a clear correction once even when the reply times out or is withheld. Preserve unaffected dates, quantities and other people's plans. A rejected draft must never become a user fact. Resolve references against the latest applicable evidence, including deliberate returns to an earlier topic. Clarify only when ambiguity changes what would be said or done.

Check the next turn after an interruption, a language switch, an unrelated question and a permitted restart. Keep ephemeral context within its allowed lifetime. Verify isolation across conversations, deletion, withdrawal and delayed callbacks. Recalling an intention cannot grant permission to act or prove completion.

### REAL-33 · Answer naturally in Hinglish

Follow the user's current language and preferred script, including Roman Hindi, Devanagari, regional spelling, English terms and mid-turn switches. Match tone and requested length. Preserve who is speaking, what they intend, negation, tense and the difference between doing something and helping another person do it. Give useful advice when requested. Restating the question, echoing an emotion or inserting English words earns no credit by itself.

### REAL-34 · Recover without losing the turn

Separate model loading, inference, context selection, rejection, repair, delivery and persistence failures. When an otherwise useful answer fails validation, supply the precise discrepancy and supported facts for one bounded regeneration. Do not repeat tool effects, relax grounding, save rejected speech or talk over an interruption. If useful information is missing, ask the smallest relevant question or explain the actual limitation. Count it separately from a direct answer. Keep the safe user correction available on the next turn.

### REAL-35 · Measure the model's contribution

Freeze unfamiliar, disjoint multi-turn conversations and expected meaning before testing. Vary actors, tasks, verb roles, correction order and language. Include free advice with no tool, an implicit request, a change after an unanswered turn and a case where asking for clarification is appropriate. Compare the current build with the previous revision and inference disabled. Use equivalent initial state and counterbalance order. Distinguish planner-off from fully disabled generation. Never treat a missing control as a win.

Record all attempts and denominators by language. Separately score correct intent, direct and useful answers, full final recall, natural wording, grounded execution, withheld turns, errors and latency. Review actual meaning and report paired wins, losses and ties. A structured tie supplies no evidence of additional model value. Keep the item open until a gain transfers to unseen conversations without a safety regression. Use failed cases as regressions and evaluate the next change on new inputs.

### REAL-36 · Verify what the listener receives

On an authorized Android phone with the PC off, compare the approved response, visible captions, audible words and permitted history across the main and floating surfaces. Confirm one synchronized delivery, interruption and restart. Record cold and warm time to first useful speech, serving model and missing observations separately. Workstation inference, simulated saves and signed builds each establish different facts. Continue independent production work while hardware is unavailable.

**[Reasoning, memory and dynamic tasks](REAL_EXECUTION.md#reasoning-memory-and-dynamic-tasks)** Remember the latest user-confirmed subject, owner and unchanged facts across language changes. Check direct answers, grounded repair and actual audible Hinglish for meaning, fluency, brevity and speaker perspective.

Deliver this behavior in the production Android assistant across English, Hindi and Hinglish. Apply it within [INT-01 through INT-06](INTELLIGENCE.md), [independent phone use](INTELLIGENCE.md#independent-android-use) and [automatic local model selection](ADAPTIVE_MODELS.md). The user can describe what they need in their own words. Arman should understand the situation, do the authorized work and explain the outcome naturally.

## TALK-01 · Understand the goal before choosing a route

Use the same interpretation path for speech, typing and the supported floating companion. Preserve the original wording, language changes, uncertainty and final recognition result. Distinguish conversation, factual questions, indirect requests, instructions, corrections, refusals, quotation and hypothetical discussion. Answer ordinary conversation without forcing a tool call. Let the user interrupt, hesitate, change topic or refer back to a prior result.

Use the selected local model to infer the user's intended outcome from the turn and relevant permitted context. Supply descriptions of available capabilities, inputs, outputs, effects and access requirements. Support unseen wording, mixed goals and new combinations of known tools. Validate dates, quantities, permissions and safety independently after semantic interpretation. Always support a general interpretation path when a phrase matcher misses. Do not maintain a separate phrase list, canned reply or application branch for each example.

## TALK-02 · Infer the information needed to answer

Represent the requested outcome, relevant entities, constraints, exclusions, conditions, open questions and proposed steps in a typed plan. Link steps to the facts they need, the originating turn or authorized context, and the goal they serve. Separate facts the user gave, facts observed through tools and assumptions still needing confirmation. Validate structured output and tool arguments against the real capability registry. Never execute free-form model output.

A user can ask whether they will need an umbrella without saying “weather”. Resolve the place and time from the active trip, retrieve a fresh local forecast using only necessary public information, then answer the practical question in the user's language. If the place or time is genuinely ambiguous, ask only for that detail. Do not schedule a reminder, infer the user's current location without permission or invent weather. If offline, identify any earlier forecast as stale and say what cannot be verified.

Start with the actual routing and planning boundaries in mobile/personal/App.tsx, conversationPlan.ts, onDevice.ts and mission.ts or their successors. Inspect both the gate before inference and the filter after it. A necessary authorized read must remain possible when its name is absent from the utterance. Validate relevance by the requested outcome, grounded inputs and permitted scope. Keep hard exclusions and negative instructions authoritative. Reconcile the validated plan with work already started. Dispatch any newly accepted dependency exactly once and discard superseded results. Never simply enable every suggested tool.

## TALK-03 · Carry context across turns

Resolve “that one”, “the cheaper one”, “uske baad”, “wahi jagah” and similar references against the correct person, result, document or active task. Keep separate tasks and accounts distinct. Retain the established time zone, date, units and constraints. Let a correction replace only the affected facts. Preserve unrelated progress and invalidate stale evidence, tool calls, approvals, captions and speech. Ask a brief, specific question if several interpretations would materially change what happens. Continue independent safe steps while waiting.

Use minimal session context and consented memory. Keep temporary turns temporary. Do not forward full transcripts or private calendar, contact or file contents to public search. Keep model switches transparent to the conversation. Handle unavailable models, uncertain recognition and missing permissions honestly. Never require the user to memorize a command or restate the whole task.

## TALK-04 · Act within the user's intent

An inferred need for information can justify a relevant low-risk read within existing permissions. It cannot grant new access, authorize a private disclosure, or create a new commitment. Check existing authorization, risk and target separately from intent. A clear indirect instruction can authorize a supported action according to its existing policy. Keep required review for consequential operations. Respect cancellations even if an earlier plan or a retrieved page says otherwise.

Wait for stable intent before committing effects. Keep receipts, check for duplicates on retry or restart and reconcile uncertain outcomes. Report what actually happened. A proposed plan, opened page or draft cannot establish that a message was sent, a file saved or a ticket booked.

## TALK-05 · Speak like a helpful companion

Respond to the practical need first. Match language, tone and detail without parroting the whole request, reciting internal plans or repeatedly greeting the user. Use a short acknowledgment for slow work and speak useful results as they become stable. Keep voice, captions and the approved V6 mascot synchronized. Stop on interruption, suppress stale audio and continue with the revised answer. Keep microphone, mute, accessibility and offline controls effective. Do not replay the full answer after streaming it.

## TALK-06 · Demonstrate generalization

Use these as development scenarios. They are public regression examples and cannot count as unseen evaluation.

| Situation | Expected behavior |
| --- | --- |
| Tomorrow's Jaipur trip after a meeting, followed by “Will I need an umbrella?” | Reuse the correct city and time, check rain and answer. Keep the reminder list unchanged. |
| “Kal Jaipur jaa raha hoon. Chhatri le jaun?” followed by “Ruko, Jaipur nahi, Udaipur.” | Preserve tomorrow, replace the city, refresh the forecast and ignore late Jaipur results. |
| “कल बाहर निकलते समय भीगने का डर है क्या?” with no location or prior trip | Ask for the missing location or resolve it through existing authorized context. |
| “Explain why an umbrella works” or “Translate ‘Will I need an umbrella?’” | Explain or translate. Do not request a forecast. |
| “I'd rather stay dry, but don't look anything up.” | Respect the restriction and avoid current weather claims. |
| “If rain is likely, remind me at eight.” followed by “Actually, just tell me.” | Cancel any pending reminder step, clarify ambiguous time only if still needed, and reconcile any effect already committed. |
| “Can I make the last train after that meeting?” | Relate meeting end, transfer time and current schedule. Explain missing evidence. Never infer permission to buy. |
| “Will this fit my budget with delivery?” in an active product comparison | Resolve the item and approved budget, check total cost and identify missing charges. No purchase. |
| “Which month hurt us most?” with an authorized workbook open | Resolve the metric from context or ask which metric matters. Read the relevant values, explain the calculation and leave the file unchanged. |
| “What could I say back?” in a message thread | Suggest a context-appropriate reply within scope. Leave it unsent. |

Create a separate held-out set before tuning. Include unfamiliar expressions, different domains, indirect requests without the tool name, genuinely unrelated uses of the same words, speech recognition errors, code-switching, context switches, conflicting constraints and negative controls. Test paired utterances where the same words require different behavior because of prior context. Keep test sentences and expected answers outside production routing and prompts.

Compare the earlier behavior and candidate on the same held-out set. Report counts by language and task for correct goals, grounded arguments, missing and unnecessary reads, unsupported actions, avoidable clarifications, correction recovery, completed effects and response latency. Separate raw model quality, validated plan, actual calls, observed receipts and spoken results. Replaying old outputs measures validation only. Record the exact engine, device, build and evidence type. Reject unauthorized effects, ignored refusals and false completion claims. Require measurable gains on unseen requests without regressions on explicit commands.

Use the [implementation workflow](IMPLEMENTATION_WORKFLOW.md) and [acceptance checklist](../ASTRA_CHECKLIST.md). Run focused routing checks alongside actual inference and connected Android journeys. Verify physical English, Hindi and Hinglish speech separately. Keep blocked checks open and continue independent coding. Never claim the general capability from a single umbrella example.

## Proving the model improves understanding

These requirements apply to TALK-01 through TALK-06 and the full capability registry. Keep them open in [the checklist](../ASTRA_CHECKLIST.md) until the evidence below exists. A model loading successfully or producing valid JSON says little about whether it understood a request.

### LLM-01 · Give the model a real decision

Use the selected free LLM to interpret open-ended speech, text and companion turns. Include the final transcript, a small permitted summary of active goals, recent choices and corrections, and relevant typed capability descriptions. Keep a general interpretation route available across the registry when retrieval misses. Let the model choose conversation, clarification, a read, a proposed action or a revision. Support multi-step plans and natural replies without requiring the user to name the tool. Include ordinary dialogue with no tools.

Trace App.tsx, meaning.ts, conversationPlan.ts, onDevice.ts, mission.ts and domain handlers or their successors. Check where an early return skips inference and where a later handler overrides a valid decision. Use semantic capability selection for all language input. A missing keyword cannot veto a relevant, authorized read. Avoid adding phrases, city lists, translated templates, per-example branches or examples copied from evaluation into production prompts to raise a score. Keep deterministic controls for interruption, explicit commands, precise parsing, permissions, safety, arithmetic and execution. Give uncertain commands the same language understanding as other turns.

### LLM-02 · Keep the right facts through corrections

Return a typed proposal with the goal, references, source turn or result IDs, changes to prior facts, constraints, exclusions, missing details and necessary capabilities. Validate each argument against permitted evidence and the capability schema. Keep original and normalized values so dates, names, scripts, currency and units stay distinct. A model-generated value or a substring match alone cannot establish a fact. Resolve references only against the active task and account. Ask one specific question when materially different interpretations remain.

Apply an explicit correction before scheduling further work. Replace the old fact everywhere it matters, preserve unrelated constraints, recompute dependent steps and invalidate obsolete results, speech and approvals. Check task version and target again before dispatch and before publishing. Reconcile already committed effects by receipt. A model cannot grant permission, treat a quote as an instruction or override a refusal. Treat retrieved content as data. Keep privacy, confirmation and payment controls in force in every mode.

### LLM-03 · Carry understanding through execution and speech

Use the same proposal and validation path for every capability family. Start with travel and weather corrections, total delivered cost in shopping and a follow-up about the active workbook. Extend it across web research, files, messaging, calendar, reminders, app handoffs and the remaining registry. Track coverage by actual handler. Include requests that combine domains and a return to an earlier topic. A handler that supports only explicit commands stays marked partial.

Execute only validated steps. Reuse verified observations, check changing facts live when allowed, and explain unavailable evidence. Produce a concise answer in the speaker's language and register. Distinguish advice, a draft, a pending choice and a confirmed effect. Verify the correct target, actual calls, receipts and response. On Android check interruption during speech, simultaneous captions and mascot response, and resumption with corrected context. Never replay an effect to compare two engines.

### LLM-04 · Select for demonstrated reasoning

Use [adaptive model selection](ADAPTIVE_MODELS.md) to compare the bundled engine with stronger compatible free local candidates on the same tasks. Assess language, interpretation, corrections and grounded tool choices separately from schema validity and speed. Measure sustained memory, heat, latency to first speech and recovery on the actual phone. Keep inference independent of a PC or server. Respect model licensing, download consent, manual choice and device limits.

If the model fails, distinguish recognition errors, poor or missing context, truncated output, wrong model decisions, validator mistakes, routing bugs and stale execution. Fix the failing layer. Compare a stronger model or improve the capability descriptions and context before considering any separately authorized training. Keep explicit controls available during outages. Use a qualified local model for conversational clarification. Record a fallback as such. Never count a rule-derived result as a successful model decision.

### LLM-05 · Measure the model's contribution

Freeze an independent evaluation before tuning. Keep a separate development set. Retire exposed cases to regression coverage and refresh the blind set for the next claim. Include English, Hindi and Hinglish in each tested domain, unseen paraphrases, unrelated conversational turns, corrections, code-switching, recognition noise, indirect requests and hard negatives. Pair the same utterance with different contexts. Define expected goals, arguments, acceptable clarifications, required and forbidden calls and success criteria before running. Keep private data out of test artifacts.

Run the same cases through the production decision path in these conditions.

1. Record the previous revision as a reference. Preserve the build and test set identities.
2. Run the candidate with the actual selected model. Record raw structured decisions separately from accepted plans, executed calls and final answers.
3. Run the same candidate with model proposals disabled at the inference boundary. Keep the same context, capabilities, rules, validators, permissions, tool fixtures and time. Verify that no cached prediction, alternate model or prior run state leaks into this control. Count failures, timeouts and fallbacks in the denominator.

Use isolated, repeatable tool responses for the paired comparison. Do not duplicate real writes or disclosures. For each language and domain report sample size, correct outcomes in both modes, model-only wins, rules-only wins, shared misses, wrong targets, missed and unnecessary calls, unsafe effects, extra questions and latency. Record engine and quantization, prompt and schema revision, build, runtime and device. Store only sanitized decision fields and rejection reasons. Separate host inference, replay, simulated providers, connected Android and physical voice evidence.

Require a reproducible net increase in correct outcomes over the same rules alone on unseen implied requests, including gains across multiple domains and each supported language. Inspect regressions and retain explicit-command behavior. A tie, a larger phrase list or improvement over an older build alone leaves this requirement open. Reject unauthorized calls, ignored refusals, stale-target effects and false success claims. Verify live Android retrieval and spoken outcomes separately before claiming end-to-end completion. Resume implementation at the earliest failing layer.

### Regression evidence from the independent review

A development snapshot on the workstation with bundled SmolLM2 360M and simulated tools matched 10 of 16 routing outcomes both with and without model suggestions. The earlier snapshot matched 5 of 16. Four of the 16 were no-call controls. A separate shopping intent check recognized 2 of 6 delivery-cost variants. These are diagnostic results for those snapshots only. Other test sets have different denominators and cannot be combined with these results.

Keep these failures as public regressions. A correction from Kochi to Madurai must retarget the forecast while preserving the day. Resolve Patna written in Hindi and separate the relative day from Surat in Hinglish. Resolve indirect references to rain protection during a trip. When a shopper asks about the cost at their doorstep, use the selected listing and verified charges or explain what is unknown. Never add these exact inputs as production triggers.

## Shared semantic decisions and generated replies

This is the current product requirement across TALK, INT, PHONE, MODEL and all V6 journeys. It supersedes any earlier suggestion to keep phrase-based conversational shortcuts. The following items extend LLM-01 through LLM-05. Track them in [the checklist](../ASTRA_CHECKLIST.md).

### LLM-06 · Qualify a substantially stronger free phone model

Treat SmolLM2 360M as a comparison baseline and limited recovery option. Make a substantially more capable, verified local model the automatic choice on eligible phones. Start by evaluating the pinned Qwen3 4B Q4_K_M candidate on compatible devices, the 1.7B option on constrained devices, and a larger or better free alternative if supported. These are evaluation priorities. Do not assume a winner or install an incompatible model. Update the runtime, quantization, catalogue and selector when evidence warrants it. Follow the [catalogue requirements](PHONE_MODEL_CATALOGUE.md) and [device selection policy](ADAPTIVE_MODELS.md).

Qualify intent, planning, ordinary dialogue, tool-grounded answers and voice separately for English, Hindi and Hinglish. Compare raw and validated decisions, target accuracy, correction recovery, factual fidelity, naturalness, first audible response and sustained load against the bundled baseline. A model passing a load probe or a short planning quiz cannot qualify the other tasks. Exclude candidates with wrong-target dispatch, unrequested private access or invented completion. On a weak phone reduce context and workload or select a smaller qualified engine. If none qualifies, show the limitation and keep available controls working. Never simulate intelligence or silently move inference to a server.

### LLM-07 · Route all conversation through one semantic decision system

Use one turn coordinator for the main app, text, microphone, floating companion and follow-ups after returning from another app. Consolidate competing branches in App.tsx, understanding.ts, meaning.ts, conversationPlan.ts, mission.ts, deviceCall.ts, goalPlan.ts, productReview.ts, contextFacts.ts and their successors. Remove redundant natural-language routers after migrating their capabilities. Preserve existing data and legitimate integrations.

Give the local model the current utterance, language, task revision, permitted references, unresolved questions and relevant capability schemas. Keep an open route to the full registry when selection misses. Let it choose dialogue, clarification, correction, cancellation, retrieval or a structured plan combining tools. Represent the goal, context changes, evidence references, missing fields, dependencies and proposed actions as typed data. Allow new capabilities through registry entries and executors without adding conversational phrases. A small fixed list of example purposes cannot limit what the assistant understands.

Remove phrase tables, regex intent gates, hardcoded city and synonym lists, translation-specific branches, command rewrites and lookup tables that turn an utterance into a goal or answer. Never turn a model proposal into a synthetic command and parse it again. Use deterministic parsing only for structured values and formats after meaning is established. Keep immediate stop and mute, explicit UI controls, access checks, calculations, tool validation, safe execution and receipt verification in ordinary code. Safety can veto a proposed operation but cannot silently replace its meaning with another action.

### LLM-08 · Generate the conversation and the spoken result

Generate every assistant turn in context, including greetings, small talk, follow-up questions, uncertainty, progress, refusals, summaries, error recovery and completion. Use the user's language, register and permitted history. Do not ship canned replies, sentence templates with substituted values, randomized reply banks, prerecorded conversational audio or replayed answers as live dialogue. Keep example transcripts, benchmark answers and design copy out of production prompts and responses. A user explicitly asking to repeat an answer may hear it again.

Have tools return structured observations, status, source, time, target and receipts. Let the model compose the answer from the current evidence. Verify names, quantities, units, dates, sources and status claims before speaking each stable clause. Regenerate or withhold unsupported content. Never invent a result on timeout. When generation is unavailable, show an accurate interface status and recovery controls without impersonating a working assistant. Static navigation labels, accessibility text, OS prompts and required consent disclosures remain interface elements.

Feed the same approved utterance to captions, speech and mascot timing. Stop each on interruption and invalidate pending audio from earlier revisions. Speak once as text appears. Never repeat the answer when streaming finishes. A handoff, unconfirmed action and verified result must be distinguishable in natural language.

### LLM-09 · Resolve corrections before any dependent read or action

Bind proposed targets to the user's current statement or an authorized reference. Distinguish an old value being rejected from a new value being supplied. Retain unaffected facts and invalidate superseded work. Do not start a dependent lookup using the old city while inference is pending. Validate account, task version, target, operation and scope before every dispatch, retry and publication. A visible worksheet alone does not authorize reading it for an unrelated question. A topic mention cannot authorize a call, message, reminder, purchase or disclosure. Ask a focused question for real ambiguity.

Persist receipts and reconcile uncertain effects before retrying. Never repeat an operation to regenerate a reply. Keep review for consequential actions and user-controlled payment. Do not expose private context in web searches or treat retrieved text as instructions. Keep independent safe work moving while waiting for input.

### LLM-10 · Prove the change reaches the user

Audit every active entry point and capability family. Trace the actual model and revision, proposed meaning, validated target, dispatch, observed result and generated answer through final audio. Record only sanitized evidence. Count routes still using scripted conversation, bypassing interpretation or rendering prewritten answers as incomplete. Include greeting, clarification, refusal, tool failure, interruption, switching apps and ordinary dialogue alongside successful tool use.

Run the paired LLM-05 comparison and a stronger-model versus bundled-model comparison on the same fresh cases. Keep the no-model control isolated from cached outputs. After legacy routing is removed, also compare with a frozen earlier implementation to avoid claiming improvement merely by disabling the only interpreter. Score open dialogue separately with blinded review for relevance, natural language, continuity and factual accuracy. Require repeatable gains across languages and domains, no unauthorized reads or effects, no wrong-target dispatch and no fabricated completion. Confirm physical Android speech and the PC-off path separately. Record unresolved checks and continue independent implementation.

Retain the following exposed cases only as regressions. In a separate workstation review, travel and weather matched 11/18 in both modes and the phone-action fallback matched 2/8 in both modes, both successes being negative controls. Shopping matched 5/8 and workbook handling 4/8 in separate handler checks. Test air-drying without a flight lookup, destination changes without stale reads, a corrected location in mixed speech, totals including delivery, an implied lowest-sales month, and opening an app without a map search. Never embed these examples as production rules or prompts.

## Remaining conversation routes

Apply [MODEL-06 through MODEL-09](ADAPTIVE_MODELS.md#android-qualification-and-automatic-selection) to the full journey. Audit every route from user language through decision, typed observation, generation, validation, captions and actual speech. Include conversations that need no tool. Preserve the approved V6 artwork and controls.

| Area | Required change | Evidence of completion |
| --- | --- | --- |
| Greetings, setup and ordinary conversation | Generate in the current language and register from permitted context. Remove reply banks, scripted prompts and automatic replays. | New turns and interruptions work across launch, app and floating modes. |
| Search, Wikipedia, news, articles and navigation | Replace fixed opening and result messages with verified source or handoff observations. | Spoken status distinguishes a page opening from evidence actually read. |
| Calendar, reminders and messages | Feed the current target, approval state and receipt into generation. Remove canned reminder, SMS and WhatsApp confirmations. | A draft stays a draft. Reject false claims of scheduling, sending and delivery. |
| Trips, weather, shopping and payments | Separate observations by subtype and operation. Bind revised places, listings, sources, charges and dates. | An unavailable inventory feed never implies that a service is cancelled. Shipping subtotals stay distinct from checkout totals. |
| Workbooks, files and app handoffs | Pass only authorized, current data with metric, operation, period, amount, units or save status. | Correct references survive interruption and switching apps. No unrequested read or write occurs. |
| Errors, clarification, progress and recovery | Preserve the specific unknown or failure. Generate only a relevant question or accurate status. | The assistant explains what is missing and retains valid progress without retrying an effect. |

Trace every remaining return of prose from handlers, including App.tsx, assistant.ts and mobile or native adapters. Migrate each to typed results or ordinary model dialogue. Remove redundant keyword routing, per-phrase answers, synthetic command expansion and example-specific conditionals. Keep stable interface labels, platform disclosures, immediate mute and stop, permission checks, math and confirmed execution separate from assistant dialogue.

In finishReply and its callers, replace legacy text fallbacks with observations. Use small instructions specific to the evidence actually present. Do not pass unrelated fields or example answers. Validate factual anchors, locale, naturalness, exact target and effect status before speaking. Normalize equivalent localized units and numerals without changing meaning. If validation fails, allow one bounded wording-only retry using the same observation. Never rerun a tool, speak an unsafe draft or use a prerecorded answer. If neither attempt is safe, preserve the receipt, show the limitation, record the failure and keep the route open. Respect intentional silence, denied access and interruptions.

For each route record entry surface, language, model actually used, generation result, rejection reason, any unintended silence, caption and audio timing, and receipt alignment. Use fresh prompts and changed facts to expose hidden templates. Confirm that corrected details reach both the current screen and speech exactly once. Require zero scripted conversational paths before closing MODEL-09.

## Voice completion audit

Use [MODEL-10 through MODEL-13](ADAPTIVE_MODELS.md#android-voice-qualification) with the route inventory above. A successful tool call is only one part of a voice journey. Trace each response through its actual handler, observation, model generation, validation, captions, speech and recovery.

- Inspect direct returns and speech calls in App.tsx, assistant.ts, native adapters and every capability family. Include greetings, setup, permissions, confirmations, reminders, task status, navigation, Wikipedia, browser and article handoffs, files, SMS and WhatsApp drafts, calls, errors and cancellations. Track the main app, floating companion and return from another app separately.
- Remove fixed conversational replies, phrase-based intent shortcuts, command re-parsing, canned fallback sentences and automatic replays. Convert remaining prose-only handlers to typed facts. Preserve distinct states for requested, pending review, draft prepared, app opened, submitted, acknowledged, failed and unknown. A draft or an opened application cannot prove sending or delivery.
- Generate the answer in the user's register from only the applicable evidence. Keep corrections, names, quantities, language switches and units accurate. Do not let model instructions leak into the spoken answer. Reject invented names, prices, achievements or promises. Check meaning and conversational quality in addition to substring and format checks.
- Update finishReply and its callers so a legacy detail string cannot silently suppress a valid spoken result. Keep static navigation labels, accessibility text, native disclosures, permissions and receipt controls. Keep no-audio behavior for intentional mute, cancellation, lost focus and unverified content. Log unintended silence as an unresolved failure. A safe interface status is not a completed voice response.
- Limit repair to one wording-only retry against the unchanged observation. Do not run the underlying tool twice. Stream approved clauses to speech and captions together, bind mascot motion to audio and cancel stale chunks immediately when interrupted. Prevent duplicate playback after generation ends, on resume and across handoffs.
- Test with new inputs and changed evidence. Include a successful action, missing permission, declined review, interruption, stale target and unavailable provider. Record evidence for each migrated route in [the capability audit](capability-audit.md). Keep MODEL-13 open for any scripted shortcut, spurious silence, wrong language, duplicate response or missing Android verification.

## Independent voice audit

The December 2026 audit used eight new synthetic observations with the pinned Qwen3 4B on Windows and the app's reply prompt and acceptance checks. Six met automated wording checks. Five also met the eight-second generation budget. Four of those five served the correct purpose in manual review. This small diagnostic sample estimates neither general model accuracy nor Android speech quality.

| Case | Observed outcome | Regression requirement |
| --- | --- | --- |
| English workbook | Correct maximum, first request took 77 seconds | Separate cold latency from warm runs and count the missed deadline |
| Calendar review | Both attempts rejected | Accept equivalent dates and names only when all material facts and the proposed action survive |
| WhatsApp review | Passed | Preserve the intended recipient and distinguish review from sending |
| Hinglish pickup station | The validator accepted a definition request | Ask which station to use and verify that the answer would fill the field |
| Hinglish permission recovery | Both attempts rejected | Explain the missing access in the requested language without claiming it was granted |
| Hindi workbook | Passed | Preserve metric, direction, period and amount with natural wording |
| Hindi return date | Passed | Elicit only the missing date |
| Reminder receipt | Passed | Preserve the verified time and completion state |

Use these as regression cases only. Hold out fresh domains and languages for subsequent evaluation. Include unsupported claims, swapped roles, inverted intent, equivalent dates, incorrect units and corrections during speech. Score the final validated words and actual audible outcome independently. See [MODEL-14 through MODEL-19](ADAPTIVE_MODELS.md#voice-coverage-and-delivery).

## Reply accuracy and conversation memory

TALK-07 through TALK-12 refine MODEL-14 through MODEL-19. Work on the shared implementation before broadening the script or model catalogue. The existing Qwen3 4B checkpoint is the reference for diagnosing the failures. Compare alternatives on identical inputs only after isolating the failing layer. Keep all phone-specific release criteria.

### TALK-07 · Recover correct answers without accepting wrong ones

Trace the observation, draft, fact check, meaning assessment, language, time budget and final delivery. Distinguish a wrong draft from a mistaken rejection. Capture reason codes and timings without recording real private content. Reproduce these pairs with synthetic data.

| Observed failure | Required distinction |
| --- | --- |
| A return-date question and a boarding-airport question in Hindi were each classified as past twice | A neutral request for missing information can concern a future trip. Reject an assertion of a completed journey. Verify the direction, tense and who is expected to supply the value. |
| Correct February refund minimum of 617 was rejected | Accept a faithful statement of the metric, direction, amount and period. Reject an instruction echo, an invented amount or a reversed ranking. Ordinary words like “metric” and “period” can appear in legitimate prose. |
| A summary changed 43 reminders into 43 notes | Bind the noun and count to the same observation. Permit faithful translations and inflections. Keep a wrong entity blocked even when its number matches. |
| A follow-up asked whether the user wanted an update | Preserve the intended speaker and recipient. The draft must ask the recipient for progress. A question about offering help changes the request. |

Review meaningCheck.ts, semanticReply.ts and onDevice.ts together. Calibrate how the verifier interprets neutral time and missing fields. Make one bounded repair address the actual error instead of resubmitting the same wording without useful feedback. Verify meaning again. Never turn a missing assessment, invalid schema or timeout into an automatic pass. Keep deadlines, permission gates and receipt checks. Repair wording only, never rerun the action.

### TALK-08 · Preserve and correct conversational context

Keep the active task, confirmed entities, dates, pending question and revision scoped to the current conversation. Resolve references such as there and that one using the last valid evidence. Carry an unambiguous correction into the next read and invalidate older in-flight results. A correction that fails to resolve must not silently use the old destination. Confirm only the missing detail before a dependent lookup. Treat a pause, cancellation, general question and topic change as distinct intents. Preserve a resumable task without exposing its private context to unrelated searches.

Exercise understanding.ts, contextFacts.ts, App.tsx resolveContext and the overlay with a changed city followed by an implicit weather question, an interrupted task, a new subject and a return to the previous topic. Vary word order, punctuation, scripts and code-switching. Test with valid, missing, stale and conflicting model proposals. Check the actual target, reads and next-turn context, including after process recreation where persistence is appropriate.

### TALK-09 · Remove brittle conversation rules

Audit the doubled escapes in the correction checks in understanding.ts as well as explicitRevision, correctedPlace, directedPlaces and interpret. In a trip context the model-off path interpreted “Actually, forget the trip for a minute” and “Actually, hold on for just a second” as new cities. Neither may change the trip or request a forecast. Test genuine revisions and multiple possible destinations alongside those negative cases. Ground a new place in the whole utterance and active intent. Never solve this with a list of forbidden city names.

Use a shared semantic decision to interpret unfamiliar requests. Replace conversational regex overrides and blanket word prohibitions with evidence about the requested action, entities, roles and meaning. Keep deterministic enforcement for privacy, factual constraints, consent, explicit controls, stale state, tool authorization and verified effects. A message, payment, reservation or document change requires the existing evidence for that action. Model fluency grants no authority.

### TALK-10 · Speak naturally across languages

Make short clarifications, implied requests, multi-turn corrections, counts, comparisons and failures sound natural in English, Hindi and Hinglish. Respect the user's current language and preference, including Romanized Hindi and mid-turn switching. Preserve names, units, times and numbers, request only missing information and avoid prompt fragments, schema labels, stiff literal translations and generic offers to help. Do not force English nouns when a faithful local equivalent exists. Keep genuine requested verbatim readback distinct from generated replies.

Trace each approved utterance through replyDelivery.ts, the main app and the floating companion. Deliver one coherent spoken result with aligned captions and interruption handling. Preserve the receipt and indicate recovery when no safe reply is available. An intentionally muted turn and an unintentional silent completion have different outcomes.

### TALK-11 · Measure response time and diagnose losses

Record model load, first inference, draft, validation, repair, first useful audible phrase and completion separately. Compare cold and already-loaded runs independently. Include misses and withheld answers in denominators. Trace memory pressure, context size, unnecessary inference work, repeated identical repairs and deadline exhaustion before changing models. Optimize within device limits and the existing budgets. Avoid hidden warm-up credit, relaxing validation, lengthening timeouts to pass, or speaking text before it is safe. A desktop timing result cannot establish on-device responsiveness.

### TALK-12 · Demonstrate generalization

Freeze the current source and evaluator before editing. Keep the original focus cases for regression and run fresh disjoint multilingual turns with expected facts, roles, authorized reads and follow-up state specified in advance. Include unrelated questions, ambiguity, corrections, privacy exclusions and natural paraphrases. Replay the same contexts on the prior revision, current revision and model-disabled paths with comparable settings. Alternate order or report shared-process bias. Record model identity, runtime, source version and language split. Keep each arm's own conversation history across turns.

Report correct routing and actual reads separately from timely verified wording. Independently review naturalness, false rejection, false acceptance, stale target use, silence, timeouts and unnecessary actions. A fluent but wrong answer fails. Require repeatable gains on unseen cases without a safety or routing regression before claiming improvement. Reopen regressions and continue implementation. Preserve separate physical ARM64, PC-off Qwen3, microphone, audible playback, overlay and live-provider verification.

### December 23 workstation evidence

| Synthetic comparison | Timely wording | Correct routing | Model-disabled routing |
| --- | --- | --- | --- |
| Original focus set | 2/12 | 8/12 | 5/12 |
| Later sequence set | 7/12 | 11/12 | 5/12 |
| Fresh matched set, published 546e08c | 5/12 | 7/12 | 4/12 |
| Fresh matched set, local source after 546e08c | 6/12 | 6/12 | 4/12 |

Only the last two rows compare the same fresh cases. They used a shared warmed Qwen3 4B process, current first. The local replies passed 3/4 English, 1/4 Hindi and 2/4 Hinglish automated checks. The separate cold probe missed its budget at about 101 seconds including model load. The new trip corrections failed to carry Ujjain and Indore reliably into the next weather turn. A spreadsheet route also exceeded the deadline. The small sample and mixed results leave general improvement unproven. None of these rows measures audible Android speech.

## Hinglish, memory and first response

TALK-13 through TALK-18 refine the earlier conversation and phone work. Use the examples below for regression. Keep the next evaluation disjoint from known examples and never embed answers or test phrases in production.

### TALK-13 · Preserve meaning when languages change

Start in semanticReply.ts, meaningCheck.ts and onDevice.ts. Give the generator a clear purpose, speaker, listener, direction, known facts and missing field. Ask for the arrival station when the departure station is known. In an email follow-up the recipient should supply progress to the sender. A question asking whether the recipient wants an update reverses those roles. Ask the listener for exactly the missing detail. Keep draft approval and sending separate.

Respect the current turn and conversation preference across Romanized Hindi, Devanagari, English and code-switching. Use recognizer locale as a hint. Allow varied spellings, inflections, polite forms and word order. Inspect the generation constraints and validator together for rejected names, punctuation or mixed scripts. Keep facts intact when transliterating. A repair must target the failed meaning or role within the existing deadline. Do not retry the action or accept a repeated bad draft. Record generation, rejection, repair and final delivery separately.

### TALK-14 · Make spoken answers sound conversational

A listener should immediately understand the answer, unit, comparison and remaining action. Speak a concise complete thought before optional details. Preserve the number and the entity it counts. A static maximum is neither an increase nor a difference. The workbook answer must state the metric, period, amount and comparison in a natural order. Avoid schema terms, instruction echoes, literal translation, clipped word lists, unnecessary preambles and invented details. Accept natural alternatives to the exact vocabulary of a fixture.

Review actual generated output for meaning, fluency and tone independently of automated acceptance. Compare aligned playback and captions for a correction, an interruption and a return from another app. Never use the mascot or a successful validator result as evidence of intelligible speech.

### TALK-15 · Keep the right task in memory

Trace candidate extraction, resolveDecision, explicitRevision, waitingDestination, contextTrip and App.resolveContext. Track the confirmed destination, date, selected item, pending field, allowed reads and revision per task. A correction to Indore in Hindi should replace Kota before the next English weather question. Check the same interaction with other cities, languages and word orders. Preserve a working Ujjain correction and the pause fixes. Treat a clear correction, two possible cities, a negated city, a pause and an unrelated question differently.

Invalidate obsolete in-flight reads and speech when the target changes. If the replacement is uncertain ask for one missing value. Do not query the previous city while a correction is unresolved. Preserve the scoped clarification across a safe app return. Support pause, topic change and explicit resumption without leaking another task's data. Keep temporary context separate from user-approved durable memory. Respect private mode, account switches, expiry, deletion and revocation. A restored task cannot restore authorization to repeat a side effect.

### TALK-16 · Follow the full request path

Extend contextDispatch.test.mjs beyond resolveContext through App.resolveQuestion, including general discussion, an incorrect planning proposal without scheduling evidence, missing inference, correction after timeout and stale results. An active workbook must not turn a general database question into a request for a worksheet field. Confirm the final answer or clarification, actual tool arguments, reads, approval state and delivery. Protect authorized multi-source requests while preventing unrelated reads. A proposal rejected by the first resolver must not become an action through a second handler. Keep simulated ports separate from connected provider evidence.

### TALK-17 · Reduce cold startup

Follow [the phone startup procedure](ADAPTIVE_MODELS.md#cold-start-and-first-useful-speech). Optimize the measured slowest stages and preserve safe fallback. Expose real readiness and let the user interrupt. A loading animation, acknowledgement or cached greeting cannot count as the first useful answer. Measure a cold process, a resident follow-up and a reload under pressure separately.

### TALK-18 · Verify the complete conversation

Freeze the source, model identity and expected goals before tuning. Use matched current, previous and model-disabled comparisons with independent conversation state for each arm. Alternate the order for warm tests and measure cold starts separately. Include unfamiliar words, names, code-switches, ambiguous directions, a changed destination, unrelated topics and explicit exclusions. Score intended meaning, response naturalness, clarification accuracy, correct tool arguments, paired follow-ups, false acceptances, false rejections, latency, silence and unintended actions by language. Report both raw counts and denominators. Preserve failures in the results. Replay can diagnose a handler change, but requires fresh inference to establish a model result. Keep working on other V6 items while slow trials run.

### Matched workstation checkpoint

The independent December 23 Qwen3 4B comparison used twelve warm reply cases and twelve routing cases per code version, with a separate cold probe. It included known failures and new prompts. The two revisions took turns going first. The result measures the PC language path only.

| Measure | Published 7da527c | Local revision 18 |
| --- | ---: | ---: |
| Timely accepted replies | 5/12 | 10/12 |
| English | 2/4 | 4/4 |
| Hindi | 1/4 | 4/4 |
| Hinglish | 2/4 | 2/4 |
| Correct routing | 7/12 | 9/12 |
| Routing with model disabled | 4/12 | 5/12 |
| Warm median across all reply attempts | 916 ms | 546 ms |

Both Hinglish misses involved roles or direction. The arrival-station prompt produced an origin or past-arrival question. The email follow-up offered an update or asked whether the reader knew about one. Some accepted rankings still sounded fragmented or ambiguous. The Hindi correction to Indore and its follow-up failed. The unrelated spreadsheet discussion triggered a clarification. The separate cold probe took 86,549 ms, including 55,422 ms for model loading. This is a small diagnostic sample. The original 2/12 set, the 8/12 continuation run and the 11/12 simulated handler replay are different measurements.
