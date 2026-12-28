"""Invite-bound accounts and independently revocable device sessions."""

from alembic import op
import sqlalchemy as sa

revision = "006"
down_revision = "005"


def upgrade():
    op.add_column("class_members", sa.Column("password_hash", sa.String))
    op.create_table(
        "auth_families",
        sa.Column("id", sa.String, primary_key=True),
        sa.Column(
            "member", sa.String, sa.ForeignKey("class_members.id"), nullable=False
        ),
        sa.Column("expires", sa.Float, nullable=False),
        sa.Column("revoked", sa.Float),
    )
    op.create_index("ix_auth_families_member", "auth_families", ["member"])
    op.create_table(
        "auth_refresh",
        sa.Column("digest", sa.String, primary_key=True),
        sa.Column(
            "family",
            sa.String,
            sa.ForeignKey("auth_families.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("used", sa.Float),
    )


def downgrade():
    op.drop_table("auth_refresh")
    op.drop_table("auth_families")
    op.drop_column("class_members", "password_hash")
