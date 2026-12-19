# Intelligence, natural voice and autonomous execution

These are the highest V6 implementation priorities. They supersede older sequencing that starts with isolated web checks, setup demonstrations or secondary screens. Keep the approved design, existing functionality, permissions, payment boundaries, zero-paid default, D drive policy and all open acceptance items. Apply this brief with the [implementation workflow](IMPLEMENTATION_WORKFLOW.md).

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

Route ordinary dialogue to a capable conversational model. Use structured planning for actionable requests and typed validators for tool arguments. Keep fast paths for predictable commands. A new wording should not require a new regular expression. Answer “What can you do?” from current tools, permissions and availability. Make unavailable capabilities clear.

## INT-02 · Select and measure a capable engine

Prefer an authorized, capable connected engine for complex reasoning and conversation. Support an owner-controlled desktop or private relay and a smaller on-phone fallback when the service cannot be used. Respect explicit phone-only and temporary modes. Keep live public data retrieval independent of model hosting. Show which engine served a turn and whether it degraded. Never silently send local data to a different provider.

- Trace the actual model, context budget, reply limits, prior turns, connection mode and failure path in mobile/personal/onDevice.ts and backend/mobile_relay.py. Check the desktop adapter too. Make the provider interface support streaming, cancellation, structured decisions, timeouts and capability discovery. Validate each route with real inference. A configured URL or a file on disk is insufficient evidence.
- Use the existing phone model as the baseline. Compare it against an available stronger zero-fee option on the same held-out tasks. First local candidate for suitable hardware is [Qwen3-4B GGUF](https://huggingface.co/Qwen/Qwen3-4B-GGUF), for example Q4_K_M on the owner's PC. Check the [model card and license](https://huggingface.co/Qwen/Qwen3-4B), runtime compatibility, hardware headroom, template, tool output, speech latency and language quality. Keep weights and model caches on D outside Git and the standard APK. Do not assume this candidate wins or fits a phone.
- An optional hosted free tier can be evaluated only when available and permitted. Check [Gemini pricing and data use](https://ai.google.dev/gemini-api/docs/pricing) and the applicable provider terms before using the existing relay. Verify the exact model and account eligibility, disabled billing, quotas and retention. Keep keys server-side. Start with synthetic public examples. Require explicit consent for any private data transfer. No new paid subscriptions, automatic paid fallback, credential collection or public endpoint exposure.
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
