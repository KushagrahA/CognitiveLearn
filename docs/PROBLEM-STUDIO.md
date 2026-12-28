# Problem Studio

Open [Problem Studio](http://127.0.0.1:5186/staff/problems) on the Mac. StudioLab is a separate local staff sandbox. IndexStudy remains closed and its content is pinned. The private HTTPS pilot runs revision 008. Open /staff/problems on its trusted LAN address and activate an instructor or reviewer account in ArraysLab. The picker includes 80 bank problems and four legacy activities. Staff review marks the 77 additions awaiting independent review. Each class needs its own publication before learners can access an addition. No changes made here publish to other classes or the general local catalogue.

## Try the workflow

1. Use separate browser profiles for the instructor and reviewer. The local staff cookie is shared between tabs. Open the appropriate one-time file in the private/invitations folder locally and paste the code only into the staff sign-in form. Keep it out of recordings, messages and repositories. Invitations expire after 24 hours. The local staff session lasts one hour.
2. As instructor, choose a problem. Edit its title, statement, C++17 starter or hints. Describe what changed in language suitable for the learner. The reviewer note is private. Check the student preview.
3. Expand Private tests to append a bounded input. Example for Two Sum — two values of −11 and −6 with a target of −17. The complete input is shown below.

       2 -17
       -11 -6

4. Save the draft, test the revision and submit for review. The server checks schema, bounds, duplicate cases, reference answers, incorrect outputs and the fingerprint. It repeats validation before publication. There are up to 12 cases in total and up to four additions. Some exhaustive reference routines have smaller authoring limits. Input format, skill, difficulty, thresholds, sample suites and checker code stay pinned. The automated check looks for a main function in starter text. It does not compile an instructor's starter. Verify the starter and problem wording independently.
5. A different reviewer opens the same problem, checks the changes, and records an independent review. Request changes or approve. Publish separately. A reviewer may author a draft but cannot approve or publish their own work. Reload after a stale-version warning. A new save archives the previous draft and requires fresh checks.
6. To suspend a faulty task, a reviewer selects Pause problem. History stays available. Publish a reviewed correction to resume. To restore an older document, open it in Version history and submit it as a new revision with a new reason. The interface lists the latest 50 revisions and the original. Revision numbers include archived drafts.

## Controlled regrading

Publication leaves existing submissions intact. A learner can see the original statement and verdict, correction reason and target revision in their own history. Only that learner can authorise a regrade of one eligible retained submission. No bulk or automatic execution follows publication. Runs, simulated jobs, missing source, pending jobs and unavailable grading services cannot trigger a new regrade. The server uses the stored source and hint count and logs the request. A new job goes through the same isolated judge, quota and queue limits. A failed infrastructure request can be retried.

When learning insights are enabled for the original work, the effective grade replaces the earlier result at its original position in the evidence sequence. Both verdicts remain in history. A regrade does not create an extra learning opportunity. Unopened recommendations are recalculated and seen checks stay seen. Frozen research packets affected by subsequent regrades are excluded from review and export. No existing study data is relabelled. The staff-only sandbox has no learner records. To exercise the complete path use the isolated test below.

## Local operations

From the project root, use these commands to replace expired StudioLab invitations. Reissuing a code invalidates the previous local session. Never print the file contents in shared output.

    api/local.sh python class_admin.py invite StudioLab Instructor --role instructor
    api/local.sh python class_admin.py invite StudioLab Reviewer --role reviewer

Local practice uses Alembic revision 008. An encrypted local snapshot was verified before the migration. Keep the recovery identity and backups private. For future private releases, deploy the matching schema, role grants, worker, API and frontend together after a backup and staging verification. Never downgrade a database containing revision history. The research lock is independent of the release.

## Verification using fictional records

    api/.venv/bin/python -m pytest -q api tests/test_pilot_ops.py
    api/.venv/bin/python tests/study_flow.py
    npm --prefix web run build
    node tests/classroom.mjs
    APP_ENV=test DATABASE_URL=sqlite:// JUDGE_MODE=docker api/.venv/bin/python api/test_editorial.py
    python3 tests/release_guard.py

The final C++ scenario compiles a fixed maximum-value solution inside the verified local sandbox. It passes v1, fails an extra negative-only test in v2, and retains the original accepted grade. The profile changes to one unsuccessful opportunity. Its test database is disposable. Staff browser tests use separate fictional sessions. PostgreSQL tests use a disposable classroom with limited application permissions.
