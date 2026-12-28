# CognitiveLearn

Private classroom source for adaptive C++17 practice. Keep this repository private. It contains hidden grading fixtures and reference solutions.

## Private Mac presentation

On a fresh clone, follow [Mac setup](docs/MAC-DEMO.md#reproduce-on-another-mac) and then double-click **Start CognitiveLearn.command**. Open **Problems** to start coding directly in any of the 230 split workspaces. Run your code locally on all 230 entries and submit against hidden cases on the 60 graded exercises. The local lab includes the DSA roadmap, problem library, 150 additional drills and optional English solution interviews with Qwen3 4B, Kokoro and Whisper. [Interview design and verification](docs/INTERVIEW-PLAN.md) explains the boundaries. This feature runs only in the local development workspace.

## DSA classroom

The React client in `web/` and FastAPI service in `api/` support 60 practice problems and 20 reassessments in the main bank. The private pilot uses an isolated remote judge. Enrollment stays closed until separately authorized.

- [Local setup and practice](docs/DSA-DEMO.md)
- [Private HTTPS deployment](docs/PRIVATE-PILOT.md)
- [Instructor Studio](docs/PROBLEM-STUDIO.md) and [guided practice](docs/GUIDED-LESSONS.md)

The remote pilot uses reviewed feedback templates. Local practice optionally runs Qwen2.5 1.5B through Ollama to choose a teaching tip. Neither path requires a hosted LLM API. Runtime secrets, student records, model weights and backups are excluded from Git.

## Earlier Next.js binary search demo

The root Next.js app is a separate prototype with optional browser-based SmolLM2-135M-Instruct. Its deployment does not serve the DSA classroom.

Binary search study preview. Use Node 24, npm ci, npm run build and npm start. Local progress is in memory. On Vercel use a private Blob store connected to production. Do not deploy private, docs, research, .env files, or tests. The browser cookie identifies a single anonymous session. No instructor accounts. Class examples are fictional. No external student research enrollment.

Run npm test and node tests/browser.mjs http://localhost:3000 (Chrome required). The latter creates a fresh test session and deletes its progress.

The DSA recommendation algorithm is in lib/engine.mjs. Question variants are generated from 10 templates. Accuracy and suggestions are formative only. Independent review and more item families remain future work for this prototype.

## Research
Benchmark data by Choi et al., EdNet (https://github.com/riiid/ednet), CC BY-NC 4.0, research only. Keep raw data and models local. From the project root, create a Python 3.12 environment and install research/requirements.txt. Use the official KT1 and Contents links in docs/IMPLEMENTATION_PLAN.md. With the original archives in private/raw named kt1.zip and contents.zip, run:

    mkdir -p private/subset
    cp private/raw/contents.zip private/subset/
    python research/subset.py private/raw/kt1.zip
    EDNET_DIR=private/subset python research/train.py 5000

Use a fresh output path for the subset if it already exists. The experiment sampled 5,000 of the first 50,000 complete learner files of a partial download. Four sampled files yielded no eligible observations. The initial 100-learner smoke run overlaps this sample. This is exploratory, not an independent confirmatory study. The public app never loads the EdNet estimator.
