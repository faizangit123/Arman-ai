# Arman AI · V6 design and implementation

**[Product vision](../../GOAL.md#product-vision)** · [Architecture](../../docs/INTELLIGENCE.md#shared-intelligence-architecture) · [automatic provider and model selection](../../docs/INTELLIGENCE.md#automatic-provider-and-model-selection)

Keep the approved responsive voice dock and mascot central. An authorized current public question should trigger search and a spoken answer automatically. Present supporting sources, corrections and uncertainty without requiring the person to manage models mid-conversation. Use the existing source surface for a single citation or several. Preserve the user’s language across speech, captions and handoff.

Use the original approved art and native components. Render current personal context and task outcomes dynamically. Keep examples and demonstration text out of the production conversation.

**[Voice-first execution](../../docs/NATURAL_CONVERSATION.md#voice-first-execution)** Use the [Android review matrix](ANDROID_REVIEW.csv) with the [delivery plan](../../PLAN.md#next-android-delivery). Build the responsive native V6 surfaces from approved assets. Keep gallery examples out of the runtime.

**[Reasoning, memory and dynamic tasks](../../docs/REAL_EXECUTION.md#reasoning-memory-and-dynamic-tasks)** Keep the approved character and styling. Drive feedback from actual branch status and validated playback as conversation changes language or focus.

Support [natural conversation and implied requests](../../docs/NATURAL_CONVERSATION.md) through the approved voice-first layout. Show the interpreted result and any essential question. Keep internal planning details out of the normal conversation.

For [LLM-01 through LLM-05](../../docs/NATURAL_CONVERSATION.md#proving-the-model-improves-understanding), retain the approved V6 visual language. Bind existing states to actual interpretation, clarification, permission, progress and verified outcomes. Treat sample dialogue as illustrative copy.

Use [LLM-06 through LLM-10](../../docs/NATURAL_CONVERSATION.md#shared-semantic-decisions-and-generated-replies) across V6. Reference dialogue explains layout and timing only. Bind production visuals to the shared conversation state and actual speech events.

Use [MODEL-06 through MODEL-09](../../docs/ADAPTIVE_MODELS.md#android-qualification-and-automatic-selection) to connect the approved V6 surfaces to real qualification and generated voice states. Keep the design intact and expose model details in AI Engine without interrupting conversation.

Under [MODEL-10 through MODEL-13](../../docs/ADAPTIVE_MODELS.md#android-voice-qualification), reflect genuine voice readiness in AI Engine. Keep the approved interface usable while a candidate is pending or an alternative voice path is active.

For [automatic free model selection](../../docs/ADAPTIVE_MODELS.md), keep the approved character and primary voice control visible while calibration runs. Place technical choices in AI Engine and explain changes in plain language.

Design for [independent Android operation](../../docs/INTELLIGENCE.md#independent-android-use). Keep the phone usable through local, connected and degraded states without making setup of an external engine part of the required journey.

The current implementation priority is [intelligence, natural voice and autonomous execution](../../docs/INTELLIGENCE.md). Use the approved V6 visuals to communicate live state while Arman listens, acts, speaks and responds to interruption.

Reuse the approved results and voice patterns for [open-web voice research](../../docs/WEB_RESEARCH.md). Publisher names and topics shown in references are examples. Allow dynamic content to reflow.

Use [online-first Android behavior](../../docs/ONLINE_FIRST.md) with the approved visuals. Preserve Atlas geometry and Companion behavior while rendering current source, retrieval progress, partial answers, retry and verified outcomes on the available window.

The owner approved the V6 direction. This branch includes the design source and the Android working implementation. The V7 name in older notes identifies the implementation workspace. The [root handoff](../../HANDOFF.md) and [Codex prompt](../../ASTRA_PROMPT.md) take precedence over historical workspace paths and approval holds.

## Open locally

| Reference | Use |
| --- | --- |
| [Floating companion](Arman%20V6%20Companion.html) · [commands](COMPANION.md) | Eleven interactive examples, English and Hinglish, gaze and floating handoff. Start with the spreadsheet or choose Talk to Arman. |
| [Atlas](Arman%20V6%20Atlas.html) · [inventory guide](Arman%20V6%20Atlas/README.md) | Latest layout and interaction inventory, 741 boards including 598 product states, seven size presets, accessible controls, component and asset references. |
| [Implementation review](DESIGN_REVIEW.md) · [Android evidence](ANDROID_REVIEW.csv) | Compare the actual app to approved motion and layout anchors. Track new cases as they are verified. |
| [Earlier V6 viewer](Arman_Phone_V6.html) · [gallery](Arman%20V6%20Gallery.html) · [voice study](Arman%20V6%20Voice.html) | Historical V6 references for details, expressions and motion. Follow the Atlas voice dock and Companion for newer interactions. |

The viewers run on sample data. Open the local HTML files directly after checkout. Never ship the galleries as app screens. Use the Atlas source folders for size-specific SVG references and the original character assets. Use [the 20 floating SVGs](Arman%20V6%20Companion/Floating%20states) for states and eye directions. The [character source](studio/Design/Source) includes the original rig and model files. Keep all captures and local build output outside Git.

Production files are integrated in [mobile/personal](../../mobile/personal). No manual overlay from an older archive is required. The companion command tests use that source from the repository root with Node 24.

~~~sh
node "design/v6/Arman V6 Companion/Checks/companion-tests.cjs"
~~~

[Goals](GOAL.md) · [Implementation and open checks](PLAN.md) · [Code ownership](HANDOFF.md) · [Emulator helper](BUILD.md)

The repository's [ownership terms](../../README.md#ownership-and-distribution) apply. Retain third-party notices, including the Jost OFL in the asset folders.

**[Voice coverage and delivery](../../docs/ADAPTIVE_MODELS.md#voice-coverage-and-delivery)** Keep the approved V6 visual system throughout model selection, spoken clarifications, interruptions and recovery. Use actual runtime events to drive the companion.

**[Conversation accuracy](../../docs/NATURAL_CONVERSATION.md#reply-accuracy-and-conversation-memory)** Keep the approved V6 visual system. Reflect updated context and grounded speech across compact, expanded and floating states.

**[Hinglish, memory and first response](../../docs/NATURAL_CONVERSATION.md#hinglish-memory-and-first-response)** Preserve the approved V6 artwork and layout during initialization, language changes and recovery. Keep captions and the companion tied to the live turn.
