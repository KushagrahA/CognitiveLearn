# IndexStudy • facilitator guide

**Prepared, enrollment closed.** This study collects labels for one skill, selecting distinct array indices in C++17. It does not establish that personalised practice improves learning. No invitation should be issued until the study guide has agreed to the protocol, access and retention and any required institutional approval is recorded.

## Before opening

The private deployment explicitly sets STUDENT_ENROLLMENT to closed. Student invitations, activation and study opening are blocked. The opening procedure below is for a future authorized deployment only.

1. Confirm who may participate, the study contact and withdrawal channel, permitted assessors, whether participation affects grades, and when each type of data will be removed. Agree on the participant wording below, including timing and any approved adaptations. Never require research to access practice.
2. Confirm a named person is responsible for removal from the live database, copies, exports and backups. The collection deadline stops access to study queues and new exports. **It does not delete data.** The project plan proposes 30 days for submission source, 14 days for routine traces, rolling 30-day backups and course-end profile cleanup. These intervals are proposals. Shorten them where required. Verify the actual cleanup process before promising a deadline.
3. Reserve three independent staff identities for ReaderA, ReaderB and Referee, and a separate Instructor. The local operator handles optional efficiency inspection. Keep the real identity-to-alias list offline, separate from this project. Check one human per account. Use the private LAN and device certificate instructions in [the pilot guide](PRIVATE-PILOT.md). Never share a key, directory of codes or terminal screenshot.
4. The prepared cohort has aliases Student001 through Student030. Assign aliases in order of arrival, before seeing any work. The server has already randomly reserved 24 development and 6 final positions. Do not regroup participants after results. For a different cohort size prepare a new name before recruitment. This is capacity planning, not a power calculation.

## Operator checklist

Run from the CognitiveLearn repository. These checks require no participant data.

    infra/pilot status
    infra/study status IndexStudy
    infra/pilot verify

Run verification only with an idle queue. Check the currently approved wording in private/pilot/terms.txt. Use plain text, 35–1500 characters, no identifying student details. Supply the real non-sensitive approval reference and the agreed number of days, including time for review, export and evaluation. Only the authorised organiser may attest to approval. Opening fixes the terms for this cohort.

    infra/study open IndexStudy --terms private/pilot/terms.txt --days "$APPROVED_DAYS" --reference "$APPROVAL_REFERENCE" --confirmed

Issue each invitation when its verified user is available. These examples create one-use codes stored under private/pilot/codes with 24-hour validity. Hand out only the recipient's own code. Roles, review cutoff and split come from the reserved slots. No email is sent.

    infra/pilot invite IndexStudy Instructor
    infra/pilot invite IndexStudy ReaderA
    infra/pilot invite IndexStudy ReaderB
    infra/pilot invite IndexStudy Referee
    infra/pilot invite IndexStudy Student001

## Session script

Start with a small supervised wave. The judge handles one submission at a time. Stagger requests and allow for queue delays. Use the same time allowance and access to normal instructional help across students. Provide [the student handout](STUDENT-HANDOUT.md) and approved terms before sign-up.

- Ask the student to activate their alias, locate the editor, run a sample and describe the result. Let them decide about optional participation independently. Make no recordings. Note usability concerns only if approved, without source, names or credentials.
- Use Two Sum as the common baseline, followed by Pair Difference and Pair Mean. Ask students to solve independently in their normal style. Avoid giving the answer, a suggested fault, or the demo solution. No credit depends on producing an error.
- Check that **Class** reflects progress after each graded task. A wrong answer or compilation error counts as observed work. Runs, drafts and infrastructure failures do not. Only remote submissions after opt-in count. A history includes attempts through the first accepted answer per task and freezes on the first graded submission of the third distinct task. The interface does not enforce task order. Reopen Class to refresh.
- Before Pair Mean, permit a short break for the designated assessor to inspect consenting students' earlier accepted approaches. Only when the student grants optional code access, use the private terminal commands below. Do not copy or execute code. Classify the observed algorithm, never infer complexity from runtime. If uncertain, skip the rating. The two independent label reviewers never need source access.
- After practice ask what was confusing, whether feedback helped, and what the student would change. Participation in discussion is optional. Count technical failures and unfinished sessions separately under the agreed protocol. Do not treat a missed session as a wrong answer.
- Optional follow-up on days 1 and 7 uses the existing Progress assignments when eligible. Do not substitute a seen task or include later outcomes in frozen labels. The proposed learning-impact comparison is a separate study. Before running it, agree on matched ordinary and targeted practice, randomisation where feasible and the primary outcome of unaided passes divided by evaluated unseen follow-ups per arm. Report missing returns separately and repeat with missing outcomes counted as unsuccessful. Development versus final is a classifier split, never a treatment assignment.

