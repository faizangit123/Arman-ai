"""Device-only loopback listener for the Android USB companion."""
import asyncio
import base64
import httpx
import hashlib
import secrets
import socket
import time
from contextlib import contextmanager
from typing import Literal

import uvicorn
from fastapi import APIRouter,Depends,FastAPI,Header,HTTPException,Request
from pydantic import Field
from sqlalchemy import select,delete
from backend.core.auth import get_current_user
from backend.core.database import PhoneDevice,DeviceJob,Note,SystemState
from backend.core.preferences import preferences
from backend.core.schemas import Input

router=APIRouter(prefix="/devices")


class Pair(Input):
    code:str=Field(min_length=10,max_length=32)
    label:str=Field(min_length=1,max_length=80)


class Heartbeat(Input):
    battery:int=Field(ge=-1,le=100)


class Shared(Input):
    text:str=Field(min_length=1,max_length=4000)

class DesktopStatus(Input):
    action: Literal["time", "battery", "resources"]


def digest(s):return hashlib.sha256(s.encode()).hexdigest()


class MobileTurn(Input):
    role: Literal["user", "assistant"]
    content: str = Field(max_length=700)


class MobileChat(Shared):
    history: list[MobileTurn] = Field(default_factory=list, max_length=6)


def device_app(agent,codes,certificate=None):
    app=FastAPI(docs_url=None,redoc_url=None,openapi_url=None)
    from pathlib import Path
    from fastapi.responses import FileResponse
    assets=Path(__file__).resolve().parents[1]/"mobile_web"
    policy={"Content-Security-Policy":"default-src 'self'; connect-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'","Cache-Control":"no-store","Referrer-Policy":"no-referrer"}
    @app.get("/")
    async def home():return FileResponse(assets/"index.html",headers=policy)
    @app.get("/companion.js")
    async def script():return FileResponse(assets/"companion.js",media_type="text/javascript",headers=policy)
    @app.get("/companion.css")
    async def style():return FileResponse(assets/"companion.css",media_type="text/css",headers=policy)

    async def identity(authorization:str=Header("")):
        if not authorization.startswith("Bearer "):raise HTTPException(401,"Pair this device.")
        async with agent.sessions() as db:
            device=await db.scalar(select(PhoneDevice).where(PhoneDevice.token_hash==digest(authorization[7:])))
            if not device:raise HTTPException(401,"Pair this device.")
            return device

    @app.post("/pair")
    async def pair(body:Pair):
        entry=codes.pop(digest(body.code),None)
        if not entry or entry[1]<time.monotonic():raise HTTPException(403,"Invalid or expired pairing code.")
        token=secrets.token_urlsafe(32)
        async with agent.sessions.begin() as db:
            db.add(PhoneDevice(user_id=entry[0],label=body.label,token_hash=digest(token)))
        agent.events.publish(entry[0],{"type":"refresh"})
        return {"token":token, **({"certificate":base64.b64encode(certificate).decode("ascii")} if certificate else {})}

    @app.post("/inference")
    async def inference(body:MobileChat,request:Request,device=Depends(identity)):
        from backend.core.engine import policy
        from backend.core.llm import Ollama
        if request.url.scheme != "https":
            raise HTTPException(403,"Use the encrypted desktop connection.")
        async with agent.sessions() as db:
            await agent.check_pause(db)
        config=policy()
        if config.mode=="cloud":
            raise HTTPException(409,"Enable local inference on the desktop.")
        local=Ollama()
        try:
            name=await local.installed_model(False, config.local_model)
            if not name:raise HTTPException(503,"Start Ollama with an installed chat model.")
            messages=[{"role":"system","content":"You are Arman. Answer briefly. This chat can explain or draft; only report actions verified by a tool."},
                      *(t.model_dump() for t in body.history),{"role":"user","content":body.text}]
            response=await local.step({"text":body.text,"messages":messages,"local_model":name,"keep_alive":config.keep_alive_minutes,
                       "context_limit":min(config.context,2048) if config.low_resource else config.context},[],[])
            if not response.text.strip():raise ValueError("Empty reply")
            return {"text":response.text,"model":name}
        except (httpx.HTTPError,ValueError,TimeoutError):
            raise HTTPException(503,"Desktop inference could not finish. Check Ollama and retry.") from None
        finally:
            await local.close()

    @app.post("/poll")
    async def poll(body:Heartbeat,device=Depends(identity)):
        async with agent.lock,agent.sessions.begin() as db:
            await agent.check_pause(db)
            row=await db.get(PhoneDevice,device.id)
            if not row:raise HTTPException(401,"Device revoked.")
            row.battery,row.seen=body.battery,int(time.time())
            if (await preferences(db,row.user_id)).autonomy==1:return {"job":None}
            job=await db.scalar(select(DeviceJob).where(DeviceJob.device_id==row.id,DeviceJob.status=="queued",
                DeviceJob.expires>=row.seen).order_by(DeviceJob.id).limit(1))
            if not job:return {"job":None}
            job.status="handed_off"
            return {"job":dict(kind=job.kind,destination=job.destination,body=job.body)}

    @app.post("/desktop-status")
    async def desktop_status(body: DesktopStatus, device=Depends(identity)):
        from backend.core.agent import LOCAL
        from backend.core.database import Conversation, UserProfile
        from backend.core.schemas import Command
        async with agent.sessions() as db:
            user = await db.get(UserProfile, device.user_id)
            if not user:
                raise HTTPException(401, "Device profile unavailable.")
        question = next(text for text, action in LOCAL.items() if action == body.action)
        run_id = await agent.submit(user, Command(text=question))
        for _ in range(40):
            async with agent.sessions() as db:
                run = await db.get(Conversation, run_id)
                if run and run.user_id == device.user_id:
                    if run.state in {"COMPLETED", "ERROR", "AWAITING_APPROVAL"}:
                        return {"state": run.state, "message": run.response, "run_id": run_id}
            await asyncio.sleep(0.1)
        return {"state": "PENDING", "message": "Check the task on your desktop.", "run_id": run_id}

    @app.post("/share")
    async def share(body:Shared,device=Depends(identity)):
        async with agent.lock,agent.sessions.begin() as db:
            await agent.check_pause(db)
            if not await db.get(PhoneDevice,device.id):raise HTTPException(401,"Device revoked.")
            db.add(Note(user_id=device.user_id,title="Shared from "+device.label,folder="Phone",body=body.text))
        agent.events.publish(device.user_id,{"type":"refresh"})
        return {"saved":True}
    return app


