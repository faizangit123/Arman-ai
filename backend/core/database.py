from sqlalchemy import UniqueConstraint, JSON, Boolean, ForeignKey, String, event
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
    parent_id:Mapped[int|None]
    timings: Mapped[dict | None] = mapped_column(JSON)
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


class Appointment(Owned, Base):
    __tablename__ = "appointments"
    title: Mapped[str]
    start: Mapped[int]
    end: Mapped[int]


class Note(Owned, Base):
    __tablename__ = "notes"
    folder: Mapped[str]
    title: Mapped[str]
    body: Mapped[str]


class CloudAccount(Owned, Base):
    __tablename__ = "cloud_accounts"
    provider: Mapped[str]
    refresh_token: Mapped[str]
    version: Mapped[str]
    automatic: Mapped[bool] = mapped_column(default=False)
    watch: Mapped[bool] = mapped_column(default=False)
    last_message: Mapped[str] = mapped_column(default="")
    notice: Mapped[str] = mapped_column(default="")
    __table_args__ = (UniqueConstraint("user_id", "provider"),)


class Routine(Owned, Base):
    __tablename__ = "routines"
    label: Mapped[str]
    next_run: Mapped[int]
    interval_seconds: Mapped[int]
    payload: Mapped[dict] = mapped_column(JSON)
    account_version: Mapped[str]
    status: Mapped[str] = mapped_column(default="scheduled")
    last_result: Mapped[str] = mapped_column(default="")


class Spreadsheet(Owned, Base):
    __tablename__ = "spreadsheets"
    name: Mapped[str]
    revision: Mapped[int]
    original: Mapped[bytes | None]


class SheetVersion(Base):
    __tablename__ = "sheet_versions"
    book_id: Mapped[int] = mapped_column(ForeignKey("spreadsheets.id"), primary_key=True)
    revision: Mapped[int] = mapped_column(primary_key=True)
    content: Mapped[bytes]
    change: Mapped[str]


class DashboardLink(Base):
    __tablename__ = "dashboard_links"
    report_id: Mapped[int] = mapped_column(ForeignKey("spreadsheets.id"),primary_key=True)
    source_id: Mapped[int] = mapped_column(ForeignKey("spreadsheets.id"),index=True)
    source_revision: Mapped[int]
    options: Mapped[dict] = mapped_column(JSON)
    notice: Mapped[str] = mapped_column(default="")


class SheetFeed(Owned,Base):
    __tablename__ = "sheet_feeds"
    book_id: Mapped[int] = mapped_column(ForeignKey("spreadsheets.id"))
    source: Mapped[str]
    sender: Mapped[str]
    account_version: Mapped[str]
    since: Mapped[int]
    enabled: Mapped[bool]
    notice: Mapped[str] = mapped_column(default="")


class FeedReceipt(Base):
    __tablename__ = "sheet_feed_receipts"
    feed_id: Mapped[int] = mapped_column(ForeignKey("sheet_feeds.id"),primary_key=True)
    message_id: Mapped[str] = mapped_column(primary_key=True)


class Preferences(Base):
    __tablename__ = "preferences"
    user_id: Mapped[int] = mapped_column(ForeignKey("profiles.id"), primary_key=True)
    trust_rules: Mapped[dict] = mapped_column(JSON, default=dict)
    autonomy: Mapped[int] = mapped_column(default=3)
    memory_enabled: Mapped[bool] = mapped_column(default=True)
    do_not_disturb: Mapped[bool] = mapped_column(default=False)
    quiet_start: Mapped[int | None]
    quiet_end: Mapped[int | None]


class Memory(Owned, Base):
    __tablename__ = "memories"
    title: Mapped[str]
    detail: Mapped[str]


class PhoneDevice(Owned, Base):
    __tablename__ = "phone_devices"
    token_hash: Mapped[str] = mapped_column(unique=True)
    label: Mapped[str]
    battery: Mapped[int] = mapped_column(default=-1)
    seen: Mapped[int] = mapped_column(default=0)


class DeviceJob(Owned, Base):
    __tablename__ = "device_jobs"
    device_id: Mapped[int] = mapped_column(ForeignKey("phone_devices.id"))
    kind: Mapped[str]
    destination: Mapped[str]
    body: Mapped[str]
    status: Mapped[str] = mapped_column(default="queued")
    expires: Mapped[int]


class Workflow(Owned,Base):
    __tablename__="workflows"
    label:Mapped[str]
    goal:Mapped[str]
    trigger:Mapped[str]
    minute:Mapped[int]
    weekdays:Mapped[list]=mapped_column(JSON)
    enabled:Mapped[bool]=mapped_column(default=True)


class WorkflowJob(Owned,Base):
    __tablename__="workflow_jobs"
    workflow_id:Mapped[int]=mapped_column(ForeignKey("workflows.id"))
    event_key:Mapped[str]
    state:Mapped[str]=mapped_column(default="queued")
    run_id:Mapped[int|None]
    __table_args__=(UniqueConstraint("workflow_id","event_key"),)


class Notice(Owned,Base):
    __tablename__="notices"
    event_key:Mapped[str]
    title:Mapped[str]
    priority:Mapped[str]
    created:Mapped[int]
    dismissed:Mapped[bool]=mapped_column(default=False)
    __table_args__=(UniqueConstraint("user_id","event_key"),)

class ReplyWatch(Owned, Base):
    __tablename__ = "reply_watches"
    account_version: Mapped[str]
    thread_id: Mapped[str]
    message_id: Mapped[str]
    recipient: Mapped[str]
    subject: Mapped[str]
    due: Mapped[int]
    next_check: Mapped[int]
    status: Mapped[str] = mapped_column(default="watching")
    __table_args__ = (UniqueConstraint("user_id", "account_version", "message_id"),)
