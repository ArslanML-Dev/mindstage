"""The mark a teacher gave one student for one lesson. Only adds a table.

Revision ID: 0010
"""
import sqlalchemy as sa
from alembic import op

revision = "0010"
down_revision = "0009"


def upgrade():
    op.create_table(
        "marks",
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column("lesson_id", sa.Integer, sa.ForeignKey("lessons.id", ondelete="CASCADE"), nullable=False),
        sa.Column("student_id", sa.String(64), nullable=False),
        sa.Column("student", sa.String(40), nullable=False),
        sa.Column("mark", sa.Float, nullable=False),
        sa.Column("note", sa.String(200), nullable=False, server_default=""),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint("lesson_id", "student_id", name="uq_mark_once"),
    )
    op.create_index("ix_marks_student_id", "marks", ["student_id"])


def downgrade():
    op.drop_table("marks")
