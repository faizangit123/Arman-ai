import base64
from datetime import UTC
from email.message import EmailMessage
from pydantic import AwareDatetime,Field
from typing import Literal
from backend.core import cloud
from backend.core.recipients import resolve
from backend.core.schemas import Input,Result
from .base import BaseSkill


class Coordinate(Input):
    provider:Literal["google","outlook"]
    action:Literal["availability","invite","move_meeting","cancel_meeting","forward","archive"]
    item_id:str=Field(default="",pattern=r"^[a-zA-Z0-9_+=-]{0,512}$")
    title:str=Field(default="",max_length=200,pattern=r"^[^\r\n]*$")
    body:str=Field(default="",max_length=4000)
    people:list[str]=Field(default_factory=list,max_length=10)
    start:AwareDatetime|None=None
    end:AwareDatetime|None=None


def utc(t):
    return {"dateTime":t.astimezone(UTC).replace(tzinfo=None).isoformat(),"timeZone":"UTC"}


class Coordination(BaseSkill):
    name="coordinate"
    parameters_schema=Coordinate
    risk_level="requires_approval"
    external_write=True
    description="Check shared attendee availability for a time window; invite people, move or cancel an existing meeting, forward one original message, or archive it in a connected Gmail or Outlook account."

    def requires_approval(self,args):return args.action!="availability"

    async def prepare(self,a,ctx):
        row=await cloud.account(ctx.db,a.provider,ctx.user_id)
        if not row:raise ValueError("Connect the account in Planner.")
        if a.action in {"availability","move_meeting","invite"} and (not a.start or not a.end or a.end<=a.start):
            raise ValueError("Supply the start and end with time zones.")
        if a.action in {"forward","archive","move_meeting","cancel_meeting"} and not a.item_id:raise ValueError("Choose a specific message or event ID.")
        if a.action in {"availability","invite","forward"} and not a.people:raise ValueError("Choose the contacts.")
        if a.action=="invite" and not a.title:raise ValueError("Give the meeting a title.")
        people=[await resolve(ctx,p,"email") for p in a.people]
        detail=" · ".join(filter(None,[a.provider,a.item_id,", ".join(people),a.start.isoformat() if a.start else "",a.end.isoformat() if a.end else ""]))
        return dict(a.model_dump(mode="json"),destination=detail,account_version=row.version,subject=a.action+" "+a.title,draft_body=a.body)

    async def execute(self,a,ctx):
        await self.prepare(a,ctx)
        token=await cloud.access(ctx,a.provider)
        google=a.provider=="google"
        people=[await resolve(ctx,p,"email") for p in a.people]
        base=cloud.GOOGLE if google else cloud.GRAPH
        if a.action in {"availability","invite"}:
            if google:
                data=await cloud.request(token,"POST",base+"/calendar/v3/freeBusy",json={"timeMin":a.start.isoformat(),
                    "timeMax":a.end.isoformat(),"items":[{"id":p} for p in people+["primary"]]})
                calendars=data.get("calendars",{})
                free=len(calendars)>=len(set(people+["primary"])) and all(not r.get("busy") and not r.get("errors") for r in calendars.values())
            else:
                data=await cloud.request(token,"POST",base+"/calendar/getSchedule",json={"schedules":people,"startTime":utc(a.start),
                    "endTime":utc(a.end),"availabilityViewInterval":15})
                results=data.get("value",[])
                free=len(results)==len(people) and all(not r.get("error") and all(s.get("status")=="free" for s in r.get("scheduleItems",[])) for r in results)
                if free:
                    from .cloud_read_skill import check_cloud_availability
                    try:await check_cloud_availability(a,token)
                    except ValueError:free=False
            if a.action=="availability":return Result(message="All checked calendars are free." if free else "The slot is busy or availability is unavailable.",data={"available":free})
            if not free:raise ValueError("Could not confirm all attendees and organizer free.")
        if a.action in {"invite","move_meeting","cancel_meeting"}:
            path=("/calendar/v3/calendars/primary/events" if google else "/events")+("/"+a.item_id if a.action!="invite" else "")
            params={"sendUpdates":"all"} if google else {}
            if a.action=="cancel_meeting":
                await cloud.request(token,"DELETE",base+path,params=params)
            else:
                if a.action=="move_meeting":
                    from .cloud_read_skill import check_cloud_availability
                    await check_cloud_availability(a,token,exclude_id=a.item_id)
                payload={"start":{"dateTime":a.start.isoformat()} if google else utc(a.start),
                         "end":{"dateTime":a.end.isoformat()} if google else utc(a.end)}
                if a.action=="invite":
                    if google:payload.update(summary=a.title,description=a.body,attendees=[{"email":p} for p in people])
                    else:payload.update(subject=a.title,body={"contentType":"Text","content":a.body},attendees=[{"emailAddress":{"address":p},"type":"required"} for p in people])
                await cloud.request(token,"POST" if a.action=="invite" else "PATCH",base+path,params=params,json=payload)
        elif a.action=="archive":
            if google:await cloud.request(token,"POST",base+"/gmail/v1/users/me/messages/"+a.item_id+"/modify",json={"removeLabelIds":["INBOX"]})
            else:await cloud.request(token,"POST",base+"/messages/"+a.item_id+"/move",json={"destinationId":"archive"})
        elif google:
            raw=await cloud.request(token,"GET",base+"/gmail/v1/users/me/messages/"+a.item_id,params={"format":"raw"})
            mail=EmailMessage();mail["To"]=", ".join(people);mail["Subject"]=a.title or "Forwarded message";mail.set_content(a.body or "Forwarded message attached.")
            mail.add_attachment(base64.urlsafe_b64decode(raw["raw"]+"==="),maintype="application",subtype="octet-stream",filename="forwarded.eml")
            await cloud.request(token,"POST",base+"/gmail/v1/users/me/messages/send",json={"raw":base64.urlsafe_b64encode(mail.as_bytes()).decode()})
        else:
            await cloud.request(token,"POST",base+"/messages/"+a.item_id+"/forward",json={"comment":a.body,"toRecipients":[{"emailAddress":{"address":p}} for p in people]})
        return Result(message=f"{a.provider.title()} accepted the {a.action.replace('_',' ')} request.")
