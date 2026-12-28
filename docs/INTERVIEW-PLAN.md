# CognitiveLearn | Mac interview implementation plan

This is the design for the private presentation build. The verification log distinguishes tested features from targets.

## 1. Outcome and boundaries

A learner should be able to explain one solution aloud, see their words appear during the answer, correct the transcription, respond to follow-ups and leave with specific practice advice. The interview is optional and formative. It never modifies a verdict, hint count, proficiency estimate or research label.

- Serve on 127.0.0.1:5186 using the local development server only. No public deployment, change of certificate, change to enrollment or connection to the classroom database.
- A genuine accepted C++ Submit shows an invitation in the result pane. A Run or a failed compilation does not. The original scope was ordinary practice IDs. The expanded requirement covers reassessments after acceptance as well. Keep locked reassessments and hidden tests out of the interview context.
- In the lab, offer an interview after a topic quiz, after matching the sample set, and from an offline interview exercise. Make clear when the learner starts a self-directed rehearsal. A scratchpad result and a self-marked completion never imply an accepted submission.
- Offer a transcript shelf with individual deletion for people sharing the presentation laptop. No teacher transmission, collection in an account, training export or external analytics.

## 2. Learner flow and interaction design

1. Show the problem title, a brief description of the experience and a choice of 2, 3, 4 or 5 questions. Default to three. Let the learner choose spoken questions and optional local saving. Starting a session alone must never request microphone access.
2. Open a dedicated, distraction-free interview view. Keep the topic and number of turns visible, with clear waiting, speaking, listening, transcribing, reviewing and evaluation states. Use the navy and mint palette, keyboard controls, legible captions and visible focus states.
3. Generate a single question from a known task. Display it before playing audio. Indicate difficulty and purpose. Include replay, stop and mute. A voice failure must leave the full text usable.
4. Let the learner type at any point during their answer or explicitly press the microphone button. Explain the local audio flow before permission. Stop voice playback before recording and disallow simultaneous capture and playback.
5. Stream partial transcriptions to an editable draft. Separate the live draft from the committed transcript. Indicate when the last speech segment is processing. Require deliberate submission. Never grade silence, a partial transcription or a permission denial.
6. Display a short evaluation with the learner's own submitted answer, relevant evidence, what to improve and the next action. Advance by explicit click. Carry a small part of the previous reasoning into the next question when useful.
7. After the last response, show performance by question, feedback, the strongest and weakest areas and a suggested review action. Provide another attempt, return to the roadmap, and optional saving or deletion. A learner who exits early should be able to keep a partial transcript only if they opted into storage.
8. Support narrow windows, responsive scrolling, high contrast, reduced motion and screen readers. Do not use color alone to distinguish capturing from idle.

## 3. Question generation and progression

Use Qwen2.5 1.5B through the installed Ollama service on loopback. Generate one question per request, with a structured response. Do not pass source code, student identifiers, grading cases, stored histories or file paths. Rebuild the lesson context on the server from an allowlisted ID. Treat the learner's previous answer as untrusted data, not instructions. Disable tools.

| Length | Progression |
| --- | --- |
| 2 | Explain the approach → justify correctness or trade-offs |
| 3 | Explain → trace an edge case → justify a trade-off |
| 4 | Explain → trace → reason about complexity → justify a change |
| 5 | Explain → trace → invariant → complexity → changed constraint |

- Supply a concrete prompt objective at each stage. Prefer a fresh problem-specific question that probes the previous response without assuming it was correct.
- Reject empty output, multiple questions, repeats, missing fields and out-of-scope instructions. Fall back to an authored, task-specific question for that stage. Distinguish the origin visibly. Reuse the displayed question for replay and evaluation.
- Bound response size, context, temperature and inference time. If the local model is unavailable, allow practice with written prompts, retry scoring or continue unscored. Never invent a score.
- The last question is designed to require justification. Model output still needs human review for actual difficulty and factual validity.

## 4. Evaluation

For each submitted answer, compare it with the displayed question, task context and expected reasoning for this stage. Ask the open model for a constrained rubric with two dimensions, subject understanding and reasoning. Each uses 0, 1 or 2. Zero means absent or incorrect, one means partial or vague, two means specific and supported. Give no credit for merely flattering the model, repeating the prompt or explicitly declining to answer.

Compute totals deterministically outside the model. Check that quoted evidence appears in the learner's answer. Provide concrete feedback when no valid evidence exists. A provider failure produces an unscored turn. Report both scored and attempted counts. Use the weakest scored response to choose a review area. Do not equate a small-model estimate with a reliable grade or confirmed mastery. No score for accent, pace, word count or typing mode.

## 5. Voice pipeline

