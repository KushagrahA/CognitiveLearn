# Version 1 curriculum audit

**Decision — keep the bank in staff review.** All 80 original versions passed the automated checks below. Independent editorial sign-off and learner validation remain outstanding. No classroom content, accounts or grades changed. The [task matrix](BANK-QUALITY.md) covers the 60 practice tasks and 20 reserved assessments. This audit follows the DSA guide on pages 13, 28 and 45–51.

## Correctness and coverage

- The sandboxed C++17 program and Python checkers agreed on 2,152 evaluations. This includes 163 examples, 556 hidden cases, 1,335 deterministic generated inputs and 98 labelled replays. These are evaluations, not distinct inputs. A04, A05 and A08 use a quadratic C++ oracle with a separate existence check and allow any valid index order. Python also checked 178 index pairs and the 100,000-element limit for each pair task.
- In an isolated output replay, changing just one hidden answer flipped the grade on each of 556 trials. Only sample rows appeared in the result. Each suite has at least two examples and no normalized sample/hidden duplicates within that task. The checker rejected 2,157 malformed, blank or oversized outputs.
- Each problem has a manually selected plausible wrong output. Of 98 probes, 88 use existing hidden inputs, four use samples and six use candidate additions. All 98 failed as expected. These probes test outputs. They cannot prove that a solution used pointers, recursion, the intended data structure or the target time complexity.
- The authoring validator accepted six additions in memory. Review the final section of tests/quality_cases.txt privately. K04 needs a hidden crossing and T02 needs a hidden singleton. Their selected edge cases currently rely on samples. K07 and Q07 distinguish removal order only in public examples. A02 needs a hidden singleton and D03 needs unequal starting costs in the two-step case. Create new revisions through Studio and obtain a separate review before publication. Do not edit the v1 digest or automatically regrade.
- Review wording for S01, R03 and R05. The word-specific empty marker and the general no-output marker can appear contradictory. Confirm that the word marker takes precedence. Check the odd-length palindrome in S03 independently of the visible example. Its suite already reaches the 12-case cap, so a replacement needs a reviewed revision.

## Difficulty and alignment

All 80 slots match the planned 40 easy, 30 medium and 10 hard labels. Prerequisite chains terminate at direct practice tasks. All 20 reserved tasks share topic, skill and difficulty with their assigned practice task. The skill review considers a single traversal or base operation easy, coordinated state medium, and interacting invariants or combinatorial search hard. It is a provisional judgement of the intended method, separate from measured learner difficulty.

| Review together | Why the easy label needs review | Instructor check |
| --- | --- | --- |
| B02 and B07 | First occurrence with duplicates needs boundary tracking beyond membership. | Check the lower-bound strategy in both tasks. B07 allows a linear scan by output alone. |
| G03 and G07 | Reachability requires a frontier and a visited set alongside graph construction. | Check prerequisite support for traversal and cycles. |
| D03 | Two starting states and payment on departure complicate the recurrence. | Check the base states and final transition with unequal costs. |

Keep current labels until independent review. With authorized data later, compare unassisted first-submission success, time and hint use within prior-skill groups. Report denominators and uncertainty, separate repeated exposures and reserved tasks, and leave sparse results uncalibrated.

## Misconception evidence

For the subsequent full-submission controls and the six submitted revisions, see [Bank diagnostics](DIAGNOSTICS.md). The following figures describe the original individual-case audit.

The labelled checks expected 39 specific signals and 59 generic mismatches. All matched, including all 17 bank teaching cues and two pair error categories. Specific signals appeared on 35 tasks in this probe set. Generic feedback on the others is not evidence of a successful diagnosis. For example, R08 detects an omitted empty selection at zero members but falls back to generic feedback for a positive population and a zero-size selection.

For the 77 newer tasks the audit also tried six common constant outputs on individual authored inputs. On 21 tasks at least one triggered a specific cue. Such a collision shows why a matching answer alone cannot identify the cause. The matrix counts case/output combinations, not unique students or first failures. Keep wording tentative and corroborate with a trace or independent review. No student precision, recall or F1 is available. Keep synthetic probes out of training and evaluate on independently adjudicated, held-out learners when authorized.

## Reproduce privately

Run from the repository root. The first command is also in the CI workflow. The second requires the verified local Docker sandbox and regenerates the matrix. No student or deployment credentials are needed.

    api/.venv/bin/python tests/bank_quality.py --checks-only
    api/.venv/bin/python tests/bank_quality.py
    python3 tests/release_guard.py

Keep the authoring repository private. Never distribute tests, reference sources, staff reports or answer keys in the learner bundle.
