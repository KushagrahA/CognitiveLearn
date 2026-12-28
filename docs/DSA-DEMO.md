# CognitiveLearn DSA · Two Sum review

Open http://127.0.0.1:5186/solve/two-sum in a fresh Chrome profile. The local demo uses a browser cookie and PostgreSQL. Use fictional examples only. Drafts, submitted source and history persist in the local Docker volume. Clearing cookies loses access to that history.

1. Load example and Submit. The first case returns 0 0. Inspect the distinct-position failure.
2. Scroll down the problem pane and reveal one hint. Change the inner loop initializer from j = i to j = i + 1, preserving spacing. Run checks three samples. Submit adds six private cases.
3. Refresh the assisted result. Open History and compare the original snapshot. On mobile use the Problem, Code and Results tabs.

Write your own C++17 solution directly in Monaco or Plain text. Run and Submit use the same compiler. Run always uses the three sample inputs. A program that prints a greeting will display its output and receive a wrong-answer verdict for Two Sum. The correction illustrates distinct indices with a quadratic loop. It is unsuitable for large inputs. The separate author reference uses an earlier-position hash map. Keep api/reference.cpp and api/problem.py restricted.

## Repeat setup

From the repository root with Docker Desktop, uv, Node and npm installed, run the following once. Skip the credential creation line on a configured machine. It refuses to replace existing credentials.

    uv venv --python 3.12 api/.venv
    uv pip sync --python api/.venv/bin/python api/requirements.lock
    npm ci --prefix web
    python3 -c 'import os,secrets; p=secrets.token_hex(24); f=os.fdopen(os.open("api/.env",os.O_WRONLY|os.O_CREAT|os.O_EXCL,0o600),"w"); f.write(f"POSTGRES_PASSWORD={p}\nDATABASE_URL=postgresql+psycopg://cl:{p}@127.0.0.1:5432/cognitive\n"); f.close()'

Build the two Linux images from the restricted build context below. Docker Desktop needs to be running. Set JUDGE_MODE=docker on its own line in api/.env. This machine already has the images and setting. Rebuild both images after changing the runner and restart the worker.

    docker build --target compiler -t cl-compiler:local api/runner
    docker build --target runtime -t cl-runtime:local api/runner

Start the database and migrate after Postgres accepts connections.

    docker compose --env-file api/.env up -d db
    api/local.sh alembic upgrade head

Run each process in a separate terminal from the repository root.

    api/local.sh uvicorn main:app --host 127.0.0.1 --port 8126 --no-access-log
    api/local.sh python worker.py
    api/local.sh python learning.py
    npm run dev --prefix web

Stop these processes with Ctrl+C. Stop the database with docker compose --env-file api/.env stop db. Keep the local credentials alongside the existing database volume.

## Verification and remaining gates

    api/.venv/bin/python -m pytest api/test_practice.py
    api/local.sh alembic check
    npm run build --prefix web
    node tests/dsa.mjs
    node tests/live-dsa.mjs

The browser test requires Chrome and the root Playwright dependency. The reference test needs a C++17 compiler and compiles only the trusted author file. The browser checks use fresh anonymous identities. The live suite requires Docker mode. Wait for /api/ready to return HTTP 200 with mode docker. On startup the worker runs controlled boundary tests before advertising readiness. Fake mode remains available for fixture tests. Results carry their original mode.

## Desktop execution boundary

The local adapter uses Docker Desktop’s Linux VM. GCC 15.2 on Alpine compiles the immutable submission once with C++17, static linking and fixed flags. Compilation uses a disposable 64 MiB tmpfs, 512 MiB memory, 16 processes and an 18-second wall deadline. Each test receives the executable in memory and only its own input. The runtime image contains a launcher and no shell. A syscall allowlist restricts the executable to single-process computation and standard streams. Files, networking, subprocesses and threads are unavailable. Containers use UID 65534, dropped capabilities, no host mounts, a read-only root and disabled networking. The worker alone needs Docker access. Keep Docker and the API private.

Each case gets 2 CPU seconds, 5 seconds elapsed, 256 MiB and 64 KiB combined stdout and stderr. Visible output is abbreviated to 400 characters. A wrong answer continues to the remaining cases. A compiler failure stops immediately. Execution errors stop further work. The first failed check determines the verdict unless an infrastructure failure invalidates grading. The result marks remaining cases skipped. A 30-second case budget limits new starts. Source is capped at 32 KiB. The queue permits 32 outstanding jobs total and one per user.

