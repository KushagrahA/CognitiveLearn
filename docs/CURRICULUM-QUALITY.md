# Instructor curriculum quality

Open **Curriculum quality** from the instructor dashboard, or use `/staff/quality`. Access is scoped to the signed-in instructor’s class. Reviewers use Problem Studio for independent decisions.

- **Problem bank** shows current public and hidden counts. Use the difficulty flags to discuss the intended method, or open a row and follow its Studio link to inspect a proposed change. Only the 80 bank tasks are included.
- **Misconceptions** shows repeated signals, pending follow-ups and feedback flags by topic and skill. Each person counts once per skill after sharing graded submissions on two distinct problems. First pass refers to the first eligible submission in that skill without platform hints. Regrades replace the original opportunity. Signals describe output patterns and do not establish intent.
- **Diagnostics** shows instructor discussion prompts. Each learner can separately opt in to future check outcomes while sharing graded work. A question counts once per person using the latest eligible record. Both the check and the supporting evidence must follow opt-in. Small groups and distributions with a nonempty category below five are hidden. Withdrawal is effective on the next request. Answers, source code and individual learner rows are omitted.
- **Revision history** shows creation dates, authors, reviewers and current decision states. Publication and regrading stay in Studio. The history covers content versions, not every administrative event.

The offline baseline comes from `api/.venv/bin/python tests/bank_quality.py`. Regenerate it only after reviewing the v1 manifest and running the isolated C++ verifier. The dashboard omits mismatched baselines. C++ counts include replays. Difficulty comparisons are provisional author judgements. Constant-output matches are single-case audit results, separate from the full-submission diagnostic controls. Published revisions require their own verification.

Verify with the API suite, `api/.venv/bin/python tests/bank_quality.py --checks-only`, `npm --prefix web run build`, `node tests/classroom.mjs` and `python3 tests/release_guard.py`.

See the [ArraysLab technical review](ARRAYSLAB-REVIEW.md) for the six v2 proposals and five provisional difficulty decisions.
