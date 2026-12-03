import asyncio,re
from typing import Literal
import httpx
from pydantic import Field
from backend.core.config import settings
from backend.core.schemas import Input,Result
from .base import BaseSkill
from .phone_skill import channels


class InboxArgs(Input):
    channel:Literal["sms","whatsapp","phone_call","whatsapp_call"]
    query:str=Field("",max_length=180)
    status_id:str=Field("",pattern=r"^((SM|MM|CA)[a-fA-F0-9]{32})?$")


class PhoneInbox(BaseSkill):
    name="phone_inbox"
    description="Read the latest inbound SMS, WhatsApp Business messages or call records on the connected service number, search their text, or check the provider status of a known outgoing ID."
    parameters_schema=InboxArgs

    async def execute(self,a,ctx):
        if a.channel not in channels(ctx.user_id):raise ValueError("Configure a sender for this profile and channel.")
        calls=a.channel.endswith("call")
        sender=getattr(settings,{"sms":"twilio_sms_from","whatsapp":"twilio_whatsapp_from","phone_call":"twilio_voice_from","whatsapp_call":"twilio_whatsapp_call_from"}[a.channel])
        address=("whatsapp:" if a.channel.startswith("whatsapp") else "")+sender
        base=f"https://api.twilio.com/2010-04-01/Accounts/{settings.twilio_account_sid}/"+("Calls" if calls else "Messages")
        async with httpx.AsyncClient(timeout=15) as http:
            res=await http.get(base+("/"+a.status_id if a.status_id else "")+".json",auth=(settings.twilio_account_sid,settings.twilio_auth_token),
                               params={} if a.status_id else {"To":address,"PageSize":50})
        if res.is_error:raise ValueError("The phone provider could not retrieve these records.")
        data=res.json()
        rows=[data] if a.status_id else data.get("calls" if calls else "messages",[])
        results=[]
        for row in rows:
            if address not in {row.get("to"),row.get("from")}:continue
            if not a.status_id and row.get("direction")!="inbound":continue
            item={k:row.get(k) for k in ("sid","from","to","status","date_created","body")}
            if a.query.casefold() in str(item).casefold():results.append(item)
        return Result(message=f"Retrieved {len(results)} matching provider records.",data={"items":results})
