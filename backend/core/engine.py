"""Owner-controlled inference settings, local hardware and Ollama inventory."""
import asyncio
import json
import os
import platform
import shutil
import subprocess
import tempfile
from pathlib import Path
from typing import Literal
from urllib.parse import urlsplit

import httpx
import psutil
from pydantic import Field

from .config import DATA_ROOT, settings
from .schemas import Input


class EngineSettings(Input):
    mode: Literal["auto","local","cloud","hybrid","private"] = "auto"
    zero_paid: bool = True
    cloud_data_allowed: bool = False
    fallback: bool = True
    local_model: str = Field("",max_length=128)
    cloud_model: Literal["auto","gemini-4-hydrogen","gemini-3.8-flash","gemini-3.5-flash-lite"] = "auto"
    context: int = Field(4096,ge=1024,le=16384)
    keep_alive_minutes: int = Field(3,ge=0,le=30)
    low_resource: bool = False

    @property
    def cloud_allowed(self):
        return not self.zero_paid and self.mode not in {"local","private"}


def config_path():
    return DATA_ROOT/"local"/"ai-engine.json"


def policy():
    try:
        return EngineSettings.model_validate_json(config_path().read_text(encoding="utf-8"))
    except FileNotFoundError:
        return EngineSettings(mode="local" if settings.llm_provider=="ollama" else "auto")


def save_policy(value):
    path=config_path()
    path.parent.mkdir(parents=True,exist_ok=True)
    with tempfile.NamedTemporaryFile(dir=path.parent,delete=False,mode="w",encoding="utf-8") as stream:
        temp=Path(stream.name)
        try:
            stream.write(value.model_dump_json())
            stream.flush()
            os.fsync(stream.fileno())
        except BaseException:
            stream.close()
            temp.unlink(missing_ok=True)
            raise
    try: os.replace(temp,path)
    finally: temp.unlink(missing_ok=True)


def local_url():
    parsed=urlsplit(settings.ollama_url)
    if parsed.scheme not in {"http","https"} or parsed.hostname not in {"127.0.0.1","localhost","::1"} or parsed.username or parsed.password:
        raise ValueError("Configure a loopback Ollama address for local processing.")
    return settings.ollama_url


def hardware():
    mem=psutil.virtual_memory()
    gpu=[]
    binary=shutil.which("nvidia-smi")
    if binary:
        try:
            rows=subprocess.check_output([binary,"--query-gpu=name,memory.total,memory.free","--format=csv,noheader,nounits"],text=True,timeout=4,creationflags=getattr(subprocess,"CREATE_NO_WINDOW",0))
            for line in rows.splitlines():
                name,total,free=line.rsplit(",",2)
                gpu.append(dict(name=name.strip(),total_mib=int(total),free_mib=int(free)))
        except (OSError,ValueError,subprocess.SubprocessError): pass
    model_dir=Path(os.environ.get("OLLAMA_MODELS",str(Path.home()/".ollama"/"models")))
    while not model_dir.exists() and model_dir!=model_dir.parent:model_dir=model_dir.parent
    cpu=platform.processor() or platform.machine()
    if os.name=="nt":
        import winreg
        try:
            with winreg.OpenKey(winreg.HKEY_LOCAL_MACHINE,r"HARDWARE\DESCRIPTION\System\CentralProcessor\0") as key:
                cpu=winreg.QueryValueEx(key,"ProcessorNameString")[0].strip()
        except OSError: pass
    return dict(os=platform.platform(),cpu=cpu,architecture=platform.machine(),threads=psutil.cpu_count(),ram_bytes=mem.total,available_bytes=mem.available,
                disk_free=shutil.disk_usage(model_dir).free,gpu=gpu,cpu_percent=psutil.cpu_percent(),backend_rss=psutil.Process().memory_info().rss)


CATALOG={"qwen3:1.7b":1_400_000_000,"qwen3:4b":2_500_000_000}


async def inventory():
    async with httpx.AsyncClient(base_url=local_url(),trust_env=False,timeout=8) as client:
        tags=await client.get("/api/tags")
        tags.raise_for_status()
        async def inspect(item):
            name=item["name"]
            response=await client.post("/api/show",json={"model":name})
            response.raise_for_status()
            data=response.json()
            local=(not any(obj.get(key) for obj in (item,data) for key in ("remote_model","remote_host"))
                   and "cloud" not in name.lower() and data.get("details",{}).get("format")=="gguf" and bool(data.get("model_info")))
            return dict(name=name,size=item.get("size",0),local=local,capabilities=data.get("capabilities",[]),
                        quantization=data.get("details",{}).get("quantization_level",""))
        models=await asyncio.gather(*(inspect(i) for i in tags.json()["models"]))
        loaded=await client.get("/api/ps")
        loaded.raise_for_status()
        return models,[{"name":m.get("name"),"bytes":m.get("size"),"vram_bytes":m.get("size_vram")} for m in loaded.json()["models"]]
