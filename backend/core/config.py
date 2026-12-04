from pathlib import Path
import os
from typing import Literal
from pydantic import field_validator
from .key import read_key

from pydantic_settings import BaseSettings, SettingsConfigDict

ROOT = Path(__file__).resolve().parents[1]
DATA_ROOT = Path(os.environ.get("ARMAN_DATA_DIR") or ROOT)


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=DATA_ROOT / ".env", extra="ignore")
    llm_provider: Literal["gemini", "ollama"] = "gemini"
    gemini_api_key: str = ""
    google_client_id: str = ""
    google_client_secret: str = ""
    outlook_client_id: str = ""
    outlook_client_secret: str = ""
    arman_vault_key: str = ""
    desktop_folder: str = ""
    twilio_account_sid: str = ""
    twilio_auth_token: str = ""
    twilio_sms_from: str = ""
    twilio_voice_from: str = ""
    twilio_whatsapp_from: str = ""
    twilio_whatsapp_call_from: str = ""
    twilio_profile_id: int = 1
    twilio_automatic: bool = False
    brave_search_api_key: str = ""
    gemini_model: str = "gemini-4-hydrogen"
    gemini_fallback_model: str = "gemini-3.8-flash"
    ollama_url: str = "http://127.0.0.1:11434"
    ollama_model: str = "qwen3:8b"
    whisper_model: Literal["base", "small"] = "base"
    database_url: str = f"sqlite+aiosqlite:///{DATA_ROOT / 'arman.db'}"
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"

    @field_validator("gemini_api_key")
    @classmethod
    def load_owner_key(cls, value):
        return read_key(value)

    @classmethod
    def settings_customise_sources(cls, settings_cls, init_settings, env_settings,
                                   dotenv_settings, file_secret_settings):
        def local_provider():
            values = dotenv_settings()
            # Desktop provider settings explicitly set in backend/.env take precedence.
            return {name: values[name] for name in ("gemini_api_key", "llm_provider") if values.get(name)}
        return init_settings, local_provider, env_settings, dotenv_settings, file_secret_settings

    @property
    def origins(self):
        return [item.strip() for item in self.cors_origins.split(",")]


settings = Settings()


def managed_folder():
    if settings.desktop_folder:
        root = Path(settings.desktop_folder).resolve(strict=True)
        if not root.is_dir():
            raise ValueError("Choose a folder for local documents.")
        return root
    # Electron supplies the Windows user's real Documents location, including
    # redirected folders. Plain source runs use the application's own data area.
    root = Path(os.environ.get("ARMAN_DEFAULT_FILES") or (DATA_ROOT / "local" / "files"))
    root.mkdir(parents=True, exist_ok=True)
    return root.resolve(strict=True)
