"""Choose a decision point at enrollment, before observing outcomes."""

from alembic import op
import sqlalchemy as sa

revision = "005"
down_revision = "004"


def upgrade():
    op.add_column(
        "class_members",
        sa.Column("review_after", sa.Integer, nullable=False, server_default="2"),
    )


def downgrade():
    op.drop_column("class_members", "review_after")
