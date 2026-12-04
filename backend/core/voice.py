import asyncio
from time import monotonic
from pathlib import Path
from tempfile import NamedTemporaryFile
from fastapi import HTTPException, UploadFile
from .config import settings


class Voice:
    def __init__(self):
        self.lock = asyncio.Lock()
        self.model = None

    def transcribe(self, path):
        from faster_whisper import WhisperModel

        if self.model is None:
            self.model = WhisperModel(
                settings.whisper_model, device="cpu", compute_type="int8"
            )
        segments, _ = self.model.transcribe(path, beam_size=1, vad_filter=True)
        return " ".join(s.text.strip() for s in segments).strip()

    async def handle(self, upload: UploadFile):
        if self.lock.locked():
            raise HTTPException(429, "Voice is busy. Try again shortly.")
        async with self.lock:
            path = None
            try:
                with NamedTemporaryFile(delete=False, suffix=".audio") as temp:
                    path = temp.name
                    size = 0
                    while chunk := await upload.read(65536):
                        size += len(chunk)
                        if size > 12 * 1024 * 1024:
                            raise HTTPException(413, "Recording exceeds 12 MB.")
                        temp.write(chunk)
                if not size:
                    raise HTTPException(422, "The recording is empty.")
                start=monotonic()
                text=await asyncio.to_thread(self.transcribe,path)
                return {"text":text,"transcription_ms":round((monotonic()-start)*1000)}
            except HTTPException:
                raise
            except Exception as exc:
                raise HTTPException(
                    503,
                    "Local transcription could not start. The first recording needs internet access to download the speech model. After setup, recordings can be transcribed offline.",
                ) from exc
            finally:
                if path:
                    Path(path).unlink(missing_ok=True)
                await upload.close()