To repeat boundary checks with the queue idle, run api/.venv/bin/python api/verify_runner.py. It checks UID, missing credentials, blocked sockets/files/forks, CPU and wall limits, output, memory, compiler failure and cleanup. The worker removes labeled orphan containers over 60 seconds old after restart. Docker image IDs are fixed for the lifetime of the worker. Keep this setup for individual local practice.

The remote adapter needs a private HTTPS Judge0 service and a reviewed compiler profile. Before enabling remote mode verify network isolation, file separation, resource limits, retention, cleanup and compiler identity with the operator. Configure JUDGE_URL, JUDGE_TOKEN, CPP17_ID, RUNNER_VERIFIED=yes and JUDGE_MODE=remote locally for the matching processes only after review. Never point this demo at a public runner. Test compilation failures, timeout, transient errors and crash recovery with controlled samples. Keep the demo loopback-only. The learning pilot is local to a browser profile. Production enrollment, instructor accounts and research enrollment remain outside this build.

Review the wording, examples, hint sequence and verdicts with a second author before expanding the catalogue. Record issues separately from measured student outcomes.

## Learning insights

Choose Progress → Enable learning insights before submitting. Future real submissions count through the first accepted answer per stable problem. Runs, simulated attempts and infrastructure errors are excluded. Each task keeps its own draft and hint count. Turning off insights removes feedback, ratings, snapshots, diagnostics and assignments. Grades, source, hint history and opened tasks remain for practice. Prior exposures cannot qualify again after re-enrollment.

In Two Sum and Pair Difference, submit a program that prints 0 0. The second distinct failure triggers a short check under Progress. Try the same problem several times to confirm that a retry alone cannot trigger it. A correct answer prompts code inspection. An incorrect one gives a worked explanation and guided trace. Skip pauses assignment. Two direct successes also start a schedule when there is no diagnostic. Opened exercises remain in the problem picker. Transfer and delayed tasks are due after one and seven days respectively. A pass schedules the next unseen item in its category with another interval.

The feedback process uses a transaction and workspace lock for short template jobs, plus a five-second read fallback. No student source goes to a language model. Learning progression compares the first three and most recent three nonoverlapping matched tasks. Weekly rates use UTC first-attempt weeks. Efficiency requires a trusted reviewer to inspect the first accepted source and record expected time complexity. Use the ID from the attempt URL and a reviewer alias.

    api/local.sh python review_solution.py ATTEMPT_ID REVIEWER_ALIAS linear

Other bands are nlogn, quadratic and other. The target for these tasks is expected linear time. Instructor validation of the content and learning outcomes remains pending.

    api/.venv/bin/python -m pytest -q api
    api/.venv/bin/python api/check_learning_flow.py
    node tests/learning.mjs

The controlled-clock check uses disposable SQLite and real Docker execution. The browser walkthrough uses a fresh identity in the local database and withdraws insights at the end.

## Local language feedback

For the tested setup, start Ollama on loopback before starting the feedback worker. Reuse the existing local server if it is running.

    OLLAMA_HOST=127.0.0.1:11434 OLLAMA_NO_CLOUD=1 ollama serve
    ollama pull qwen2.5:1.5b

Set FEEDBACK_MODE=ollama in api/.env and restart the learning worker. Set it to template to revert. Run tests/learning.mjs with Node for a fresh session. Repeating the self-pair on two problems activates a check. The source label indicates whether Qwen selected a tip. It receives only short evidence aliases, server task names, a tag and an allowed diagnostic key. The server checks the exact evidence list, phrase and target, then rechecks consent and task status. The local teaching phrases await instructor review. The grade and numerical profile are independent of model availability.

## Classifier pilot

The practice toggle only enables personal feedback. Research needs a separate documented opt-in and institutional clearance where applicable. Keep the local roster and review files under private/reviewed/pilot_v1. Restrict access to the authorised reviewers. Recheck research permission before merging and training. Withdrawals require removing affected private exports and retiring dependent evaluations.

For the local pilot, roster.json is an array of records with workspace (internal workspace ID), learner_key (unique pseudonym), cutoff (Unix seconds before the intervention), research_consent (true), and split (dev or final). Use one verified learner per key, reserve learners before tuning, and freeze the roster order. Browser sessions alone cannot establish learner identity. Each window needs two distinct graded tasks in the same skill.

    api/local.sh python reviewer_pack.py pilot_v1 prepare

