"""Keep the history disclosure preference on the local profile."""
from alembic import op
import sqlalchemy as sa

revision = "0003"
down_revision = "0002"


def upgrade():
    op.add_column("profiles", sa.Column("history_hidden", sa.Boolean(), nullable=False, server_default=sa.false()))


def downgrade():
    op.drop_column("profiles", "history_hidden")
