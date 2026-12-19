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
