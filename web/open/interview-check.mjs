// Run from the repository root with a local demo running. Never uses a hardware microphone.
import { chromium } from "playwright";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ladder, validatedGrade } from "../interviewer.js";

const origin = "http://127.0.0.1:5186",
  url = origin + "/lab/",
  endpoint = url + "interview";
const headers = {
  Origin: origin,
  "Content-Type": "application/json",
  "X-CL-Demo": "1",
};
const post = (body, h = headers) =>
  fetch(endpoint, { method: "POST", headers: h, body: JSON.stringify(body) });
const contexts = JSON.parse(readFileSync("private/mac-lab/interviews.json"));
assert.equal(Object.keys(contexts).length, 263);
for (const [id, task] of Object.entries(contexts)) {
  const r = await post({ op: "context", id });
  assert.equal(r.status, 200, id);
  assert.ok(task.name && task.text);
  assert.deepEqual(await r.json(), { name: task.name, text: task.text });
}
for (const [n, seq] of Object.entries(ladder)) {
  assert.equal(seq.length, Number(n));
  assert.ok(seq.every((x, i) => !i || x > seq[i - 1]));
}
for (const invalid of [
  { op: "context", id: "__proto__" },
  { op: "ask", id: "A04", count: 6, turn: 0, previous: [] },
  { op: "grade", id: "A04", count: 3, turn: 3, answer: "ok", question: "How?" },
  { op: "listen", audio: "###" },
  { op: "context", id: "accepted-00000000-0000-0000-0000-000000000000" },
])
  assert.equal((await post(invalid)).status, 400);
for (const fields of [
  { Origin: "https://example.org" },
  { Origin: "" },
  { "X-CL-Demo": "" },
  { "Content-Type": "text/plain" },
])
  assert.equal(
    (await post({ op: "context", id: "A04" }, { ...headers, ...fields }))
      .status,
    403,
  );
