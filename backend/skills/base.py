import asyncio
import webbrowser
from abc import ABC, abstractmethod
from dataclasses import dataclass
from typing import Literal

from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession
from backend.core.schemas import Result


@dataclass
class Context:
    db: AsyncSession
    user_id: int


class BaseSkill(ABC):
    name: str
    description: str
    parameters_schema: type[BaseModel]
    risk_level: Literal["safe", "requires_approval"] = "safe"
    min_plan: Literal["free", "pro", "admin"] = "free"

    def requires_approval(self, args):
        return self.risk_level == "requires_approval"

    @abstractmethod
    async def execute(self, args, ctx: Context) -> Result: ...

    async def prepare(self, args, ctx: Context):
        return args.model_dump()


async def open_link(url, message, **extra):
    try:
        opened = await asyncio.to_thread(webbrowser.open, url)
    except (OSError, webbrowser.Error):
        opened = False
    return Result(message=message, data=dict(url=url, opened=opened, **extra))
