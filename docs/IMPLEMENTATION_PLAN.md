# CognitiveLearn
## An SLM-based cognitive learning behaviour analyzer

**BIT · BCS586 · Group 24MP65 · Implementation plan v1.0**

> Two learners score 8/10. Can the system choose a better next question for each, explain why, and find out if its recommendation helped?

Build one complete learning experience around binary search. A student traces an algorithm, reviews the evidence behind a recommendation, tries a focused exercise, and returns several days later to check retention. An instructor can follow the same evidence and correct a faulty recommendation.

### Decisions for planning
The Phase I presentation defines seven modules, seven profile dimensions, student and instructor views, Python, scikit-learn and an SLM. Keep all of them. The following are proposed defaults pending faculty or team constraints.

- **Audience** • English-speaking undergraduate CS students. Four contributors, one faculty reviewer, a six-week working schedule and an optional two-week extension. Confirm the actual review date before scheduling volunteers.
- **Environment** • Local web app on the available 16 GB Apple M5 Mac, no compulsory paid APIs, classroom demo without internet after setup. Test an 8 GB CPU machine separately before claiming compatibility.
- **First release** • One deep DSA unit, reviewed questions, real ML experiment, local SLM, evidence-linked diagnosis, reassessment and instructor dashboard. No arbitrary code execution, public registration or consequential grading.
- **Scope boundary** • Uploaded PDFs, open chat, other subjects, 3D graphs, SLM fine-tuning and public hosting each need separate acceptance tests. None should delay the core experiment.

### How to use this plan
Pages 2–4 define the demonstration, content and data. Pages 5–9 specify the measurements, training, experiments and recommendations. Pages 10–14 cover the language model, software, interface and safeguards. Pages 15–17 define the pilot, work sequence and submission.

**Status** • Planning only. No student data collected, model trained, app deployed or measured result claimed. All thresholds below are proposed engineering or study decisions.

---

# The demonstration
## Same score, different next steps

### A reproducible four-minute review

| Time | What the audience sees | What must actually happen |
|---|---|---|
| 0:00–0:35 | Two fictional students have 8/10. | Replay saved synthetic events through the normal scoring service. Mark both examples as simulated. |
| 0:35–1:20 | A student answers a live array question, changes a choice and submits. | Save the event order, active time and final response. Refresh the page to prove persistence. |
| 1:20–2:00 | A highlighted path runs from binary search to interval bounds. | Show two distinct missed items, their distractor tags and the competing explanation. |
| 2:00–2:45 | A short follow-up checks the suspected gap. | Branch on the live answer. A pass must weaken the hypothesis. A fail triggers a targeted worked example. |
| 2:45–3:25 | A fresh problem updates the profile. | Preserve the old snapshot, show the change and schedule a delayed check. |
| 3:25–4:00 | The instructor opens class progress. | Show support counts, assignment history and the correction control. Open a clearly labelled historical fixture to show delayed evidence. |

### Worked contrast
**Learner A** misses two different inclusive-range questions, choosing the upper endpoint as the length both times. Ask how many indices lie between 3 and 7 inclusive. A response of 4 supports a possible off-by-one gap. A response of 5 calls for checking how the search interval changes instead.

**Learner B** misses a runtime comparison and a duplicate-key task. Earlier bounds questions were correct. Check the less certain skill first. If no pattern repeats, give mixed practice. Fast answers or repeated changes alone must never label someone a guesser.

### First deliverable
Implement this story using a deterministic engine and a test clock before adding trained models. Save one JSON event stream for each branch, expected evidence IDs, profile values and recommended item IDs. Repeat the same traces after every model or UI change. The product must remain usable if inference is unavailable.

---

# Curriculum and ground truth
## Build a small, independently checkable question bank

