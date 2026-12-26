# Arman AI | Voice-first Android assistant

## Product vision

Arman AI is a personal assistant for everyday life on Android. Speak naturally to one familiar companion, describe the outcome you want and stay in conversation while it does the work. It should remember what matters with permission, use current information, adapt when plans change and tell you what actually happened. The sections below describe the target experience. The [implementation checklist](ASTRA_CHECKLIST.md#resume-record) records what has evidence today.

**Highest priority** The first useful spoken answer should work on an ordinary Android install with the PC off. The owner operates the [online service](docs/MANAGED_CHAT.md#ordinary-android-release). The user decides what may leave the phone, asks in their own words and hears a practical answer. Keep private and offline help available. Track [observed gaps](HANDOFF.md#android-audit-214) until fixed.

### First run and verified outcomes

1. Start from a clean Android install with the PC off. Play the approved ribbon once, show one animated mascot, and make speech available immediately. Explain microphone access when needed. Provide typing, captions, reduced motion and a usable denial path. Keep online processing, public research and memory choices understandable and revocable. Hide provider setup from the everyday experience.
2. Prove a real task first. For example, ask in Hinglish for a reminder tomorrow, change the time conversationally, then ask what is scheduled. Resolve local time, clarify only meaningful ambiguity and persist a single corrected reminder. Read it back from storage, restart, verify the actual notification at the corrected time and check that the old one never fires. Try unfamiliar paraphrases. Do not ship these examples as scripts.
3. Continue naturally in English, Hindi or mixed speech. Interrupt, refer back and correct a detail without starting over. Keep people and permissions separate. Let the user inspect, edit and forget memories. Start speech and captions together from the same accepted words, stop both on interruption and never read the answer twice.
4. Infer the goal, plan supported steps and run independent work concurrently. Compare live public offers, trains and flights, carry constraints into a selected site and show sources on demand. Keep separate progress for a reminder, a file change and a search. Cancel one without losing the others. Resume safely after an outage or restart.
5. Open supported apps, websites and granted folders. Use the floating mascot when permitted, with touch-following eyes in both modes, drag, dismiss and return. Create or edit supported documents, PDFs and spreadsheets, ask where to save only if needed, offer a new folder, then reopen and verify the saved result. Preserve originals unless replacement was approved.
6. For messages and authorized replies, verify recipient, content and scope. Use supported integrations with time-limited, revocable delegation where available. Require confirmation for sensitive or irreversible actions. Stop at payment and authentication. Distinguish prepared, handed off, sent, paid and booked using actual receipts. State limitations plainly and offer the shortest available handoff.

### What counts as a useful result

- Answer the actual question in natural everyday language. For a person low on battery without a charger, reason from both constraints and suggest feasible steps. Preserve those constraints on a follow-up. A diagnostic label, empty reply or list of settings fails the task.
- Carry date, place, local time window and units into live research. A daily total cannot answer a question about one part of the day. Explain missing evidence in plain language.
- After a privacy choice, use eligible help automatically without repeated technical prompts. Keep review for each question available. Never expand a previous grant silently. Ask only when permission, material uncertainty or a consequential decision requires it.
- Verify success using the destination, saved state or delivery receipt. Speak once, update captions in step and preserve the result when audio fails. Keep recovery simple and scoped to the failed step.

These journeys start the work. All V6 capability, accessibility, responsiveness, animation, safety and recovery requirements remain active.

**Current strategy.** Follow [online and local AI](docs/INTELLIGENCE.md#online-and-local-ai). Use [automatic provider and model selection](docs/INTELLIGENCE.md#automatic-provider-and-model-selection) across at least two independent online services. A person can ask in English, Hindi or Hinglish and correct a request without choosing a model. Arman should use a suitable authorized free model, preserve its identity and remember permitted context on the phone. If a service is unavailable, switch only within consent or continue locally. Private and offline requests stay on the phone. No PC or paid fallback is required. Prioritize useful outcomes and natural speech. Do not promise unlimited free compute, universal control of every app, identical performance on every phone or hundreds of simultaneous model generations. Measure success by [multilingual reasoning and voice delivery](docs/INTELLIGENCE.md#multilingual-reasoning-and-voice-delivery). Advice should give a workable step in the speaker’s language and respect a restriction even when it is paraphrased in a different language. Arman should recognize when an alternative mentions a restriction without violating it. A correct reply should reach the listener without redundant rewrites. Arman must keep each person’s event and latest correction separate, respect explicit exclusions and ask for only the missing detail. Evaluate live online and offline answers on unfamiliar conversations. A useful answer must address the request, preserve corrections and sound natural. The phone should choose the strongest qualified local model it can sustain. A single spoken request can combine research, multiple reminders, a document edit and a supported app handoff. Correct one detail in Hinglish without losing the other tasks. Arman should explain what it completed, what failed and what still needs approval without repeating a side effect.

### A conversation that feels personal

Speak in Hinglish, Hindi, English or another supported language. Switch mid-sentence, hesitate, interrupt, use a pronoun or change your mind. Arman should follow the meaning, notice uncertainty, ask only for the information it needs and offer a useful answer even when no tool applies. A warm, consistent personality can be brief, teach in depth, suggest alternatives or gently challenge a mistaken assumption. Respond sensitively to how the speaker sounds without pretending to know their emotions.

If someone says tomorrow feels overwhelming, acknowledge that first. With access, check actual commitments and ask how much work remains on the unfinished assignment. Suggest a realistic schedule and reserve time when authorized. If the calendar is unavailable, say so and ask about the schedule. Use such stories as design expectations. Generate every reply from the real turn and its context.

### A voice and a living presence

Use the approved V6 opening ribbon, one animated 3D mascot, touch-following gaze, idle and emotional reactions, and the central voice control. Make listening, reasoning, working, waiting, speaking and interruption perceptible. Start expressive speech and captions together once the first safe phrase is ready. Advance captions and facial motion with playback. Stop immediately when interrupted and resume from the revised intent without replaying old words.

Keep conversation available during supported app and browser handoffs through the floating companion. Remain usable when overlays or microphone access are unavailable. Support any practical Android screen size, rotation, large text, keyboard, system insets, reduced motion and accessible controls. Cover onboarding, permissions, normal work, failures, recovery and return across the entire [V6 matrix](design/v6/ANDROID_REVIEW.csv). Typing, attachments and touch are complementary ways to use the same conversation.

### An assistant that knows what to remember

With permission, remember the right people, relationships, projects, habits, preferences, goals, decisions, dates, commitments and unfinished work over weeks and months. Preserve who said what and when. Resolve an indirect follow-up after a digression, a language switch or a restart. Change only the intended fact. Distinguish a preference, a guess, a plan and a completed action. Make memory inspectable, correctable and deletable. Keep private sessions isolated, enforce expiry and never let another account inherit personal context.

### A goal becomes verified work

Understand the goal, identify constraints and dependencies, choose the necessary tools, execute authorized steps, check results and recover from failure. When a method fails, use another permitted method or explain the precise missing step. Ask for a decision only when it matters. Keep unrelated work going. Preserve a record of uncertain effects so a retry cannot duplicate a message, purchase or write. Report partial progress honestly. Learn preferences through authorized corrections and offer timely help under user-controlled rules, quiet hours and opt-out.

Aim for hundreds of useful tasks by combining reusable capabilities. An unfamiliar request should benefit from the same reasoning, memory, evidence and permissions as a familiar one.

| Need | Expected outcome |
| --- | --- |
| Live research and browsing | Search the public web across topics, compare independent sources, explain disagreements and freshness aloud and open the chosen page. |
| Travel | Compare live flights, rail, hotels and routes by the user’s preferences. Prepare a supported booking, hand off secure payment and verify the provider result. |
| Shopping | Compare offers across stores including Amazon and Flipkart, total cost, availability and trade-offs. Track a price or notify about a real change when enabled. |
| Communication | Read permitted notifications, summarize, call, draft, send and reply through supported WhatsApp, messaging and email integrations. Respect recipient, channel and the exact scope of delegated replies. |
| Files and documents | Find a folder, create one if authorized, open or edit Word, PDF, Excel and presentation files, preserve originals and formatting, verify the saved result and tell the user where it is. |
| Apps and phone controls | Launch supported apps, navigate available actions, manage authorized settings and keep voice context across handoffs. Respect device protections and unavailable permissions. |
| Productivity | Manage meetings, schedules, notes, reminders, projects, presentations and time blocks. Correct one detail without losing the rest. |
| Learning and creativity | Explain unfamiliar ideas, tutor at the learner’s level, brainstorm, write, design and refine useful outputs through conversation. |
| Daily assistance and automation | Coordinate routines, habits, recurring work, background checks, reminders and conditional workflows. Explain what is running and let the user pause or revoke it. |

### One request with many outcomes

A single spoken turn may ask for the cheapest flight to Mumbai, completion of a presentation, an update to Rahul and a headphone price comparison. Resolve missing travel details from allowed context or ask. Start independent reads and document work promptly. Use the intended file and recipient. Send only within the user’s authority. Keep talking while work proceeds. A later preference for afternoon flights changes only that search. Persist each outcome, recover interrupted work and summarize what finished, what failed and what still needs a decision.

For a flight booking, compare current fares, schedule, baggage and provider terms. Fill permitted details and open the exact checkout with the companion available. Keep payment, authentication and sensitive confirmations with the user. A page opening or form submission does not prove a booking. Only a verified provider confirmation supports announcing success, saving a ticket and performing authorized follow-ups.

### Independent on the phone

Use a strong online multilingual model as the primary brain for everyday conversation, advanced reasoning, creative work and planning when the user has authorized a verified free service. Android runs Arman’s personality, personal memory, tool execution, voice and approved V6 interface. It must work away from home with the PC off and no personal server. Keep a qualified local model for offline conversation, private requests, quick controls and outages. Adapt quality and concurrency to the actual phone.

Free-first means no automatic inference charges. Explain the provider, data and cost before enabling online AI. Offer a persistent local-only choice. Use live sources for current information under separate permissions. Fall back locally on quota or connection failure, explain limits and recover without repeating work. Keep future paid upgrades optional and disabled. Replace models as better options qualify. Prefer memory and feedback to continuous retraining. Consider fine-tuning only with suitable consented data and independent evidence.

### What counts as progress

Judge the product by an unfamiliar spoken request reaching a useful answer or verified outcome. Score reasoning, natural speech, correct memory, task selection, interruption and final effects separately. A build, a scripted demo or an isolated correct fact cannot establish the whole experience. Follow the [delivery plan](PLAN.md#next-android-delivery) and [shared intelligence architecture](docs/INTELLIGENCE.md#shared-intelligence-architecture).

## Existing requirements and evidence

**[Shared intelligence architecture](docs/INTELLIGENCE.md#shared-intelligence-architecture)** Success means the assistant can recall a corrected plan after a digression, answer every requested detail in natural Hinglish and perform only the intended authorized work. Use the strongest eligible free multilingual model each phone can sustain independently.

**[Voice-first execution](docs/NATURAL_CONVERSATION.md#voice-first-execution)** The end goal is the complete approved V6 personal assistant. Speak naturally, let Arman carry out authorized work across apps, correct one task while others continue and hear a truthful outcome. The [next Android delivery](PLAN.md#next-android-delivery) connects reasoning, real effects and the companion.

**[Reasoning, memory and dynamic tasks](docs/REAL_EXECUTION.md#reasoning-memory-and-dynamic-tasks)** A user can revise one fact, switch language and ask for several things at once. Arman remembers who said what, keeps unchanged details, respects privacy and reports verified outcomes naturally. Judge the model by its contribution on unseen requests and actual delivered replies.

**[Hinglish, memory and first response](docs/NATURAL_CONVERSATION.md#hinglish-memory-and-first-response)** Arman should answer naturally in the language the person uses, remember a corrected task, and deliver useful speech promptly from a cold phone. Measure Hinglish direction and speaker roles independently.

**[Conversation accuracy](docs/NATURAL_CONVERSATION.md#reply-accuracy-and-conversation-memory)** Success requires a natural answer that preserves intended meaning, language and corrected context across turns. Require matched gains on unseen tasks without extra actions or stale targets.

**[Voice coverage and delivery](docs/ADAPTIVE_MODELS.md#voice-coverage-and-delivery)** A user can speak a short follow-up, a normal request or a long document question in English, Hindi or Hinglish and hear a correct, timely response from the best qualified local model. Require evidence for the actual task, spoken outcome and handset. Continue every unfinished V6 journey in parallel with repairs.

Success in [natural conversation and implied requests](docs/NATURAL_CONVERSATION.md) means users can explain a situation in their own words. Arman should identify what matters, check relevant facts within scope, handle corrections and speak a useful answer without teaching the user command syntax.

The release goal for [LLM-01 through LLM-05](docs/NATURAL_CONVERSATION.md#proving-the-model-improves-understanding) is a repeatable advantage from the local model on unfamiliar English, Hindi and Hinglish requests across domains. A corrected target must survive execution and speech, and an implied question must never create an unwanted commitment.

Under [LLM-06 through LLM-10](docs/NATURAL_CONVERSATION.md#shared-semantic-decisions-and-generated-replies), users can speak naturally throughout every task. The selected online or local model interprets each turn and composes each answer from context and real results. No conversational route depends on a fixed expression or prewritten answer.

For [MODEL-06 through MODEL-09](docs/ADAPTIVE_MODELS.md#android-qualification-and-automatic-selection), a compatible phone automatically uses a qualified Qwen3 4B model when it wins the comparison, including after restart. Every conversational response is generated from the current context or result. The user never has to choose an engine to begin qualification.

Success under [MODEL-10 through MODEL-13](docs/ADAPTIVE_MODELS.md#android-voice-qualification) means a user can speak naturally to Arman on a compatible phone with the PC off. When Qwen3 4B qualifies and wins, it understands and answers the user by voice across tasks without a manual engine switch.

Arman should work well on each supported phone without requiring the owner to understand model names. [automatic free model selection](docs/ADAPTIVE_MODELS.md) must balance correct actions and natural multilingual conversation with speed, heat, battery and memory. Keep the core free and independent.

The assistant must work wherever the user takes their phone. [independent Android operation](docs/INTELLIGENCE.md#independent-android-use) is a release goal for both Android editions. Require local intelligence, voice, memory and actions with the PC off. Let the phone use its own internet for live tasks. Keep other inference services optional.

## Highest priority

Arman should understand an unfamiliar request, remember relevant context with permission, choose and execute real tools, then explain the verified result aloud. Judge success by [intelligence, natural voice and autonomous execution](docs/INTELLIGENCE.md), including natural interruptions and corrections across English, Hindi and Hinglish. Preserve the approved V6 experience and zero-paid default.

Measure implementation progress by complete voice-first journeys and confirmed effects. Use [larger implementation batches](docs/IMPLEMENTATION_WORKFLOW.md) to advance the next independent feature during builds and preserve reliable evidence without repeatedly exercising unchanged behavior.

Support [100 distinct capabilities and 100 live tasks](docs/MULTITASKING.md) across a conversation. Arman should plan independent work together, respect dependencies and interruptions, and report real outcomes in natural English or Hinglish.

A natural question on any public topic should lead to an automatic spoken answer using [open-web voice research](docs/WEB_RESEARCH.md). Arman selects relevant websites, checks facts and explains the comparison. No second command to search or read aloud is needed.

## Fresh answers in the same conversation

Follow [online-first requirements](docs/ONLINE_FIRST.md). Arman should check changing information live, explain what was verified and when, and speak a useful answer while captions and the mascot follow the same turn. “Ab train bhi check karo” should reuse the trip and compare real alternatives. Respect corrections, interruption and payment boundaries. The same conversation must survive a window resize, app handoff or network outage. Preserve offline local work and tell the user exactly what remains unverified.

Use the [approved V6 design](design/v6/README.md) and [floating companion goals](design/v6/GOAL.md). Preserve the complete product scope below. The examples describe targets. Check [current evidence](HANDOFF.md) before reporting any capability.

A person should be able to say what they want in ordinary language, change their mind, and leave the supported work to Arman. The assistant should remember the current request, carry out authorized steps and explain the actual outcome briefly. Voice is primary. Text, touch and accessible controls remain available for every decision.

## A complete journey

“Find me a ticket to Dubai next Friday.” Use a saved departure city if appropriate and ask only for information that changes the result. “After six.” “The second one.” “Any discounts?” Keep the same trip, distinguish morning from evening if unclear, check live offers, compare final prices and remember the selection across interruptions.

When the user says “Book it,” recheck availability, passenger, date and total. Speak a concise review and let the user explicitly authorize that exact purchase by voice or touch. Continue through the supported provider flow, including any required authentication. Return the actual booking reference, ticket or a precise pending status. Never assume the availability of a vendor, commercial API, discount or payment method.

Also support a train search with a route, class, total rupee budget and passenger count. Keep those details through corrections. If the traveller switches to flying, ask for a cabin only when needed and drop the rail class. A search handoff must leave the user able to review and change the request.

## How the assistant should act

Use the name, current conversation and saved preferences when relevant. If the user says “Call Amira,” resolve a saved contact by name. Ask which person only when the destination is ambiguous. Preserve the appropriate call review. When access is needed, explain why once, check actual grants and resume the pending request after permission is granted. Offer typing when speech is unavailable.

Carry a request across supported tools. For example, check the calendar, summarize a conflict, prepare a reply, let the user edit it by voice and report the actual send status. Continue reversible authorized steps without requiring the user to navigate each screen. Stop on cancellation, expired authorization or material changes to a reviewed action.

## Product commitments

- Natural conversation with short follow-ups, corrections, interruption, pause, resume and cancellation. Avoid repetitive greetings and repeated permission prompts. A returning user resumes their session.
- Live research for changing information with sources, time checked and an honest offline or stale state. Support multi-step work across real device tools and connected accounts. Explain limitations at the relevant step.
- Search, filter, compare discounts, prepare checkout and complete supported bookings and purchases. Default to useful automation for authorized, reversible steps. Spending requires an explicit decision on the final terms. Preserve review of consequential actions.
- Keep the user’s durable memory in their private on-device space, with review, correction, deletion, temporary conversations and user-controlled export. No hosted personal memory database. Preserve existing data.
- Keep default operation free of paid services. No automatic paid fallback. A purchase requested by the user is a separate transaction. A private local history does not imply that an online provider receives no request data.
- Keep meetings, reminders, notes, checklists, contacts, mail, supported WhatsApp replies, app launching, Play Store handoff, routines, widgets and desktop links usable. Keep device and provider permissions revocable. Maintain both Android editions and existing Windows behavior.

## Experience and delivery

Use the approved ivory and coral Home, responsive native controls, state-driven character motion and opt-in floating assistant. See [design decisions](docs/mobile-v2/README.md) and [voice journeys](docs/mobile-v2/VOICE_JOURNEYS.md). Design and file preparation are separate from app implementation. Codex owns the implementation batches in [PLAN.md](PLAN.md). A build, mockup or passing check alone cannot establish completion.
