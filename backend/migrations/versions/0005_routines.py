"""Account permissions and durable scheduled actions."""

import sqlalchemy as sa
from alembic import op

revision = "0005"
down_revision = "0004"


def upgrade():
    op.add_column(
        "cloud_accounts",
        sa.Column("automatic", sa.Boolean, nullable=False, server_default=sa.false()),
    )
    op.create_table(
        "routines",
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column("user_id", sa.Integer, sa.ForeignKey("profiles.id"), nullable=False),
        sa.Column("label", sa.String, nullable=False),
        sa.Column("next_run", sa.Integer, nullable=False),
        sa.Column("interval_seconds", sa.Integer, nullable=False),
        sa.Column("payload", sa.JSON, nullable=False),
        sa.Column("account_version", sa.String, nullable=False),
        sa.Column("status", sa.String, nullable=False),
        sa.Column("last_result", sa.String, nullable=False),
    )
    op.create_index("ix_routines_user_id", "routines", ["user_id"])


def downgrade():
    op.drop_table("routines")
    op.drop_column("cloud_accounts", "automatic")
