from typing import Literal
from pydantic import Field
from sqlalchemy import select
from backend.core.database import Memory
from backend.core.preferences import preferences, recall
from backend.core.schemas import Input,Result
from .base import BaseSkill


class Remember(Input):
    action:Literal["recall","remember"]
    title:str=Field(min_length=1,max_length=120)
    detail:str=Field("",max_length=700)


class MemorySkill(BaseSkill):
    name="personal_memory"
    description="Recall relevant preferences by topic. Save personal preferences only when the user explicitly asks you to remember them."
    parameters_schema=Remember
    risk_level="requires_approval"

    def requires_approval(self,args):return args.action=="remember"

    async def prepare(self,args,ctx):
        if not (await preferences(ctx.db,ctx.user_id)).memory_enabled: raise ValueError("Memory is disabled for this profile.")
        if args.action=="remember" and not args.detail:raise ValueError("Include the preference to remember.")
        return dict(args.model_dump(),subject="Remember preference",destination=args.title,draft_body=args.detail)

    async def execute(self,args,ctx):
        await self.prepare(args,ctx)
        if args.action=="recall": return Result(message="Matching preferences.",data={"items":await recall(ctx.db,ctx.user_id,args.title)})
        row=await ctx.db.scalar(select(Memory).where(Memory.user_id==ctx.user_id,Memory.title==args.title).limit(1))
        if not row:row=Memory(user_id=ctx.user_id,title=args.title);ctx.db.add(row)
        row.detail=args.detail
        return Result(message="Preference saved.")
