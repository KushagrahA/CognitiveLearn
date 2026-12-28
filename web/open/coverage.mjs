// Offline regression tests. No requests to an inference service or a microphone.
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { readFileSync } from "node:fs";
import { interview } from "../interviewer.js";

const tasks = JSON.parse(readFileSync("private/mac-lab/interviews.json"));
const ctx = Object.entries(tasks);
const signal = new AbortController().signal;
const real = globalThis.fetch;
let total = 0;
try {
  globalThis.fetch = async () => {
    throw Error("offline");
  };
  for (const [id, task] of ctx) {
    for (let count = 2; count <= 5; count++) {
      const previous = [];
      for (let turn = 0; turn < count; turn++) {
        const q = await interview(
          task,
          { op: "ask", count, turn, previous },
          signal,
        );
        assert.equal(q.source, "Guided prompt");
        assert(q.question.endsWith("?") && q.question.length < 340, id);
        assert(
          !previous.some(
            (x) => x.question === q.question || x.stage === q.stage,
          ),
          id,
        );
        previous.push({
          ...q,
          answer: "I compared each entry using a hash map.",
        });
        total++;
      }
    }
  }
  const grade = await interview(
    tasks.A04,
    {
      op: "grade",
      question: "Explain your approach.",
      answer: "I track each value.",
      count: 2,
      turn: 0,
    },
    signal,
  );
  assert.equal(grade.source, "Unscored");
  assert.equal(grade.understanding, undefined);
  // A plausible sounding question violates the input contract.
  globalThis.fetch = async () => ({
    ok: true,
    json: async () => ({
      response: JSON.stringify({
        question: "How do you find the answer in the sorted array?",
      }),
    }),
  });
  assert.equal(
    (
      await interview(
        tasks.A04,
        { op: "ask", count: 2, turn: 0, previous: [] },
        signal,
      )
    ).source,
    "Guided prompt",
  );
} finally {
  globalThis.fetch = real;
}
console.log(
  total,
  "guided questions checked, offline failure and invalid assumption handled",
);

const b = await chromium.launch({ channel: "chrome" });
try {
  const p = await b.newPage({ reducedMotion: "reduce" });
  const base = "http://127.0.0.1:5186/lab/";
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await p.goto(base);
  await p.locator(".node").first().waitFor();
  const stats = await p.evaluate(async (ids) => {
    let editors = 0;
    for (const id of ids) {
      const direct = /^[A-Z]\d\d$/.test(id);
      const nc = /^nc\d+$/.test(id);
      const hash = direct
        ? "#task/" + id
        : nc
          ? "#interview/" + id.slice(2)
          : "#learn/" + id.split("-")[0];
      if (location.hash !== hash) {
        const main = document.querySelector("main");
        location.hash = hash;
        for (let i = 0; main === document.querySelector("main") && i < 80; i++)
          await new Promise((r) => setTimeout(r, 5));
      }
      if (!direct && !nc) {
        document
          .querySelectorAll(".steps button")
          [Number(id.split("-")[1])].click();
        await new Promise((r) => setTimeout(r, 5));
      }
      if (
        document.querySelector("a.invite")?.getAttribute("href") !==
        "#oral/" + id
      )
        throw Error("Wrong interview for " + id);
      const editor = document.querySelector('a[href^="/solve/"].submit');
      if (direct && Number(id[2]) <= 6) {
        if (!editor) throw Error("Missing editor " + id);
        editors++;
      } else if (editor) throw Error("Unexpected editor " + id);
    }
    return { editors, invites: ids.length };
  }, Object.keys(tasks));
  assert.deepEqual(stats, { editors: 60, invites: 263 });
  assert.deepEqual(errors, []);
  console.log("Real browser entry links passed", stats);
} finally {
  await b.close();
}