assert.equal(validatedGrade({ understanding: 4, reasoning: 0 }, "x"), null);
const zero = validatedGrade(
  {
    understanding: 0,
    reasoning: 2,
    feedback: "Great job.",
    next: "Walk through every pair.",
    quote: "wrong",
  },
  "my answer",
);
assert.equal(zero.quote, "");
assert.equal(zero.reasoning, 0);
assert(!zero.feedback.includes("Great"));
console.log(
  "All 263 task contexts, four difficulty ladders, request guards and score validation passed",
);
const speech = await post({
  op: "speak",
  text: "I store each number and its position in a hash map. For each new number I look for the target minus this number before inserting it. This way I cannot use the same position twice.",
});
assert.equal(speech.status, 200);
const sound = (await speech.json()).result;
const b = await chromium.launch({
  channel: "chrome",
  args: ["--mute-audio", "--use-fake-device-for-media-stream"],
});
try {
  const p = await b.newPage({ viewport: { width: 1300, height: 970 } });
  p.setDefaultTimeout(50000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("request", (r) => {
    if (new URL(r.url()).origin !== origin)
      errors.push("unexpected network request");
  });
  p.on("dialog", (d) => d.accept());
  p.on("response", (r) => {
    if (r.url() === endpoint && r.status() !== 200)
      console.log("interview HTTP", r.status());
  });
  await p.addInitScript((sound) => {
    window.calls = 0;
    navigator.mediaDevices.getUserMedia = async () => {
      window.calls++;
      if (window.calls === 2)
        throw new DOMException("Denied", "NotAllowedError");
      const audio = new AudioContext();
      const source = audio.createBufferSource();
      source.buffer = await audio.decodeAudioData(
        Uint8Array.from(atob(sound), (x) => x.charCodeAt(0)).buffer,
      );
      const sink = audio.createMediaStreamDestination();
      source.connect(sink);
      await audio.resume();
      source.start(audio.currentTime + 0.6);
      window.synth = sink.stream;
      return sink.stream;
    };
  }, sound);
  const fit = async () =>
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
  const click = async (name) =>
    p.getByRole("button", { name, exact: true }).click();
  const key = "cl.local-interviews.v1";
  await p.goto(url + "#task/A04");
  await p.locator(".invite").click();
  await click("2 questions");
  await p.getByLabel(/Save submitted/).check();
  await fit();
  await click("Begin interview");
  await p.getByText("Speaking · Kokoro", { exact: true }).waitFor();
  assert.equal(await p.evaluate(() => window.calls), 0);
  await p.screenshot({ path: "private/interview-screen.png" });
  await click("Stop audio");
  await click("Replay");
  await p.getByText("Speaking · Kokoro", { exact: true }).waitFor();
  await click("Mute");
  await click("Speak");
  await p.getByText("Stop & review", { exact: true }).waitFor();
  await p.waitForFunction(
    () => document.querySelector("#reply")?.value.length > 4,
    null,
    { timeout: 22000 },
  );
  console.log("Partial speech available during capture");
  await p.waitForTimeout(4600);
  await click("Stop & review");
  await p.getByRole("button", { name: "Speak", exact: true }).waitFor();
  const transcript = await p.locator("#reply").inputValue();
  assert.match(transcript, /number|position|store/i);
  assert(await p.evaluate(() => !window.synth.active));
  assert.equal(await p.evaluate((k) => localStorage.getItem(k), key), null);
  await p
    .locator("#reply")
    .fill(transcript + " I only consider earlier indices.");
  await click("Submit answer");
  await p.locator("article .rubric").waitFor();
  console.log(
    "First score",
    await p.locator("article .rubric small").innerText(),
  );
  await click("Next question");
  await p.getByText("Trade-offs", { exact: true }).waitFor();
  await p.setViewportSize({ width: 385, height: 850 });
  await fit();
  await p.screenshot({ path: "private/interview-mobile.png", fullPage: true });
  await click("Speak");
  await p.getByText(/Microphone unavailable/).waitFor();
  await p
    .locator("#reply")
    .fill(
      "I would trade time for space by comparing all distinct pairs using two nested loops. This needs constant extra memory but quadratic time.",
    );
  await click("Submit answer");
  await click("See summary");
  await p.getByText("Interview complete", { exact: true }).waitFor();
  await fit();
  const saved = JSON.parse(
    await p.evaluate((k) => localStorage.getItem(k), key),
  );
  assert.equal(saved.length, 1);
  assert.equal(saved[0].turns.length, 2);
  assert.ok(
    saved[0].turns.every(
      (t) => t.grade.source === "Qwen3 4B" && t.answer && !t.audio,
    ),
  );
  assert(saved[0].turns[0].answer.endsWith("earlier indices."));
  assert.notEqual(saved[0].turns[0].question, saved[0].turns[1].question);
  console.log(
    saved[0].turns.map((t) => [
      t.source,
      t.question,
      t.grade.understanding,
      t.grade.reasoning,
    ]),
  );
  await p.getByRole("link", { name: "History", exact: true }).click();
  await p.reload();
  await p.locator(".historyItem summary").first().click();
  await fit();
  await click("Delete Two Sum");
  await p.getByText("No saved interviews", { exact: true }).waitFor();
  assert.equal(await p.evaluate((k) => localStorage.getItem(k), key), null);
  await p.goto(url + "#interview/149");
  await p.locator(".invite").click();
  await p.getByLabel(/Read questions aloud/).uncheck();
  await click("Begin interview");
  await p.locator("#reply").fill("no idea");
  await click("Submit answer");
  await click("Next question");
  await click("Speak");
  await p.getByText("Stop & review", { exact: true }).waitFor();
  await p.evaluate(() =>
    document.addEventListener("visibilitychange", () => {
      if (document.hidden && window.synth)
        sessionStorage.setItem("streamActive", String(window.synth.active));
    }),
  );
  await p.getByRole("link", { name: "Return to exercise" }).click();
  await p.locator("aside h1").waitFor();
  assert.equal(
    await p.evaluate(() => sessionStorage.getItem("streamActive")),
    "false",
  );
  assert.equal(await p.evaluate((k) => localStorage.getItem(k), key), null);
  assert.deepEqual(errors, []);
  console.log(
    "Passed playback, partial and final transcription, denial, typing, follow-up, report, storage, deletion, mobile layout and early exit",
  );
} finally {
  await b.close();
}
