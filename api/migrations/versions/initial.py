from alembic import op
import sqlalchemy as sa

revision = "001"
down_revision = None


def upgrade():
    op.create_table(
        "workspaces",
        sa.Column("id", sa.String, primary_key=True),
        sa.Column("owner", sa.String, unique=True, nullable=False),
        sa.Column("revision", sa.Integer),
        sa.Column("source", sa.String, nullable=False),
        sa.Column("hints", sa.Integer),
    )
    op.create_table(
        "attempts",
        sa.Column("id", sa.String, primary_key=True),
        *[
            sa.Column(name, sa.String, nullable=False)
            for name in ("workspace", "key", "kind", "source")
        ],
        *[
            sa.Column(name, sa.String)
            for name in ("version", "mode", "status", "lease", "tag")
        ],
        sa.Column("hints", sa.Integer),
        sa.Column("attempts", sa.Integer),
        sa.Column("created", sa.Float),
        sa.Column("available", sa.Float),
        sa.Column("receipts", sa.JSON),
        sa.Column("result", sa.JSON),
        sa.UniqueConstraint("workspace", "key"),
    )
    op.create_index("ix_attempts_workspace", "attempts", ["workspace"])


def downgrade():
    op.drop_table("attempts")
    op.drop_table("workspaces")
