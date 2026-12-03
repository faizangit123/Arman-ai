"""Protect OAuth refresh tokens at rest; keep the wrapping key outside the project."""
import os
from pathlib import Path
from cryptography.fernet import Fernet
from backend.core.config import settings

PREFIX="fernet:v1:"


def cipher():
    if settings.arman_vault_key:
        return Fernet(settings.arman_vault_key.encode("ascii"))
    root=Path(os.getenv("LOCALAPPDATA") or os.getenv("XDG_DATA_HOME") or Path.home()/".local"/"share")/"ArmanAI"
    root.mkdir(mode=0o700,parents=True,exist_ok=True)
    path=root/"oauth.key"
    if not path.exists():
        key=Fernet.generate_key()
        # Publish a complete key file atomically; competing workers adopt the same winner.
        from tempfile import NamedTemporaryFile
        with NamedTemporaryFile(dir=root,delete=False) as f:
            try:
                f.write(key)
                f.flush()
                os.fsync(f.fileno())
            finally:
                tmp=Path(f.name)
        try:
            os.link(tmp,path)
        except FileExistsError:
            pass
        finally:
            tmp.unlink(missing_ok=True)
    return Fernet(path.read_bytes())


def seal(token):
    return PREFIX+cipher().encrypt(token.encode()).decode()


def unseal(value):
    if not value.startswith(PREFIX): raise ValueError("Account token needs migration.")
    return cipher().decrypt(value[len(PREFIX):].encode()).decode()
