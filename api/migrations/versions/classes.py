from alembic import op
import sqlalchemy as sa

revision = "004"
down_revision = "003"


def upgrade():
    op.create_table(
        "class_members",
        sa.Column("id", sa.String, primary_key=True),
        *[sa.Column(k, sa.String, nullable=False) for k in ("cohort", "alias", "role")],
        sa.Column("workspace", sa.String, sa.ForeignKey("workspaces.id"), unique=True),
        sa.Column("invitation", sa.String, unique=True),
        sa.Column("session", sa.String, unique=True),
        *[
            sa.Column(k, sa.Float)
            for k in ("expires", "until", "revoked", "shared", "research")
        ],
        sa.Column("suggestion", sa.String),
        sa.Column("split", sa.String),
        sa.UniqueConstraint("cohort", "alias"),
    )
    op.create_index("ix_class_members_cohort", "class_members", ["cohort"])
    op.create_table(
        "review_windows",
        sa.Column("id", sa.String, primary_key=True),
        sa.Column(
            "member",
            sa.String,
            sa.ForeignKey("class_members.id"),
            unique=True,
            nullable=False,
        ),
        sa.Column("cutoff", sa.Float, nullable=False),
        sa.Column("packet", sa.JSON, nullable=False),
        sa.Column("votes", sa.JSON, nullable=False),
        sa.Column("decision", sa.JSON),
    )
    op.create_table(
        "class_audit",
        sa.Column("id", sa.String, primary_key=True),
        sa.Column("actor", sa.String, nullable=False),
        sa.Column("event", sa.String, nullable=False),
        sa.Column("at", sa.Float, nullable=False),
    )


def downgrade():
    for table in ("review_windows", "class_audit", "class_members"):
        op.drop_table(table)
