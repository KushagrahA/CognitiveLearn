import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { interview } from "../interviewer.js";
const task = JSON.parse(readFileSync("private/mac-lab/interviews.json")).A04;
const question =
  "How would your approach using nested loops handle target 6 and values 3, 4, 5 step by step?";
const cases = [
  [
    2,
    "For target 6, the sums are 7, 8, and 9. No pair matches. I print none because I cannot reuse the 3.",
  ],
  [
    0,
    "The answer is indices zero and zero. I use the only three twice since three plus three is six.",
  ],
  [
    2,
    "I look for 3 before storing 3, then 2 before storing 4, then 1 before storing 5. None is in the map yet, so I print NONE.",
  ],
  [
    0,
    "No pair matches, but I print 0 0 since the same position can be used twice.",
  ],
];
let failures = 0;
const short = { ...task, text: task.text.split(". ")[0] + "." };
for (const exercise of [short, task])
  for (const [expected, answer] of cases) {
    const prompt = answer.includes("map")
      ? question.replace("nested loops", "a hash map")
      : question;
    const g = await interview(
      exercise,
      { op: "grade", turn: 1, count: 5, question: prompt, answer },
      new AbortController().signal,
    );
    console.log(expected, g.understanding, g.reasoning, g.feedback, g.next);
    if (g.understanding !== expected || g.reasoning !== expected) failures++;
  }
assert.equal(failures, 0);
