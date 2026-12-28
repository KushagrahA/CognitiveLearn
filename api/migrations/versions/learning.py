from alembic import op
import sqlalchemy as sa

revision = "002"
down_revision = "001"


def upgrade():
    op.create_table(
        "practice",
        sa.Column("workspace", sa.String, primary_key=True),
        sa.Column("slug", sa.String, primary_key=True),
        sa.Column("source", sa.String, nullable=False),
        sa.Column("revision", sa.Integer),
        sa.Column("hints", sa.Integer),
        sa.Column("opened", sa.Float),
        sa.Column("reveals", sa.JSON),
    )
    op.create_table(
        "learning",
        sa.Column("workspace", sa.String, primary_key=True),
        sa.Column("since", sa.Float, nullable=False),
        sa.Column("policy", sa.String),
        sa.Column("reviews", sa.JSON),
    )
    op.create_table(
        "feedback",
        sa.Column("attempt", sa.String, primary_key=True),
        sa.Column("workspace", sa.String, nullable=False),
        sa.Column("completed", sa.Float, nullable=False),
        sa.Column("status", sa.String),
        sa.Column("snapshot", sa.JSON),
        sa.Column("message", sa.String),
        sa.Column("rating", sa.String),
        sa.Column("review", sa.JSON),
    )
    op.create_index("ix_feedback_workspace", "feedback", ["workspace"])


def downgrade():
    for name in ("feedback", "learning", "practice"):
        op.drop_table(name)
