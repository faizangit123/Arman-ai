from typing import Annotated, Literal
from pydantic import BaseModel, ConfigDict, Field

Text = Annotated[str, Field(min_length=1, max_length=4000)]
Short = Annotated[str, Field(min_length=1, max_length=150)]
State = Literal[
    "IDLE",
    "LISTENING",
    "THINKING",
    "FOLLOWUP_READY",
    "EXECUTING",
    "AWAITING_APPROVAL",
    "COMPLETED",
    "ERROR",
]


class Input(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


class MobileTurn(Input):
    role: Literal["user", "assistant"]
    content: str = Field(max_length=700)


class MobileChat(Input):
    text: Text
    history: list[MobileTurn] = Field(default_factory=list, max_length=6)


class Command(Input):
    previous_request_id: int | None = Field(default=None, gt=0)
    text: Text
    quick: Literal["youtube", "food_search", "reminders"] | None = None


class Result(BaseModel):
    message: str
    data: dict = Field(default_factory=dict)


class Profile(Input):
    name: Short
    role: Literal["user", "admin"] = "user"
    plan_tier: Literal["free", "pro", "unlimited"] = "free"


class Toggle(Input):
    enabled: bool


class Pause(Input):
    paused: bool


class Decision(Input):
    action: Literal["approve", "edit", "cancel"]
    revision: int = Field(ge=1)
    subject: str | None = Field(default=None, max_length=200)
    draft_body: Text | None = None
