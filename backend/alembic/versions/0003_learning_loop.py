"""The learning loop: a class keeps every lesson it was taught, answers know which lesson they belong to,
students get a pseudonymous id, and each revision answer is logged.

Revision ID: 0003
"""
import sqlalchemy as sa
from alembic import op

revision = "0003"
down_revision = "0002"

SIGNALS = ("answers", "doubts", "lost_signals")


def upgrade():
    # One class, many lessons (the newest is the live one). Before this, a new lesson replaced the old one.
    op.drop_constraint("lessons_classroom_id_key", "lessons")
    op.create_index("ix_lessons_classroom_id", "lessons", ["classroom_id"])
    for table in SIGNALS:
        op.add_column(table, sa.Column("lesson_id", sa.Integer, sa.ForeignKey("lessons.id", ondelete="CASCADE")))
        op.add_column(table, sa.Column("student_id", sa.String(64), nullable=False, server_default=""))
        # Names alone can't tell two Amans in different classes apart, so old rows are identified per class.
        op.execute(f"UPDATE {table} SET student_id = 'name:' || classroom_id || ':' || lower(student)")
    # Rows older than the class's current lesson were about a lesson that no longer exists: they keep a null
    # lesson_id and are left out of the numbers. Lost signals were always cleared with each new lesson.
    for table in ("answers", "doubts"):
        op.execute(f"UPDATE {table} t SET lesson_id = l.id FROM lessons l "
                   "WHERE l.classroom_id = t.classroom_id AND t.created_at >= l.created_at")
    op.execute("UPDATE lost_signals t SET lesson_id = l.id FROM lessons l WHERE l.classroom_id = t.classroom_id")

    op.drop_constraint("uq_answer_once", "answers")
    op.create_unique_constraint("uq_answer_once", "answers", ["lesson_id", "student_id", "scene", "question"])
    op.drop_index("ix_answers_stats", "answers")
    op.create_index("ix_answers_stats", "answers", ["lesson_id", "scene", "question"])
    op.create_index("ix_answers_student_id", "answers", ["student_id"])
    op.drop_constraint("uq_lost_signal", "lost_signals")
    op.create_unique_constraint("uq_lost_signal", "lost_signals", ["lesson_id", "scene", "student_id"])
    op.create_index("ix_lost_signals_student_id", "lost_signals", ["student_id"])

    op.create_table(
        "reviews",
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column("lesson_id", sa.Integer, sa.ForeignKey("lessons.id", ondelete="CASCADE"), nullable=False),
        sa.Column("student_id", sa.String(64), nullable=False),
        sa.Column("student", sa.String(40), nullable=False),
        sa.Column("scene", sa.Integer, nullable=False),
        sa.Column("question", sa.Integer, nullable=False),
        sa.Column("correct", sa.Boolean, nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
    )
    op.create_index("ix_reviews_lesson_id", "reviews", ["lesson_id"])
    op.create_index("ix_reviews_student_id", "reviews", ["student_id"])


def downgrade():
    # The old schema holds one lesson per class and one answer per name, so older lessons and clashes go.
    op.drop_table("reviews")
    op.execute("DELETE FROM lessons a USING lessons b WHERE a.classroom_id = b.classroom_id AND a.id < b.id")
    op.execute("DELETE FROM answers a USING answers b WHERE a.classroom_id = b.classroom_id AND a.student = b.student "
               "AND a.scene = b.scene AND a.question = b.question AND a.id > b.id")
    op.execute("DELETE FROM lost_signals a USING lost_signals b WHERE a.classroom_id = b.classroom_id "
               "AND a.scene = b.scene AND a.student = b.student AND a.id > b.id")
    op.drop_index("ix_answers_student_id", "answers")
    op.drop_index("ix_answers_stats", "answers")
    op.drop_constraint("uq_answer_once", "answers")
    op.drop_index("ix_lost_signals_student_id", "lost_signals")
    op.drop_constraint("uq_lost_signal", "lost_signals")
    for table in SIGNALS:
        op.drop_column(table, "lesson_id")
        op.drop_column(table, "student_id")
    op.create_unique_constraint("uq_answer_once", "answers", ["classroom_id", "student", "scene", "question"])
    op.create_index("ix_answers_stats", "answers", ["classroom_id", "scene", "question"])
    op.create_unique_constraint("uq_lost_signal", "lost_signals", ["classroom_id", "scene", "student"])
    op.drop_index("ix_lessons_classroom_id", "lessons")
    op.create_unique_constraint("lessons_classroom_id_key", "lessons", ["classroom_id"])
