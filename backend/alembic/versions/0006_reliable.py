"""Two-step sign-in, lessons that open while they are being written, and three indexes that were missing.
Only adds things, so the version before it keeps working against this schema.

Revision ID: 0006
"""
import sqlalchemy as sa
from alembic import op

revision = "0006"
down_revision = "0005"

# Read by the class report, by "forget me", and by every delete of a lesson or class.
INDEXES = (("doubts", "lesson_id"), ("doubts", "student_id"), ("lost_signals", "classroom_id"))


def upgrade():
    op.add_column("lessons", sa.Column("writing_until", sa.DateTime(timezone=True)))
    op.add_column("users", sa.Column("totp_secret", sa.String(40)))
    op.add_column("users", sa.Column("totp_on", sa.Boolean, nullable=False, server_default=sa.false()))
    op.add_column("users", sa.Column("totp_step", sa.BigInteger, nullable=False, server_default="0"))
    op.add_column("users", sa.Column("backup_codes", sa.JSON, nullable=False, server_default="[]"))
    for table, column in INDEXES:
        op.create_index(f"ix_{table}_{column}", table, [column])


def downgrade():
    # Accounts with two-step sign-in go back to a password only.
    for table, column in INDEXES:
        op.drop_index(f"ix_{table}_{column}", table)
    for column in ("backup_codes", "totp_step", "totp_on", "totp_secret"):
        op.drop_column("users", column)
    op.drop_column("lessons", "writing_until")
