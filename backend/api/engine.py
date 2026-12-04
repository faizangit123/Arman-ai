import asyncio
import json
import os
import shutil
import subprocess
import time
from pathlib import Path

import httpx
from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import Field

from backend.core import engine
from backend.core.auth import require_admin
from backend.core.schemas import Input

def desktop(request:Request):
    if not request.headers.get("X-Profile-Id") or (request.method!="GET" and request.headers.get("origin") not in engine.settings.origins):
        raise HTTPException(403,"Use AI Engine in the local desktop workspace.")


router=APIRouter(prefix="/engine",dependencies=[Depends(require_admin),Depends(desktop)])


def executable():
    installed=shutil.which("ollama")
    if installed:return installed
    windows=Path(os.environ.get("LOCALAPPDATA",""))/"Programs"/"Ollama"/"ollama.exe"
    return str(windows) if windows.is_file() else None


@router.get("")
async def status(request:Request):
    hardware=await asyncio.to_thread(engine.hardware)
    models,loaded=[],[]
    try:
        models,loaded=await engine.inventory()
        online=True
    except (httpx.HTTPError,ValueError,KeyError):
        online=False
    available=hardware["available_bytes"]+sum(m.get("bytes") or 0 for m in loaded)
    installed=[m for m in models if m["local"] and "tools" in m["capabilities"] and "completion" in m["capabilities"]]
    fits=sorted((m for m in installed if m["size"]*1.4<available),key=lambda m:m["size"])
    choices=[{"name":name,"bytes":size,"fits":size*1.6<available and size*1.2<hardware["disk_free"]} for name,size in engine.CATALOG.items()]
    route=request.app.state.agent.provider
    return dict(settings=engine.policy(),hardware=hardware,installed=bool(executable()),running=online,models=models,loaded=loaded,
                catalog=choices,recommended=fits[0]["name"] if fits else next((c["name"] for c in choices if c["fits"]),None),
                active=getattr(route,"last_route",None),cooldown_seconds=max(0,round(getattr(route,"cooldown_until",0)-time.monotonic())),
                download=getattr(request.app.state,"download_status",None))


@router.put("")
async def configure(body:engine.EngineSettings,request:Request):
    if body.mode=="cloud" and body.zero_paid:raise HTTPException(422,"Cloud-only requires turning off the local zero-charge lock.")
    if body.local_model:
        try: models,_=await engine.inventory()
        except (ValueError,httpx.HTTPError):raise HTTPException(409,"Start Ollama before selecting a model.")
        if not any(m["name"]==body.local_model and m["local"] and "tools" in m["capabilities"] for m in models):
            raise HTTPException(422,"Select an installed tool-capable local model.")
    engine.save_policy(body)
    return body


@router.post("/start")
async def start():
    binary=executable()
    if not binary:raise HTTPException(409,"Install Ollama for Windows and reopen AI Engine.")
    engine.local_url()
    env={**os.environ,"OLLAMA_HOST":engine.settings.ollama_url,"OLLAMA_NO_CLOUD":"1"}
    subprocess.Popen([binary,"serve"],env=env,stdin=subprocess.DEVNULL,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL,creationflags=getattr(subprocess,"CREATE_NO_WINDOW",0))
    return {"requested":True}


class Model(Input):
    name:str=Field(min_length=1,max_length=128)


@router.post("/pull")
async def pull(body:Model,request:Request):
    if body.name not in engine.CATALOG:raise HTTPException(422,"Select a catalog model.")
    hw=await asyncio.to_thread(engine.hardware)
    if engine.CATALOG[body.name]*1.2>hw["disk_free"]:raise HTTPException(409,"Insufficient free disk space.")
    state=request.app.state
    if getattr(state,"download_task",None) and not state.download_task.done():raise HTTPException(409,"Another download is running.")
    state.download_status={"name":body.name,"status":"Starting","completed":0,"total":0}
    async def transfer():
        try:
            async with httpx.AsyncClient(base_url=engine.local_url(),trust_env=False,timeout=120) as client:
                async with client.stream("POST","/api/pull",json={"model":body.name,"stream":True}) as res:
                    res.raise_for_status()
                    async for line in res.aiter_lines():
                        if not line:continue
                        item=json.loads(line)
                        if "error" in item:raise ValueError("Ollama rejected download")
                        state.download_status.update(status=item.get("status","Downloading"),completed=item.get("completed",0),total=item.get("total",0))
            if state.download_status["status"]!="success":raise ValueError("Incomplete download")
        except (httpx.HTTPError,ValueError):
            state.download_status.update(status="Download failed. Check the service and network, then retry.")
    state.download_task=asyncio.create_task(transfer())
    return {"started":True}


@router.post("/remove")
async def remove(body:Model,request:Request):
    agent=request.app.state.agent
    async with agent.lock:
        if agent.tasks or (getattr(request.app.state,"download_task",None) and not request.app.state.download_task.done()):
            raise HTTPException(409,"Wait for the active task or download to finish.")
        if engine.policy().local_model==body.name:raise HTTPException(409,"Select another model before removing the current preference.")
        try:
            models,loaded=await engine.inventory()
            if any(m["name"]==body.name for m in loaded):raise HTTPException(409,"This model is loaded. Wait for its keep-alive period to expire.")
            if not any(m["local"] and m["name"]==body.name for m in models):raise HTTPException(404,"Local model unavailable.")
            async with httpx.AsyncClient(base_url=engine.local_url(),trust_env=False) as client:
                res=await client.request("DELETE","/api/delete",json={"model":body.name})
                res.raise_for_status()
            remaining,_=await engine.inventory()
            if any(m["name"]==body.name for m in remaining):raise HTTPException(409,"Removal was not verified.")
        except httpx.HTTPError:raise HTTPException(503,"Ollama could not complete this operation.")
    return {"removed":True}