Reviewers independently complete review-a.json and review-b.json. Each fills reviewer with an alias, label with a rubric key, evidence with the relevant attempt aliases and secondary with separate observations. Leave task evidence intact. Use boundary for repeated confirmed invalid positions, index_reuse for repeated identical indices, implementation for recurring compile/runtime blocks, optimisation for repeated reviewed complexity misses, and no_pattern for adequate evidence without a dominant issue. Prioritise unresolved patterns. Resolve disagreements in adjudicated.json as a mapping from record key to agreed label. Use a fresh dataset version after corrections.

    api/local.sh python reviewer_pack.py pilot_v1 merge
    uv venv --python 3.12 private/dsa-venv
    uv pip sync --python private/dsa-venv/bin/python research/dsa.lock
    private/dsa-venv/bin/python research/check_patterns.py
    private/dsa-venv/bin/python research/train_patterns.py pilot_v1

The plumbing test creates synthetic in-memory examples and discards the estimator. The trainer requires five development learners plus a separate final cohort and all five classes in each training fold. It writes a private offline evaluation with grouped predictions, agreement, coverage, confusion matrices and a comparison against fixed rules. No model is activated automatically.

Data exploration used the UFCG DSA Dataset v1 by Guedes et al., CC BY 4.0, https://doi.org/10.5281/zenodo.18136250. Run python3 research/inspect_ufcg.py with the Zenodo record JSON in private/ufcg-record.json and its three original CSVs in private/raw. All 16,074 rows matched the 99 activity totals. There were 270 user keys, 381 missing timestamps and 600 empty results. Among 4,872 learner-task groups with complete, unambiguous ordering and nonempty results, 2,625 had retries and 1,878 recovered after an initial failure. These are Java submission outcomes. They supply no instructor-reviewed labels for the C++ rubric.

## Instructor and reviewer pilot

Use this workflow for enrolled classes. The earlier roster command is for separate offline datasets and rejects class members. Run commands from the CognitiveLearn root after migrating to 005. This is a supervised local pilot. Keep the services on loopback. Each person needs a separate browser profile on this machine, without access to other participants' sessions or the administrator's files. Remote multi-user hosting needs production identity, HTTPS and an isolated deployment.

1. Assign one pseudonym per person. Reserve development and final learners before collecting evidence. Use different people for each reviewer and the adjudicator. The software enforces distinct accounts. The organiser verifies that these are different people. Issue each code only when needed.

       api/local.sh python class_admin.py invite ArraysLab Instructor --role instructor
       api/local.sh python class_admin.py invite ArraysLab ReaderA --role reviewer
       api/local.sh python class_admin.py invite ArraysLab ReaderB --role reviewer
       api/local.sh python class_admin.py invite ArraysLab Referee --role adjudicator
       api/local.sh python class_admin.py invite ArraysLab Student01 --role student --split dev --review-after 3
       api/local.sh python class_admin.py invite ArraysLab Student02 --role student --split final --review-after 3

2. Give each person only their own code from private/invitations. Codes expire in 24 hours and work once. Staff open http://127.0.0.1:5186/staff and sign out after use. Reissue the same staff command for a fresh one-hour session. This invalidates their old session. Revoke membership permanently with the following command.

       api/local.sh python class_admin.py revoke ArraysLab ReaderA

3. Students open http://127.0.0.1:5186/solve/two-sum, enable insights under Progress, join under Class and save their choices. Instructor sharing and research are separate and optional. Use Submit on distinct problems after opting in. Running samples does not count. Five sharing learners with two graded problems each unlock the class report. Select an alias to inspect evidence, suggest practice or keep or withdraw a flagged tip. Withdrawing hides that tip on the next load. It does not change the global rule.
4. Research freezes one history per participant before feedback on the second distinct graded task by default. Use --review-after 3 consistently across a study when the first two accepted solutions need trusted complexity review before the third submission. Use the existing review_solution.py workflow for these checks. Later reviews cannot change frozen evidence. Reviewers see attempt outcomes and diagnostic tags without source, names, generated tips, future attempts or model predictions. Cite matching evidence from different problems for recurring labels. Record secondary observations separately. An adjudicator resolves conflicting primary labels.
5. Inspect progress locally and export at least five completed eligible histories into a fresh directory. The trainer checks class exports against active consent and recorded decisions before fitting. Training also requires sufficient examples of every label across learner groups and a separate held-out group. Keep exports private. Withdrawal deletes active packets and labels. The organiser must remove superseded offline copies and reassess any previously trained artifacts.

       api/local.sh python class_admin.py status ArraysLab
       api/local.sh python class_admin.py export ArraysLab study_v1
       private/dsa-venv/bin/python research/train_patterns.py study_v1

For verification run the API tests, the Docker flow and the browser test. The browser test uses the built web assets and a disposable in-memory database.

    api/.venv/bin/python -m pytest -q api
    api/local.sh python check_learning_flow.py
    npm --prefix web run build
    node tests/classroom.mjs

For access from other devices on a private network, see the [private HTTPS pilot guide](PRIVATE-PILOT.md).