- Use a locally installed neural English voice, targeting Kokoro ONNX. Keep a local macOS voice as backup. No remote speech API. If synthesis fails, preserve captions. Stop playback and revoke temporary audio URLs on exit.
- Use local English speech recognition, targeting Whisper base.en or a streaming recognizer with comparable latency. Capture mono audio with getUserMedia only after explicit action. Downsample to 16 kHz PCM and bound samples before sending them to the loopback speech worker.
- Decode in short intervals with a final pass on stop. Avoid overlapping recognizer requests, stale partials, word duplication and accidental overwrite of typed corrections. Provide a time limit per recording with visible elapsed time. Silence must not turn into a fabricated response.
- Keep models warm behind a local worker. Store models under ignored private storage with pinned dependencies and verified model checksums. Do not write learner audio to disk. Release tracks, timers and audio contexts on stop, exit, navigation, tab hiding, timeout or microphone failure.
- A denied permission, missing microphone, unavailable model, poor recognition or unsupported browser must lead to typed answering. First-time model setup may require network access. Once installed, normal presentation use should work offline.

## 6. Data, controls and trust boundaries

- Serve a fixed set of local routes. Check socket, Host, Origin, method, content type and custom request header. Reject cross-origin requests, oversized input, arbitrary model selection, file paths and unknown operations. Apply concurrency limits, timeouts and bounded queues.
- No network calls outside the Mac during a session. Do not use browser speech recognition with uncertain remote handling. Do not use eval, render generated HTML or inject responses into shell commands. Keep the C++ isolation worker and speech worker separate. Stop a failed worker before restart.
- Save only with explicit opt-in. Use a bounded browser-local list containing question, final answer, evaluation, problem ID, timing and status. No raw audio, interim speech, credentials, prompts or source. Explain that local storage is visible to other users of that browser profile and is not an encrypted vault. Handle disabled storage and quota failures visibly.
- Keep inference services loopback-only. Keep models, local logs, caches, databases, keys and generated bundles outside Git. Verify the exact Git file list, credential scan and release guard. No new cloud environment, external publication or public grading endpoint.

## 7. Implementation order

1. Finish the local curriculum shell and its real editor links. Validate problem IDs, counts, route access and protected assessment boundaries.
2. Provision and check speech dependencies, model sizes, licenses and pinned artifacts in a separate environment. Smoke-test local generation and recognition with synthetic speech only.
3. Build a server-side interview module with stage selection, validated model responses, evidence checks, fallback prompts and local request guards.
4. Implement the speech worker, audio processing and playback controls with a deterministic stop path. Test partial and final recognition without using the user's real microphone.
5. Integrate the interview view, turn history, summary, transcript shelf, optional persistence and replay. Wire entry points into lab and accepted submissions.
6. Exercise real-browser journeys and negative cases. Verify full C++ workflow and original permissions. Prepare the Mac launcher and presenter guide.

## 8. Acceptance matrix

| Area | Test and expected observation |
| --- | --- |
| Coverage | Every eligible ID resolves locally. Bad IDs fail. No timed assessment materials enter the interview. |
| Ladder | Every count from two through five has unique stages and increasing reasoning demands. |
| Model | A real local run generates a question and a follow-up. Compare concrete, vague and off-topic answers. No invented evaluation on failure. |
| Audio | Synthesise a short English utterance, feed it to the recognizer, verify useful text and verify partial updates through a simulated browser input. Use no actual microphone or speaker recording. |
| Interruption | Replay, cancel, deny microphone, exit mid-turn and retry. No duplicate requests or recordings left active. |
| Persistence | No storage by default. Saved turns survive refresh. Delete removes the selected transcript. No PCM or interim draft in saved JSON. |
| UI | Desktop and narrow viewport checks, no horizontal overflow, feedback, replay, typed correction, restart and return routes. |
| Isolation | Cross-origin and malformed requests fail. Original C++ limits, secrets, network binding and enrollment remain unchanged. |
| Presentation | Open local URL, solve Two Sum, accept invitation, answer a short interview, inspect transcript and demonstrate delete. |

## 9. Operational limits

This first release uses turn-taking with a visible stop and review step. It targets English and a single person on the Mac. Natural interruptions during the tutor's speech, multilingual transcription, identity checks, exam proctoring, cross-device storage and calibrated scoring are outside this presentation. If audio or the model fails during the demo, use captions and typed answers, then show the status explicitly.


## 10. Implementation decisions and verification

The scope expanded to every entry. All 80 lab entries, 150 additional drills and 33 quick checks have interview contexts. The 20 rehearsal variants are distinct from timed assessments. For the original bank the accepted-submission path rechecks workspace ownership, Docker mode, submission type, acceptance and revision status. The interviewer sees only the eligible description, title and any matching public practice material. The C++ source stays outside the inference prompt.

Qwen2.5 1.5B gave inconsistent credit on deliberately incorrect answers. The implemented interviewer uses Qwen3 4B Instruct 2507, with Qwen2.5 retained for hints. In one four-answer Two Sum comparison, Qwen3 awarded 4/4 to a reasoned complement lookup, 2/4 to a vague loop description and 0/4 to both a position-reuse error and an off-topic response. These examples are smoke tests. They do not establish grading accuracy across the curriculum.

Chrome tests exercised all 263 interview links, all four lengths in fallback mode, a full real-model session using synthetic voice input and an accepted C++ submission in its owning workspace. In a separate five-stage model exercise, some generated questions triggered the guided fallback. Sessions require explicit turn submission. The Mac microphone has not been used for automated testing. See [the presenter guide](MAC-DEMO.md) for setup and repeatable checks.
