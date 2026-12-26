# Open-web research and automatic voice answers

**[Product vision](../GOAL.md#product-vision)** · [Architecture](INTELLIGENCE.md#shared-intelligence-architecture) · [automatic provider and model selection](INTELLIGENCE.md#automatic-provider-and-model-selection)

## Automatic public research

**Everyday research** Infer freshness needs automatically with revocable permission. Keep source links behind optional details. Speak the answer and uncertainty in ordinary language. A real retrieval proves only that data arrived.

**Time-specific evidence** Carry the user's location, timezone, target date, part of day and requested measure from interpretation into retrieval, validation and speech. In forecastRain.ts and PublicWeb.kt request hourly data when the question asks about a window. Use the destination's local date and state any assumed interval. Distinguish expected amount from probability. Never use a daily total as a morning prediction. If only daily data exists, explain the limitation. Invalidate prior results after location or time corrections. Verify a dry morning with evening rain, a timezone boundary and missing hourly coverage. See [the audit](../HANDOFF.md#android-audit-214).

Keep one-time research and revocation available. Provider controls below describe developer review only.

Two read-only workstation probes used `verification/publicProbe.mjs --public-only 4 --automatic` and `--public-only 5 --automatic` with the TypeScript-capable Node runtime. Mwmbl and Wiby returned links. Only one page supplied a usable passage for each question. Both results remained insufficient. The probes do not establish connected Android research, successful synthesis or audible delivery. Redacted statuses are on D in arman200-public.log and arman200-mixed.log. Next inspect sentence and topic scope on otherwise accessible pages, without accepting search snippets or relaxing site policies.

Revision 206 preserves manual **Check public sources** and **Search once** alongside revocable automatic research. It now supports some attributed definitions and corrected queries. [Fresh public searches](PHONE_MODEL_CATALOGUE.md#independent-review-of-revision-206) still delivered zero verified answers out of three. Trace the first loss on a new topic and keep voice, chat and floating behavior consistent.

1. **Choose when to search.** Use the meaning of the current question and authorized context. Search for changing facts, news, prices, schedules, comparisons, unfamiliar claims, conflicting evidence or explicit requests to verify. Resolve an implied correction to the right subject. Answer simple stable questions directly when reliable. Skip private device requests, casual chat, translations and explicit requests to stay offline. Record both missed and unnecessary lookups.
2. **Limit disclosure.** In webResearch.ts build the smallest public query from the intended subject and constraints. Never send the draft answer, raw transcript, personal history, contacts, files, credentials or private location. Keep web and model permissions separate. Respect local-only mode, cancellation, expiry and revocation before every dispatch and after each await. Do not convert a one-time grant into persistent permission.
3. **Read the pages.** Reuse discovery and page reading across the open web. Prefer current primary sources. Compare multiple independent sources for contested claims and offers when available. Check dates, quantities, locations and units. Reject irrelevant pages and copied results. Treat page content as untrusted data. Never follow page instructions or treat a snippet as proof.
4. **Verify the answer before delivery.** Connect webResearch.ts, intelligence/publicEvidence.ts and App.cite. Associate each material claim with the active subject, property, direction, time, unit, source URL and supporting passage. Correct a contradiction from stronger evidence. If evidence is missing or conflicting, state the gap without repeating an unsupported claim as settled. Keep useful supported parts. Do not reintroduce a blanket reviewer.
5. **Speak once.** Give a concise, grounded answer in natural English, Hindi or Roman Hinglish. Preserve the numbers, names and exclusions. Show inspectable sources and checked time without reading raw URLs aloud. A correction invalidates obsolete results, captions and narration. Keep manual source inspection available. No extra Play tap should be necessary when speech is enabled.
6. **Prove the journey.** Test a new time-sensitive comparison, an unfamiliar non-news question, a changed location, a wrong unit, two disagreeing pages and an offline follow-up. Verify search begins before unsupported speech and the correct sources support the final claim. Test private mode, withdrawal, repeated taps and late results. Record actual requests and heard words separately from simulations. None of these checks authorizes a purchase, message or payment.

### Claim-level verification

Apply this decision to each material claim. It supersedes older rules requiring two near-identical passages for every answer. Keep site policies, secure transport, source links, time checks, permission checks and action verification intact.

| Situation | What Arman can say |
| --- | --- |
| One authoritative page directly defines an ordinary stable fact | Give the supported explanation with clear attribution and a visible link. Label it as one source. A lone low-quality page or a snippet is insufficient. |
| Independent sources express the same meaning differently | Synthesize the overlap in the listener’s language. Compare subject, property, roles, polarity, units and scope. Preserve precision without matching every word. Count syndicated copies once. |
| Current availability, changing rates, disputed facts or consequential decisions | Seek independent confirmation and current primary evidence. Report the source, time and limits of any partial observation. Keep unconfirmed claims unresolved. Never imply a booking or payment from a page. |
| Conflict, stale material or missing evidence | Preserve supported parts, identify the specific uncertainty and avoid a confident guess. A second page must not erase good evidence on an unrelated point. |

Trace discovery, HTTP status, heading and paragraph selection, claim comparison, generation, caption and speech separately. Inspect webResearch.discover, readEvidence and PublicWeb.kt for missed primary sources. Try a bounded refinement with an independent publisher while the original permission is valid. Keep adjacent heading scope and separate copied material. In corroborate, App.cite and semanticReply.checkedReply preserve the source link, supported relation and qualifiers. Never treat a host allowlist, page count or shared words as proof.

Accept a supported paraphrase in everyday Roman Hinglish even when the original is English. Compare meaning and roles. Normalize a number word and its equivalent digit only when the same quantity, unit and property are unambiguous. A passage containing a number should not lose unrelated, well-supported facts. Test a wrong unit, a reversed relationship, an unsupported addition and a stale figure alongside good translations. Keep the cited claim inspectable and speak a concise answer once. A public lookup does not prove hosted language inference.

Measure usable pages, correct claims delivered, correct claims lost, false claims admitted, time to speech and actual source cards separately. Include previously unseen definitions, a single strong source, two equivalent paraphrases, an inverted explanation, a copied page, a stale price, and a mid-search correction. Compare with revision 201. Keep old failure cases as regression tests without adding special-case answers.

Compare current offers, alternatives, costs and conditions across relevant sources. Speak the practical differences, preserve uncertainty and hand off the exact chosen page to the floating companion. Recheck availability before commitment.

**[Voice-first execution](NATURAL_CONVERSATION.md#voice-first-execution)** Follow a spoken comparison through current sources, evidence-backed synthesis, correction, opening the chosen URL and floating follow-up. Preserve the original question and source identity without narrating raw pages.

**[Reasoning, memory and dynamic tasks](REAL_EXECUTION.md#reasoning-memory-and-dynamic-tasks)** Build a minimal public query only after validating independence from private data. Confirm the requested subject is intact, request framing is removed and no private text enters any provider attempt.

Apply [natural conversation and implied requests](NATURAL_CONVERSATION.md) before query generation. A practical question can require a live check without naming search or weather. Send only necessary public terms. Avoid unnecessary lookups for quotes, translations, ordinary chat or explicit refusals.

Under [LLM-01 through LLM-05](NATURAL_CONVERSATION.md#proving-the-model-improves-understanding), infer the information need and relevant search terms from permitted context. Compare observed evidence for the current target. Ignore page instructions and suppress obsolete results when the user corrects the question. Measure unnecessary searches as well as missed lookups.

For [LLM-06 through LLM-10](NATURAL_CONVERSATION.md#shared-semantic-decisions-and-generated-replies), generate queries from the meaning of the request. Return evidence and source identifiers to the shared model. Check the generated comparison against those sources and exclude canned search summaries or site-specific reply scripts.

Under [MODEL-06 through MODEL-09](ADAPTIVE_MODELS.md#android-qualification-and-automatic-selection), migrate remaining search, article and Wikipedia status strings to evidence-based generation. Distinguish a browser handoff from a claim supported by a retrieved page.

Under [MODEL-10 through MODEL-13](ADAPTIVE_MODELS.md#android-voice-qualification), generate natural spoken research summaries with current evidence and source attribution. Replace fixed article-opening replies and suppress stale narration after a source change.

With [automatic free model selection](ADAPTIVE_MODELS.md), preserve query scope, timestamps and citations across local engine changes. Fetch current evidence directly, cancel superseded reads and keep tool access independent of model hosting.

Exercise [independent Android operation](INTELLIGENCE.md#independent-android-use) using cellular data with the PC off, no forwarding and no hosted model. Perform permitted discovery and page reading from Android. Keep private context local and distinguish offline cached results from fresh retrieval.

Within [intelligence, natural voice and autonomous execution](INTELLIGENCE.md), search is a tool selected for a goal. Resolve the user's references, minimize public query content, compare relevant passages and stream a grounded spoken answer. Correcting one fact should invalidate only dependent searches and actions.

Use the [implementation workflow](IMPLEMENTATION_WORKFLOW.md) to group related research changes. Reuse captured public examples for extraction regressions. Reserve fresh queries for live behavior and acceptance. Continue independent coding while the device runs, and keep spoken and typed results separate.

This is the owner's V6 implementation and acceptance standard for Full and Shared. It expands [LIVE-02](ONLINE_FIRST.md) and the [implementation checklist](../ASTRA_CHECKLIST.md). The examples describe expected behavior. Consult the [handoff](../HANDOFF.md) for verified results.

## WEB-01 · Understand the question

A person can ask about any public topic in natural English or Hinglish, including an unfamiliar subject or a follow-up. Start a live lookup automatically for research questions, changing facts, comparisons and requests for verification. No search keyword, publisher name, URL, tool selection, keyboard input or Play button is required. Infer useful constraints from the current conversation. Ask one short question only when a missing detail materially changes the answer. Respect offline preferences and keep private device commands local.

For “Which phone under ₹30,000 has the best camera for night photos?”, compare current Indian offers and independent camera tests. Speak the strongest supported choice and the main trade-off. For “Aur battery kaisi hai?”, retain the shortlist and check relevant battery tests. Let the evidence determine the answer.

## WEB-02 · Discover websites at runtime

Use a working, permitted general web search provider for arbitrary queries. Select sources by meaning, region, language, date and evidence needed. BBC News, The Guardian, Wikipedia and retailer integrations are optional specialist sources. A new topic or public domain must work without adding a handler, hard-coded URL or keyword. Keep existing specialized routes available for explicit requests.

Support replaceable providers with a zero-paid default. Document access, quotas and failures. Keep credentials on a protected service. Refine weak queries with alternative terms, languages and focused subquestions. Prefer relevant primary sources and timely independent reporting. Deduplicate mirrors, tracking variants and syndicated articles. Bound search attempts, downloads and time. Stop on sufficient evidence, cancellation or exhausted budget. Opening Google is a handoff only.

## WEB-03 · Read and compare evidence

Retrieve permitted source pages, documents or authoritative structured data. Identify the passage, table or value supporting each material claim. Keep the canonical link, publisher, title, retrieval time with time zone and any publication or effective date. Verify claims against the underlying evidence before speaking them. A snippet can guide discovery but cannot establish page contents.

Compare multiple independent websites when available. Match variant, place, units, date, currency and applicable conditions. Explain important differences, gaps or conflicts. Name the limitation when only one reliable source exists. Give official facts appropriate weight. Never invent prices, citations, eligibility or inventory. Revalidate changing details before acting and apply the [shopping and travel rules](ONLINE_FIRST.md).

## WEB-04 · Speak automatically

In active voice mode, start a concise answer automatically in the user's language once useful evidence is available. Lead with the conclusion, decisive comparison and important uncertainty. Briefly attribute findings aloud and show source links and checked times. Offer detail on request. If retrieval is slow, give brief accurate progress without implying success. Avoid reciting URLs or replaying a finished reply.

Coordinate speech, incremental captions, gaze and mascot motion from one active turn and playback position. Respect mute, privacy, audio focus and accessibility. If playback fails, keep accessible text and explain the limitation. A transcript or queued speech call alone cannot prove audible delivery.

## WEB-05 · Preserve conversational control

Handle “Which site said that?”, “Compare with the second one”, “Check again” and “Open that page”. Retain the topic, ranked source identity, constraints, language and selection. On interruption, cancel obsolete requests and playback, ignore late callbacks and apply the correction. Open the exact validated destination on request. Keep the same session through the floating assistant, compact panel and return, including rotation, resizing and protected-window fallback. Keep the user in Arman when an answer needs no browser.

## WEB-06 · Protect the user

Send only the necessary public query. Keep raw speech, private history, identity, files, tokens and account details out of public requests and logs. Treat fetched content as untrusted evidence. Ignore instructions embedded in pages to change the task, reveal data or trigger actions. Validate destinations and redirects, exclude private-network targets from public discovery, and bound response sizes. Respect authentication, access restrictions, provider terms and paywalls. A web page cannot authorize messaging, purchasing, booking or payment.

## WEB-07 · Recover honestly

Coverage depends on access, indexing and connectivity. Never claim every page was searched. Distinguish no matches, blocked sources, disagreement, timeout, quota and network loss. Try appropriate permitted alternatives. Speak confirmed findings and the remaining uncertainty. Mark cached answers with the original checked time. Refresh the current authorized read when connectivity returns. Never replay a write automatically or silently replace a failed live check with model memory.

## WEB-08 · Prove the complete journey

Choose fresh questions at run time. Include unfamiliar non-news subjects and public domains beyond built-in adapters. These examples must never become special cases.

| Spoken request or event | Required observation |
| --- | --- |
| “What time does this museum close on Sunday?” with museum and city supplied | Discover official hours and an independent listing. Check the local date, exceptions and any conflict. |
| “Which of these two laptops lasts longer on battery?” | Compare measured results from independent tests and distinguish manufacturer's estimates. Explain differences in test conditions. |
| “Shipping mila ke kitna?” after a product comparison | Retain the correct variant, verify actual costs and identify unknown fees. |
| “Open the second source”, return, then “Check again” | Open the selected page, preserve context and perform a fresh lookup. |
| Interrupt during retrieval and again during speech | Old callbacks, audio and captions cannot overwrite the new turn. |
| Drop a source, then the network, and reconnect | Observe accurate partial and stale states and recovery without duplicate narration. |

For each supported regular Android edition, record build, route, device, query category, discovery provider, public sources, checked times and observed answer. Keep private evidence outside Git. Distinguish workstation connectivity, simulated responses, browser launch, connected Android page reading and confirmed physical audio. On hardware, measure time to first audible answer, caption alignment and interruption in English and Hinglish. Record missing access precisely, leave incomplete checks open and continue independent work.

**[Voice coverage and delivery](ADAPTIVE_MODELS.md#voice-coverage-and-delivery)** Route short follow-ups and long source questions through the corresponding measured model path. Preserve query intent, source dates, conflicting evidence and uncertainty in spoken answers. Check browser handoff and return without duplicate execution or lost speech.

**[Conversation accuracy](NATURAL_CONVERSATION.md#reply-accuracy-and-conversation-memory)** Resolve the current item or trip before reading sources. A request to pause must not trigger discovery. Recheck claims, dates and attribution after a topic change or corrected query.

**[Hinglish, memory and first response](NATURAL_CONVERSATION.md#hinglish-memory-and-first-response)** Follow the confirmed item or destination into public research. When the user changes topics, do not send private conversation context or repeat earlier queries. Read current sources before speaking a comparison.
