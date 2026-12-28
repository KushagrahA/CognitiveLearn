"""Reserve pseudonymous slots separately from accounts."""

from alembic import op
import sqlalchemy as sa

revision = "007"
down_revision = "006"


def upgrade():
    op.create_table(
        "studies",
        sa.Column("cohort", sa.String, primary_key=True),
        sa.Column("allocation", sa.JSON, nullable=False),
        sa.Column("created", sa.Float, nullable=False),
        sa.Column("opened", sa.Float),
        sa.Column("deadline", sa.Float),
        sa.Column("terms", sa.String),
        sa.Column("reference", sa.String),
    )
    op.add_column("class_members", sa.Column("complexity_since", sa.Float))


def downgrade():
    op.drop_column("class_members", "complexity_since")
    op.drop_table("studies")
