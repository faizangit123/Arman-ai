"""Persist an explicitly requested reply check against the Gmail send receipt."""
import sqlalchemy as sa
from alembic import op

revision = "0008"
down_revision = "0007"


def upgrade():
    op.create_table("reply_watches",
        sa.Column("id",sa.Integer,primary_key=True),
        sa.Column("user_id",sa.Integer,sa.ForeignKey("profiles.id"),nullable=False),
        *(sa.Column(key,sa.String,nullable=False) for key in
          ("account_version","thread_id","message_id","recipient","subject","status")),
        sa.Column("due",sa.Integer,nullable=False),sa.Column("next_check",sa.Integer,nullable=False),
        sa.UniqueConstraint("user_id","account_version","message_id"))
    op.create_index("ix_reply_watches_user_id","reply_watches",["user_id"])


def downgrade():
    op.drop_table("reply_watches")
