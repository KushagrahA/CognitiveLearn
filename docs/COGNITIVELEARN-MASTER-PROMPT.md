# CognitiveLearn — design, improve and prove the full Mac demo

Work in the CognitiveLearn repository root. Take ownership of product design, interaction design, engineering, AI evaluation and QA. Inspect the current checkout, project instructions and docs/MAC-DEMO.md. Preserve existing work. Give me a short plan, then implement, test and refine it. Ask only when a decision genuinely needs me.

My target is 100/100 craft. A first-time student should know where to start within five seconds. In a three-minute presentation I want to show a visual explanation, a real C++ mistake, its correction, a spoken follow-up and a useful next step. Make the experience memorable enough to recognize with the logo hidden.

## 1. Find the real bottlenecks first

Use a fresh Chrome profile. Begin at the roadmap with no saved progress. Find Two Sum, trace an example, run the flawed code, understand the failure, fix it, submit, enter the interview, answer and review the result. Return later and resume.

Record screenshots, click counts, timings, confusing decisions and failures before changing anything. Reproduce the three biggest problems. Rank by student impact and frequency. Fix those first, add regression checks and repeat the same measurements. If a step already works well, preserve it.

## 2. Give the product a distinctive visual identity

Study https://www.lucerra.co/, https://jellico.vercel.app/, https://fliric.com/ and my attached reference if available. Look at composition, lighting, movement, tactile controls and restraint. Create original assets and interactions. If a reference is inaccessible, say so and continue.

Art direction — imagine the existing aurora reflected through a drop of water. Keep the cinematic landscape, deep ocean blues and mint light. Borrow the reference’s floating glass, soft jelly forms, luminous edges, warm reflections and suspended droplets. Make the opening expressive, the editor calm and the interview personal.

- Build a reusable design system. Start with midnight #071A3D, cobalt #174EA6, teal #16A6B6, mint #73D9C2 and pale ice #E5FFF5. Explore a small peach accent #FF9B77 against the cool blues. Define semantic roles, tonal steps, contrast, typography, spacing, corner radii, elevation and motion. Check contrast over the brightest and darkest parts of the artwork.
- Give display typography an editorial quality. Refine kerning, line breaks, optical alignment and whitespace. Use readable sans-serif for explanations, monospace for code and tabular numbers for scores. Make every icon, diagram and small label feel deliberate.
- Create a family of at least three original dimensional avatars, including a liquid-glass interviewer and two selectable learner companions. Give each a distinctive silhouette, material and expression. Remember the choice locally. Tie listening, thinking, speaking and celebrating to real session states. Provide text equivalents. Keep idle movement subtle.
- Build reusable jelly and water-glass buttons. Use a consistent light source, curved edge highlights, internal reflections, contact shadows and restrained refraction. On hover, let a soft highlight follow the pointer. On press, compress the surface around the contact point. Release with one damped rebound and a fading ripple. Keep labels sharp, hit areas stable and actions immediate. Design keyboard, touch, disabled, loading, success and error states.
- Choreograph three signature moments. A completed roadmap branch lights toward the next topic. An algorithm step moves the actual data and highlights the corresponding pseudocode. The interviewer shifts from listening to thinking as the transcript settles. Make the meaning clear even with motion disabled.
- Use shaders only where they visibly improve the result. Provide lightweight fallbacks. Pause offscreen effects, support reduced motion and avoid unnecessary GPU work. Keep code, transcripts, feedback and long reading surfaces quiet and high contrast.

## 3. Refine every important screen

Inspect the roadmap, search, problem library, NeetCode drills, visualizer, C++ editor, results, hints, interview setup, live captions, history and final report. Preserve the full catalog and clearly distinguish graded exercises, rehearsal variants and self-tracked drills.

Compare before-and-after screenshots at 1440×900, 1280×800, 820×1180 and 390×844. Check keyboard-only use, visible focus, 200% zoom, long titles, loading, empty states, denied microphone access and missing models. Inspect actual interactions in motion. Fix clipping, weak contrast, layout jumps, dead ends and inconsistent components. Do a second visual critique after implementation and repair the weakest screen.

## 4. Prove the interviewer is useful and fair

Verify interview entry for every exercise. Ask 2–5 increasingly challenging questions grounded in the actual problem and prior answers. Preserve editable captions, typed fallback, optional transcript saving and deletion. Never invent constraints or expose protected tests.

Before tuning, create a synthetic evaluation set covering at least ten varied problems. Include correct answers, valid alternative approaches, partial reasoning, plausible misconceptions and misleading replies. Define expected score ranges for understanding and reasoning, each 0–2, with evidence. Reserve entire problems for unseen retesting.

Measure false criticism, false praise, score agreement, unscored turns and invented assumptions. Fix recurring causes. Re-run on held-out cases and show failures that remain. Separate model results from guided fallbacks. Give each learner one specific next action supported by their answer.

## 5. Measure speed and protect privacy

Measure cold startup separately from five warm runs. Time first interaction, first question, first audible speech, first caption, scoring, next question and C++ execution. Record median and slowest warm times. Profile animation frame times during inference. Fix the largest measured delay first and repeat under identical conditions. Never invent results.

Keep the demo local to my Mac. Preserve closed enrollment, loopback bindings, certificate settings, workspace isolation, Docker execution limits and protected reassessments. Use synthetic accounts and audio. Get fresh permission before using my physical microphone. Keep private data, keys, recordings and model weights out of Git. Scan Git candidates and built artifacts with redacted output. Internet is available for research and licensed assets. Keep runtime dependencies local. Do not deploy, push or incur costs.

## 6. Rehearse and deliver

Run the real launcher and the verification suite in docs/MAC-DEMO.md. In a fresh profile, complete the C++ failure-to-acceptance flow and a five-question interview. Verify voice, transcript correction, summary, history, deletion, reload, interrupted sessions and recovery. Fix reproducible blockers and rerun affected tests. Distinguish automated checks from physical-device tests and human evaluation.

Leave the verified app running. Give me the clickable local URL, launcher path, a three-minute demo script, a microphone fallback, before-and-after screenshots, a short motion recording if available, measured improvements and honest limitations.

Use this scorecard to guide the final critique. Visual identity and craftsmanship 25, interaction and motion 15, learning clarity and accessibility 20, AI accuracy 15, performance 10, reliability and security 15. Explain each deduction with evidence. A broken core flow, privacy failure or unverified essential feature blocks a perfect score. Aim for 100. Report the score the evidence supports.
