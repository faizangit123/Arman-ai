# Natural conversation and implied requests

Deliver this behavior in the production Android assistant across English, Hindi and Hinglish. Apply it within [INT-01 through INT-06](INTELLIGENCE.md), [independent phone use](INTELLIGENCE.md#independent-android-use) and [automatic local model selection](ADAPTIVE_MODELS.md). The user can describe what they need in their own words. Arman should understand the situation, do the authorized work and explain the outcome naturally.

## TALK-01 · Understand the goal before choosing a route

Use the same interpretation path for speech, typing and the supported floating companion. Preserve the original wording, language changes, uncertainty and final recognition result. Distinguish conversation, factual questions, indirect requests, instructions, corrections, refusals, quotation and hypothetical discussion. Answer ordinary conversation without forcing a tool call. Let the user interrupt, hesitate, change topic or refer back to a prior result.

Use the selected local model to infer the user's intended outcome from the turn and relevant permitted context. Supply descriptions of available capabilities, inputs, outputs, effects and access requirements. Support unseen wording, mixed goals and new combinations of known tools. Preserve fast paths for clear commands and deterministic checks for dates, quantities, permissions and safety. Always support a general interpretation path when a phrase matcher misses. Do not maintain a separate phrase list, canned reply or application branch for each example.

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
