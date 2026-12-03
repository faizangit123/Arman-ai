import time
from typing import Literal
from pydantic import Field
from sqlalchemy import select
from backend.core.database import DeviceJob,PhoneDevice
from backend.core.recipients import resolve
from backend.core.schemas import Input,Result
from .base import BaseSkill


class PhoneRequest(Input):
    action:Literal["status","dial","sms"]
    device_id:int|None=Field(None,gt=0)
    recipient:str=Field("",max_length=150)
    text:str=Field("",max_length=1600)


class Companion(BaseSkill):
    name="android_companion"
    description="Read paired phone status or hand off a dial request or SMS draft to the user's Android or iPhone companion. The user completes the action on the phone."
    risk_level="requires_approval"
    parameters_schema=PhoneRequest

    def requires_approval(self,args):return args.action!="status"

    async def prepare(self,a,ctx):
        dev=await ctx.db.get(PhoneDevice,a.device_id) if a.device_id else None
        if not dev or dev.user_id!=ctx.user_id:raise ValueError("Choose a paired device from status.")
        number=await resolve(ctx,a.recipient,"phone")
        if a.action=="sms" and not a.text:raise ValueError("Supply the SMS text.")
        return dict(a.model_dump(),destination=f"{dev.label}: {number}",subject=a.action,draft_body=a.text)

    async def execute(self,a,ctx):
        if a.action=="status":
            rows=await ctx.db.execute(select(PhoneDevice.id,PhoneDevice.label,PhoneDevice.battery,PhoneDevice.seen).where(PhoneDevice.user_id==ctx.user_id))
            return Result(message="Paired Android devices.",data={"items":[dict(r) for r in rows.mappings()]})
        await self.prepare(a,ctx)
        ctx.db.add(DeviceJob(user_id=ctx.user_id,device_id=a.device_id,kind=a.action,destination=await resolve(ctx,a.recipient,"phone"),
                             body=a.text,expires=int(time.time())+300))
        return Result(message="Queued for the foreground Android companion for five minutes. Complete the action on your phone.")
