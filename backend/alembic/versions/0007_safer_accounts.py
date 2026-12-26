"""Sign-ins that change their token on every use, a name for each signed-in device, room for an encrypted two-step
secret, and an audit log the database refuses to edit. Only adds things, so the version before it keeps working.

Revision ID: 0007
"""
import sqlalchemy as sa
from alembic import op

revision = "0007"
down_revision = "0006"


def upgrade():
    op.add_column("sessions", sa.Column("prev_hash", sa.String(64)))
    op.add_column("sessions", sa.Column("rotated_at", sa.DateTime(timezone=True)))
    op.add_column("sessions", sa.Column("confirmed", sa.Boolean, nullable=False, server_default=sa.true()))
    op.add_column("sessions", sa.Column("device", sa.String(60), nullable=False, server_default="Unknown device"))
    op.add_column("sessions", sa.Column("last_seen", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()))
    op.create_index("ix_sessions_prev_hash", "sessions", ["prev_hash"])
    op.alter_column("users", "totp_secret", type_=sa.String(200))
    op.create_table(
        "audit_log",
        sa.Column("id", sa.BigInteger, primary_key=True),
        sa.Column("at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("user_id", sa.Integer),
        sa.Column("event", sa.String(30), nullable=False),
        sa.Column("detail", sa.String(80), nullable=False),
        sa.Column("prev_hash", sa.String(64), nullable=False),
        sa.Column("hash", sa.String(64), nullable=False),
    )
    op.create_index("ix_audit_log_user_id", "audit_log", ["user_id"])
    op.execute("CREATE FUNCTION audit_log_is_final() RETURNS trigger LANGUAGE plpgsql AS "
               "$$ BEGIN RAISE EXCEPTION 'audit_log rows cannot be changed'; END $$")
    op.execute("CREATE TRIGGER audit_log_final BEFORE UPDATE OR DELETE ON audit_log "
               "FOR EACH ROW EXECUTE FUNCTION audit_log_is_final()")
    op.execute("CREATE TRIGGER audit_log_kept BEFORE TRUNCATE ON audit_log "
               "FOR EACH STATEMENT EXECUTE FUNCTION audit_log_is_final()")


def downgrade():
    # Encrypted two-step secrets don't fit the old column, so those accounts go back to a password only.
    op.execute("UPDATE users SET totp_secret = NULL, totp_on = false, totp_step = 0, backup_codes = '[]' WHERE length(totp_secret) > 40")
    op.alter_column("users", "totp_secret", type_=sa.String(40))
    op.drop_table("audit_log")
    op.execute("DROP FUNCTION audit_log_is_final()")
    op.drop_index("ix_sessions_prev_hash", "sessions")
    for column in ("last_seen", "device", "confirmed", "rotated_at", "prev_hash"):
        op.drop_column("sessions", column)
