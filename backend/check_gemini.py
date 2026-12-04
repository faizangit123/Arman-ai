"""Make one small Gemini request using the same settings as the desktop app."""
import argparse
import asyncio

from google.genai import errors

from .core.config import settings
from .core.llm import Gemini


async def check(verify_fallback=False):
    if settings.llm_provider != "gemini":
        raise SystemExit("The active provider is Ollama. Run the Gemini setup to switch.")
    provider = Gemini(allow_local=False)
    history = {"text": "Reply with OK."}
    if verify_fallback:
        history["model"] = "arman-verification-missing-model"
    try:
        turn = await asyncio.wait_for(provider.step(history, [], []), timeout=100 if verify_fallback else 35)
        if not turn.text:
            raise SystemExit("Gemini returned no text. Check model access in AI Studio.")
        if verify_fallback and history["model"] != settings.gemini_fallback_model:
            raise SystemExit("A reply arrived without the configured fallback.")
        print("Gemini replied using", history.get("model", settings.gemini_model))
    except errors.APIError as exc:
        hint = {
            400: "Check the key and selected model in AI Studio.",
            401: "Copy the API key again and rerun setup.",
            403: "Check key restrictions and project permissions in AI Studio.",
            404: "Check which models this project can access.",
            429: "Check the project's quota and rate limits.",
        }.get(exc.code, "Retry or check Gemini service availability.")
        raise SystemExit(f"Gemini returned HTTP {exc.code}. {hint}") from None
    except UnicodeEncodeError:
        raise SystemExit("A request setting could not be encoded. Check local key and proxy settings.") from None
    except ValueError as exc:
        raise SystemExit(str(exc)) from None
    except Exception as exc:
        raise SystemExit(f"Connection check failed ({type(exc).__name__}). Check network and proxy settings.") from None
    finally:
        await provider.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--verify-fallback", action="store_true",
                        help="Request an unavailable primary model and verify a live fallback reply.")
    asyncio.run(check(parser.parse_args().verify_fallback))
