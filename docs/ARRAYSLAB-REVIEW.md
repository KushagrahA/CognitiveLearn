# ArraysLab • Version 2 technical review

**Recommendation — accept all six additional tests for independent sign-off.** D03 closes a gap in the complete suite. The other five add private checks for mistakes that previously failed only on a visible example. No publication, regrade, enrollment or change of difficulty is part of this review.

This is a technical review of drafts prepared by the same assistant. The second-author decision required by the DSA guide (pages 13 and 45–51) remains open. Use the fingerprint prefixes to identify this snapshot. Recheck any superseding draft.

## Six revision decisions

The proposed text, starter and hints match the base problem after the Studio’s whitespace normalization. Each draft adds one bounded, nonduplicate private input plus a learner-facing reason. All six fingerprints matched. The table counts public and private cases together, including the addition. Each incorrect rule below passed every old hidden case and failed the new one.

| ID and fingerprint prefix | Cases | Error exposed | Assessment and reviewer note |
| --- | ---: | --- | --- |
| A02 · 3ae3cc5c47be | 10 | Dropping a one-element result | Accept. A singleton is unchanged even when no swaps occur. Review the empty case separately. The opposing-pointer hint fits a linear scan with constant extra space. An output checker cannot verify in-place mutation. |
| D03 · 5fd5f98321fc | 10 | Returning the first cost in the two-stair base case | Accept first. The two legal starts have different costs. A solution that special-cases two stairs incorrectly passed both samples and every old hidden case. The paid-predecessor hint supports a linear solution with two rolling values. |
| K04 · 82477dad3e7b | 12 | Balancing each bracket type independently | Accept. Prefix counts can stay nonnegative even with invalid nesting. Matching the latest opener is necessary. Linear time and linear stack space suffice. This suite now fills the 12-case limit. |
| K07 · 7cabd75e616a | 7 | Serving the oldest outstanding edit | Accept. Two distinguishable edits are pending at removal. The newest is removed and printed. Keep the delayed check tied to K01. |
| Q07 · 6019a30d2319 | 7 | Serving the newest outstanding ticket | Accept. The same command sequence as K07 requires the opposite removal. This is useful for distinguishing FIFO from LIFO. Keep the delayed check tied to Q01. Both command tasks need linear total time and at most linear storage. |
| T02 · f026e96d4dcb | 10 | Excluding a root with no children | Accept. A lone root counts as a leaf regardless of its value. The hint correctly requires checking both child pointers. A breadth-first scan is linear with storage proportional to maximum width. |

K07 and Q07 already shared examples. Do not treat performance on those parallel sequences as proof of independent transfer. Keep the wrong-order cue tentative. The other four probes should receive generic feedback when a specific cause cannot be established.

## Five difficulty decisions

Keep the plan’s Easy slots and its 40/30/10 distribution. The audit's Medium flags refer to the reasoning needed for an unaided implementation. Keep those flags visible for the first learner calibration. These recommendations are provisional.

| ID | Recommendation | Teaching and measurement decision |
| --- | --- | --- |
| B02 | Easy with a lower-bound demonstration | B01 supplies first-occurrence semantics. Demonstrate how equality preserves the left candidate and how to verify absence. Review O(log n) comparisons separately from correctness. |
| B07 | Keep aligned with B02 | The shelf prompt permits a linear scan. It tests the returned position, but cannot establish retention of binary search. Require method review before giving algorithm-specific credit. Consider explicitly naming binary search in a future revision if method retention is the goal. |
| G03 | Easy after a guided traversal | G01 supplies adjacency lists. Trace marking the source before expanding neighbors, including a source equal to the destination. A single traversal takes O(V + E) without sorting. |
| G07 | Keep aligned with G03 | Counting every reachable vertex tests full exploration. Check source inclusion, cycles and disconnected components. Count vertices when first marked. Do not stop on the first discovery. |
| D03 | Keep Easy after D02, highest priority for calibration | The learner must distinguish reaching a stair from paying to leave it. Start with zero cost at positions 0 and 1. For each later position compare both predecessor costs including departure. If this remains difficult, reassess before the dependent D04 and D05 tasks. |

Collect evidence only after an authorized opening. Compare unaided first submissions, time and hints within similar prior experience. Separate delayed checks from practice, honor sharing consent and suppress groups below five. No learner difficulty or misconception accuracy was estimated here.

## Verification

- The existing isolated C++17 service ran 87 reference cases across ten distinct problems. D03 occurs in both review sets. All six pinned starter templates compiled and exited normally. They are intentionally incomplete.
- Independent comparisons covered 1,200 binary-search cases, 1,390 reachability cases and 3,276 stair-cost cases. These bounded checks use sorted sequences through length seven, all simple undirected graphs through four vertices, and cost sequences of length two through seven over three nonnegative costs.
- The six inputs matched the live private drafts. The test wrapper reads content and status in a read-only transaction. Only pinned local starter and reference source are sent through the existing isolated worker. No classroom attempt is created.
- After the review all six remained at v2 in review with no published edition. Reviewers should verify the live contents, then record their own decisions in Studio. Do not copy private input values into learner-facing change notes.

Run the offline tests from the project root. The second command is operator-only and requires the same pending drafts, an idle pilot and the verified judge.

    api/.venv/bin/python -m pytest -q tests/test_revision_review.py
    api/.venv/bin/python tests/review_batch.py
