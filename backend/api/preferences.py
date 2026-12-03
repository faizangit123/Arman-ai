from fastapi import APIRouter,Depends,HTTPException,Request
from pydantic import Field,model_validator
from sqlalchemy import select
from backend.core.auth import get_current_user
from backend.core.database import Memory
from backend.core.preferences import preferences
from backend.core.schemas import Input

router=APIRouter()


class Rules(Input):
    actions:list[str]=Field(default_factory=list,max_length=50)
    recipients:list[str]=Field(default_factory=list,max_length=100)
    hours:list[int]=Field(default_factory=list,max_length=24)

    @model_validator(mode="after")
    def valid_hours(self):
        if any(h<0 or h>23 for h in self.hours):raise ValueError("Use hours 0–23.")
        return self


class SettingsUpdate(Input):
    trust_rules: Rules=Field(default_factory=Rules)
    autonomy:int=Field(ge=1,le=4)
    memory_enabled:bool
    do_not_disturb:bool
    quiet_start:int|None=Field(None,ge=0,le=23)
    quiet_end:int|None=Field(None,ge=0,le=23)

    @model_validator(mode="after")
    def both_hours(self):
        if (self.quiet_start is None)!=(self.quiet_end is None):
            raise ValueError("Set both quiet hours.")
        return self


class Entry(Input):
    title:str=Field(min_length=1,max_length=120)
    detail:str=Field(min_length=1,max_length=700)


@router.get("/preferences")
async def get(request:Request,user=Depends(get_current_user)):
    async with request.app.state.sessions() as db:
        p=await preferences(db,user.id)
        return {**{k:getattr(p,k) for k in SettingsUpdate.model_fields},
                "memories":[dict(r) for r in (await db.execute(select(Memory.id,Memory.title,Memory.detail).where(Memory.user_id==user.id))).mappings()]}


@router.patch("/preferences")
async def update(body:SettingsUpdate,request:Request,user=Depends(get_current_user)):
    agent=request.app.state.agent
    async with agent.lock,agent.sessions.begin() as db:
        p=await preferences(db,user.id)
        for k,v in body.model_dump().items(): setattr(p,k,v)
        db.add(p)
    agent.events.publish(user.id,{"type":"refresh"})
    return {"saved":True}


@router.post("/memories")
@router.patch("/memories/{entry_id}")
async def save(body:Entry,request:Request,entry_id:int|None=None,user=Depends(get_current_user)):
    async with request.app.state.sessions.begin() as db:
        if not (await preferences(db,user.id)).memory_enabled: raise HTTPException(409,"Memory disabled.")
        row=await db.get(Memory,entry_id) if entry_id else Memory(user_id=user.id)
        if not row or row.user_id!=user.id: raise HTTPException(404,"Memory not found.")
        row.title,row.detail=body.title,body.detail
        db.add(row)
    return {"saved":True}


@router.delete("/memories/{entry_id}")
async def remove(entry_id:int,request:Request,user=Depends(get_current_user)):
    async with request.app.state.sessions.begin() as db:
        row=await db.get(Memory,entry_id)
        if not row or row.user_id!=user.id: raise HTTPException(404,"Memory not found.")
        await db.delete(row)
    return {"deleted":True}


@router.get("/notifications")
async def notifications(request:Request,user=Depends(get_current_user)):
    from backend.core.database import Notice
    from backend.core.preferences import quiet
    async with request.app.state.sessions() as db:
        p=await preferences(db,user.id)
        rows=await db.execute(select(Notice.id,Notice.title,Notice.priority,Notice.created)
            .where(Notice.user_id==user.id,Notice.dismissed.is_(False)).order_by(Notice.priority.asc(),Notice.created.desc()).limit(80))
        return {"quiet":quiet(p),"items":[dict(r) for r in rows.mappings()]}


@router.post("/notifications/{nid}/dismiss")
async def dismiss(nid:int,request:Request,user=Depends(get_current_user)):
    from backend.core.database import Notice
    async with request.app.state.sessions.begin() as db:
        row=await db.get(Notice,nid)
        if not row or row.user_id!=user.id:raise HTTPException(404,"Unknown notification.")
        row.dismissed=True
    return {"dismissed":True}
