# Arman AI

**[Product vision](GOAL.md#product-vision)** · [Architecture](docs/INTELLIGENCE.md#shared-intelligence-architecture) · [online and local AI](docs/INTELLIGENCE.md#online-and-local-ai)

Build [automatic provider and model selection](docs/INTELLIGENCE.md#automatic-provider-and-model-selection) for conversation and planning. The goal is at least two independent online services, a free model chosen per request and automatic phone fallback. Revision 163 adds multiple reminder drafts alongside research and document-copy review. Its [current priorities](docs/INTELLIGENCE.md#answer-quality-and-task-recovery) are keeping correct answers, improving Hinglish and memory, and recovering concurrent work. Both online integrations still need live verification. Production quality grades remain empty. The review builds last verified at revision 159 predate these latest source changes. See [spoken answers and task execution](docs/INTELLIGENCE.md#spoken-answers-and-task-execution). Keep memory, trusted controls, private work and offline capability on Android. See the [revision 136 check](docs/PHONE_MODEL_CATALOGUE.md#revision-136-independent-check) for the local baseline.

**[Voice-first execution](docs/NATURAL_CONVERSATION.md#voice-first-execution)** Arman is a voice-first Android assistant in development. The [next delivery](PLAN.md#next-android-delivery) connects natural Hinglish, real task execution and the [approved companion](design/v6/README.md). The [revision 108 review](docs/PHONE_MODEL_CATALOGUE.md#revision-108-independent-check) records current limits.

**[Reasoning, memory and dynamic tasks](docs/REAL_EXECUTION.md#reasoning-memory-and-dynamic-tasks)** The active V6 work focuses on genuine on-device reasoning, corrected conversational memory, natural Hinglish and flexible parallel tasks. Revision 28 matched 12/15 structured targets with Qwen3 and 11/15 with proposals disabled. All three compound requests and two of three final recalls remain unresolved in that workstation trial.

**[Hinglish, memory and first response](docs/NATURAL_CONVERSATION.md#hinglish-memory-and-first-response)** An earlier local workstation comparison accepted 10 of 12 warm replies, including two of four Hinglish replies. First-use delay, conversation continuity and physical Android speech remain open.

**[Conversation accuracy](docs/NATURAL_CONVERSATION.md#reply-accuracy-and-conversation-memory)** Correct routing and timely natural replies remain open. On a matched workstation sample, local wording improved from 5 to 6 of 12 while routing fell from 7 to 6. Android speech still needs hardware evidence.

**[Voice coverage and delivery](docs/ADAPTIVE_MODELS.md#voice-coverage-and-delivery)** The current Android builds bundle SmolLM2. Qwen3 4B is an optional local candidate. Physical Android voice selection, coverage of short and document turns, and consistently correct generated speech remain open. The checklist distinguishes simulated tests from device proof.

The V6 goal for [natural conversation and implied requests](docs/NATURAL_CONVERSATION.md) is to understand the user's situation even when they omit the tool name. See [the checklist](ASTRA_CHECKLIST.md) for measured progress and remaining phone verification.

The project tracks [LLM-01 through LLM-05](docs/NATURAL_CONVERSATION.md#proving-the-model-improves-understanding) as open requirements. Evidence must show where the phone model improves understanding over the same application running with model decisions disabled. Verified Android voice results are tracked separately.

The goal in [LLM-06 through LLM-10](docs/NATURAL_CONVERSATION.md#shared-semantic-decisions-and-generated-replies) is one shared system for understanding speech and text, with a stronger free model running on the phone. Arman must generate its own grounded replies throughout the app. Qualification and Android voice checks remain open.

The Android goals in [MODEL-06 through MODEL-09](docs/ADAPTIVE_MODELS.md#android-qualification-and-automatic-selection) cover qualification and automatic use of Qwen3 4B on capable phones, safe fallback, and generated replies through the last remaining conversation routes. Their completion requires device evidence.

Under [MODEL-10 through MODEL-13](docs/ADAPTIVE_MODELS.md#android-voice-qualification) the phone should automatically use qualified Qwen3 4B for natural voice interaction. The project tracks recognition, language understanding, generated replies and audible delivery separately.

The V6 roadmap includes [automatic free model selection](docs/ADAPTIVE_MODELS.md). Arman should choose an appropriate local engine for the phone and task, explain the choice and retain offline operation. See the [checklist](ASTRA_CHECKLIST.md) for verified coverage.

The V6 target is [independent Android operation](docs/INTELLIGENCE.md#independent-android-use). Core assistance must work without a PC or server to maintain. Live searches and online transactions still need internet and appropriate provider access. The [acceptance checklist](ASTRA_CHECKLIST.md) records what has actually been demonstrated.

The top V6 milestone is [intelligence, natural voice and autonomous execution](docs/INTELLIGENCE.md). The goal is a conversation that can take action, adapt to corrections and speak confirmed results. Consult the [capability evidence](docs/capability-audit.md) for measured coverage and the [checklist](ASTRA_CHECKLIST.md) for unfinished work.

Developers continuing V6 should follow [implementation batches and verification](docs/IMPLEMENTATION_WORKFLOW.md) for parallel work during builds, targeted checks and concise handoffs.

The V6 target includes [open-web voice research](docs/WEB_RESEARCH.md). Ask a natural question on any public topic and hear a sourced answer without choosing websites or tapping Play. Coverage depends on accessible evidence and provider availability.

## Online-first Android target

Arman should check changing facts live and speak sourced, time-stamped results in English or Hinglish. Private on-device tasks remain usable offline. The [online-first requirements](docs/ONLINE_FIRST.md) define the target for live search, shopping, travel, voice and responsive V6 layouts. Check the [handoff](HANDOFF.md) for observed support and remaining limitations before relying on a capability.

Arman is my personal AI assistant for Android and Windows. I use it for conversation, meeting preparation, reminders, notes and work with documents. Sensitive actions can require my approval.

## Android · approved V6 design

Start with the [Codex implementation prompt](ASTRA_PROMPT.md), [current handoff](HANDOFF.md), [goal](GOAL.md) and [plan](PLAN.md). Work in [mobile/personal](mobile/personal). The app source incorporates the previously separate V6 implementation work. Matching every reference and verifying live providers are still in progress.

Open the [V6 guide](design/v6/README.md) for the offline viewers, editable artboards, character assets and voice behavior. Download this branch or clone it to view the interactive HTML locally. GitHub's file viewer displays source. The route map and acceptance requirements in [docs/mobile-v2](docs/mobile-v2/README.md) remain useful for features absent from individual artboards.

In the V6 working tree, try **Meri next meeting kab hai?**, **Where is it?**, **Pandrah minute pehle yaad dila dena** and **Actually thirty**. Review the meeting and alert times before saying **Set it**. Use **Check my meeting reminders** after reopening. See the [current evidence](ASTRA_CHECKLIST.md) for the verification status.

To create a workbook, say **Choose workspace**, select a folder, then **Create a travel budget**. Give costs such as **train 2500, hotel 5000, food 900**. Say **B3 ko 4800 kar do** and **Trips folder bana ke wahin save karo**. Use **Reopen it** within ten minutes in the same running app. A second save after another edit creates a numbered copy. **Forget workspace** releases access.

For a trip search, try **Find trains from Delhi to Jaipur on Friday for two people in 3A under 4800**. Review the cities and total budget. Opening the search sends that query to Google. Check the provider for fares, seats, checkout and tickets.

For [product comparisons](docs/mobile-v2/ROUTES.md#product-comparison), type **Compare** followed by a public Amazon India product link, **with**, and a Flipkart product link. This sends requests to those sites. Leave account links and private tokens out of the message. Say **Show Flipkart** to open that page. Some pages do not expose a usable price. Check delivery, discounts and the final amount with the seller.

The release history below predates this work. This branch does not publish a new release.

## Ownership and distribution

I maintain this repository for my own use. I do not grant permission to copy, redistribute, publish or build a separate assistant using my original code or assets. Third-party components remain subject to their respective licenses.

## Android 1.25.1 reference

The default branch is `main`. Android 1.25.1 uses version code 38. Both APK editions come from the same source commit and use the owner's release certificate. [Downloads, checksums and installation](docs/install-personal.md)

Home has keyboard, microphone and voice controls. The bell opens activity. Use the top-right menu for conversation history, memory, calendars, recurring work, connected accounts and phone tools. Setup requests microphone access only if you choose voice. [Existing Android entry points](docs/mobile-v2/ANDROID_ENTRY_POINTS.md)

The Android app uses React Native and TypeScript. The Windows app uses Electron, React and a bundled Python backend.

For people I invite to test the app, I can share the signed **Arman-share.apk** directly. It works with text I explicitly share, reviews communication drafts and exports my calendar to Excel. The full personal edition adds opt-in priority notifications, supported WhatsApp notification replies, single-segment SMS sending and a floating conversation panel. Tester distribution grants access to the app binary only. The repository is publicly visible. The owner keeps the working design package separately.

Try **What is my next meeting?**, then **Aur woh kahan hai?** during the same conversation. You can also say **Schedule a meeting tomorrow** and supply the title and time in later turns. Settings includes voice language and system-speech consent.

Windows starts with local inference enabled and paid AI usage locked. Android supports a configured private online service, the bundled offline model on compatible phones and Ollama on the paired PC over USB.

- [Installation and release checks](docs/install-personal.md)
- [Capability summary and remaining work](docs/capability-audit.md)
- [Android handoff and next steps](HANDOFF.md)
- [Historical desktop MVP plan](Plan.pdf) · For Android use [PLAN.md](PLAN.md).

Personal API keys, signing credentials, local databases and generated release files stay outside Git.
