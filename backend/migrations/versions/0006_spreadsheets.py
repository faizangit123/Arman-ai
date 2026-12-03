from alembic import op
import sqlalchemy as sa

revision = "0006"
down_revision = "0005"


def upgrade():
    op.create_table(
        "spreadsheets",
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column("user_id", sa.Integer, sa.ForeignKey("profiles.id"), nullable=False),
        sa.Column("name", sa.String, nullable=False),
        sa.Column("revision", sa.Integer, nullable=False),
        sa.Column("original", sa.LargeBinary),
    )
    op.create_index("ix_spreadsheets_user_id", "spreadsheets", ["user_id"])
    op.create_table(
        "sheet_versions",
        sa.Column(
            "book_id", sa.Integer, sa.ForeignKey("spreadsheets.id"), primary_key=True
        ),
        sa.Column("revision", sa.Integer, primary_key=True),
        sa.Column("content", sa.LargeBinary, nullable=False),
        sa.Column("change", sa.String, nullable=False),
    )

    op.create_table(
        "dashboard_links",
        sa.Column(
            "report_id", sa.Integer, sa.ForeignKey("spreadsheets.id"), primary_key=True
        ),
        sa.Column(
            "source_id", sa.Integer, sa.ForeignKey("spreadsheets.id"), nullable=False
        ),
        sa.Column("source_revision", sa.Integer, nullable=False),
        sa.Column("options", sa.JSON, nullable=False),
        sa.Column("notice", sa.String, nullable=False),
    )
    op.create_index("ix_dashboard_links_source_id", "dashboard_links", ["source_id"])

    op.create_table(
        "sheet_feeds",
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column("user_id", sa.Integer, sa.ForeignKey("profiles.id"), nullable=False),
        sa.Column(
            "book_id", sa.Integer, sa.ForeignKey("spreadsheets.id"), nullable=False
        ),
        *(
            sa.Column(k, sa.String, nullable=False)
            for k in ["source", "sender", "account_version", "notice"]
        ),
        sa.Column("since", sa.Integer, nullable=False),
        sa.Column("enabled", sa.Boolean, nullable=False),
    )
    op.create_index("ix_sheet_feeds_user_id", "sheet_feeds", ["user_id"])
    op.create_table(
        "sheet_feed_receipts",
        sa.Column(
            "feed_id", sa.Integer, sa.ForeignKey("sheet_feeds.id"), primary_key=True
        ),
        sa.Column("message_id", sa.String, primary_key=True),
    )


def downgrade():
    op.drop_table("sheet_feed_receipts")
    op.drop_table("sheet_feeds")
    op.drop_table("dashboard_links")
    op.drop_table("sheet_versions")
    op.drop_table("spreadsheets")
