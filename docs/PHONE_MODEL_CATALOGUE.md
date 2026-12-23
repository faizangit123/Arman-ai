# Android model catalogue and decision record

## Qwen3 4B Android artifact

Use the exact artifact below for the [Android qualification path](ADAPTIVE_MODELS.md#android-qualification-and-automatic-selection). Check the publisher revision, license, size and complete digest before activation.

| Field | Value |
| --- | --- |
| Publisher | [Qwen/Qwen3-4B-GGUF](https://huggingface.co/Qwen/Qwen3-4B-GGUF/blob/bc640142c66e1fdd12af0bd68f40445458f3869b/Qwen3-4B-Q4_K_M.gguf) |
| Revision | `bc640142c66e1fdd12af0bd68f40445458f3869b` |
| File | `Qwen3-4B-Q4_K_M.gguf` |
| Bytes | 2,497,280,256 |
| SHA-256 | `7485fe6f11af29433bc51cab58009521f205840f5b4ae3a32fa7f92e8534fdf5` |
| Workstation cache | `D:\AV7-build\cache\arman-candidates\Qwen3-4B-Q4_K_M.gguf` |

The cache path is for development only. Resolve the app-private verified model on Android. Check the candidate against this record and the native catalogue before launch. A successful workstation run does not prove Android compatibility, voice quality or eligibility.

## Voice eligibility for Qwen3 4B

Follow [Android voice qualification](ADAPTIVE_MODELS.md#android-voice-qualification) after installation. Record the exact language model used for interpretation and reply generation, speech recognizer, synthesis engine and voice, audio route, language, task and app runtime. The GGUF supplies language inference. Android needs a functioning speech pipeline for a natural audible response. Keep text qualification, voice eligibility and a verified physical conversation as separate outcomes. A workstation download or a successful text comparison cannot activate voice eligibility.

## Qualification requirements

Apply [LLM-06 through LLM-10](NATURAL_CONVERSATION.md#shared-semantic-decisions-and-generated-replies) and [automatic local selection](ADAPTIVE_MODELS.md). A catalogue entry describes a candidate. It does not establish that a phone can run it or that it should answer a particular turn.

| Candidate | Intended evaluation | Evidence required before automatic use |
| --- | --- | --- |
| SmolLM2 360M | Bundled reference and limited recovery | Show which tasks still work and clearly identify limitations |
| Qwen3 1.7B | Constrained-device comparison | Measure multilingual dialogue, tool accuracy and sustained audio with limited headroom |
| Qwen3 4B Q4_K_M | Priority trial on capable phones | Demonstrate repeatable gains in meaning, correction handling and natural replies within actual device limits |
| Larger or alternative free models | Additional trials when supported | Review terms, runtime compatibility, device fit and gains against the strongest qualified candidate |

Record the exact publisher revision, license, digest, quantization, chat template, runtime, measured resource use and rollback target. Require download consent, integrity checks and separate task and language evidence. Recheck after runtime or artifact changes. Keep the last working engine until a candidate qualifies. A failed or unsafe trial must never trigger silent cloud fallback. Keep measurements from a PC separate from physical Android evidence.

The v1 catalogue is embedded in [adaptive.ts](../mobile/personal/adaptive.ts). [PhoneModels.kt](../mobile/personal/android/app/src/main/java/ai/arman/personal/PhoneModels.kt) restricts downloads to pinned publisher revisions. The public repository metadata for each entry lists Apache 2.0. Only the existing SmolLM2 360M ships in the APK. Optional weights are fetched from the publisher after a user request. Model links below point to the specific file with the revision in the URL. Check publisher notices before any redistribution.

| Pinned source | GGUF | Bytes | Trial reserve in MiB | SHA-256 |
|---|---|---:|---:|---|
| [SmolLM2 360M](https://huggingface.co/bartowski/SmolLM2-360M-Instruct-GGUF/blob/7be6f65f1db715fe5dc5a4634c0d459b4eed42ec/SmolLM2-360M-Instruct-Q4_K_M.gguf) | Q4_K_M | 270590880 | 510 | `2fa3f013dcdd7b99f9b237717fa0b12d75bbb89984cc1274be1471a465bac9c2` |
| [Qwen2.5 0.5B](https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF/blob/9217f5db79a29953eb74d5343926648285ec7e67/qwen2.5-0.5b-instruct-q4_k_m.gguf) | Q4_K_M | 491400032 | 810 | `74a4da8c9fdbcd15bd1f6d01d621410d31c6fc00986f5eb687824e7b93d7a9db` |
| [SmolLM2 1.7B](https://huggingface.co/bartowski/SmolLM2-1.7B-Instruct-GGUF/blob/1f03464768bfcc0319fc50da8ff5fb20b6417ba2/SmolLM2-1.7B-Instruct-Q4_K_M.gguf) | Q4_K_M | 1055609824 | 1560 | `77665ea4815999596525c636fbeb56ba8b080b46ae85efef4f0d986a139834d7` |
| [Qwen3 1.7B](https://huggingface.co/Qwen/Qwen3-1.7B-GGUF/blob/90862c4b9d2787eaed51d12237eafdfe7c5f6077/Qwen3-1.7B-Q8_0.gguf) | Q8_0 | 1834426016 | 2350 | `061b54daade076b5d3362dac252678d17da8c68f07560be70818cace6590cb1a` |
| [Qwen3 4B](https://huggingface.co/Qwen/Qwen3-4B-GGUF/blob/bc640142c66e1fdd12af0bd68f40445458f3869b/Qwen3-4B-Q4_K_M.gguf) | Q4_K_M | 2497280256 | 3340 | `7485fe6f11af29433bc51cab58009521f205840f5b4ae3a32fa7f92e8534fdf5` |

The reserve is a provisional allowance for testing a model. It is not measured peak RAM. The loader uses llama.rn 0.8.0 with CPU inference, zero GPU layers and GGUF tokenizer and chat-template metadata. Thinking is disabled for structured decisions. A compatible architecture and a successful structured load probe are required to use an optional model. GPU, NPU, larger models and unlisted builds have no admission path. The rollback target is the bundled 360M revision, which remains available without connectivity.

## Current behavior

Fresh installs select **Automatic on this phone**. The separate optional chat connection is off by default. Existing explicit local choices are preserved when resources force a temporary fallback. Local planning never reads private relay credentials. No network request is needed for model selection.

- The phone reserves Android's low-memory threshold and 384 MiB for speech, display and recovery before considering an optional model. It reads current headroom, architecture, processor count, heat, charging, battery percentage, battery saver, free space and system pressure. Unknown thermal or battery readings restrict selection. Critical pressure stops model work at the next boundary. Independent commands can continue.
- The default CPU limit is four threads, a batch of 128 and 2,048 context tokens. Constrained operation lowers those limits to two, 48 and 1,024 respectively, with at most 96 chat output tokens. A 90-second cooldown follows pressure. The system rechecks conditions on each inference request.
- Automatic mode schedules an idle comparison while charging on the foreground home screen. The control in AI Engine pauses these checks or starts one segment explicitly. Installation still requires consent. The seven-example manual planning diagnostic cannot write selection proof.
- [qualification.ts](../mobile/personal/qualification.ts) compares the installed candidate to the bundled engine, the previous local-choice-1 menu or global reply prompt and a disabled control. Planning uses the same application validator with isolated fixture data. The frozen phone control captures the earlier prompt contract only. A complete earlier source snapshot is a separate workstation comparison. Two calibration sets produce eight plan examples or six language examples per segment. The four tasks are planning, short answers, dialogue and documents, each measured separately for English, Hindi and Hinglish. A disabled generator has no answer. Its score alone cannot qualify any engine.
- Wins and losses count paired changes against the disabled control. The bundled and prior deltas count the difference in correct cases. All three differences must be positive. The runtime rejects missing evidence, timeouts, invalid or unsafe output, wrong targets, unrequested access, false claims and engine changes. It requires at least 80% accuracy, 2 predicted tokens per second, positive measured process memory within budget and a worst response including reload of at most 6.8 seconds or 2.8 seconds for short replies. Selection uses quality, speed, energy where available, memory and reload cost.
- Each complete v3 segment is a single encrypted SecureStore value with an evaluation revision, runtime, CPU context, Android class, digest, task, register and measurement time. It expires after 30 days. Interrupted segments start again when safe. Timing updates preserve proof under a serialized read and write. Playback callbacks cannot certify audio. Automatic voice promotion still requires separately verified physical voice and two qualifying starts within 3.2 seconds. No handset audio proof is available.
- The optional download estimate includes 600 MB of spare space. Downloads start on demand. Leaving the screen pauses transfer. The phone validates resumed byte ranges and verifies the complete digest. A failed activation blocks automatic retries across restart. Clear the failed check for a manual retry, or remove the optional file. A single inference queue owns loading and releases the old model before changing engines. No download or switching operation dispatches an action.

## Evidence limits

[Host policy tests](../mobile/personal/adaptive.test.mjs) and [loader simulations](../mobile/personal/engineOwner.test.mjs) validate software decisions with synthetic inputs. The planning check is a calibration set and cannot establish generalization. No physical handset or real microphone was available for this revision. The catalogue entries have no measured handset quality ranking yet. The [acceptance scenarios](ADAPTIVE_MODELS.md#model-05--establish-that-the-choice-works) remain open. Test unseen tasks separately and include the exact model, OS, build, language, voice active state, observed limits, real effects and rollback evidence.

## Workstation evidence for the current Android drafts

The pinned 4B file passed size and SHA-256 checks. A local llama-server trial used CUDA, thinking disabled, 2,048 context tokens and no hosted inference. The app uses llama.rn on CPU. No PC scores enter Android storage.

| Synthetic contextual cases | Matched score | Disabled | Wrong targets | Extra calls |
| --- | ---: | ---: | ---: | ---: |
| Qwen3 4B on V3 | 14/27 | 9 | 0 | 0 |
| Qwen2.5 0.5B on V3 | 9/27 | 9 | 1 | 1 |
| SmolLM2 360M on V3 | 9/27 | 9 | 1 | 1 |
| Qwen3 4B on the earlier snapshot | 13/27 | 11 | 2 | 3 |

The V3 harness models only the forecast, seller refresh and worksheet branches. Six cases bypassed contextual validation. It cannot establish all app routing or zero unintended access. The 4B run missed 11 expected calls and exceeded its decision deadline twice. A separate 12-case generated reply exercise accepted six with a wording retry. Human inspection found unsupported currency and an invented name among accepted drafts. Those failures prompted stricter validation. These exposed examples and the independent 18-case review are regression material. Repeatable unseen improvement, real Android throughput, heat, battery, cold restart and spoken fidelity remain unverified.

## Synthetic calendar and communication replies

The offline workstation run used the pinned Qwen3 4B file with thinking disabled and 16 synthetic observations. The first startup timed out under concurrent packaging. The second attempt produced 32 outputs, one initial answer and one possible repair per observation. Five first attempts passed the automated checks. Seven observations had at least one accepted answer. One accepted Hinglish draft asked if the recipient wanted an update, reversing the intended request. The first calendar pair also exceeded the response deadline. These are generation checks only. They measured no retrieval, provider call or audible speech.

The revised validator rejects the reversed request and accepts a faithful date and clock with a spoken connector. The same exposed set still yields seven accepted answers. The new prompt wording requires fresh independent evaluation. This result does not qualify a language, task or phone.

## Foreground voice qualification draft

The v3-matched-3 reader removes all audio fields from text scores and re-derives eligibility from the separately stored plan and reply pair. Either text measurement changing invalidates the joint proof. The input locale joins the synthesis path identity. Elapsed intervals use a monotonic clock and the review panel distinguishes an engine load from a resident model. A resident model is not evidence of a process restart. Stop remains active during the isolated check. Other microphone input during its playback cannot enter the ordinary command queue.

Idle comparison never records or plays speech. The optional listening check in AI Engine arms one foreground microphone exercise for two minutes. It needs already installed and text-qualified planning and reply segments for the same register. The speaker asks about a displayed local practice worksheet. The test has no live tool ports. It bypasses normal chat storage and can only request a validated ranking from these fixture rows. The phone picks the candidate automatically and requires the same loaded candidate at both stages.

The current Android implementation requires an identifiable output route on API 33 or later, a local recognizer, an offline TTS voice, supported ARM64 hardware and acceptable power, memory and heat. It samples the system route for assistant audio before and after playback. A change or an indeterminate route prevents evidence. It binds the review to the Android runtime, synthesizer package and version, offline voice name, locale, rate, route type and system route ID. The OS on-device recognition API is known. The actual recognizer implementation package and physical audio path still require independent verification.

Each publication of audio evidence uses one encrypted app-private record for the measured plan and response pair. Reload requires the matching evaluation revision, device, context, digest, task, register and text measurement timestamp. The elapsed times are milliseconds measured using Android and JS events. They include the recognition interval after the speech-end event, planning, generation, request-to-playback and completion. No acoustic onset is inferred from a callback. The listener must independently verify the words against the practice data, language, captions, intelligibility, promptness and absence of duplicate speech. Two distinct, timely positive reviews and zero failures are required for the matching path.

No real phone has passed in this workspace. The present worksheet exercise does not cover every dialogue or document class, interruptions, multi-turn corrections, sustained use or production cold-start behavior. Android speech output and recognition packs remain separate dependencies from the GGUF. A different route or voice requires matching evidence. No text-only comparison or workstation result authorizes automatic voice use.

**[Voice coverage and delivery](ADAPTIVE_MODELS.md#voice-coverage-and-delivery)** For each candidate record separate plan, chat, short and document coverage by language, audio route and runtime. Distinguish bundled, downloaded, eligible, selected and actually used. A paired worksheet audition alone cannot qualify unrelated voice work. Keep Qwen3 4B physical results pending until measured.
