from sqlalchemy import JSON, Boolean, ForeignKey, String, event
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column

from .config import settings


class Base(DeclarativeBase):
    pass


class UserProfile(Base):
    __tablename__ = "profiles"
    history_hidden: Mapped[bool] = mapped_column(default=False)
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str]
    role: Mapped[str] = mapped_column(default="user")
    plan_tier: Mapped[str] = mapped_column(default="free")
    email: Mapped[str | None]
    password_hash: Mapped[str | None]


class Owned:
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("profiles.id"), index=True)


class Contact(Owned, Base):
    __tablename__ = "contacts"
    name: Mapped[str]
    relationship: Mapped[str]
    phone: Mapped[str]
    email: Mapped[str]


class Reminder(Owned, Base):
    __tablename__ = "reminders"
    title: Mapped[str]
    due: Mapped[str]
    done: Mapped[bool] = mapped_column(default=False)


class Conversation(Owned, Base):
    __tablename__ = "conversations"
    pinned: Mapped[bool] = mapped_column(default=False)
    result: Mapped[dict | None] = mapped_column(JSON)
    command: Mapped[str]
    response: Mapped[str] = mapped_column(default="")
    state: Mapped[str] = mapped_column(default="THINKING")


class PendingApproval(Owned, Base):
    __tablename__ = "pending_approvals"
    run_id: Mapped[int] = mapped_column(ForeignKey("conversations.id"))
    skill: Mapped[str]
    payload: Mapped[dict] = mapped_column(JSON)
    status: Mapped[str] = mapped_column(default="pending")
    revision: Mapped[int] = mapped_column(default=1)


class ActivityLog(Owned, Base):
    __tablename__ = "activity_logs"
    run_id: Mapped[int]
    label: Mapped[str]
    timestamp: Mapped[str]
    skill: Mapped[str]
    latency_ms: Mapped[int]


class SkillSetting(Base):
    __tablename__ = "skill_settings"
    name: Mapped[str] = mapped_column(String, primary_key=True)
    enabled: Mapped[bool] = mapped_column(Boolean, default=True)


class SystemState(Base):
    __tablename__ = "system_state"
    id: Mapped[int] = mapped_column(primary_key=True)
    paused: Mapped[bool] = mapped_column(default=False)


engine = create_async_engine(settings.database_url)
sessions = async_sessionmaker(engine, expire_on_commit=False)


@event.listens_for(engine.sync_engine, "connect")
def foreign_keys(connection, _):
    connection.execute("PRAGMA foreign_keys=ON")
