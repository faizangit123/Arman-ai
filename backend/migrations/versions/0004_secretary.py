"""Local calendar, notebooks and delegated service accounts."""

import sqlalchemy as sa
from alembic import op

revision = "0004"
down_revision = "0003"


def upgrade():
    for table, fields in {
        "appointments": {"title": sa.String, "start": sa.Integer, "end": sa.Integer},
        "notes": {"folder": sa.String, "title": sa.String, "body": sa.Text},
        "cloud_accounts": {
            "provider": sa.String,
            "refresh_token": sa.Text,
            "version": sa.String,
            "watch": sa.Boolean,
            "last_message": sa.String,
            "notice": sa.String,
        },
    }.items():
        constraints = (
            [sa.UniqueConstraint("user_id", "provider")]
            if table == "cloud_accounts"
            else []
        )
        op.create_table(
            table,
            sa.Column("id", sa.Integer, primary_key=True),
            sa.Column(
                "user_id", sa.Integer, sa.ForeignKey("profiles.id"), nullable=False
            ),
            *(sa.Column(k, t, nullable=False) for k, t in fields.items()),
            *constraints,
        )
        op.create_index("ix_" + table + "_user_id", table, ["user_id"])


def downgrade():
    for table in ("cloud_accounts", "notes", "appointments"):
        op.drop_table(table)
