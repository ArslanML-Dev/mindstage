"""The teacher's own notes as pages for the whiteboard. Only adds a table.

Revision ID: 0009
"""
import sqlalchemy as sa
from alembic import op

revision = "0009"
down_revision = "0008"


def upgrade():
    op.create_table(
        "note_pages",
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column("lesson_id", sa.Integer, sa.ForeignKey("lessons.id", ondelete="CASCADE"), nullable=False),
        sa.Column("n", sa.Integer, nullable=False),
        sa.Column("lines", sa.JSON, nullable=False),
        sa.Column("picture", sa.LargeBinary),
        sa.Column("mime", sa.String(20), nullable=False, server_default=""),
        sa.Column("shown", sa.Boolean, nullable=False, server_default=sa.false()),
        sa.UniqueConstraint("lesson_id", "n", name="uq_note_page"),
    )


def downgrade():
    op.drop_table("note_pages")
