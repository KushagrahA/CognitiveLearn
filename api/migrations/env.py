from alembic import context
from store import db, Base
import class_models  # register class tables

with db.connect() as connection:
    context.configure(connection=connection, target_metadata=Base.metadata)
    with context.begin_transaction():
        context.run_migrations()
