"""Run only in the release job on the dedicated pilot database."""

import os, re
from alembic.config import Config
from alembic import command
from store import PILOT, db

if not PILOT or db.url.database != "classroom" or db.url.username != "postgres":
    raise RuntimeError("Expected dedicated pilot database")
password = os.environ["RUNTIME_PASS"]
if not re.fullmatch("[0-9a-f]{64}", password):
    raise RuntimeError("Invalid credential")
command.upgrade(Config("alembic.ini"), "head")
with db.begin() as conn:
    run = conn.exec_driver_sql
    run("REVOKE CREATE ON SCHEMA public FROM PUBLIC")
    if not run("SELECT 1 FROM pg_roles WHERE rolname='practice'").first():
        run("CREATE ROLE practice LOGIN")
    run("ALTER ROLE practice PASSWORD '" + password + "'")
    run("ALTER ROLE practice SET statement_timeout = '10s'")
    run("GRANT USAGE ON SCHEMA public TO practice")
    run("GRANT SELECT,INSERT,UPDATE,DELETE ON ALL TABLES IN SCHEMA public TO practice")
    run("REVOKE ALL ON TABLE alembic_version FROM practice")
    run("REVOKE UPDATE,DELETE ON TABLE class_audit FROM practice")
    run("REVOKE INSERT,UPDATE,DELETE ON TABLE attempts FROM practice")
    if "GRADER_PASS" in os.environ:
        for role, key in (("grader", "GRADER_PASS"), ("tutor", "FEEDBACK_PASS")):
            secret = os.environ[key]
            if not re.fullmatch("[0-9a-f]{64}", secret):
                raise RuntimeError("Invalid worker credential")
            if not run(f"SELECT 1 FROM pg_roles WHERE rolname='{role}'").first():
                run(f"CREATE ROLE {role} LOGIN")
            run(f"ALTER ROLE {role} PASSWORD '{secret}'")
            run(f"ALTER ROLE {role} SET statement_timeout = '10s'")
            run(f"GRANT USAGE ON SCHEMA public TO {role}")
            run(f"GRANT SELECT ON workspaces,attempts,learning TO {role}")
            run(f"GRANT UPDATE (revision) ON workspaces TO {role}")
        run(
            "GRANT UPDATE (available,lease,status,attempts,receipts,result,tag) ON attempts TO grader"
        )
        run("GRANT INSERT ON feedback TO grader")
        run("GRANT SELECT, UPDATE ON feedback,learning TO tutor")
        run("GRANT SELECT, INSERT, UPDATE ON assignments TO tutor")
        run("GRANT SELECT ON practice,review_windows,studies TO tutor")
        run("GRANT INSERT ON review_windows TO tutor")
        run(
            "GRANT SELECT (id,workspace,research,cohort,complexity_since,review_after,revoked), UPDATE (suggestion) ON class_members TO tutor"
        )
        run("GRANT INSERT ON attempts TO practice")
    run("REVOKE DELETE,UPDATE ON editions FROM practice")
    run("GRANT UPDATE (phase,reviewer,note) ON editions TO practice")
    run("REVOKE DELETE ON publications FROM practice")
    if "GRADER_PASS" in os.environ:
        run("GRANT SELECT ON editions TO grader")
        run("GRANT SELECT (attempt) ON feedback TO grader")
        run("GRANT DELETE ON assignments TO tutor")
