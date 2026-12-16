"""Scale and security: shared AI cache, 'I'm lost' signals in the database, one answer per student per
question, a composite index for live stats, and teacher tokens stored as SHA-256 hashes.

Revision ID: 0002
"""
import hashlib

import sqlalchemy as sa
from alembic import op

revision = "0002"
down_revision = "0001"


def upgrade():
    op.create_table(
        "ai_cache",
        sa.Column("key", sa.String(64), primary_key=True),
        sa.Column("value", sa.JSON, nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
    )
    op.create_index("ix_ai_cache_created_at", "ai_cache", ["created_at"])
    op.create_table(
        "lost_signals",
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column("classroom_id", sa.Integer, sa.ForeignKey("classrooms.id", ondelete="CASCADE"), nullable=False),
        sa.Column("scene", sa.Integer, nullable=False),
        sa.Column("student", sa.String(40), nullable=False),
        sa.UniqueConstraint("classroom_id", "scene", "student", name="uq_lost_signal"),
    )
    # Keep each student's first answer to a question, then make that the rule.
    op.execute("DELETE FROM answers a USING answers b WHERE a.classroom_id = b.classroom_id "
               "AND a.student = b.student AND a.scene = b.scene AND a.question = b.question AND a.id > b.id")
    op.create_unique_constraint("uq_answer_once", "answers", ["classroom_id", "student", "scene", "question"])
    op.create_index("ix_answers_stats", "answers", ["classroom_id", "scene", "question"])
    # Teacher tokens: store only a hash, so a database leak doesn't hand out teacher access.
    conn = op.get_bind()
    for row_id, token in conn.execute(sa.text("SELECT id, teacher_token FROM classrooms")).all():
        digest = hashlib.sha256(token.encode()).hexdigest()
        conn.execute(sa.text("UPDATE classrooms SET teacher_token = :d WHERE id = :i"), {"d": digest, "i": row_id})


def downgrade():
    # Token hashes cannot be turned back into tokens; old classes keep working only after this upgrade.
    op.drop_index("ix_answers_stats", "answers")
    op.drop_constraint("uq_answer_once", "answers")
    op.drop_table("lost_signals")
    op.drop_index("ix_ai_cache_created_at", "ai_cache")
    op.drop_table("ai_cache")
