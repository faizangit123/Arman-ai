from alembic import op
import sqlalchemy as sa

revision = "0007"
down_revision = "0006"


def upgrade():
    op.add_column("conversations",sa.Column("timings",sa.JSON,nullable=True))
    op.create_table("preferences",sa.Column("user_id",sa.Integer,sa.ForeignKey("profiles.id"),primary_key=True),
                    sa.Column("trust_rules",sa.JSON,nullable=False),sa.Column("autonomy",sa.Integer,nullable=False),sa.Column("memory_enabled",sa.Boolean,nullable=False),
                    sa.Column("do_not_disturb",sa.Boolean,nullable=False),sa.Column("quiet_start",sa.Integer),
                    sa.Column("quiet_end",sa.Integer))
    op.create_table("memories",sa.Column("id",sa.Integer,primary_key=True),
                    sa.Column("user_id",sa.Integer,sa.ForeignKey("profiles.id"),nullable=False),
                    sa.Column("title",sa.String,nullable=False),sa.Column("detail",sa.String,nullable=False))
    op.create_index("ix_memories_user_id","memories",["user_id"])


    op.create_table("phone_devices",sa.Column("id",sa.Integer,primary_key=True),
        sa.Column("user_id",sa.Integer,sa.ForeignKey("profiles.id"),nullable=False),sa.Column("token_hash",sa.String,nullable=False,unique=True),
        sa.Column("label",sa.String,nullable=False),sa.Column("battery",sa.Integer,nullable=False),sa.Column("seen",sa.Integer,nullable=False))
    op.create_table("device_jobs",sa.Column("id",sa.Integer,primary_key=True),
        sa.Column("user_id",sa.Integer,sa.ForeignKey("profiles.id"),nullable=False),sa.Column("device_id",sa.Integer,sa.ForeignKey("phone_devices.id"),nullable=False),
        *(sa.Column(k,sa.String,nullable=False) for k in ("kind","destination","body","status")),sa.Column("expires",sa.Integer,nullable=False))
    for name in ("phone_devices","device_jobs"):op.create_index("ix_"+name+"_user_id",name,["user_id"])


    op.create_table("workflows",sa.Column("id",sa.Integer,primary_key=True),
      sa.Column("user_id",sa.Integer,sa.ForeignKey("profiles.id"),nullable=False),
      *(sa.Column(k,sa.String,nullable=False) for k in ("label","goal","trigger")),
      sa.Column("minute",sa.Integer,nullable=False),sa.Column("weekdays",sa.JSON,nullable=False),sa.Column("enabled",sa.Boolean,nullable=False))
    op.create_table("workflow_jobs",sa.Column("id",sa.Integer,primary_key=True),
      sa.Column("user_id",sa.Integer,sa.ForeignKey("profiles.id"),nullable=False),
      sa.Column("workflow_id",sa.Integer,sa.ForeignKey("workflows.id"),nullable=False),
      sa.Column("event_key",sa.String,nullable=False),sa.Column("state",sa.String,nullable=False),sa.Column("run_id",sa.Integer),
      sa.UniqueConstraint("workflow_id","event_key"))
    for name in ("workflows","workflow_jobs"):op.create_index("ix_"+name+"_user_id",name,["user_id"])


    op.add_column("conversations",sa.Column("parent_id",sa.Integer))
    op.create_table("notices",sa.Column("id",sa.Integer,primary_key=True),
      sa.Column("user_id",sa.Integer,sa.ForeignKey("profiles.id"),nullable=False),
      *(sa.Column(k,sa.String,nullable=False) for k in ("event_key","title","priority")),sa.Column("created",sa.Integer,nullable=False),
      sa.Column("dismissed",sa.Boolean,nullable=False),sa.UniqueConstraint("user_id","event_key"))
    op.create_index("ix_notices_user_id","notices",["user_id"])


def downgrade():
    op.drop_table("notices")
    op.drop_column("conversations","parent_id")
    op.drop_column("conversations","timings")
    op.drop_table("workflow_jobs")
    op.drop_table("workflows")
    op.drop_table("device_jobs")
    op.drop_table("phone_devices")
    op.drop_table("memories")
    op.drop_table("preferences")
