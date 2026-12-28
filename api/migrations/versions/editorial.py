"""Class publications and immutable, permissioned regrade links."""

from alembic import op
import sqlalchemy as sa

revision = "008"
down_revision = "007"


def upgrade():
    op.create_table(
        "editions",
        sa.Column("id", sa.String, primary_key=True),
        *[
            sa.Column(n, sa.String, nullable=False)
            for n in ("cohort", "slug", "author", "phase", "fingerprint")
        ],
        sa.Column("number", sa.Integer, nullable=False),
        sa.Column("payload", sa.JSON, nullable=False),
        sa.Column("reviewer", sa.String),
        sa.Column("note", sa.String),
        sa.Column("created", sa.Float, nullable=False),
        sa.UniqueConstraint("cohort", "slug", "number"),
    )
    op.create_table(
        "publications",
        sa.Column("cohort", sa.String, primary_key=True),
        sa.Column("slug", sa.String, primary_key=True),
        sa.Column("live", sa.String),
        sa.Column("frozen", sa.Integer, nullable=False),
        sa.Column("generation", sa.Integer, nullable=False),
    )
    op.add_column("attempts", sa.Column("edition", sa.String))
    op.add_column("attempts", sa.Column("replaces", sa.String))
    op.create_index("ix_attempts_replaces", "attempts", ["replaces"])


def downgrade():
    if (
        op.get_bind()
        .execute(
            sa.text(
                "select 1 from editions union all select 1 from publications limit 1"
            )
        )
        .first()
    ):
        raise RuntimeError(
            "Preserve published history. Restore a compatible backup instead."
        )
    op.drop_index("ix_attempts_replaces", table_name="attempts")
    for name in ("edition", "replaces"):
        op.drop_column("attempts", name)
    op.drop_table("publications")
    op.drop_table("editions")
