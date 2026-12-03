from typing import Literal
from pydantic import Field,model_validator
from backend.core.database import Workflow
from backend.core.schemas import Input,Result
from .base import BaseSkill


class WorkflowSpec(Input):
    label:str=Field(min_length=1,max_length=150)
    goal:str=Field(min_length=1,max_length=2000)
    trigger:Literal["daily","google_inbox","outlook_inbox"]
    local_time:str=Field(default="08:00",pattern=r"^([01][0-9]|2[0-3]):[0-5][0-9]$")
    weekdays:list[int]=Field(default_factory=lambda:list(range(7)),min_length=1,max_length=7)

    @model_validator(mode="after")
    def days(self):
        if not all(0<=d<=6 for d in self.weekdays):raise ValueError("Weekday 0 is Monday and 6 is Sunday.")
        return self


class WorkflowBuilder(BaseSkill):
    name="workflow_builder"
    description="Create a persistent agent workflow from the user's explicit goal. Trigger daily at a laptop-local time or on observed new mail in a watched inbox. Choose weekdays. Each run uses the normal agent permissions."
    parameters_schema=WorkflowSpec
    risk_level="requires_approval"

    async def prepare(self,a,ctx):
        if a.trigger!="daily":
            from backend.core.cloud import account
            row=await account(ctx.db,a.trigger.split("_")[0],ctx.user_id)
            if not row or not row.watch:raise ValueError("Connect the account and enable inbox watching first.")
        return dict(a.model_dump(),destination=f"{a.trigger} · {a.local_time} · weekdays {a.weekdays}",subject=a.label,draft_body=a.goal)

    async def execute(self,a,ctx):
        await self.prepare(a,ctx)
        h,m=map(int,a.local_time.split(":"))
        ctx.db.add(Workflow(user_id=ctx.user_id,label=a.label,goal=a.goal,trigger=a.trigger,minute=h*60+m,weekdays=a.weekdays))
        return Result(message="Workflow saved. Manage it in Planner.")