### Complexity assessor

    infra/study complexity IndexStudy
    infra/study complexity IndexStudy --key "$ATTEMPT"
    infra/study complexity IndexStudy --key "$ATTEMPT" --decision "$RATING"

Use linear, nlogn or quadratic. Viewing requires a private interactive terminal. The command lists only approved and still-eligible first accepted solutions. A rating must precede the frozen cutoff. Withdrawing optional code permission prevents further inspection. Existing ratings are retained unless the study evidence is withdrawn.

## Reviewer card • indices-v1

Read only the assigned history. Independently choose the most useful teaching action and select specific supporting attempts. Do not see or discuss the other vote before submitting. Secondary observations are optional. Do not turn hints or a single wrong answer into a diagnosis.

| Primary label | Required evidence | Suggested teaching action |
|---|---|---|
| Boundary | Confirmed invalid indices on two distinct problems | Trace first and last legal indices |
| Index reuse | Same position returned twice on two distinct problems | Check when positions become available |
| Implementation | Repeated compile or runtime failures across problems without a stronger concept-specific pattern | Work through one diagnostic |
| Optimisation | Two accepted solutions independently reviewed as exceeding the linear target | Compare a direct search with an indexed approach |
| No clear pattern | Sufficient work with no dominant issue, including successful independent work | Continue ordinary practice |

A missing answer alone cannot prove a boundary error. Prefer the strongest unresolved teaching need. If genuinely ambiguous, leave the item pending for rubric review. Referee resolves disagreements using the same evidence and rubric. Never force a label to meet a quota. Record any rubric change as a new study version before touching final results.

## Data release and evaluation

    infra/study status IndexStudy
    infra/study export IndexStudy index_v1
    infra/study validate IndexStudy index_v1
    private/dsa-venv/bin/python research/train_patterns.py index_v1

The status report suppresses small nonzero counts and hides final label distributions. Agreement is the fraction of equal primary votes before adjudication. A minimum of five completed eligible histories allows a private export. This alone does not enable training. Inspect development coverage before evaluation. Require all five labels in each training fold, five learner-separated folds and at least five held-out learners. The minimum support indicator is preliminary. Gather additional independent evidence if coverage is inadequate. Do not inspect or tune against held-out labels.

Each row represents a single pseudonymous learner and frozen window. It contains split, cutoff, task-relative evidence IDs, outcomes summarised as solved status, error tags, hint use, compile and runtime counts, timestamped efficiency assessments if available, independent votes, secondary observations and any adjudicated label. No names, code, invitation values or model tips belong in the export. The trainer uses eight numerical features only. Review IDs, labels and timestamps are excluded from predictors. Keep exports under private/reviewed and never publish row-level evidence.

Training checks the live pilot before fitting and again before saving. Reconcile withdrawals, remove superseded copies and reassess prior models. Report macro F1, per-class results, confusion matrix and counts against the rule baseline once on the held-out group. The trainer's coverage concerns exported histories. Also report the denominator of consenting students and how many did not reach review. Keep the rules live. Do not claim generalisation from a small convenience sample.

    infra/study close IndexStudy

Closing is final for this cohort and blocks new research collection, review, validation and export. Finish approved evaluation before closing. Ordinary practice remains available. Complete the agreed cleanup and document it privately. Rehearse the collection pipeline separately with api/.venv/bin/python tests/study_flow.py. Its disposable records must never enter the study.
