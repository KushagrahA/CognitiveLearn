# Bank diagnostics and staff review

The plan’s two-problem threshold applies to the 77 additional bank tasks. The three original pair tasks retain their existing diagnostics and study rules. Learning insights require consent.

## Evidence

The checker still grades individual cases. A specific hint now requires a completed submission with varied normalized output, at least one accepted case and one consistent recognized error across all failures. Mixed mistakes, incomplete runs and constant answers receive general guidance. The worker retains the evidence version in the internal tag. Historical first-failure tags cannot trigger a new check. This change does not regrade earlier results.

In Progress, the same corroborated cue on two distinct tasks can offer a short question while a problem remains unresolved. Repeated attempts on one problem count once. The nine shared topics cover extrema initialization, frequencies, removal order, first occurrence, empty choices, graph distance, empty output, counting matches and nonadjacent choices. Single-task cues can suggest a check without claiming a recurring pattern.

Questions are optional. The server checks ownership and evaluates the choice. Incorrect answers show a worked example and an easier prerequisite when one is available. Correct answers encourage code review. The checks do not affect grades. A bank answer cannot create or reset a pair-study assignment.

## Evidence limits

The [v1 matrix](BANK-QUALITY.md) measures individual output matches. A separate regression test replays seven constant outputs including blank across 77 complete suites. The old first-failure rule triggered three cues across 539 runs. The new rule triggered zero. It retained 29 authored variants with varied answers and at least one accepted case. These deterministic controls do not estimate student precision or recall.

## Review queue

In the private ArraysLab Problem Studio, entries marked **In review** appear first. Inspect the new hidden case alongside v1, verify the expected output independently, and approve or reject the draft with a note. Publication is separate. The six v2 drafts cover A02, D03, K04, K07, Q07 and T02. No regrade was requested. The audit identities beginning with BankQA have no active password or session. Keep the author records for provenance. Revoking those identities would invalidate the publication gate.

## Reproduction

Run from the repository root. The browser test uses an isolated disposable database.

    APP_ENV=test JUDGE_MODE=fake DATABASE_URL=sqlite:// api/.venv/bin/python -m pytest -q api tests/test_pilot_ops.py
    api/.venv/bin/python tests/bank_quality.py
    npm --prefix web run build
    node tests/classroom.mjs
    python3 tests/release_guard.py
