# Guided practice for the five difficulty flags

In Problem Studio, select the task and expand **Preview guided practice**. A signed-in instructor can start at `/staff/problems?task=b02`. Previewing a lesson creates no learner attempt. The five ratings remain provisional pending learner evidence and the existing publication rules still apply.

| Task | Try this in the visualisation | Ask the learner |
| --- | --- | --- |
| B02 | Step through duplicates | Why keep searching to the left after a match? |
| B07 | Compare a missing key with one past the end | When is the boundary safe to read? |
| G03 | Compare connected and split graphs | Which discoveries prove a path exists? |
| G07 | Trace a cycle, then isolate the source | Why does an isolated source still count? |
| D03 | Compare two stairs with a tie | Which step charges the fee when you move? |

In practice, try the task unaided first. Each hint unlocks one more layer.

1. Answer a short prerequisite question and read the explanation. Retry freely.
2. Choose a worked example and step forward or back. Compare the highlighted state with the explanation. Restart to predict the next change.
3. Read pseudocode and complexity guidance, then write your own C++.

The server records assistance before returning the material. Reopening restores unlocked levels. Warm-up answers and animation position are temporary and ungraded. Earlier submissions keep their original hint counts. B07 and G07 still require the delayed reassessment window. Examples are authored separately from grader tests.

## Verification

Run from the project root using an isolated test database and the fake judge. The browser suite requires a built web client.

    APP_ENV=test JUDGE_MODE=fake DATABASE_URL=sqlite:// api/.venv/bin/python -m pytest -q api/test_lessons.py
    npm --prefix web run build
    node tests/classroom.mjs

Review lesson alignment again before publishing a revision that changes the problem contract. Keep instructor preview separate from student enrollment.
