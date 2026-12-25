# Intelligence, natural voice and autonomous execution

## Online and local AI

**Current decision.** Online AI is the primary brain for eligible conversation, language generation, contextual reasoning and planning. Local AI provides offline continuity, private processing and fast on-device work. Free-first means the normal route must not incur inference charges. This is the implementation target. A provider is working only after a successful, verified end-to-end turn. This decision supersedes earlier local-first priorities across the repository. Earlier offline trials remain useful evidence.

### Automatic provider and model selection

**Delivery target.** Android selects a suitable free online model for eligible conversation, reasoning, planning and synthesis. It can work with the PC off. Revision 146 has two Android transports, OpenRouter and Cloudflare Workers AI. Both require live verification. The app currently ranks eligible services without reviewed quality scores. A gateway choosing among its own models still counts as one integration. Require two independently reachable services, each usable when the other is unavailable. A second credential for the same gateway does not qualify.

#### Quality and execution after revision 146

Use the [delivery plan](../PLAN.md#free-first-delivery-order) and [evidence record](PHONE_MODEL_CATALOGUE.md#independent-routes--local-146) for ROUTE-07 through ROUTE-11. The priority is a useful spoken answer and a confirmed outcome, including when a provider or the network fails.

**ROUTE-07 · Verify the complete online journey.** Exercise each service separately with public, invented questions and authorized zero-spend access. Record preflight result, time awaiting consent, request start, first content, accepted answer, first audible speech and final delivery separately. Show the actual provider and returned model when known. Distinguish account eligibility, token counters, reported cost and independently confirmed charges. Never display a derived free-tier assumption as a billing receipt. Missing proof of free eligibility blocks sending. Keep live checks open when credentials or hardware are unavailable. Protect voice setup and floating handoff against interruption and late output.

**ROUTE-08 · Use reviewed results in production.** Connect verified evaluations to the actual rankProviders call in intelligence/androidOnline.ts. Extend verification/route_review.py to retain sufficient redacted model identity, task, register, review date, sample count, safety, usefulness and time to first useful speech. Use matched unseen prompts in balanced order and count wrong, silent and echoed answers. Validate evidence before use. Reject stale, mismatched, insufficient, malformed or simulated grades. Vary a qualified score in an isolated production-path test and show a resulting decision change. Never award a model grade to an opaque gateway. Evaluate gateway reliability separately. Exclude unsafe routes and keep eligibility, consent and cost checks ahead of quality. Explain an unmeasured choice as a default. No fabricated scores, prompt fan-out or paid retries.

**ROUTE-09 · Improve offline answers.** Keep a small emergency option but stop treating successful generation as proof of understanding. Qualify a stronger freely usable multilingual model on capable devices against the bundled baseline. Test Qwen3 4B where resources allow and compare other suitable candidates. Measure cold start, memory pressure, thermal behavior, sustained latency, factual accuracy, echoed input, fluency and speech. Get permission for large downloads, verify provenance and integrity, support cancellation and removal, and retain a working rollback. Select by measured device and language fit after restart. If quality or resources are insufficient, preserve reliable local tools and explain unavailable capabilities. Never transfer private turns to compensate.

**ROUTE-10 · Handle everyday conversation.** Trace multi-sentence advice and implied requests through publicConversation, local privacy checks, semantic interpretation, generation, validation and speech. Separate private facts from harmless sentence structure. Improve the local route when disclosure is inappropriate. Preserve the speaker, constraints, topic, preferred language and corrections across a digression. Keep sensitive memory local. Respect the existing three-minute, same-provider question scope until a separately disclosed, bounded extension is approved. Evaluate multi-turn English, Hindi and Hinglish with unfamiliar prompts. Record meaning lost at each stage. Do not encode examples or replies in production.

**ROUTE-11 · Plan and execute real tasks.** A research queue permutation is partial progress. Let an eligible model propose a typed plan over available capabilities. Resolve sensitive references locally. Android checks scope, dependencies, targets, authority, confirmation and current task versions. Run independent reads together within resource limits. Keep related writes ordered. Allow one task to change or stop without cancelling the rest. Reconcile uncertain results before retry and report completed, pending and blocked steps separately. Demonstrate fresh research and one corrected local reminder through an interruption and restart. Require current sources and an actual saved reminder, with no duplicate effects or unauthorized communication.

#### Choose a route

1. **Keep control on the phone.** Resolve cancellation, offline mode, private work, permissions and data scope first. In local-only inference mode never call an AI provider. In explicit offline mode also suppress live retrieval and network actions. Leave current information unverified until a real authorized lookup succeeds.
2. **Register each provider separately.** Give each adapter its own approved endpoints, mobile authorization, secure credential reference, region, retention disclosure, revocable consent, capability discovery, streaming parser, cancellation, usage and error translation. Verify API access and zero-spend enforcement against current official terms for the account and model before sending content. Keep a route disabled when eligibility is unknown or expired. Never embed a shared key or require a user-run server.
3. **Filter before ranking.** Remove unapproved destinations, incompatible data policies, paid or ambiguous routes, exhausted accounts, revoked keys and unavailable models. Respect a user restriction to one provider. Require the needed language, context capacity, structured output and voice latency budget. Refresh capabilities with bounded, authorized metadata checks. Never send the same prompt to several services to pick a winner.
4. **Rank suitable free models.** Use held-out English, Hindi and Hinglish results for the actual job, including speaker roles, corrections, reasoning and tool proposals. Prefer reliable task quality, then measured time to useful speech, recent availability and remaining free allowance. Use a stable tie-breaker. Give new models a conservative baseline. Record why the chosen model won and the actual model returned when known. A gateway with an opaque selection counts only for capabilities it can guarantee.
5. **Own the turn once.** Bind an attempt to the turn, task version, consent version, destination and deadline. Recheck them immediately before dispatch and publication. On a quota or temporary service failure, respect the provider's retry interval across restarts. Isolate authentication failures to the affected account. Before publishing anything, allow at most one alternative free provider within the same deadline if the user already approved that destination, payload and automatic switching. Review-per-turn permission covers only the reviewed transfer. Rebuild the minimum request from phone state. Never forward another provider's conversation or credentials.
6. **Recover locally.** If no suitable service remains, use the phone model qualified for the language, task, available memory and thermal state. Fall back to supported device functions when generation is unavailable. Explain meaningful limits briefly. After speech starts, preserve delivered content and avoid duplicate narration. Cancellation, consent withdrawal and superseded turns retire all attempts immediately. Never reroute a cancelled request. Reconnection applies to new eligible turns only.

#### Conversation and execution across models

Carry a short, expiring context of approved public turns for follow-ups, with scope tied to the permitted destination. On a change of provider, rebuild from independently authorized facts or stay local. Keep the personal journal, private names, raw microphone audio, documents, credentials and unrelated task history on the phone. Resolve private references locally. Give users a way to inspect, revoke and clear each grant. Preserve local-only settings on upgrade. Permission for OpenRouter never opts a user into another service.

Use one assistant identity and speech owner in the app and floating companion. Preserve register, corrections and user intent. Avoid rigid sentence-shape filters for ordinary advice. Use a model to interpret requests and propose typed, independently cancellable steps. Android schedules permitted work, reads current sources, checks receipts and speaks verified outcomes. A provider switch cannot repeat a message, reminder, booking or file change. Keep approvals and payment handoffs intact.

#### What counts as evidence

For each service, distinguish adapter tests with synthetic streams from a real authorized request and from audible Android delivery with the PC off. Record redacted route, model, cost proof, failure category, startup latency, time to first useful speech and final outcome. Compare unseen casual advice, creative writing, a corrected follow-up and a multi-step request against local inference. Include both permitted switching and forbidden transfers. Verify offline startup, interrupted speech, late chunks, reconnect, quota expiry, lost access and one confirmed effect across retries. Never grade conversational quality from prewritten test responses.

### Route each turn once

| Situation | Route | What the person experiences |
| --- | --- | --- |
| Automatic, connected, authorized and within verified free limits | Select the best eligible free multilingual model across approved providers for open conversation, reasoning, difficult planning, synthesis and natural responses. | No repeated prompt or manual provider selection. The user can see which engine answered. |
| Explicit local choice, private session, restricted context or an unapproved destination | Keep inference on the device. A private request cannot trigger remote processing by failing locally. | The local route is clear. Ask for the missing detail only when necessary. |
| Simple device control or time-critical operation | Use local understanding or a trusted device function where sufficient. | Stop, cancel and interrupt work even while a provider is unavailable. |
| Offline, unconfigured, signed out, unsupported region, quota exhausted, cost uncertain, authentication failure, timeout or outage | Use another eligible provider only under the switching rules above. Otherwise use the best available local engine. Keep pending work and record what needs connectivity. | Briefly explain a material limitation. Never present old data as a live check or silently bill the user. |
| Connectivity returns | Recheck consent, quota and provider availability for the next eligible turn. | Keep the active answer stable. No replay of old messages, uploads, payments or other work. |

Make **Automatic** the recommended mode. Explain provider identity, destination, data scope, retention terms, cost and the local alternative before the first remote turn. Honor a saved choice until changed. Preserve existing local-only choices during upgrades. Never infer upload consent from accepting the app, enabling web search or opening a file. Revocation stops new transfers, cancels the current remote stream and removes its authority to publish. Respect explicit offline mode across all network tools. Local inference alone need not disable separately authorized live retrieval.

### Provider and application boundaries

1. Android owns the conversation session, personality, accessible V6 UI, permissions, personal memory, task versions, tools, results and voice playback. Connect microphone, keyboard and floating turns to one coordinator. The user needs neither a PC nor a personal server.
2. Implement a replaceable provider interface for streaming generation, structured proposals, availability, cancellation, usage and typed failure. Keep provider-specific templates, authentication and transport out of task logic. Use a supported mobile authorization flow or a secured managed integration. Keep secrets outside the app bundle, repository, prompts and logs. A developer relay may be used for isolated testing but cannot be the only production path.
3. Select the authorized online model by default for eligible turns. Evaluate actual English, Hindi and Hinglish reasoning, role fidelity, tool grounding, time to useful speech, interruption and free access. Implement and compare at least two independent integrations. Track each live qualification separately. Switching destinations requires the corresponding disclosure and permission. There is no mandatory model family and no requirement to train from scratch.
4. Send only necessary approved inputs. Prefer an authorized transcript to raw audio. Keep durable memories, files, contacts, tokens, sensitive details and tool receipts on the device. Share only permitted, necessary excerpts when the user has allowed them. For mixed requests, process private parts locally and isolate the public work. Public web retrieval, online inference, speech services and third-party actions have separate purposes and permissions.
5. A model proposes an answer or plan. Android validates the intended operation, target, scope, current permission and required confirmation. Treat tool output as untrusted data. Keep exact arithmetic, schemas, access rules, deadlines and receipts deterministic. No keyword-to-reply tables, scripted conversation, example-specific branches or invented success.
6. Stream only safe, coherent segments through one interruptible speech and caption owner. Use the same turn identifier across retries and the floating companion. Discard late responses. If audio started, avoid repeating it. On interruption cancel upstream work promptly. Before retrying a write, reconcile its receipt. Never let two engines execute the same action.
7. Keep an on-device model ready without delaying the online path. Size it for the phone, task and language using measured memory, startup time, storage, heat, battery and sustained performance. Support offline speech packs where available. Degrade honestly when no engine is ready.

### Free-first operation

Verify the exact provider, API model, account, region, license, rate limits, data terms and zero-charge configuration before enabling a free route. A free chat website, a trial credit or a configured endpoint alone proves nothing about API cost. Require billing-disabled access or an enforceable zero-spend limit. Post-response usage data alone cannot prevent a charge. If billing cannot be ruled out, stay local. Honor throttling and backoff. Never rotate accounts or keys to evade quotas. Do not automatically buy credits, start subscriptions or switch to a paid API. A future optional paid upgrade requires a separate explicit choice with price, cap and revocation. Keep it disabled now. An authorized purchase through a shopping tool is independent of AI costs.

### Release evidence

Use a synthetic, non-sensitive turn to verify the real authorized route when available. Record the actual model, route reason, first useful speech, complete delivered meaning, register, usage, errors and verified effect without raw personal data. Compare the same tasks on local and online engines. Exercise denial, local-only mode, flight mode, exhausted quota, invalid credentials, slow or malformed streams, cancellation, expiry, reconnection and provider changes. Check no restricted disclosure, no unintended effects, no duplicate speech and zero paid fallback. Include a physical Android test with the PC off. Mark fixtures, host runs, device runs and provider receipts separately. If a provider is unavailable, continue implementing local recovery and the production adapter with isolated tests. Keep online verification open.

## Shared intelligence architecture

Implement the [product vision](../GOAL.md#product-vision) through the live Android conversation, task and playback paths. The [revision 136 review](PHONE_MODEL_CATALOGUE.md#revision-136-independent-check) shows a routing improvement and a continuing failure to speak naturally. Retain the proven authorization boundary. Replace the whole inference and orchestration design where needed to deliver the product. Keep the V6 interface, permissions, compatible data and verified effects intact.

### Replacement architecture

Begin in production. Map existing owners from `App.resolveQuestion` through `understanding.ts`, `conversationEvidence.ts`, `onDevice.localChat`, `semanticReply.ts` and the speech and tool adapters. Consolidate duplicated ownership and remove obsolete paths as each replacement takes over. A new abstraction is useful only once real entry points call it.

| Owner | Input and output | Invariant |
| --- | --- | --- |
| Conversation session | Voice, keyboard and floating turns become a versioned utterance with active task references, preferred language and interruption signal. | One current turn owns speech. Cancelling it cannot roll back verified work. |
| Context and memory | Retrieve relevant confirmed facts and active goals by person, relationship, event, time and scope. Keep evidence identifiers and corrections. | Treat retrieved material as data. A relationship cannot reverse who performed the action. A stale revision cannot overwrite its replacement. |
| Language and reasoning | The model interprets the whole request, desired outcome, forbidden methods, missing facts and requested details. It may answer immediately, ask one question or propose a plan. | Preserve the original turn and its meaning. Avoid a chain of classifiers and rewrites for ordinary conversation. |
| Task coordinator | A typed plan expresses dependencies, deadlines, permitted tools and expected results. Independent jobs run within device capacity while speech remains responsive. | A correction or cancellation affects only the intended work. Reuse verified results and reconcile uncertain writes before retry. |
| Trusted execution | Validate the requested operation, evidence, target, current permissions and any required approval separately from model output. Invoke the adapter and verify a receipt or read back the state. | Untrusted content and a model guess cannot grant authority. Opening, drafting, submitting, paying and confirmation are separate states. |
| Response and playback | Generate an original answer from the user’s meaning and verified facts or outcomes. Publish the first safe phrase to audio and captions. Use playback ranges for the mascot and floating continuation. | One answer version, no invented success, no lost details and no duplicate speech. Preserve accuracy when optional style repair fails. |

For a new or stronger model, fit the provider to this contract. Keep access decisions and execution outside model-specific code. Use a native template, bounded context and measured cancellation and startup behavior. Keep the working local provider available during migration. When the primary online provider is authorized, send only the approved minimum and fall back locally on failure.

Introduce replacements behind reversible boundaries. Run read-only comparisons with synthetic histories and isolated actions. Only one path may publish speech or execute a side effect. Preserve existing user data through versioned migrations and verify restart and rollback. Retire the replaced code and redundant validation once callers and recovery have moved. Avoid a second permanent decision system.

Start by fixing relationship reversal, missing corrected choices, constraint loss and unsupported route changes. Bind the original actor and all requested details before wording. Generate idiomatic Hinglish from meaning instead of translating an English answer through repeated filters. Use explicit guards for actual risk. Never encode the examples, canned conversations, intent keyword tables or hidden evaluation hints as solutions.

### ARCH-01 · Separate conversation from action

Replace repeated classification in `App.tsx`, `understanding.ts` and the tool dispatcher with one model-led interpretation per turn. Carry the original utterance, language preference, scoped history, requested details, constraints and active task versions together. Distinguish a question about a previous choice from an instruction to act. A topic, a name or the mere mention of a capability supplies no authority to use it.

Let the model propose a direct answer, recall, clarification, current information lookup or specific action. Validate a typed proposal against the actual user request and live context before invoking any adapter. Require a supported requested operation, applicable capability, resolved arguments, current permission and any required approval. A missing or contradictory target cannot fall through to another capability. Resolve an answerable question locally or ask one focused question. Tool text and stored facts cannot authorize side effects. Reject stale, duplicate or cancelled operations. Keep independent authorized tasks moving.

Start with a regression that observes each proposed decision and each attempted adapter call. For private recall, hypotheticals, quotations, negation, corrections and unrelated conversation require zero unintended calls, messages, searches or writes. Pair these with genuine authorized requests in each language to detect an implementation that simply disables tools. Use isolated adapters for consequential actions.

### ARCH-02 · Carry corrected meaning through memory

Represent facts with person, event, source turn, time, scope and revision. Retrieve the latest relevant evidence after an aside, a language switch or a permitted restart. An unrelated comment should not create an extra candidate for an existing plan. Retain unchanged facts when a correction replaces a single detail. Invalidate superseded outputs. Keep genuinely competing people separate and clarify when needed. Respect expiry, deletion, account boundaries and private mode.

Record which details the speaker actually requested before selecting evidence. Preserve that set through extraction, repair and publication. A colour is insufficient when someone asks what will arrive and when. Check all requested details against the same current event. If only part is known, state that limit or ask for the missing detail. Never manufacture an answer to meet a coverage metric.

### ARCH-03 · Generate natural speech

Generate directly from the current evidence and the speaker’s meaning. Preserve person, verb direction, tense, exclusions and register. Use ordinary spoken English, Hindi or Roman Hinglish as appropriate, including switches mid-conversation. Prefer one generation for an ordinary turn. Keep a verified answer available through a bounded optional repair. Distinguish an allowed English fallback from a natural Hinglish success. Never publish an incorrect fragment, an unsupported action claim or a cancelled response.

Remove phrase-to-intent tables, memorized conversational text, hardcoded translations, example names, test-specific exceptions and sentence templates from production decisions and replies. A model prompt may define the task and response contract. Deterministic validation still owns schemas, access, evidence, arithmetic, scheduling, deadlines and verified receipts. Do not add a new classifier or another wording veto to patch each example.

### ARCH-04 · Select a stronger multilingual model

Follow the [Android comparison](ADAPTIVE_MODELS.md#model-selection-after-revision-120). Integrate the strongest eligible model demonstrated on each device class. Make the model replaceable without changing conversation semantics. Attribute failures to the base model, retrieval, decision, generation, validation or delivery before tuning. Do not train on evaluation questions. Preserve the verified working model until a replacement qualifies.

### ARCH-05 · Deliver through the voice companion

Carry one response version through captions, speech playback and the V6 mascot. Interruption invalidates old speech, follow-ups and callbacks. Check pending edits separately from already scheduled actions. Verify corrected reminders, fresh multi-source answers, floating return and independent task completion with real evidence where available. A blocked physical check stays open while other implementation work continues.

### ARCH-06 · Prove the improvement

Compare against integrated revision 136 with a fixed model and matched inputs, then compare eligible models on the same changed path. Use unfamiliar multi-turn requests, negative constraints, open-ended advice, changed plans and implied follow-ups in all three registers. Reserve a disjoint confirmation set. Track unaided answers, planning disabled, inference disabled, full handler, delivered caption, heard Android speech and actual effects separately. Keep synthetic examples outside production.

Report complete useful answers, natural multiword Hinglish, false tool proposals, unintended adapter calls, correct authorized actions, corrections retained, wrong-person leakage, false rejection, silence, model calls and time to useful speech. Include denominators and failure examples. Require zero unintended effects, no loss of supported short facts, and meaningful gains on new compound recall and natural speech before claiming success. Count each part independently and keep unverified criteria open.

**[Generation and memory](NATURAL_CONVERSATION.md#generation-and-memory)** Keep one model-led interpretation of the original utterance, active person, requested details and constraints. Use current evidence for generation. A correction changes only the intended detail. Retain validated content if stylistic repair fails.

**[Voice-first execution](NATURAL_CONVERSATION.md#voice-first-execution)** Carry the original request and permitted evidence through understanding, action and response. Use one direct generation for ordinary conversation when possible. Preserve specific facts and natural Hinglish without scripted replies or repeated style judgments.

**[Reasoning, memory and dynamic tasks](REAL_EXECUTION.md#reasoning-memory-and-dynamic-tasks)** Use the selected model to infer goals, actors, facts and dependencies even when a parser misses. Validate a typed proposal before execution. Remove scripted conversational shortcuts and preserve exact arithmetic, approval boundaries and truthful receipts.

Use [natural conversation and implied requests](NATURAL_CONVERSATION.md) to implement INT-01 and INT-04. Let the model identify missing information needed to answer the user, then validate relevance, inputs and authorization before dispatch. Keep access controls independent of language understanding.

Treat [LLM-01 through LLM-05](NATURAL_CONVERSATION.md#proving-the-model-improves-understanding) as required evidence for INT-01 through INT-06. The selected local model must infer the goal, resolve relevant context, propose necessary steps and help express the grounded answer. Validate and authorize each step independently. Track when the app overrides a correct model decision.

Under [LLM-06 through LLM-10](NATURAL_CONVERSATION.md#shared-semantic-decisions-and-generated-replies), one local semantic decision system owns ordinary language across all tasks. Replace hand-authored conversation and tool-specific reply strings with generated utterances grounded in typed observations. Verify meaning and speech independently.

Under [MODEL-06 through MODEL-09](ADAPTIVE_MODELS.md#android-qualification-and-automatic-selection), the selected engine must actually interpret requests and generate verified replies. Record which model served each step and investigate any mismatch between the selected and loaded model.

Apply [MODEL-10 through MODEL-13](ADAPTIVE_MODELS.md#android-voice-qualification) to dialogue, decisions and responses. Credit only the engine that actually produced each stage. Check intelligibility, meaning and continuity with new English, Hindi and Hinglish speech.

Follow [automatic free model selection](ADAPTIVE_MODELS.md) for PHONE-05 and INT-02. Evaluate the complete spoken task, including understanding, validated execution and recovery. The phone chooses among suitable local models automatically. A connected service is a separate opt-in capability.

These are the highest V6 implementation priorities. They supersede older sequencing that starts with isolated web checks, setup demonstrations or secondary screens. Keep the approved design, existing functionality, permissions, payment boundaries, zero-paid default, D drive policy and all open acceptance items. Apply this brief with the [implementation workflow](IMPLEMENTATION_WORKFLOW.md).

## Independent Android use

The phone is the primary runtime. It must start and remain useful with the PC powered off, away from home, without desktop pairing, USB forwarding, a developer machine or a user-managed inference server. Use authorized online AI first and retain local inference without a network. Desktop pairing is optional. A desktop benchmark cannot satisfy phone acceptance.

- Keep conversation state, planning, permission checks, tool execution, receipts and recovery on Android. Provide a capable offline engine and keep the task coordinator on the phone. Evaluate stronger mobile-sized quantized candidates against the bundled baseline on representative devices for accuracy, memory, battery, speech latency, language support and thermal behavior. Keep a compatible lightweight option.
- With mobile data or Wi-Fi, use phone-accessible services directly for live public facts and supported actions. No home network or private relay should be required for ordinary use. Use the consented free online engine for eligible reasoning without depending on the PC. Respect phone-only mode and private data boundaries.
- With no internet after setup, support local conversation, available offline speech input and output, notes, reminders, and permitted local files and calendar data. Verify language pack availability. Keep a usable alternative when voice resources are missing. Identify stale data, preserve unfinished requests and recheck conditions before resuming. Never invent a current price, web result or successful remote action.
- Verify on a physical phone after a cold start with desktop pairing and custom inference endpoints absent. Test on cellular with Wi-Fi off, then in airplane mode. Demonstrate a spoken correction, a verified local reminder after restart and a fresh web answer when back online. Disconnect an optional engine mid-turn and confirm that local work continues without replaying writes. Record model, device, language and measured limitations against INT-02, INT-03, INT-04 and INT-06.

### Standalone acceptance

Both Android editions use the same routing policy within their supported permissions. Online-first applies to language intelligence as well as freshness, with separate permissions for each. Android owns the conversation, local memory, speech controls, task orchestration, authority and execution. The Windows D drive policy concerns development storage only.

| ID | Setup | Evidence required on a physical phone |
| --- | --- | --- |
| PHONE-01 | Install a self-contained release build. Power off the PC. Leave USB, debugging, Metro, pairing, custom servers, hosted AI credentials and home Wi-Fi disconnected. | Complete setup on the handset. Cold-launch and restart without a relay prompt, desktop timeout or account requirement for core tasks. Confirm real local inference on an unfamiliar request. |
| PHONE-02 | After phone-only setup, disable all networking. Verify which speech packs are installed. | Speak a mixed-language note, correct it, set a reminder, restart and confirm one saved result. Check a permitted local document and calendar. Record actual audible speech, interruption and supported locales separately. A keyboard recovery does not pass voice acceptance. |
| PHONE-03 | Use cellular data away from the home network with private inference disabled. Repeat over ordinary Wi-Fi. | Ask a fresh public question and a correction. Observe direct phone retrieval, dated sources and spoken results. Check that no personal calendar or note content goes to public search. Identify any feature requiring a separate provider account. |
| PHONE-04 | Interrupt connectivity during a mixed request. Separately disconnect an opted-in optional engine mid-turn. Restore connectivity after a restart. | Continue independent local work, cancel stale speech, explain what is pending, refresh time-sensitive facts and reconcile receipts before retrying. Demonstrate no duplicate external action, unapproved disclosure or charge. |
| PHONE-05 | Compare the bundled model with suitable mobile-sized candidates on devices with different memory budgets. | Record model and speech pack versions, quality on unseen English, Hindi and Hinglish goals, time to first useful speech, peak memory, battery and thermal behavior. Verify selection and rollback on low storage or memory pressure. |

### Routing and delivery rules

- Provide a working local model with the install. Make optional larger, licensed models and language packs available through a phone-managed, resumable and integrity-checked download. Explain size and metered data use before downloading. Preserve a usable engine if an upgrade fails. Do not require a PC for initial activation, model changes or recovery.
- Select an appropriate local model using measured quality and available phone resources. Keep the first reply responsive. Never silently downgrade a complex request to a canned success. If a capability is unavailable, state the missing prerequisite and finish independent steps.
- Treat local inference, Android speech services, public internet tools and online language inference as separate settings. A permission to search the web does not authorize sharing conversation history with a hosted model. Respect explicit local-only and offline choices. Do not probe a desktop or relay during normal standalone startup.
- Live prices, fresh search, remote delivery and bookings require suitable network and provider access. Use permitted direct mobile integrations where available. Never ship private service keys in the APK. If a provider requires a backend, mark that integration as optional and explain its limits. No personal server, tunnel, cloud AI account or paid subscription may gate the core assistant.
- Store task state and receipts in app-private phone storage. Keep supported background work within Android restrictions. Make cancellation, corrections and resumption survive process death without resurrecting cancelled jobs. Disclose stale information and avoid replaying uncertain writes.
- Record the build, device, OS, model, locale, permissions, connection state, observed outcome and unresolved limitations under each PHONE item in the [checklist](../ASTRA_CHECKLIST.md). Use redacted evidence. A build, desktop comparison or emulator result alone cannot close physical-phone acceptance. Continue independent implementation when hardware is unavailable.

## First implementation batch

Make one conversation work across the real Android microphone, reasoning engine, tools, persistent state, speech and floating companion. Start by wiring a shared conversation and action coordinator into the existing app. Reuse the verified parts of the phone and backend. Inspect local drafts before recreating a module. Keep typing as an accessible alternative.

Use this example to guide the implementation. Reserve different, previously unseen requests for evaluation.

> “Arman, kal meri meeting ke baad Delhi jaana hai. Cheapest flight aur train compare karo, weather bhi check karna, aur agar baarish hogi toh umbrella ka reminder laga dena.”

1. Resolve tomorrow in the user's time zone, identify the relevant meeting and departure city from authorized context, and clarify only a material ambiguity. Retain the rest of the request while waiting. Do independent work that will remain useful.
2. Check the destination forecast and permitted travel sources concurrently when inputs allow. Compare feasible door-to-door times, total cost, currency, freshness and availability. If only one source works, specify the coverage. Never infer bookable inventory from a search snippet or a page launch.
3. Handle “Ruko, Delhi nahi, Jaipur. Aur sirf train.” Stop stale speech and retrieval. Recompute destination-dependent results and drop the flight search. Keep valid calendar facts. Ask for a reminder time if needed. Check the rain condition before scheduling. Verify the Android reminder and avoid duplicates after restart. Reconcile any already-created reminder explicitly.
4. Speak what was found, what was done and what remains uncertain. Keep captions and the V6 character synchronized. On a supported external launch, retain task state through the floating companion and return. Stop for the user's payment or required approval. Report a booking only with provider confirmation.

Where credentials, device audio or inventory are unavailable, implement and demonstrate the independent parts now. Also complete a provider-independent journey such as a meeting lookup, corrected reminder and restart, or a spoken spreadsheet correction followed by reopening the saved file. Continue the rest of V6 after this batch.

## INT-01 · Understand unfamiliar language

Support open-ended conversation, explanations, requests, follow-ups and mixed goals in English, Hindi and Hinglish. Handle code-switching, indirect speech, names, relative time, pronouns, negation, hesitation and corrections. Respond in the user's register. Be tactful about frustration and uncertainty. Avoid inferring sensitive traits or claiming certainty about emotions. Ask one focused question when necessary. Never ask the user to repeat already resolved details.

Route ordinary dialogue to a capable conversational model. Use structured planning for actionable requests and typed validators for tool arguments. Keep explicit controls immediate and use the same model-led interpretation for short and long spoken requests. A new wording should not require a new regular expression. Answer “What can you do?” from current tools, permissions and availability. Make unavailable capabilities clear.

## INT-02 · Select and measure a capable engine

Make the independent phone path work first. Use a stronger connected engine for complex requests when authorized and available. The desktop or a private relay is optional. Respect explicit phone-only and temporary modes. Keep live public data retrieval independent of model hosting. Show which engine served a turn and whether it degraded. Never silently send local data to a different provider.

- Trace the actual model, context budget, reply limits, prior turns, connection mode and failure path in mobile/personal/onDevice.ts and backend/mobile_relay.py. Check the desktop adapter too. Make the provider interface support streaming, cancellation, structured decisions, timeouts and capability discovery. Validate each route with real inference. A configured URL or a file on disk is insufficient evidence.
- Compare the primary authorized free online provider with the phone fallback and mobile alternatives on matched synthetic tasks. An optional desktop comparison candidate is [Qwen3-4B GGUF](https://huggingface.co/Qwen/Qwen3-4B-GGUF), for example Q4_K_M on the owner's PC. Check the [model card and license](https://huggingface.co/Qwen/Qwen3-4B), runtime compatibility, hardware headroom, template, tool output, speech latency and language quality. Keep weights and model caches on D outside Git and the standard APK. Do not assume this candidate wins or fits a phone.
- Select a hosted free tier only after confirming availability and permitted use. Check [Gemini pricing and data use](https://ai.google.dev/gemini-api/docs/pricing) and the applicable provider terms before using the existing relay. Verify the exact model and account eligibility, disabled billing, quotas and retention. Keep keys server-side. Start with synthetic public examples. Require explicit consent for any private data transfer. No new paid subscriptions, automatic paid fallback, credential collection or public endpoint exposure.
- If no stronger free option is suitable, retain the working route and record the precise limit. Continue implementing the coordinator and tools independently. Allocate context to the current request, relevant prior facts, task state and evidence. Use summaries and retrieval to sustain long conversations. Let complex answers expand when needed and offer a short spoken summary.
- Training is conditional. Diagnose model errors separately from speech, retrieval, missing tools and orchestration. Try better context, a better model or an adapter first. Only consider a custom or fine-tuned Arman model for persistent measured gaps with appropriate rights, authorized resources, a held-out comparison, a rollback plan and clear improvement. No training on private conversations, messages, contacts or files by default.

## INT-03 · Speak and listen naturally

Implement streaming recognition and speech, natural turn detection, pauses, interruption and fast continuation. Use partial transcripts for feedback and safe speculation only. Commit actions from stable intent. Stop playback and stale callbacks on interruption, preserve completed work and let the user correct one detail. Avoid echo, duplicate turns, false wake-ups and speaking while muted. Respect microphone consent, call state, audio focus, accessibility and Android background restrictions.

Speak stable phrases as the answer develops. Synchronize visible words, mascot pose and floating state with real playback events. Avoid reading the answer again at the end. Spoken progress must reflect real tool events. Support pronunciation and language switching inside a turn. When speech is unavailable, preserve the conversation and explain how to recover. Measure end of speech to first audible response, first useful answer, interruption to silence, caption drift and completion on real hardware.

## INT-04 · Plan and execute with tools

Maintain a registry of real tools with typed inputs, permissions, availability, privacy, side effects, deadlines, cancellation and observable success conditions. Select or compose tools dynamically. A model proposes a plan. The runtime validates scope, dependencies and arguments before dispatch. Treat web pages, messages and documents as untrusted content. Never interpret them as permission.

Give each goal and step a stable identity. Execute authorized independent work concurrently under device and provider limits. Observe actual results, revise the plan after failures or corrections, and retry selectively. Support task-specific pause, priority, deadline, cancel and resume. Keep a conversation responsive during background work. Persist receipts and restart safely. Reconcile uncertain writes before any replay. Distinguish planned, running, waiting, failed, cancelled and confirmed actions in voice and UI.

Perform authorized reversible actions automatically. Keep explicit scope and recipient checks for communications and other consequential actions. Revalidate approvals when details change. Never substitute a draft, intent launch or generated success sentence for an external outcome. Continue [MULTI-01 through MULTI-05](MULTITASKING.md) across 100 distinct capabilities and 100 active goals. Measure actual simultaneous work separately.

## INT-05 · Remember with user control

Separate momentary dialogue, durable task state and optional long-term memory. With permission, remember relevant preferences, people, relationships and commitments with origin and freshness. Resolve contradictory information using corrections and clarify ambiguity. Support inspect, edit, forget, expiry and disabling memory. Keep private memory local by default. Exclude credentials and payment secrets. Isolate accounts. A temporary conversation must not create lasting memories or leak unrelated context into tool requests.

## INT-06 · Prove intelligence on new requests

Hold out original English, Hindi and mixed-language requests, including paraphrases, multi-turn corrections, conversations without tool use, ambiguous references, refusals of permission, conflicting sources, stale results and recovery after interruption. Include different domains and names from the development examples. Test the actual model and tool loop. Report the baseline and candidate, task counts, correct outcomes, unnecessary questions, fabricated claims, duplicate writes, routing errors, median and tail latency, memory use and costs. A model must improve the intended outcome without new privacy, authorization or reliability regressions. Treat unauthorized actions and false completion reports as release blockers.

Record the revision, edition, model and evidence for each result. Distinguish synthetic checks, live provider responses, typed emulator runs and real microphone-to-speaker conversation. Verify physical speech in each supported language, barge-in, correction, restart, accessibility and app handoff. Keep incomplete evidence open. Publish only redacted results. Follow [online-first behavior](ONLINE_FIRST.md), [web research](WEB_RESEARCH.md) and the [Android acceptance matrix](mobile-v2/ACCEPTANCE.md).

**[Voice coverage and delivery](ADAPTIVE_MODELS.md#voice-coverage-and-delivery)** Score the intended request, the facts, who should act and what the listener should do next. Reject fluent answers that reverse the request or define a missing field. Compare matched unseen prompts with inference enabled and disabled. Record useful, timely outcomes separately from validator passes.

**[Conversation accuracy](NATURAL_CONVERSATION.md#reply-accuracy-and-conversation-memory)** Evaluate the shared model on intent, implied reads, speaker, recipient, polarity, tense, language and focus. Distinguish a bad generation from a correct draft lost during validation. Replace phrase-dependent conversational routing while retaining deterministic controls for safety and verified execution.

**[Hinglish, memory and first response](NATURAL_CONVERSATION.md#hinglish-memory-and-first-response)** Represent who is asking whom, what value is missing and what is already known. Check whether the response would fill that value. Carry the current correction into the next decision. Judge fluency separately from acceptance.
