"""Whiteboard: the teacher's ink on each page of a lesson, and drawings the whole class makes at once.

Revision ID: 0005
"""
import sqlalchemy as sa
from alembic import op

revision = "0005"
down_revision = "0004"


def upgrade():
    op.add_column("classrooms", sa.Column("board_page", sa.String(4), nullable=False, server_default=""))
    op.create_table(
        "ink_pages",
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column("lesson_id", sa.Integer, sa.ForeignKey("lessons.id", ondelete="CASCADE"), nullable=False),
        sa.Column("page", sa.String(4), nullable=False),
        sa.Column("strokes", sa.JSON, nullable=False),
        sa.UniqueConstraint("lesson_id", "page", name="uq_ink_page"),
    )
    op.create_table(
        "draw_tasks",
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column("lesson_id", sa.Integer, sa.ForeignKey("lessons.id", ondelete="CASCADE"), nullable=False),
        sa.Column("scene", sa.Integer, nullable=False),
        sa.Column("prompt", sa.String(160), nullable=False),
        sa.Column("open", sa.Boolean, nullable=False),
        sa.Column("shown_id", sa.Integer),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
    )
    op.create_index("ix_draw_tasks_lesson_id", "draw_tasks", ["lesson_id"])
    op.create_table(
        "sketches",
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column("task_id", sa.Integer, sa.ForeignKey("draw_tasks.id", ondelete="CASCADE"), nullable=False),
        sa.Column("student_id", sa.String(64), nullable=False),
        sa.Column("student", sa.String(40), nullable=False),
        sa.Column("strokes", sa.JSON, nullable=False),
        sa.UniqueConstraint("task_id", "student_id", name="uq_sketch_once"),
    )
    op.create_index("ix_sketches_student_id", "sketches", ["student_id"])


def downgrade():
    op.drop_table("sketches")
    op.drop_table("draw_tasks")
    op.drop_table("ink_pages")
    op.drop_column("classrooms", "board_page")
