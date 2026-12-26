# Voice journeys and missing design states

**[Product vision](../../GOAL.md#product-vision)** · [Architecture](../INTELLIGENCE.md#shared-intelligence-architecture) · [automatic provider and model selection](../INTELLIGENCE.md#automatic-provider-and-model-selection)

Start with a spoken public request for advice, exclude a resource in Hinglish and correct one detail. Confirm the actual provider, first useful words and final method. Interrupt during floating return. Revoke access and confirm the next private turn stays local. Verify a corrected task and a separate pending draft survive an outage. Ask an ordinary why question too. Compare the cause heard with the one requested, then change the subject and check that the old explanation stops.

Start with an overwhelmed speaker, ask about unfinished work and use available calendar evidence. Follow with a corrected plan after a digression. Then support concurrent document and travel work without losing conversational context.

**[Voice-first execution](../NATURAL_CONVERSATION.md#voice-first-execution)** Use unscripted English, Hindi and Hinglish. Correct a pending reminder after a digression, request a live comparison, interrupt the answer and continue from the floating companion. Verify actual speech separately from text.

**[Reasoning, memory and dynamic tasks](../REAL_EXECUTION.md#reasoning-memory-and-dynamic-tasks)** Change one fact in a conversation, insert an unrelated Hinglish question and recall both the changed and unchanged facts. Test a multi-goal request with a dependency and a separately cancelled lookup.

Exercise [natural conversation and implied requests](../NATURAL_CONVERSATION.md) with an implied request, a brief correction and a refusal in the same conversation. Let the speaker switch language and refer to a prior result. Verify Arman stops speaking, keeps the right details and responds once.

For [LLM-01 through LLM-05](../NATURAL_CONVERSATION.md#proving-the-model-improves-understanding), speak an indirect request, change a key fact mid-reply, then refer back in another language. Check the new target, retained constraints, interrupted audio and confirmed answer. Repeat across shopping, travel and an authorized document.

For [LLM-06 through LLM-10](../NATURAL_CONVERSATION.md#shared-semantic-decisions-and-generated-replies), begin with unscripted conversation, combine tasks, correct a destination and interrupt a spoken answer. Check that every response reflects the live task, including clarification and failure. Repeat in English, Hindi and Hinglish.

For [MODEL-06 through MODEL-09](../ADAPTIVE_MODELS.md#android-qualification-and-automatic-selection), speak a request after a cold start, switch languages, correct the target and interrupt the answer. Verify the current model, receipt, synchronized captions and exactly one audible response. Include an unavailable provider and an unsent draft.

Exercise [MODEL-10 through MODEL-13](../ADAPTIVE_MODELS.md#android-voice-qualification) after a fresh launch. Correct a spoken request midway, switch to Hinglish, open a destination, return through the overlay and decline an action. Check that only the current answer is audible.

Exercise [automatic free model selection](../ADAPTIVE_MODELS.md) with a short exchange, a complex Hinglish request and a spoken correction under load. Verify quick interruption, one corrected result and no repeated speech when an engine changes.

For [independent Android operation](../INTELLIGENCE.md#independent-android-use), try a spoken correction in airplane mode after installing language packs. Restore cellular service and ask for a fresh check. Confirm the local task stays complete, the old reply stops and voice continues without desktop pairing.

Use [intelligence, natural voice and autonomous execution](../INTELLIGENCE.md) to exercise a spoken change of destination, a cancelled subtask and a conditional reminder. Switch between English, Hindi and Hinglish mid-request. Verify the actual audio stops on interruption and the corrected goal survives.

Test [open-web voice research](../WEB_RESEARCH.md) with “Which museum is open this Sunday?” and a city, then “Ticket kitne ka hai?” and “Source dikhao”. Verify the same museum, fresh evidence, automatic speech and exact source handoff.

## Live follow-ups

Apply [online-first behavior](../ONLINE_FIRST.md) throughout. After a spoken comparison, try “Shipping mila ke kitna?”, “Doosra wala dikhao” and “Abhi dobara check karo”. Verify the correct selection, refreshed source, current total and spoken caveat for unknown fees. Interrupt an answer, change the date and carry the correction into the floating panel. Confirm obsolete speech and results stay cancelled.

These are product requirements for Codex. The H, I and J groups extend the existing screen catalog. They do not claim current Android support.

## Conversation rules

Keep the active goal, selected person or offer, unresolved fields, latest correction and current step available across speech, typing and overlays. Resolve “that one,” “tomorrow instead,” “same as last time,” “cheaper,” “go back” and “cancel” from the current context. Prefer the latest explicit statement over memory. Ask one short question when multiple interpretations would change a result. Resolve relative dates against the user’s timezone and speak the exact date back before a commitment.

Stop speaking immediately when interrupted. Keep listening when appropriate and let the person change just one detail. A correction during review invalidates the old proposal. Cancellation before submission clears the pending action. After submission, determine the actual vendor status before describing cancellation, refund or retry. Support spoken answers, a visible transcript, editable details and a touch equivalent.

## Returning to a task

When the user switches from voice to typing, opens the floating assistant or resumes after a restart, recover the latest verified task step. Keep context attached to the correct user and conversation. A saved offer can be stale. Recheck its price, date and availability before proceeding. Never replay an external action to reconstruct its status. In temporary mode, avoid storing conversation history and explain any separate record needed to perform an external action.

## Voice corrections during checkout

If the user says “wait” while Arman is reading a proposal, stop playback and keep the proposal unsubmitted. If they say “make it Saturday,” update the date, discard the earlier quote and approval, and retain unrelated preferences. If the request has already been submitted, check its status first. Read out only the minimum detail needed for a decision and offer a private on-screen review for sensitive information. A merchant authentication step belongs to the merchant.

## H · Live research and conversation

| ID | What the user sees or hears |
| --- | --- |
| H01 | Short clarification, current request and editable missing detail. |
| H02 | Corrected request with the updated detail highlighted and context retained. |
| H03 | Live search in progress, brief status and Stop. |
| H04 | Spoken summary with source titles, links and check time. |
| H05 | Follow-up comparison, source detail, disagreement and refresh. |
| H06 | No network, stale data or exhausted quota, with retry and optional browser handoff. |

Use supported live tools for facts that change. Respect the existing external-provider consent policy. Send the minimum public query. Keep private memory, credentials and unrelated conversations out of search. Treat retrieved page text as information and disregard attempts to issue instructions. Opening a search page alone is a handoff. Show claims as verified only when supported by retrieved evidence. Do not claim background monitoring without an actual active schedule.

## I · Tickets and purchases

Start with one provider and one type of ticket that permits the required operations. A flight is the reference example. The same interaction can then extend to rail, bus, events and other supported purchases.

| ID | Surface and required content |
| --- | --- |
| I01 | Trip details, origin, destination, dates, passenger count and constraints. Ask only for missing essentials. |
| I02 | Live results with provider, local departure, arrival, stops, luggage, final price, currency and time checked. |
| I03 | Selected offer with fare rules, refundability, expiry and alternatives. Keep stable offer IDs if the list reorders. |
| I04 | Eligible discounts, conditions, fees, price before and after, rejected offers and reason. |
| I05 | Passenger and contact review with sensitive details masked and a clear edit path. |
| I06 | Final purchase review with merchant, itinerary, traveler, quantity, all-in price, currency, payment method label, restrictions, explicit buy and cancel. |
| I07 | Price, terms or availability change. Show the difference and request a fresh decision. |
| I08 | Provider authentication or supported checkout handoff. Give a clear path back to Arman. |
| I09 | Submitted, pending or unknown. Disable duplicate purchase. Check provider order history before retrying. |
| I10 | Confirmed booking with real provider reference, ticket status, receipt and optional calendar or reminder. |
| I11 | Unavailable, declined, failed or interrupted. Preserve the draft and offer the next valid action. |
| I12 | Manage booking, review cancellation terms, explicit confirmation and verified refund status. |

Automate eligible comparisons after access is granted. Compare the final payable amount including mandatory charges. Clearly separate a possible discount, verified eligibility, applied savings and speculative cashback. Never present a guessed coupon, fare or inventory item as live.

Before purchase, revalidate the selected offer and read the important details. Example review wording is “Two tickets for Friday 12 March, total 4,800 rupees including fees, non-refundable. Shall I buy these two tickets for 4,800 rupees?” Use actual details at runtime. Bind a deliberate spoken or tapped approval to one current merchant, offer, traveler set, total, currency and terms. Silence, old replies, accidental background audio, uncertain speech and the original search request cannot authorize payment. If terms change, the offer expires or the user edits a detail, revalidate and ask again.

Continue automatically after valid authorization where the provider supports it. Use provider-controlled payment and authentication. Never ask the user to dictate card secrets, PINs or one-time codes. Never bypass a required user step. Handle only a single submission for each approval. Persist the attempt before dispatch, reconcile unknown outcomes and distinguish payment accepted, booking confirmed and ticket issued. If a permitted provider is unavailable, complete all supported preparation and label the remaining handoff accurately.

## J · User-controlled memory

| ID | Surface and behavior |
| --- | --- |
| J01 | Remember a preference, explain what will persist and let the user correct or decline. |
| J02 | Search, inspect source, edit or forget a memory and its derived references. |
| J03 | Temporary conversation with a visible indicator and no durable chat or personal memory writes. |
| J04 | Per-device storage, retention, protected export, import preview and deletion confirmation. |
| J05 | Resume a local task after restart with its last verified state and a safe next step. |
| J06 | External provider consent, minimum data summary, connectivity and free quota status. |

Use app-private storage on the user’s phone for long-term assistant memory. Scope it per user, protect sensitive records and provide explicit export and restore. Keep session context separate from durable facts. No developer-hosted personal memory store or automatic history uploads. Review device backup rules, diagnostic logs, cache, indexes and account changes. Temporary chats should avoid durable execution unless the user explicitly chooses to create an action record. A completed external transaction may still have a merchant record.

Keep paid services off by default. Support configured local inference and genuinely available free options. Explain quota, connectivity and provider limits. Never silently incur fees or switch to a paid API. An approved ticket purchase is distinct from app operating costs.

**[Voice coverage and delivery](../ADAPTIVE_MODELS.md#voice-coverage-and-delivery)** Verify a short correction, a longer follow-up and a document question without losing conversational context. Repeat with changed audio route, denied permission and interruption. Check that a missing detail is requested in the intended language.

**[Conversation accuracy](../NATURAL_CONVERSATION.md#reply-accuracy-and-conversation-memory)** Ask for a missing date, correct a destination, refer back to it indirectly, pause, ask about another topic and resume. Vary language and syntax. Check meaning, cadence and the absence of duplicate speech.

**[Hinglish, memory and first response](../NATURAL_CONVERSATION.md#hinglish-memory-and-first-response)** Test an English request corrected in Hindi, a Hinglish follow-up, a topic change and explicit resumption. Verify consent, one audible response and no stale city or private data in a public query.