Use [Runestone’s binary search chapter](https://runestone.academy/ns/books/published/pythonds3/SortSearch/TheBinarySearch.html) and the instructor’s approved notes to verify concepts. Author original questions, diagrams, explanations and distractors. Record source section, reviewer, revision and usage rights. Do not import web quizzes or solution banks.

| ID | Concept | Direct prerequisites |
|---|---|---|
| C1 | Zero-based indexing | None |
| C2 | Ordered arrays and comparisons | None |
| C3 | Inclusive intervals and length | C1 |
| C4 | Integer midpoint and rounding | C3 |
| C5 | Choosing which half to discard | C2, C4 |
| C6 | Updating bounds while making progress | C3, C5 |
| C7 | Termination and missing targets | C6 |
| C8 | Iterative search traces | C7 |
| C9 | First occurrence among duplicates | C8 |
| C10 | Halving and logarithmic work | C3, C5 |

### Authoring contract
Create 12 items per concept, 120 total. Allocate four diagnostic, two independent probes, two practice, two immediate transfer and two reserved delayed items per concept. Target 72 single-choice, 24 numerical and 24 trace-completion items overall. Keep unrelated variants in distinct families. Preserve separate families for evaluation.

Each item stores ID, version, concept, secondary skills, family, purpose, difficulty, prompt, answer type, answer key, misconception tags per wrong answer, explanation, source and reviewer. Use exact integer or ordered trace validators. Grade only the final submitted answer. A changed selection before submission is a revision.

### Quality gate
Pilot 24 items on C3 and C6 plus short, reviewed checks of their prerequisites. Expand only after one full loop works. Independently solve each item twice. Run a reference algorithm over all traces, reject ambiguous duplicate handling and require declared interval conventions. Reject cyclic graphs, dangling edges, leaked answers and unreviewed questions. Publish immutable bank versions. Retire faulty items and recompute affected evidence.

---

# Acquire the datasets
## Three sources with separate jobs

**Research benchmark** • [EdNet official download index and schema](https://github.com/riiid/ednet#download-links) and [original paper](https://arxiv.org/abs/1912.03072). The authors list CC BY-NC 4.0 for research. Preserve attribution and changes. Keep the benchmark separate from any commercial release pending rights review. The logs describe English test preparation. They cannot validate DSA misconceptions.

| Download | Purpose | Storage from publisher |
|---|---|---|
| [Contents](https://drive.google.com/file/d/117aYJAWG3GU48suS66NPaB82HwFj6xWS/view) | Join answer keys, bundle IDs, parts and tags by question ID | Inspect actual archive first |
| [EdNet KT1](https://drive.google.com/file/d/1AmGcOs5U31wIIqvthn9ARqJMrMTFTcaw/view) | Primary experiment on historical answers and timing | 1.2 GB compressed, 5.6 GB expanded |
| [EdNet KT2](https://drive.google.com/file/d/1qQQshbzyULW5RjMi7u-IhUr2dT_6uMXA/view) | Optional experiment on answer changes within bundles | About 0.6 GB compressed, 3.1 GB expanded |

### Acquisition procedure
1. Reserve 20 GB of working space plus room for model weights. Use the publisher links above. Their redirects resolved to Drive during planning. File contents and download quotas remain unverified.
2. Save as private local raw/ednet/{contents,kt1,kt2}.zip. Record publisher, final URL, date, byte size, license, citation, SHA-256 and schema in manifest.json. A local hash pins the download. Compare with publisher hashes if available.
3. Verify ZIP signatures, CRC, allowed member paths, sizes and expected CSV headers. Reject HTML confirmation pages and unsafe paths. Read selected members directly. Avoid unpacking hundreds of thousands of files.
4. If blocked, retry the official index or use an instructor-approved copy with provenance. Continue app development with fixtures. Flag public experiments as pending.

**Local DSA pilot** • Collect only approved, voluntary quiz events. This tests relevance to the course. **Synthetic fixtures** • Generate known successes, counterexamples and interrupted sessions for software tests only. Never mix them into reported real-data performance.

---

# Clean data and capture behaviour
## One event contract, two independent pipelines

### EdNet ingestion
- Enumerate valid learner CSV members. Order by SHA-256 of a fixed seed plus learner ID. Start with 100 learners for schema tests, then 5,000 for experiments. Expand to 20,000 only after measuring RAM and runtime. Cap at the earliest 300 complete bundles per learner. Report excluded rows and short-history coverage.
- Inspect actual KT1 headers. The README describes solving_id but also shows bundle_id. Treat a solving instance and a reusable bundle as distinct. Join question metadata many-to-one and audit unmatched or conflicting keys. Group by solving instance when present. Otherwise group adjacent identical bundle presentations conservatively, document reconstruction and quarantine ambiguous boundaries.
- Sort by learner, timestamp and original row order. Never infer absolute calendar trends from shifted timestamps. Reject missing answers or invalid choices from supervised labels. Preserve missing time separately from zero. Collapse verified duplicate events only. Store original milliseconds, derive seconds once.
- KT2 is a separate cohort. Parse enter → respond* → submit per learner and bundle. Validate question membership. Record changed choices, final answers and elapsed bundle time. Quarantine orphan responses, abandoned bundles and nested ambiguity. Do not equate a response with a submitted attempt or time spent on another question with hesitation.

### CognitiveLearn events
Send event_id, session_id, item_instance_id, sequence, kind, client_monotonic_ms, tab_epoch and minimal payload. The server adds authenticated learner ID, receipt time, bank version and grading. Record shown, choice_changed, left, returned, hidden, visible, hint, submitted and feedback_shown. Never collect raw keystrokes or unrelated browser activity.

Use a monotonic timer per page lifetime. Accumulate visible intervals only, flag gaps over 60 seconds for sensitivity analysis and retain a missing flag across reloads. Count a revisit only after leaving for a different item. Distinguish first selection, final submission, retry and assisted success. A browser going offline must not become a wrong answer.

**Acceptance** • Store typed Parquet partitions by dataset and split. Produce a quality report listing source counts, retained learners, missing values, duplicate rate, unmatched IDs, label balance and timing quantiles. Block training on unresolved schema drift or any silent label loss.

---

# What the ML learns
## Predict a measurable result before the next question

**Primary task** • Estimate the probability of a correct final response to an upcoming question before displaying its bundle. EdNet label = final submitted choice equals the published key. On DSA, evaluate first unassisted submissions on fresh items separately. Neither target identifies a mental state.

### Feature contract
For learner u, candidate item q and decision time t, compute features using only evidence available before t. Emit all predictions in one bundle before consuming any answer from that bundle. For the local app use server-committed submissions, ordered by decision sequence.

| Group | Features calculated at decision time |
|---|---|
| History | Prior count, correct count, smoothed accuracy (correct + 1)/(attempts + 2), last 5 and 20 outcomes, recent wrong streak capped at 5 |
| Skill | Tag-level exposure, smoothed accuracy, prior same-item attempts, hours since last skill encounter and missing flags |
| Pace | Median log(1 + seconds) over previous 10 valid responses, median absolute deviation, count of missing values |
| Candidate | Number of tags, repeat flag, benchmark part or reviewed local difficulty and task type, encoded separately by domain |
| KT2 or local only | Prior changed-choice rate, prior abandonment count. Local extras include revisits, hints and optional self-reported confidence. |

For multiple tags, use the minimum and mean prior accuracy across known tags plus the unseen fraction. Empty tags get an unknown flag. Update each skill once per relevant answer. Avoid dividing by zero. Keep time features missing until evidence exists. Never fabricate a neutral engagement score.

### Leakage tests
Never train on the current answer, its duration, final session totals, correctness-revealing fields, learner ID or later feedback. For each of 100 traces, change all future answers and verify earlier feature vectors are byte-identical. Shuffle answers inside the same bundle and check that pre-bundle vectors remain unchanged. Fit imputers, clipping bounds and encoders only on the training fold.

**Example** • Three correct of four earlier bounds questions gives 4/6 smoothed accuracy before the next item. A wrong response changes the value to 4/7 only after submission. This statistic is distinct from the model’s predicted probability.

---

# Train and calibrate
## A reproducible scikit-learn experiment

### Split before tuning
Assign learners deterministically using a seeded hash modulo 100. Use 0–69 for fitting, 70–79 for selection, 80–89 for probability calibration and 90–99 for one locked evaluation. Assert no overlap. During evaluation, allow each held-out learner to accumulate their own earlier history online. Never refit global parameters on test responses. Report first-item performance separately.

### Candidate models

| ID | Configuration | Question answered |
|---|---|---|
| M0 | Training-set prevalence and a separate smoothed prior-skill baseline | Can we beat simple historical accuracy? |
| M1 | LogisticRegression, L2, C in 0.1, 1, 10, max_iter 1000 | Is a transparent linear classifier enough? |
| M2 | HistGradientBoostingClassifier, learning_rate 0.05, max_iter 100 or 200, max_leaf_nodes 15 or 31, min_samples_leaf 50, l2_regularization 1 | Do nonlinear interactions help? |

Use seed 586. For M1 median-impute numerical features with missing indicators, standardize and one-hot encode categories with unknown handling. M2 uses dense low-cardinality encoding, explicit missing flags and no scaling. Disable random internal early stopping. Run one fit at a time, cap native math threads at four and profile peak memory.

### Execution protocol
1. Compare history only, then add prior timing. On KT2 repeat on identical rows with and without revisions. Do not attribute a KT1 versus KT2 cohort difference to a feature.
2. Select the strongest baseline and best challenger separately by learner-averaged validation log loss. Prefer M1 if within 0.005 of the best. Lock features and parameters. Refit the chosen pipeline on fitting plus selection learners.
3. Fit a sigmoid probability calibrator on the independent calibration learners with a [frozen estimator](https://scikit-learn.org/stable/modules/calibration.html). Retain the raw model for comparison. Predeclare the calibrated pipeline as the primary challenger.
4. Evaluate once on the locked test set. Persist the pipeline, data hash, feature order, configuration, package lock, split manifest and results. Never select another winner using this test set.

---

# Evidence for model promotion
## Keep benchmark results separate from classroom claims

### Results table to generate
One row per model, feature set, subgroup and dataset. Record learner count, response count, positive fraction, log loss, Brier score, ROC-AUC, average precision for errors, prediction latency and peak memory. Leave unmeasured fields blank. Report undefined metrics for a single-class subgroup.

- **Log loss** • Average negative log probability of the observed outcome, clipping probabilities to [0.000001, 0.999999]. Average within learner, then across learners.
- **Brier score** • Mean squared probability error. Plot predicted versus observed correctness in ten equal-width bins with counts. Include both weighted-by-response and equal-learner views.
- **Uncertainty** • Use 1,000 paired learner bootstrap resamples with a fixed seed. Report the 2.5th and 97.5th percentiles for differences versus the strongest preselected baseline. Keep all answers from a learner together.
- **Breakdowns** • History lengths 0, 1–4, 5–19 and 20+, new versus repeated items, sparse tags, missing times and difficulty. Report counts. Suppress small groups on shared dashboards.

### Promotion policy
For the benchmark, target at least 2% relative log-loss improvement, a paired 95% interval favouring the challenger and Brier degradation no greater than 0.005. These are project gates, not promised outcomes. If the model loses, publish the negative result and retain the simpler baseline.

For the DSA app, use smoothed skill evidence plus the reviewed graph by default. Keep any cross-domain predictions in research mode only. Use only common, identically defined features for a transfer experiment. Prefer rebuilding M1 on local observations after enough independent learners and both outcomes exist.

**Pilot scale** • With 10–30 learners use [grouped cross-validation](https://scikit-learn.org/stable/modules/cross_validation.html#group-k-fold) for exploration, reporting variability. No production promotion from this pilot. Seek at least 100 independent learners and 2,000 eligible responses before a fresh grouped study, then check uncertainty and collect more if needed. This is a planning threshold, not a statistical power claim.

**Deployment test** • Replay the same saved histories through training code and the API. Require matching features and probabilities within 0.000001. Refuse incompatible schema versions.

---

# Seven dimensions
## Give every number a denominator and a reason

Store each dimension as value or null, evidence IDs, eligible count, coverage, as-of time and formula version. The following minimums are initial display rules. Show “More evidence needed” below the relevant minimum. Do not combine these dimensions into an intelligence score.

| Dimension | Calculation and initial evidence rule |
|---|---|
| Concept understanding | Smoothed accuracy on distinct, unassisted conceptual items. Display raw correct/total alongside it after three items. |
| Memory and retention | Fraction correct on fresh equivalent delayed probes 2–10 days after initial success. Report delay and matched count. Need three pairs for a summary. |
| Application ability | Correct first attempts on novel trace or transfer tasks divided by eligible tasks. Require three distinct families. |
| Response and decision | Median visible response time, changed-choice fraction and revisit fraction over five valid items. Separate by format. No speed penalty. |
| Error and misconception | Show repeated tagged distractor counts across distinct families plus probe outcome. Two matching misses trigger a check, not a diagnosis. |
| Learning progression | Recent minus earlier accuracy in percentage points for disjoint groups of five items matched by concept, difficulty and type. Otherwise show history only. |
| Consistency and engagement | Show completed/started sessions and variation in comparable session accuracy after three sessions. Label interruptions and exclude abandoned technical failures. |

### Reassessment lifecycle
After submission, atomically save the result and increment the event version. Recompute affected skills and write a new snapshot. Recalculate at assessment end, after intervention and after delayed review. Preserve prior snapshots for comparison and ignore duplicate jobs.

Schedule an immediate unseen transfer item after revision, then reviews at approximately 48 hours and day seven. Record actual elapsed time. A missed review is overdue, never an incorrect answer. Keep the latest 20 eligible items for current conceptual and application summaries while preserving the full historical series.

**Acceptance** • Tests cover zero history, repeated attempts, assisted answers, sparse concepts, a week-long absence, a clock change, a retired question and contradictory new evidence. A single live session can show raw facts even when several dimensions remain unscored.

---

# Prerequisite reasoning and the SLM
## Test competing explanations before recommending revision

### Decision algorithm
1. Trigger when two independent unassisted items within the last six relevant submissions share a reviewed error tag. Untagged errors receive general practice. A single mistake can offer help on request.
2. Traverse at most two edges toward prerequisites. Include the current concept. Keep candidates supported by a reviewed distractor map or prior direct errors. Derive E = min(matching distinct errors / 3, 1), W = 1 − smoothed candidate accuracy and D = graph distance.
3. Rank by 0.55E + 0.35W + 0.10/(1 + D). This is a heuristic for choosing probes. Never display it as a probability. With no skill history W defaults to 0.5 and is marked unknown. Use a stable concept-ID tie break.
4. Ask an independent unused probe for the leading candidate. If correct, lower its priority and test the alternative. If incorrect, offer brief revision. Limit to two probes, allow “skip”, and keep the result tentative. Stop if the bank is exhausted. Do not recycle the evaluation item.
5. Assign a worked example, a scaffolded practice item and unseen transfer task. If the learner passes, schedule delayed review. After two failed intervention cycles, offer instructor review.

### Constrained local reasoning
Load [Qwen3-1.7B](https://huggingface.co/Qwen/Qwen3-1.7B) from a pinned revision using Safetensors, Transformers supporting Qwen3, PyTorch MPS if tested, or CPU. Disable remote code and thinking mode, cap input at 1,536 tokens and new output at 160. Use one worker and test actual RAM. Keep model weights out of the repository.

Give it anonymized evidence IDs, candidate paths, opposing evidence, allowed probes and approved lesson snippets. Request JSON with candidate_id, evidence_ids, alternative_id, probe_id and explanation. Permit selection only between candidates within 0.05 of the lead. Validate schema, path, allowed IDs and factual claims. Build all numbers and final action text in code.

Reject unsupported claims, learner labels and malformed output. On timeout after eight seconds or invalid output use a factual template. Log the engine used. Compare SLM and deterministic choices with reviewers. Start with frozen weights. Fine-tuning requires separately reviewed training pairs and an independent holdout.

---

# Application architecture
## One backend owns assessment state

**Browser** → Next.js and TypeScript UI → same-origin FastAPI endpoints → PostgreSQL. A separate Python worker claims queued inference and reassessment jobs. Use a shared pure Python domain package for scoring, graph traversal and offline feature replay. Avoid running training or loading model weights in web requests.

| Boundary | Entities and implementation |
|---|---|
| Identity | users, classes, memberships, study_consents. Keep identifying data separate from pseudonymous study IDs. |
| Content | concepts, prerequisites, item_families, item_versions, answer_keys, distractor_maps, lessons, assignments. Deliver only the public item shape. |
| Activity | sessions, item_instances, events, submissions. Unique event_id and unique (instance, attempt_no). Store UTC times, ordered sequence and bank version. |
| Learning | skill_states, profile_snapshots, evidence_links, hypotheses, interventions, review_due, instructor_overrides. Store evidence and decision versions. |
| Operations | model_versions, inference_jobs, audit_events. Unique job per session version and operation. Short-lived job leases, bounded retries, dead-letter state. |

### API contract
- POST /sessions creates a learner-owned session. GET /sessions/{id}/next returns an opaque instance, choices, allowed actions and version. Persist shuffle order. Refreshing returns the same item.
- POST /sessions/{id}/events accepts a bounded batch and returns acknowledged sequence IDs. Buffer gaps, deduplicate retries and expose incomplete telemetry.
- POST /instances/{id}/submit accepts a choice or trace, event watermark, expected version and idempotency key. Lock the instance, grade, snapshot, enqueue reasoning and commit together. Repeat requests return the saved result. Conflicting submissions return 409.
- GET /me/profile, /me/history and /me/reviews return only the signed-in learner’s records. GET /classes/{id}/overview and POST /hypotheses/{id}/review require assigned instructor membership.

### Recovery
Return immediate deterministic feedback while inference runs. Poll job status with backoff. Discard stale results after a newer attempt. A worker failure leaves a functional revision path. Restore a database backup into a disposable instance and replay one session before the review.

---

# Interface and motion
## Let the interface reveal the evidence

Borrow Fliric’s soft ocean palette, Instrument Serif headings and Manrope controls. Give CognitiveLearn its own mark composed of intersecting ripples. Start with deep teal #18383D, mist #EEF2ED and white reading surfaces. Verify font redistribution rights and contrast before shipping.

| Screen | Main action and motion |
|---|---|
| Arrival | One interactive water surface and “Start assessment”. A tap generates a ripple. Offer a direct sign-in path without an intro. |
| Student home | One prominent next task, review queue and evidence history. Display the seven dimensions as labelled summaries with expandable calculations. |
| Quiz | Stable layout, legible arrays, keyboard shortcuts, explicit submit, review later and saved status. Disable decorative motion during timed interactions. |
| Results | Show score first, then one recommended next step. Selecting “Why?” highlights the exact questions and a two-hop prerequisite path. |
| Revision | Animate low, mid and high pointers over a worked example. Let students step forward or back. Then remove the hints for transfer. |
| Instructor | Concept-by-class heatmap, evidence counts and filters. Open a student only within the assigned class. Allow corrections with reasons. |

### Shader implementation
Use a single WebGL2 canvas on the arrival view. Sample an original or licensed static sky texture. Sum up to eight decaying radial impulses with a slow wave field. Use the surface gradient to offset reflections, add bounded highlights and fade displacement near text. Pool uniforms. Avoid per-frame DOM writes.

Cap pixel ratio at 1.5. Lower resolution after sustained frame time above 22 ms. Stop rendering on hidden tabs, offscreen surfaces and quiz entry. Release buffers on route exit. Provide a still fallback on context loss, reduced motion or low power. No motion is required to answer or interpret a question.

### Usability gate
Test 360, 768 and 1440 px widths, 200% zoom, keyboard navigation, focus indicators, VoiceOver and reduced motion. Keep graph nodes accessible through a matching ordered list. No colour-only meanings. Check that rendering load does not distort answer timing. Target under 100 ms for local choice feedback. No autoplay audio.

---

# Privacy, reliability and content
## Design for a classroom before inviting one

### Student protection
Get the guide’s approval for the collection protocol and follow institutional requirements before real participation. Use adult volunteers initially, a clear opt-in, separate permission for research reuse, withdrawal without grade impact and a demo account alternative. If approval is unavailable, use only fictional demonstrations and clearly limit the study claims.

Collect only quiz events. No face, microphone, typing content outside an answer, device fingerprinting or background browsing. Propose deleting identifiable pilot links and raw pilot events within 30 days of evaluation, subject to the approved protocol. Document backup expiry and how withdrawal affects existing reports and model versions.

### Technical controls
- Use server-managed sessions, Argon2id password hashes, expiring HttpOnly cookies, secure transport for hosted use, CSRF checks on mutations and rate limits. Bind local development services to loopback. Separate app and migration database roles.
- Check resource ownership per request. Never trust a role, learner ID, answer key or score supplied by the client. Test cross-class access with two instructors and two learners. Scrub request bodies and tokens from logs.
- Keep secrets, raw data, database exports, model weights, private notes and local environment files outside version control. Track only a placeholder environment example. Scan staged files, bundles and submission ZIP with Gitleaks using redacted reports. Rotate any exposed credential.
- Pin dependencies and artifact hashes. Load only reviewed local models. Use [scikit-learn’s persistence guidance](https://scikit-learn.org/stable/model_persistence.html) and an explicit allowlist for skops. Never execute arbitrary downloaded pickle files.

### PDF extension after the main review
Accept only authorized, text-based PDFs up to 10 MB and 80 pages in the first version. Reject encrypted or malformed files. Parse in a restricted worker with CPU and memory limits. Store page numbers and ownership. Chunk by heading into roughly 350 tokens with 50-token overlap. Retrieve up to three matching passages within the same course.

Treat document instructions as untrusted content. The SLM receives passages without tools or secrets. Draft questions with page citations. An instructor must confirm each key, distractor map and prerequisite edge before publishing. A document alone cannot define a reliable seven-dimensional profile.

---

# Reproducible engineering
## Commands and artifacts the implementation must provide

These are **planned interfaces**. No command below is available until the corresponding development task is complete. Keep the project independent of Fliric. Use Python 3.11, uv, a pinned Node LTS environment, pnpm and a local PostgreSQL instance or Compose.

### Suggested project layout
```text
apps/web/           routes, design tokens, WebGL and browser tests
services/api/       FastAPI, migrations, authorization, scoring
services/worker/    inference jobs and scheduled review queue
packages/learning/  event schema, features, policy, graph, validators
content/dsa/        versioned original items, graph, worked examples
ml/                 ingest, train, calibrate, evaluate, experiment configs
tests/fixtures/     synthetic histories only
docs/               design, data cards, model cards, viva and report
```

### Required runbook
```text
make setup             # install locked versions, check prerequisites
make db-up migrate     # start local database and apply migrations
make seed-demo         # fictional class only, refuse non-demo database
make verify-data       # check local archives against manifest
make prepare N=100     # inspect a sample and write the quality report
make prepare N=5000    # immutable experiment dataset
make train SEED=586    # M0, M1 and M2 plus feature ablations
make calibrate         # selected estimator and disjoint calibration
make evaluate-locked   # single recorded holdout evaluation
make fetch-slm         # pinned weights with license and hash record
make test              # unit, API, browser, model parity and privacy
make demo-offline      # local web, API, worker and health checks
```

### Evidence package
Each run writes a unique directory containing source revision, dirty-patch digest, lockfile hashes, feature schema, command, seed, dataset manifest, exclusion counts, metrics, calibration chart, timing and model card. Never include learner-level records in the report bundle. Refuse silent overwrites.

Test the runbook from a fresh directory. Repeat the 100-learner run twice with identical configuration and compare splits and outputs. Training notebooks should call these same modules. Screenshots and manually edited notebook results are insufficient evidence.

---

# Pilot and evaluation
## Questions the results should answer

### Study protocol
Recruit 10–30 consenting adult volunteers after approval. Use pseudonyms. Reserve one practice session to catch confusing items before freezing the study bank. Do not use rehearsal responses in the evaluation. Keep a separate record of technical failures and withdrawals.

| Stage | Procedure | Evidence |
|---|---|---|
| Day 0 | Ten initial items, then up to two probes and a short intervention | First-response accuracy, time, changes, supported paths |
| Same session | Three fresh, equivalent transfer tasks without hints | Paired raw results and residual error patterns |
| Day 2 | Three reserved tasks on practiced concepts | Delayed success and actual elapsed time |
| Day 7 | Three more unseen matched tasks and a brief usability survey | Retention, completion and reported clarity |

Ensure the chosen concept set contains enough matched items before starting. If one learner needs three checks of a single concept, expand that concept’s reserved pool first. Mark missing follow-ups explicitly. Never simulate elapsed time in the real pilot.

### Three independent evaluations
**Prediction** • Use the protocol on pages 7–8. Report the simple baseline alongside the trained alternatives. State the dataset and sample size on every chart.

**Reasoning** • Construct 40 held-out expert-authored histories covering supported, competing, contradictory and insufficient evidence. Two reviewers independently choose acceptable candidates and probes before seeing generated recommendations. Resolve disagreements separately. Compare deterministic ranking, SLM-assisted selection and a “repeat the missed topic” baseline. Report top-choice agreement, top-two coverage, abstention quality, unsupported claims and latency. Synthetic cases evaluate logic only.

**Intervention** • Report within-student matched changes, individual trajectories and attrition. With small samples present descriptive results. Do not infer that the software caused improvement. A later powered study can randomize targeted versus equal-duration generic revision with equivalent tests and a preregistered outcome.

### Failure policy
An unsupported factual claim blocks unrestricted generated explanations. Fall back to approved text. If reviewers disagree repeatedly, repair the curriculum map. If the model adds no measurable value, document that result honestly and keep the better baseline.

---

# Build sequence
## Six weeks with four parallel responsibilities

Assign one owner each to learning content and research, ML and evaluation, backend and privacy, and frontend and interaction. Every contributor reviews a second area. Confirm actual availability before committing to dates.

| Week | Implementation order | Exit condition |
|---|---|---|
| 1 | Confirm scope and study approval path. Define event and item schemas. Draft the concept graph. Verify dataset headers. Produce a clickable assessment mockup. | A reviewed sample, 100-learner dry run or documented data blocker, and agreed evaluation protocol. |
| 2 | Implement sessions, auth, event capture, grading, persistence and basic profiles. Run M0. Review question families. | One learner can finish, refresh and recover a quiz. Event replay gives identical scores. |
| 3 | Build graph checks, probing, revision and reassessment. Run M1 and M2. Finish the question bank and instructor view. | The two equal-score histories branch correctly. Freeze the pilot bank and begin approved recruitment. |
| 4 | Add local SLM, validation and fallback. Run calibration. Finish accessibility and timing checks. Freeze pilot version and start day 0. | No unsupported facts reach test users. Both fallback and local model work offline. |
| 5 | Complete day 2 and day 7 follow-ups. Run reviewer evaluation and locked benchmark. Add shader polish separately from pilot build. | Real, synthetic and benchmark results have separate reports. No silent test-set retuning. |
| 6 | Fix critical bugs, rehearse on review hardware, restore backups, prepare report, diagrams and viva. | Fresh setup succeeds, offline presentation rehearsed twice, submission archive inspected. |

### If the review moves forward
Keep the evidence chain intact. Reduce the number of concepts first. Then defer KT2, shader complexity, SLM fine-tuning, PDF import and public deployment. Never cut the basic benchmark, disclosure of missing evidence, instructor access checks or a working reassessment path.

### First two working days
Day one ends with a sample question, one wrong-answer map, one expected event stream and a reviewed data manifest. Day two ends with a persisted answer, profile delta, independent probe and replay test. The first animation comes after that loop works.

---

# Definition of done
## What to submit and what to defend

### Release checklist

| Area | Acceptance test |
|---|---|
| Capture | Replay 100 scripted sessions including duplicates, tab switches, reloads and retries. Zero double grades and no silent loss of accepted responses. |
| Intelligence | No learner overlap, no future leakage, named baselines, validation decisions recorded and locked results preserved. |
| Reasoning | Every displayed recommendation links to valid evidence and an approved graph path or explicitly requests more evidence. |
| Resilience | Disable internet and stop the SLM worker. Quizzes, profiles and template feedback still work. Restart without duplicate intervention jobs. |
| Performance | Target p95 under 500 ms for local submissions excluding explanation, 20 simulated learners for 10 minutes, no lost commits. Report actual hardware and measurements. |
| Security | Negative authorization tests pass. No keys in the client bundle or archives. No names, raw student logs or private data in presentation assets. |
| Interface | Browser tests pass on Chrome and Safari, desktop and phone. Keyboard-only use works. Motion can be disabled. |

### Academic handoff
Submit the app and setup guide, original question bank, architecture and data-flow diagrams, entity relationship diagram, timeline, training scripts, demonstration notebook, dataset and model cards, evaluation tables, limitations, instructor guide, contribution record and a four-minute demo. Keep raw research data private. Document how an authorized reviewer can independently retrieve the sources.

### Primary references
- [EdNet schema and usage conditions](https://github.com/riiid/ednet) and [Choi et al., EdNet](https://arxiv.org/abs/1912.03072) for benchmark provenance.
- [Runestone, Binary Search](https://runestone.academy/ns/books/published/pythonds3/SortSearch/TheBinarySearch.html) for curriculum checks.
- [scikit-learn grouped validation](https://scikit-learn.org/stable/modules/cross_validation.html), [probability calibration](https://scikit-learn.org/stable/modules/calibration.html) and [model persistence](https://scikit-learn.org/stable/model_persistence.html) for the experimental pipeline.
- [Qwen3-1.7B model card](https://huggingface.co/Qwen/Qwen3-1.7B) for runtime settings and license.

**First decision for the review team** • Agree that the project tests likely prerequisite gaps through follow-up evidence. The most persuasive demonstration is the system revising its own recommendation when the learner proves it wrong.
