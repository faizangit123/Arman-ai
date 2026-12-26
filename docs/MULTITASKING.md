# Many tasks in one voice conversation

**[Product vision](../GOAL.md#product-vision)** · [Architecture](INTELLIGENCE.md#shared-intelligence-architecture) · [automatic provider and model selection](INTELLIGENCE.md#automatic-provider-and-model-selection)

Keep online conversation responsive while local planning starts. Give each task its own state, cancellation and receipt. Separate cold load and first plan from warm performance. On timeout retain validated drafts for review. An ambiguous plan cannot authorize public queries or writes. Verify corrections, partial failures and restart recovery without replaying a confirmed action. Keep independent read concurrency within device and provider budgets. Discard a stale model answer when its task changes. A correction to one request must leave unrelated pending drafts intact.

Exercise a flight comparison, a presentation edit, an authorized message and a price lookup together. Change only the flight time by voice. Verify bounded concurrency, independent receipts, interruption, restart and an accurate spoken summary.

**[Voice-first execution](NATURAL_CONVERSATION.md#voice-first-execution)** Run independent lookups and authorized local work together. A follow-up changes only the referenced task. Keep separate receipts, cancel superseded work and summarize partial results once.

**[Reasoning, memory and dynamic tasks](REAL_EXECUTION.md#reasoning-memory-and-dynamic-tasks)** Validate a variable number of proposed tasks with explicit dependencies. Prevent duplicate or cyclic work, run unrelated reads together and retain sibling results when a user cancels, corrects or retries one branch.

For [natural conversation and implied requests](NATURAL_CONVERSATION.md), connect each inferred dependency to its parent goal. Resolve follow-ups against the correct active task, clarify conflicting references and cancel only work invalidated by a correction.

Under [LLM-01 through LLM-05](NATURAL_CONVERSATION.md#proving-the-model-improves-understanding), scope references and model proposals to a goal, account and revision. A correction in one goal must invalidate only its dependent work. Test ambiguous references across concurrent goals and prevent stale results from taking over the current spoken reply.

Apply [LLM-06 through LLM-10](NATURAL_CONVERSATION.md#shared-semantic-decisions-and-generated-replies) across concurrent goals. Give the shared model only relevant authorized context. Compose progress from current task states, suppress stale narration and never resume a superseded action when generating a follow-up.

For [MODEL-06 through MODEL-09](ADAPTIVE_MODELS.md#android-qualification-and-automatic-selection), let user speech preempt calibration. Preserve each goal’s revision, pending decisions and committed receipts through model switches. Never let a delayed trial answer enter the live conversation.

For [MODEL-10 through MODEL-13](ADAPTIVE_MODELS.md#android-voice-qualification), prioritize the live speaker over calibration. Bind each utterance to the correct task revision. Cancel obsolete speech without interrupting unrelated authorized work or losing receipts.

Coordinate [automatic free model selection](ADAPTIVE_MODELS.md) with the task scheduler. Reserve capacity for voice, share one model loader and respond to competing work. A switch must preserve stable goal identities, permissions, cancellations and receipts.

For [independent Android operation](INTELLIGENCE.md#independent-android-use), run the scheduler and persist task receipts on the handset. Connectivity loss should pause only dependent steps. Continue authorized local work, honor cancellation and reconcile results before retrying.

Use [intelligence, natural voice and autonomous execution](INTELLIGENCE.md) to drive the scheduler from ordinary conversation. Track which action a correction changes, cancel stale steps, preserve unrelated progress and speak only confirmed effects. Support a follow-up while earlier work is pending.

For delivery, follow [implementation batches and verification](IMPLEMENTATION_WORKFLOW.md). Develop planning, execution, cancellation, recovery and spoken status together. Continue unrelated implementation during load and device checks. Keep application concurrency measurements separate from the number of development jobs running.

Arman should understand an ordinary English or Hinglish request, keep the user's goal through corrections, and do the independent parts together. If the user interrupts, acknowledge it promptly. Explain what finished, what is waiting, what failed and what needs a decision. Keep speech, captions and the mascot in sync.

## What counts as success

- [ ] **MULTI-01** Demonstrate at least 100 distinct useful capabilities. Track each by a real effect or observable result, Android route, permissions, failure cases and dated evidence. Phrasing variants, different topics, duplicate websites and mock results do not increase this count.
- [ ] **MULTI-02** Keep 100 independent tasks active across tools, with individual IDs, dependencies, deadlines, status, priorities, interruption, retry and recovery. Measure simultaneous in-flight operations separately from queued work. Adapt per-resource limits to device memory, battery, network and provider capacity. Report the achieved concurrency and latency on each tested device.
- [ ] **MULTI-03** Handle mixed requests across research, calendar, reminders, messages, travel, files, documents, spreadsheets, purchases and app handoffs. Only send the public portion to web providers. Keep private facts local unless the requested action requires disclosure. A dependency waits for its inputs. Re-check identity, target and permission before external actions. Never repeat a completed write after interruption.
- [ ] **MULTI-04** Demonstrate live progress, a spoken result without a second tap, interruption by voice and a corrected follow-up on Android. Verify real input and audible output in English and Hinglish. Record time to first acknowledgement, first useful answer, completion and stop. Test compact and large screens, backgrounding, loss of network and restart.
- [ ] **MULTI-05** Evaluate planning, language understanding, retrieval quality, grounding and speech separately. Maintain held-out examples of omissions, ambiguous references, mixed language, negation, corrections and multi-step work. Fix orchestration or missing integrations directly. If measured model errors remain, compare a stronger model or fine-tune with licensed or explicitly authorized examples. Require gains on unseen tasks with no privacy or action regressions. Do not harvest personal conversations or credentials.

## Where Codex should continue

This is an implementation assignment for the V6 Codex session. The GitHub update carrying these requirements is documentation only. First reconcile the checkout with the existing live-web work. A local D drive checkout may already have uncommitted prototypes for grouped research, phone checks, goal storage and spoken status. Preserve other contributors’ work. Inspect and integrate useful changes once. A fresh clone must implement anything missing. Keep the approved V6 character, motion, controls and adaptive layout throughout.

1. Within the first INT journey, continue LIVE-02 and WEB-01 through WEB-08 with real Android search, an automatic spoken answer, and an interruptible follow-up. Keep general discovery open to relevant public sites. Compare independent evidence and disclose missing or stale results.
2. Add a common task planner with stable IDs, independent scheduling, dependency checks, per-task progress and restart recovery. Support a single utterance that mixes several goals, corrections during execution and new requests while other work remains active. Do safe, reversible work automatically. Ask one short question when an essential detail is genuinely missing. Keep existing access and confirmation boundaries.
3. Implement a concrete route for every capability in the inventory. For each goal record the tools used, who controls access, the observed result and a rerunnable demonstration. Count genuine user outcomes. Include research, calendar, reminders, notes, mail, WhatsApp, notifications, local apps, web handoffs, offers, travel, files, folders, PDFs, documents, spreadsheets and automation. Expand beyond these examples until the measured target is met.
4. Allow 100 active goals to make progress without freezing conversation. Report how many are queued, running, blocked, awaiting approval, cancelled and verified. Avoid duplicate external actions. Schedule dependent or conflicting actions in the correct order. Limit network and device load according to measured capacity. A queue of 100 and a test with simulated workers do not establish 100 simultaneous real operations.
5. Answer “What’s still running?” and “Mere kitne kaam baaki hain?” without disclosing private details by default. Allow review, correction and cancellation by task name or number. Continue speaking naturally as the visible answer appears. When a website or another app takes focus, preserve task context and offer the approved floating mascot where Android allows it.
6. Use the model for interpretation, planning, choosing tools and adapting to actual results. Evaluate failures before training. Respect the existing zero-paid default and keep model data and caches on D. Do not train on private device data, conversations, contacts or files without explicit authorization.
7. Keep the checklist current after substantive implementation batches. Work through the remaining V6 scope after the first demo. Record evidence and any blockers precisely so the next session can continue without repeating completed work.

## Acceptance scenarios

1. Ask “What is gravity and what is friction?” Check that each answer uses its own current pages. Say “read question two”, stop during a refresh, then say “resume research”. Confirm only unfinished or stale entries are fetched.
2. Say “Meri agli meeting aur mere reminders aur abhi ka time batao.” Keep calendar permission pending. Confirm the other results survive, the private request stays off the web and the spoken summary distinguishes blocked work.
3. For the mixed-goal milestone, ask for a flight comparison around the next meeting, a spreadsheet of options, and a draft message. Correct the date mid-search. Invalidate dependent results, keep unrelated work, confirm the saved file and never imply payment or message delivery without evidence.
4. For the scale milestone, start 100 varied tasks with delayed providers, duplicated callbacks, denied permissions and an app restart. Collect per-task outcomes, peak active counts, queue time, memory and response latency. Test simulated load separately from approved live integrations. Never load-test public sites.

**[Voice coverage and delivery](ADAPTIVE_MODELS.md#voice-coverage-and-delivery)** Bind each result to its task, revision and voice turn. Serialize audible output, preserve independent progress and cancel stale speech when interrupted. A language repair must never resubmit a tool action or merge unrelated receipts.

**[Conversation accuracy](NATURAL_CONVERSATION.md#reply-accuracy-and-conversation-memory)** Give each task its own versioned conversational state. Corrections invalidate only dependent reads and playback. A delayed result from one task must never replace another task’s destination, question or approval.

**[Hinglish, memory and first response](NATURAL_CONVERSATION.md#hinglish-memory-and-first-response)** Bind late model output, reads and audio to the task and its current revision. Starting a new topic must not erase a paused task or reuse its approvals. Share compatible startup work without mixing conversation state.
