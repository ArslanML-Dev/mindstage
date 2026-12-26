"""A key per request, so a retry after a lost answer doesn't make a second class or count a revision answer twice.
Also stops any one query after 30 seconds. Only adds things.

Revision ID: 0008
"""
import sqlalchemy as sa
from alembic import op

revision = "0008"
down_revision = "0007"


def upgrade():
    for table in ("classrooms", "reviews"):
        op.add_column(table, sa.Column("request_id", sa.String(64)))
        op.create_index(f"uq_{table}_request_id", table, ["request_id"], unique=True)
    # Set on the role because Neon's pooled address doesn't pass settings through. A host that forbids it is fine without.
    op.execute("DO $$ BEGIN EXECUTE format('ALTER ROLE %I SET statement_timeout = %L', current_user, '30s'); "
               "EXCEPTION WHEN insufficient_privilege THEN NULL; END $$")


def downgrade():
    op.execute("DO $$ BEGIN EXECUTE format('ALTER ROLE %I RESET statement_timeout', current_user); "
               "EXCEPTION WHEN insufficient_privilege THEN NULL; END $$")
    for table in ("classrooms", "reviews"):
        op.drop_index(f"uq_{table}_request_id", table)
        op.drop_column(table, "request_id")
