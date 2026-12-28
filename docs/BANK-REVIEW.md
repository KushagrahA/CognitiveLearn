# Phase 9 • Local catalogue review

Open [Maximum value](http://127.0.0.1:5186/solve/a01) on the Mac. The problem picker groups tasks by topic. Enable learning insights under Progress before submitting to try personalised feedback. Run uses examples only. Submit grades additional private cases in the isolated C++17 runner. Use fictional examples. The private HTTPS classroom exposes the bank for staff review. IndexStudy and pilot enrollment remain closed. See the [version 1 audit](BANK-AUDIT.md) and [per-problem matrix](BANK-QUALITY.md).

## Coverage

The plan's 80 tasks include 60 practice tasks and 20 checks. Difficulty totals are 40 easy, 30 medium and 10 hard. A04, A05 and A08 keep their original routes. Four earlier exercises remain available through the original routes and schedule outside the 80. One of those four is ordinary practice, so the initial picker contains 61 options.

The new bank uses slot 07 as a seven-day retention check and slot 08 as a one-day transfer check. The table shows the matching practice skill. The prior distinct-position pathway for A08 keeps its existing two-solve or diagnostic trigger and additional checks. All times are minimum delays. Only a learner's own eligible work unlocks a reserved task. Withdrawing insights removes pending assignments and feedback. Opened drafts and grades stay accessible and cannot count as fresh retests.

| Topic | Retention skill | Transfer skill |
| --- | --- | --- |
| Arrays | Extrema scan | Distinct positions |
| Strings | Mirror comparison | Frequency table |
| Linked lists | List traversal | Pointer reversal |
| Stacks | Last in first out | Nested order |
| Trees | Tree structure | Breadth-first traversal |
| Searching and sorting | Binary search | Boundary search |
| Queues | First in first out | Wraparound |
| Recursion | Decimal recursion | Include or exclude |
| Graphs | Visited set | BFS layers |
| Dynamic programming | Two prior states | Take or skip |

Select a skill under Progress to see the seven indicators. Only matching topic, difficulty and skill are grouped. A single reserved task cannot meet a two-task percentage threshold. Counts remain visible. Other skills need parallel variants before comparable follow-ups can be reported. Efficiency still requires human review. Passing output tests cannot establish which algorithm the student used.

## Feedback and checks

The 17 new output patterns are deterministic teaching cues. For example, a maximum initialized to zero can pass both visible examples but fail on negative numbers. The feedback suggests starting from an actual element. Repeat attempts at one task do not establish a recurring pattern. The path recommends a prerequisite, retry or next eligible exercise. New signals stay outside the original reviewer dataset and model. No student data or model fitting was used.

Run the following from the project root. The browser exercise writes only to local practice and needs the local services from [DSA-DEMO.md](DSA-DEMO.md). The C++ verifier uses the local isolated compiler. Keep the authoring sources, tests, answer keys, and review files away from student distributions.

    api/.venv/bin/python tests/bank_manifest.py
    api/.venv/bin/python -m pytest -q api tests/test_pilot_ops.py
    api/.venv/bin/python tests/bank_quality.py
    npm --prefix web run build
    node tests/bank.mjs
    python3 tests/release_guard.py

The 80 task digests cover 163 public examples and 556 private cases. The isolated C++17 check now covers all 80 tasks, including an exhaustive pair search for small inputs. The browser rehearsal submitted an incorrect and a corrected C++ answer and verified a locked follow-up on desktop and topic navigation on mobile.

## Release gate

The review digests in tests/bank-v1.json detect accidental edits. A second author must review statements, difficulty, prerequisite links, limits, solutions, incorrect variants and teaching cues before classroom release. Record sign-off per version. Freeze affected content and create a new revision for corrections. Keep earlier results attributable to their original version. Automatic regrading remains disabled. The 80-task classroom launch remains pending review.

For class-specific editing, independent publication and consent-based regrading, see [Problem Studio](PROBLEM-STUDIO.md).
