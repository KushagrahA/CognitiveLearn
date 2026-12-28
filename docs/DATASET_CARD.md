# CognitiveLearn Dataset Card

CognitiveLearn strictly separates three data sources. None are mixed in reported metrics.

## 1. EdNet KT1 + Contents (Offline Research Benchmark Only)

- **Source**: Choi et al., *EdNet: A Large-Scale Hierarchical Dataset in Education* (https://github.com/riiid/ednet, https://arxiv.org/abs/1912.03072)
- **License**: CC BY-NC 4.0 (research use only; excluded from production deployment)
- **Local Archive SHA-256** (recorded in `docs/benchmark.json`):
  - `kt1.zip`: `c468c3e95c1a22944677846114055ac851cf3ac0c4ec0c3d9bc9dc58eaa38767`
  - `contents.zip`: `aa910a0436d9dbac0ba232f55e27b37ad8d39da285fcf15f1c1eb5d064be98e7`
- **Sampling Limits**:
  - Sampled 5,000 learners from the first 50,000 complete learner files in a **partial** KT1 download.
  - 4,996 learners contributed usable observations; 4 yielded none.
  - Audit counts: 4,109 ambiguous bundle rows, 106 missing rows.
  - Overlaps the initial 100-learner smoke run; therefore **exploratory**, not an independent confirmatory study.
- **Limitations**: English test-prep logs cannot validate DSA misconceptions or prerequisite gaps.

## 2. Binary Search Question Bank (In-App Curriculum)

- **Location**: `lib/bank.mjs`
- **Size**: 120 generated variants across 10 concept templates (`C1`–`C10`), 12 variants per concept (`4` diagnostic, `2` probe, `2` practice, `2` transfer, `2` delayed).
- **Format**: Currently single-choice with deterministic distractor mappings and exact integer/string answers.
- **Limitations**: Independent faculty review, broader distinct item families, and dedicated numerical/trace input formats remain planned.

## 3. Synthetic Replays & Local Sessions

- **Equal-Score Demo**: `buildEqualScoreDemo()` in `lib/engine.mjs` replays two fictional `8/10` learners (`Mira`, `Arun`) through the real engine. Clearly labelled **Simulated** in UI and API.
- **Anonymous Study Sessions**: Stored in private Vercel Blob (30-day TTL) in production and in-memory locally. No names, emails, or real student research enrollment are collected.
- **Pilot Status**: **No real student pilot data has been collected.** All real participant studies require institutional approval and informed opt-in consent first.