class Bridge:
    def __init__(self,agent):
        self.agent=agent
        self.codes={}
        self.task=None
        self.server=None

    def start(self):
        if self.task and not self.task.done():return
        from backend.core.bridge_tls import identity
        sock, secure=socket.socket(), socket.socket()
        try:
            filename, certificate=identity()
            sock.bind(("127.0.0.1",8765))
            sock.listen()
            secure.bind(("127.0.0.1",8766))
            secure.listen()
        except OSError as exc:
            sock.close()
            secure.close()
            raise HTTPException(409,"Check the desktop identity and USB ports 8765 and 8766.") from exc
        class Server(uvicorn.Server):
            @contextmanager
            def capture_signals(self):yield
        app=device_app(self.agent,self.codes,certificate)
        self.server=Server(uvicorn.Config(app,lifespan="off",access_log=False))
        self.secure_server=Server(uvicorn.Config(app,ssl_keyfile=filename,ssl_certfile=filename,lifespan="off",access_log=False))
        self.secure_task=asyncio.create_task(self.secure_server.serve(sockets=[secure]))
        self.task=asyncio.create_task(self.server.serve(sockets=[sock]))

    async def close(self):
        if self.task:
            self.server.should_exit=True
            self.secure_server.should_exit=True
            await asyncio.gather(self.task,self.secure_task)


@router.post("/pair")
async def issue(request:Request,user=Depends(get_current_user)):
    if not request.headers.get("X-Profile-Id"):raise HTTPException(403,"Use desktop settings.")
    bridge=request.app.state.bridge
    bridge.start()
    for key,(uid,expiry) in list(bridge.codes.items()):
        if uid==user.id or expiry<time.monotonic():bridge.codes.pop(key,None)
    code=secrets.token_hex(6)
    bridge.codes[digest(code)]=(user.id,time.monotonic()+300)
    return {"code":code}


@router.get("")
async def devices(request:Request,user=Depends(get_current_user)):
    async with request.app.state.sessions() as db:
        return [dict(r) for r in (await db.execute(select(PhoneDevice.id,PhoneDevice.label,PhoneDevice.battery,PhoneDevice.seen)
                    .where(PhoneDevice.user_id==user.id))).mappings()]


@router.delete("/{device_id}")
async def revoke(device_id:int,request:Request,user=Depends(get_current_user)):
    agent=request.app.state.agent
    async with agent.lock,agent.sessions.begin() as db:
        row=await db.get(PhoneDevice,device_id)
        if not row or row.user_id!=user.id:raise HTTPException(404,"Unknown device.")
        await db.execute(delete(DeviceJob).where(DeviceJob.device_id==row.id))
        await db.delete(row)
    return {"revoked":True}
