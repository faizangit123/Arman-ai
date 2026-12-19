# Android model catalogue and decision record

## Qualification requirements

Apply [LLM-06 through LLM-10](NATURAL_CONVERSATION.md#shared-semantic-decisions-and-generated-replies) and [automatic local selection](ADAPTIVE_MODELS.md). A catalogue entry describes a candidate. It does not establish that a phone can run it or that it should answer a particular turn.

| Candidate | Intended evaluation | Evidence required before automatic use |
| --- | --- | --- |
| SmolLM2 360M | Bundled reference and limited recovery | Show which tasks still work and clearly identify limitations |
| Qwen3 1.7B | Constrained-device comparison | Measure multilingual dialogue, tool accuracy and sustained audio with limited headroom |
| Qwen3 4B Q4_K_M | Priority trial on capable phones | Demonstrate repeatable gains in meaning, correction handling and natural replies within actual device limits |
| Larger or alternative free models | Additional trials when supported | Review terms, runtime compatibility, device fit and gains against the strongest qualified candidate |

Record the exact publisher revision, license, digest, quantization, chat template, runtime, measured resource use and rollback target. Require download consent, integrity checks and separate task and language evidence. Recheck after runtime or artifact changes. Keep the last working engine until a candidate qualifies. A failed or unsafe trial must never trigger silent cloud fallback. Keep measurements from a PC separate from physical Android evidence.
