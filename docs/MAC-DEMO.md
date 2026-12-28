# CognitiveLearn on this Mac

Double-click **Start CognitiveLearn.command** in the project root. The launcher reuses the local services when available, checks the isolated runner and opens [the roadmap](http://127.0.0.1:5186/lab/) in Chrome. Keep its Terminal window open if it started services. Ctrl+C stops the child processes it started. Docker Desktop and the local practice database can continue running. The lab only works on this Mac at that address.

## Before you present

- On the roadmap, open **Local tools ready** or **Check local tools** to inspect Docker, the two Qwen models and the voice files. This checks availability. Use **Preview voice** on the [Two Sum interview](http://127.0.0.1:5186/lab/#oral/A04) to test actual playback.
- Use **⌘ K** to find a topic, exercise or drill. Search for **A04** to reach Two Sum. Use the left and right arrow keys on a lesson with focus outside the controls to step through the diagram.
- The map shows lesson checks. Sample predictions, manual drill marks and distinct C++ accepts from the last 50 attempts have separate counters. Scratchpad input and code persist in the current tab’s session storage. Clear drafts manually before sharing a browser profile.
- If audio fails, switch off **Read questions aloud** and type a response. If inference is unavailable, guided prompts keep the exercise usable. Unscored turns do not earn or lose points.
- [Reusable prompts for targeted improvements](QUALITY-PROMPTS.md)

## Demo in three minutes

1. Start at [Two Sum](http://127.0.0.1:5186/solve/two-sum). Use **Practice interview** to rehearse immediately. To show the full C++ flow, load the example, correct the inner loop to start at the position after the outer index and submit. On acceptance choose **Start a solution interview**. A Run alone does not open a graded submission interview.
2. Pick three questions and keep **Read questions aloud** enabled. Select the save option only if you want to show history. Choose **Begin interview**. The first generation and voice playback may need a few seconds to warm up.
3. Press **Speak** to start the microphone. If prompted, allow it in Chrome and macOS for this demo. Try explaining why checking for a complement before adding a new entry prevents reusing the current index. Answer the actual question on screen. Follow-up questions vary.
4. Captions update in batches, starting at about two seconds plus inference time. Stop and review the draft. Fix technical terms and numbers, then press **Submit answer**. You can also type. The microphone stops after 60 seconds per take, on tab hiding, on leaving the interview or when you stop it. The text limit is 2,200 characters.
5. Read the feedback, then continue. In a five-question session the stages cover approach, tracing a case, correctness, efficiency and trade-offs. **See summary** shows the total and the next topic to review. **History** opens the [transcript shelf](http://127.0.0.1:5186/lab/#history). Delete saved test transcripts before another person uses the same browser profile.

## Hands-free interview

Choose **Live conversation** before **Begin interview** to opt in. Wear headphones. Interrupt Tide with your answer at any point. Three consecutive 40 ms voice frames trigger interruption. After 2.2 seconds of quiet the microphone stops. Whisper finalizes the text, then there is a 1.5 second opportunity to pause before local scoring. Live mode advances automatically after feedback. A long pause or room noise can cause an early or late turn. **Pause live** returns control to the student. Hiding the tab stops listening and cancels automatic submission. Manual mode is the default. Only enable saving in a personal profile.

When saving is enabled, refresh the same interview tab after a scored answer and choose **Resume interview** to continue from the last saved turn. This keeps saving enabled and switches voice off. Drafts and unsent audio are discarded on reload. You can still use **Speak** manually.

Use **Problems** to find every exercise. The list and quick search open the split C++ workspace directly. Use the divider to resize it, or the Problem, Code and Results tabs on narrow displays. Graded entries offer Run and Submit. Other entries offer an isolated Run with custom input. Self-check completion is a personal marker. Sample predictions are available from the left pane for the local bank. The [Add Two Numbers workspace](http://127.0.0.1:5186/practice/nc33) includes a linked-list starter and example. A04 is the graded Two Sum. N003 is its separate self-check counterpart. The companion selector on the roadmap saves only a character choice.

## What is available

| Entry | What students can do |
| --- | --- |
| [Problems · 230 entries](http://127.0.0.1:5186/lab/#problems) | See 60 original direct exercises with links to the Docker grader, plus 20 separate rehearsal variants. All have sample prediction and interview entry points. |
| Original C++ bank | All 80 original tasks keep their release rules. The 20 reassessments remain protected. The workspace must own an accepted Docker submission at a current, eligible revision to open the corresponding submission interview. |
| [150 drills in the same list](http://127.0.0.1:5186/lab/#problems) | Original offline briefs and trace scenarios mapped to the [NeetCode 150 roadmap](https://neetcode.io/roadmap). Use the scratchpad with your own input and mark completion manually. Only the optional original problem links require the internet. There is no official NeetCode grading integration. |
| 11 topics | Explore 33 step-by-step traces and 33 associated quick checks. Each check has its own interview context. |

These collections overlap in subject matter. The 263 practice links are entry points, not a count of distinct graded challenges.

## Models and privacy

- Ollama runs Qwen3 4B Instruct 2507 for interview questions and feedback. Qwen2.5 1.5B supplies optional local hints. The interviewer receives a bounded problem description, the current question and answer for evaluation, or prior questions and bounded excerpts of answers for follow-ups. Short, explicit Two Sum traces can be checked against computed public sample sums or complement lookups. These are labeled **Verified trace**. The grading service validates the workspace session before supplying an accepted task. The interview never sends submission source or hidden test cases to the model.
- The **Guided prompt** label means the generated question failed a check or the local model was unavailable. **Unscored** turns are excluded from the total. Retry when the model is ready. Each scored answer earns up to two points for understanding and two for reasoning. Feedback is formative and may be wrong. No interview result changes the judge, instructor data or model training.
- Kokoro generates English speech locally. A locally installed system voice can take over. Whisper base.en transcribes microphone audio on the Mac. The lab sends audio only to its loopback speech worker. There is no recording archive. Use fictional examples during presentations.
- Saving is off by default. Turning it on saves submitted text and feedback after each answer, including partial sessions, for up to 20 interviews in this browser profile. Storage is unencrypted. When full, delete an old session before starting a new one. Local C++ drafts and submissions use the separate practice database. See [C++ setup](DSA-DEMO.md).
- Keep this repository private because it contains grading materials. Do not publish the dev server, expose Docker or Ollama, or commit any part of private/, api/.env, browser profiles or keys. This launcher does not use the private HTTPS pilot or open enrollment.

## Reproduce on another Mac

Use Node 24 or newer, uv, Docker Desktop, Chrome and Ollama. First complete the local database, virtual environment, migration and compiler/runtime setup in [DSA-DEMO.md](DSA-DEMO.md). Use the local Docker mode. Do not copy a live credential file or replace the current database. From the repository root install the voice runtime and models once with network access.

```sh
umask 077
mkdir -p private
uv venv --python 3.12 private/voice-venv
uv pip sync --python private/voice-venv/bin/python web/open/voice.lock
private/voice-venv/bin/python web/open/voice.py --install
ollama pull qwen3:4b-instruct-2507-q4_K_M
ollama pull qwen2.5:1.5b
./Start\ CognitiveLearn.command
```

The speech installer verifies pinned model hashes. Re-run it to restore missing assets. Check `ollama list` if questions revert to guided prompts. Use the exact loopback URL and a current Chrome browser for microphone support. If the launcher reports an isolation failure, inspect the local logs under private/ and restore Docker. Leave grading disabled until the original checks pass.

## Verify

Run the following from the project root with the local services up. Install root development dependencies with `npm ci` on a fresh checkout for Playwright. Run tests sequentially, because the speech service accepts one job at a time. The live C++ test creates fictional local submissions.

```sh
api/.venv/bin/python tests/bank_manifest.py
node web/open/check.mjs
node web/open/design-check.mjs
node web/open/conversation-check.mjs
node web/open/coverage.mjs
node web/open/journey.mjs
node web/open/interview-check.mjs
node tests/live-dsa.mjs
npm --prefix web run build
python3 tests/release_guard.py
gitleaks dir web/open --redact --no-banner
```

The browser speech test substitutes synthetic audio and mutes playback. A real person's accent, microphone quality, room noise and speaker audibility require a separate rehearsal. The coverage test checks every practice link and every fallback path. It does not claim to certify the accuracy of every generated question.


The journey check runs the intentionally flawed example, fixes the index, submits to the Docker judge, previews the voice and answers five interview questions in a temporary browser profile. Like the live judge check, it creates synthetic submissions in the local practice database.

## Design notes

The visual references were [Lucerrá](https://www.lucerra.co/), [Jellico](https://jellico.vercel.app/) and [Fliric](https://fliric.com/). The landscape was generated for this project. The robot, stars and navigation are implemented locally. DM Sans and Instrument Serif are bundled with their licenses in web/open/art. These screens require no external image or font service.
