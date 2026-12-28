from alembic import op
import sqlalchemy as sa

revision = "003"
down_revision = "002"


def upgrade():
    op.create_table(
        "assignments",
        *[
            sa.Column(n, sa.String, primary_key=True)
            for n in ("workspace", "purpose", "slug")
        ],
        sa.Column("version", sa.String, nullable=False),
        sa.Column("trigger", sa.String, nullable=False),
        sa.Column("instructed", sa.Float, nullable=False),
        sa.Column("due", sa.Float, nullable=False),
        sa.Column("opened", sa.Float),
        sa.Column("completed", sa.Float),
    )


def downgrade():
    op.drop_table("assignments")
