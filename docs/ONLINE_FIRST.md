# Online-first research and real-time conversation

**[Product vision](../GOAL.md#product-vision)** · [Architecture](INTELLIGENCE.md#shared-intelligence-architecture) · [automatic provider and model selection](INTELLIGENCE.md#automatic-provider-and-model-selection)

## Managed online access

Follow [ordinary Android release](MANAGED_CHAT.md#ordinary-android-release) first. The audited Android packages have no managed origin. The current managed client offers individual review where supported. Implement explicit opt-in automatic use and verify the hosted answer independently from web retrieval. Keep online setup and billing with the owner.

**Target for ordinary installs** Arman handles connection and renewal. Offer plain-language privacy choices for automatic public questions, per-request review or on-device use. Keep memory, search and app permissions separate. No provider account, key, temporary pass, model selection or PC required. Preserve a useful local answer during outages and report live-data limitations accurately.

- **Service owner** Configure the HTTPS endpoint and an approved free route outside the app. Keep provider secrets only in managed server storage. Never embed shared keys in APKs, Git, logs, recordings or crash reports. Verify billing is disabled and enforce per-install and global request, token and concurrency limits before dispatch. Refuse unknown or paid routes. Do not assume a free consumer app grants free API capacity.
- **Mobile client** Exchange an authenticated install grant for short-lived scoped sessions. Protect device credentials using Android secure storage. Renew automatically with expiry, rotation, replay protection and revocation. Validate the caller and enforce quotas on the server. Never expose an unrestricted public proxy. If enrollment fails, keep supported local functions available and explain the specific limitation briefly.
- **Migration** Preserve existing explicit provider, search and local-only choices. Obtain informed permission before changing destinations or data scope. Keep personal memory and private files local by default. Send only the minimum authorized context. Never send raw audio, contacts, file contents, payment details or credentials as public search terms. Keep one-time grants separate from continuous ones.
- **Recovery** Bound retries by deadline and cancellation. Fail over only to a separately authorized free route for eligible requests. Once speech starts, prevent duplicate answers. Never replay side effects. Distinguish unavailable live data from useful offline help. Retain drafts and recover pending work with permission.
- **Evidence** Test first launch, upgrade, denial, expiry, renewal, abuse limits, network loss and revoked grants. Record only redacted route identity, returned model, timing, status, spend evidence and verified outcome. A mocked response or local server test cannot close the hosted Android check.

## Provider recovery

These checks are for maintainers. Existing MobileEngine, ServiceCheck and direct provider screens support development and compatibility. Ordinary users should never be sent there to recover a task.

| Condition | Next step | Evidence |
| --- | --- | --- |
| Authorized free capacity | Compare Workers Llama 3.3 70B, OpenRouter free routes and other [candidates](PHONE_MODEL_CATALOGUE.md#revision-208-handoff) through the same spoken journey. | Verify actual model, zero spend, output and delivery independently. |
| Model unavailable or quota exhausted | Use a separately permitted and qualified alternative before content begins. Keep local work moving. | Verify no scope expansion, billing, repeated speech or lost correction. |
| Service unavailable or permission denied | Stay within local capability. Offer a short explanation only if it affects the request. | Demonstrate an actual local outcome and honest limitation. |
| No authorized live account or phone for development | Record the missing dependency once and continue client, service and task implementation. | Mark hosted and physical evidence open. |

The phone should reach public services directly with the PC off. Keep personal recall local. Treat live retrieval, hosted language inference and external actions as separate decisions. Preserve useful local work during outages and mark stale results clearly.

**[Voice-first execution](NATURAL_CONVERSATION.md#voice-first-execution)** Use live information for time-sensitive requests. Use the selected free online model for eligible conversation and the phone for offline or private work. If retrieval fails, distinguish current verified facts from cached results and keep unrelated local work moving.

**[Reasoning, memory and dynamic tasks](REAL_EXECUTION.md#reasoning-memory-and-dynamic-tasks)** Keep the private conversation on the phone while a public lookup runs independently. Surface partial results accurately and refresh only branches whose evidence is missing or outdated.

Within [natural conversation and implied requests](NATURAL_CONVERSATION.md), infer whether the answer depends on fresh facts. Resolve location and time from authorized context, obtain the minimum relevant evidence and disclose stale data. Respect requests to avoid online checks.

For [LLM-01 through LLM-05](NATURAL_CONVERSATION.md#proving-the-model-improves-understanding), let the local model infer when current facts are needed. Enforce offline requests and disclosure limits before dispatch. Validate the revised target and freshness again before speaking. Keep paired simulations separate from connected evidence.

For [LLM-06 through LLM-10](NATURAL_CONVERSATION.md#shared-semantic-decisions-and-generated-replies), separate on-phone understanding from live evidence gathering. Generate answers from current observations with source and freshness preserved. On network failure report the actual limitation without replaying a previous result as current.

Verify [MODEL-06 through MODEL-09](ADAPTIVE_MODELS.md#android-qualification-and-automatic-selection) with a locally running engine and the PC off. Keep live retrieval on the handset when connected. On network loss, preserve local conversation and describe missing live evidence without a scripted fallback.

Verify [MODEL-10 through MODEL-13](ADAPTIVE_MODELS.md#android-voice-qualification) with the PC off. Separate online evidence retrieval from local voice inference. A network failure must leave the local conversation usable and avoid unsupported claims.

Use [automatic free model selection](ADAPTIVE_MODELS.md) independently of connectivity. A phone can reason locally and retrieve fresh public facts over cellular. A network change or slow model never authorizes sending private context to another engine.

Under [independent Android operation](INTELLIGENCE.md#independent-android-use), online-first covers the primary language model and fresh retrieval. Each has its own permission and failure path. If remote inference is disabled, local reasoning may still use an authorized public search. When offline, preserve local progress and explain unavailable live facts.

Apply [intelligence, natural voice and autonomous execution](INTELLIGENCE.md) to connected requests. Select model hosting and live data access separately. Retrieve current facts through authorized sources even when inference runs locally. Protect private context and identify stale results or degraded capability.

Group live retrieval, comparison, speech, interruption and recovery into [connected implementation batches](IMPLEMENTATION_WORKFLOW.md). If a provider or device is unavailable, keep the live result pending and work on independent functionality. Recheck freshness when it matters to the answer.

Apply [open-web voice research](WEB_RESEARCH.md) to LIVE-02. Select websites dynamically for the actual question. Feed readers, merchant adapters and search-page handoffs have narrower purposes.

This is the owner's implementation and acceptance standard for approved V6. Apply it to Full and Shared wherever the capability is supported. The [checklist](../ASTRA_CHECKLIST.md) records what has passed. The examples below describe expected behavior.

## LIVE-01 · Decide what needs a fresh check

For changing facts, start a permitted live lookup automatically once the request is clear. This includes current news, opening hours, availability, schedules, prices, offers and order status. Ask only for a detail that changes the answer. Use the user's locale, currency and time zone. Let the user interrupt, change the request or cancel while work is running.

Use the current authoritative state for local requests such as opening an app, editing a granted file or reading an on-device calendar. Keep private data on the device unless sharing the specific data is authorized and necessary. A connected model alone is never evidence of a live lookup. A local model can coordinate a network request. Keep zero-paid operation, device permissions and voice processing consent intact. Never silently turn on paid inference, send private audio to a new service or upload documents for a public search.

## LIVE-02 · Search, compare and speak

From a natural question in English or Hinglish, search the permitted web, open relevant sources and extract evidence. Prefer primary sources. Compare independent sources where available, especially for offers or conflicting claims. Identify single-source coverage. Separate publication, effective and last-checked times. Include a source link for each material claim and an unambiguous checked time with zone. Keep links accessible while speaking a short conclusion and any important uncertainty. Support “Which source?”, “Open the second one” and “Check again” without losing context.

A browser opening proves a handoff. Search snippets, multiple pages from one publisher and a model's recollection cannot establish independent confirmation. When access is limited, explain the coverage and continue with any usable sources. Never invent a source, time or result.

## LIVE-03 · Compare actual offers

For “Amazon aur Flipkart pe is phone ka best offer dekho”, identify the exact variant, find matching listings automatically and check the merchant pages or approved APIs. Accept supplied links too. Compare condition, seller, stock, quantity, currency, shipping, delivery window, fees, taxes and discounts. Ask for a delivery area only when it changes the answer. Distinguish unconditional totals from coupons, membership, bank, exchange and other eligibility requirements. Leave unknown charges visible. Rank comparable verified totals and explain why an offer wins or why a winner is uncertain. Refresh the selected offer before handoff and preserve the exact product link.

## LIVE-04 · Check live train and flight inventory

Carry route, local dates, passenger count, class, budget and corrections through follow-ups. Query permitted inventory for each supported mode. Compare operator, times and zone, stops, seat or waitlist status, baggage, fare components, taxes, offers, restrictions, cancellation terms and expiry. Retain the provider and selected option identifier privately. If the connected service cannot check a route, say what is missing and offer an exact search handoff. A prepared itinerary or browser URL cannot establish available seats.

## LIVE-05 · Revalidate and report the true outcome

Recheck stock, inventory, price, terms and eligibility immediately before a consequential action and after expiry, correction or resume. Invalidate approval for changed details. Obtain the required specific authorization. At a merchant or payment screen, say what has been prepared and what the user must do. Keep payment and private authentication under user control. Pause capture and avoid reading sensitive content.

Keep a durable attempt record before dispatch. After cancellation, restart or a lost response, query status before any repeat. Distinguish a page opened, request accepted, payment pending, payment confirmed, order confirmed and ticket issued. Require provider evidence for the exact claim. If status is unknown, say so and provide a safe way to check. Never perform a live purchase, payment or communication as a test.

## LIVE-06 · Recover without stale answers

Handle no network, service timeout, quota, sign-in, denied access, partial sources and provider errors separately. Identify the unavailable part, retain the task and keep independent local work usable. Label cached results with their original time and freshness. Never count an unknown value as zero. On reconnection, refresh a still-active authorized read with bounded retries. Discard late results for cancelled or superseded requests. Require a fresh decision before any changed consequential action. Never replay a write just because the connection returned.

## LIVE-07 · Keep speech, captions and the mascot together

Start listening through the agreed foreground interaction. Support English, Hinglish, code switching, corrections and natural follow-ups without requiring typing. Use partial recognition where supported. Start useful spoken progress promptly for a slow lookup and speak verified findings as they become available. Never imply success before evidence arrives.

Drive the approved 3D mascot, gaze, speaking state, audio and incremental captions from the same active turn. Reveal words with playback boundaries, or use paced phrases where timings are unavailable. Avoid showing the whole reply before speech begins or reading it twice. Support interruption during network work and playback. Stop obsolete audio, captions, motion and pending retries together. Preserve the current selection and conversation across full screen, compact mode, floating icon and return. Respect mute, lock, dismissal, accessibility and reduced motion.

## LIVE-08 · Adapt every Android surface

Measure the current usable window, insets, hinge or occlusion, font scale and keyboard. Reflow on resize, rotation and folding while preserving the task, focus, scroll, selection and in-flight turn. Keep one visible voice dock where designed. Keep the orb reachable and clamp it to safe bounds. Preserve the approved V6 geometry, motion and touch targets without clipping, stretching or overlapping controls. Use the supported in-app or notification fallback when overlays are restricted.

Track each route, reusable component and meaningful state against the Atlas and Companion, including first launch, results, permissions, errors, confirmation and floating handoff. Cover compact, standard, intermediate, landscape, large text, tablet, split-screen and folded and unfolded windows. Include keyboard and system bars. Record unsupported combinations and device-specific limits. A Home pass applies only to the measured Home states.

## LIVE-09 · Prove each outcome separately

Use a connected Android build and permitted public read-only queries for live acceptance. Keep offline, simulated, provider sandbox, browser handoff, connected read, physical voice and provider-confirmed outcomes separate. Track Full and Shared independently. Mark missing credentials, incompatible devices and unavailable providers as blocked for the affected capability. Continue independent implementation. Never commit credentials, personal queries, raw audio, private screenshots or order identifiers.

| Check | Evidence required |
| --- | --- |
| Current question | Real source links, retrieval time, scoped spoken answer, follow-up and refresh. Change the question mid-fetch and verify the old result stays silent. |
| Shopping | Independent current listings for a matched variant, price arithmetic, eligibility and partial-source behavior. Confirm the correct page opens. |
| Train and flight | Separate inventory evidence per mode, a correction, revalidation and an explicit handoff. Exercise changed fares and uncertain writes in isolation. |
| Network recovery | Drop the connection, verify the stale or unknown state, restore connectivity and observe a new authorized read without duplicate actions. |
| Voice | On physical Android hardware record language, service, end-of-utterance to first audible response, first verified result time, interruption delay and caption alignment. Report actual measurements and failures. |
| Responsive V6 | Record screen ID, edition, build, device or emulator, window size, text scale, posture, input state and observed comparison for each tested state. |

For each check record the revision or local build identifier, route, evidence type, observed result, unresolved limits and next action in the [handoff](../HANDOFF.md) and relevant checklist row. Keep historical evidence. A passing fixture, offline check or build alone cannot close a live requirement.

**[Voice coverage and delivery](ADAPTIVE_MODELS.md#voice-coverage-and-delivery)** Use the phone network for live information while keeping eligible language decisions local. Verify cited facts, freshness, missing access and partial results before speaking. Distinguish interrupted playback from failed retrieval and keep completed reads available for follow-up.

**[Conversation accuracy](NATURAL_CONVERSATION.md#reply-accuracy-and-conversation-memory)** Confirm the current destination and intent before any dependent network request. Suppress stale results after a correction, and keep private or unrelated turns out of public queries.

**[Hinglish, memory and first response](NATURAL_CONVERSATION.md#hinglish-memory-and-first-response)** Keep local conversation responsive while connectivity changes. Revalidate the corrected subject before a live lookup and ignore late responses for superseded subjects.
