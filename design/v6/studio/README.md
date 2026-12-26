# V6 character production files

**[Product vision](../../../GOAL.md#product-vision)** · [Architecture](../../../docs/INTELLIGENCE.md#shared-intelligence-architecture) · [automatic provider and model selection](../../../docs/INTELLIGENCE.md#automatic-provider-and-model-selection)

Review the approved rig during live Llama inference, automatic retrieval and a corrected Hinglish answer. Check first words, interruption and floating return. Separate simulated event timing from listener observations and actual effects. Check natural pauses in a real Hinglish conversation and reset the speaking pose immediately when the listener interrupts.

Test the ribbon, idle movement, touch gaze, expressive speaking and floating transition with real generated audio. Keep animation reusable across unfamiliar phrases and task domains.

**[Voice-first execution](../../../docs/NATURAL_CONVERSATION.md#voice-first-execution)** Use approved studio references to inspect live states. Separate mock content from production outcomes and keep example dialogue out of prompts and reply logic.

**[Reasoning, memory and dynamic tasks](../../../docs/REAL_EXECUTION.md#reasoning-memory-and-dynamic-tasks)** Exercise an interrupted multilingual sequence with out-of-order results. Compare studio cues with actual runtime playback before recording acceptance.

For [natural conversation and implied requests](../../../docs/NATURAL_CONVERSATION.md), connect the approved character to listening, clarification, waiting and actual speech events. Keep the rig unchanged.

Review [LLM-01 through LLM-05](../../../docs/NATURAL_CONVERSATION.md#proving-the-model-improves-understanding) against real turn transitions in the app. Include a model clarification, a safe fallback and a corrected result while preserving the approved art and interaction states.

Under [LLM-06 through LLM-10](../../../docs/NATURAL_CONVERSATION.md#shared-semantic-decisions-and-generated-replies), isolate authored demonstration dialogue from the Android assistant. Check model-driven states with variable duration, silence, interruption and recovery.

Check [MODEL-06 through MODEL-09](../../../docs/ADAPTIVE_MODELS.md#android-qualification-and-automatic-selection) using production events for loading, speaking, interrupted speech and recovery. Keep all studio examples separate from runtime conversation.

Use [MODEL-10 through MODEL-13](../../../docs/ADAPTIVE_MODELS.md#android-voice-qualification) to review production speech events. Demo recordings and sample transcripts may illustrate timing but cannot establish Android voice readiness.

Account for the approved mascot's memory and rendering cost in [automatic free model selection](../../../docs/ADAPTIVE_MODELS.md). Keep the production character usable on devices with little free memory.

For [independent Android operation](../../../docs/INTELLIGENCE.md#independent-android-use), package the approved character assets for local playback and preserve the reduced-motion option when the device is offline.

Under [intelligence, natural voice and autonomous execution](../../../docs/INTELLIGENCE.md), use the approved character assets for listening, acting and speaking. Keep production artwork unchanged and bind playback to runtime events.

Reuse the approved character for [open-web voice research](../../../docs/WEB_RESEARCH.md). Tie motion to the active voice turn through searching, speaking and interruption.

The Design folder preserves the original rig scripts, measurements, approved layers where used by the rig, artwork, editable Blender scene, three GLB levels of detail, motion tracks and earlier design notes. Viewer contains the current Android shader pair. The historical design notes describe the original review environment. Use the [V6 index](../README.md) and [Atlas asset inventory](../Arman%20V6%20Atlas/Asset%20inventory.csv) for the full production reference.

The Android renderer consumes the checked-in stage.bin under mobile/personal/android/app/src/main/assets/arman6. To regenerate in a new empty directory, run the following from this folder using Python 3. Compare output before replacing the runtime assets. Source production scripts may require additional tools, intermediate renders or Blender. Never run them over the approved originals.

~~~sh
python -c "from pathlib import Path; from pack_stage import pack; pack(Path.cwd(), Path('scratch'))"
~~~

The colors and textures in the gallery are reference material. Production builds should bundle only the resources they need.

**[Voice coverage and delivery](../../../docs/ADAPTIVE_MODELS.md#voice-coverage-and-delivery)** Review responsive surfaces with generated content and long localized captions. Preserve the approved mascot, motion and accessible alternatives while the underlying task changes.

**[Conversation accuracy](../../../docs/NATURAL_CONVERSATION.md#reply-accuracy-and-conversation-memory)** Preview true multilingual lengths and corrections across the approved boards. Keep visual mockups separate from proof of on-device comprehension and speech.

**[Hinglish, memory and first response](../../../docs/NATURAL_CONVERSATION.md#hinglish-memory-and-first-response)** Review component behavior with realistic Hindi and Hinglish lengths, interruption and a new task arriving during startup. Keep demonstrations separate from device timings.
