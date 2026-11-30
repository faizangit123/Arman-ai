"""Initial desktop schema."""

from alembic import op
import sqlalchemy as sa

revision = "0001"
down_revision = None


def upgrade():
    integer, text, flag = sa.Integer, sa.String, sa.Boolean

    def col(name, kind=text, **opts):
        return sa.Column(name, kind, nullable=False, **opts)

    def pk():
        return col("id", integer, primary_key=True)

    def owned(name, *fields):
        op.create_table(
            name,
            pk(),
            sa.Column("user_id", integer, sa.ForeignKey("profiles.id"), nullable=False),
            *fields,
        )
        op.create_index("ix_" + name + "_user_id", name, ["user_id"])

    op.create_table(
        "profiles",
        pk(),
        col("name"),
        col("role", server_default="user"),
        col("plan_tier", server_default="free"),
        sa.Column("email", text),
        sa.Column("password_hash", text),
    )
    owned("contacts", *(col(k) for k in ("name", "relationship", "phone", "email")))
    owned("reminders", col("title"), col("due"), col("done", flag))
    owned(
        "conversations",
        sa.Column("result", sa.JSON),
        col("command"),
        col("response"),
        col("state"),
    )
    owned(
        "pending_approvals",
        sa.Column("run_id", integer, sa.ForeignKey("conversations.id"), nullable=False),
        col("skill"),
        col("payload", sa.JSON),
        col("status"),
        col("revision", integer),
    )
    owned(
        "activity_logs",
        col("run_id", integer),
        col("label"),
        col("timestamp"),
        col("skill"),
        col("latency_ms", integer),
    )
    op.create_table(
        "skill_settings", col("name", primary_key=True), col("enabled", flag)
    )
    op.create_table("system_state", pk(), col("paused", flag))


def downgrade():
    for name in (
        "system_state",
        "skill_settings",
        "activity_logs",
        "pending_approvals",
        "conversations",
        "reminders",
        "contacts",
        "profiles",
    ):
        op.drop_table(name)
