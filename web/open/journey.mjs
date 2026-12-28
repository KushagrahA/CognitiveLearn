// Complete the published rehearsal using only UI controls in a fresh profile.
// Exercise real grading and local inference. Do not request a microphone.
import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch({ channel: "chrome", args: ["--mute-audio"] });
try {
  const p = await b.newPage({ viewport: { width: 1366, height: 768 } });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("dialog", (d) => d.accept());
  p.on("request", (r) => {
    if (
      /^https?:/.test(r.url()) &&
      new URL(r.url()).origin !== "http://127.0.0.1:5186"
    )
      errors.push("External request");
  });
  p.setDefaultTimeout(50000);
  const click = (name) => p.getByRole("button", { name, exact: true }).click();
  await p.goto("http://127.0.0.1:5186/lab/");
  await p.locator(".heroActions .ghost").click();
  await p.locator(".filters input").fill("A04");
  await p.locator(".catalog>a").click();

  await p.getByText(/LOCAL RUNNER/).waitFor();
  await click("Plain text");
  await click("Load example");
  const editor = p.getByLabel("C++ source", { exact: true });
  const bug = await editor.inputValue();
  assert(bug.includes("j = i;"));
  await click("Run");
  await p.locator(".results h3").waitFor();
  console.log("Initial example", await p.locator(".results h3").innerText());
  await editor.fill(bug.replace("j = i;", "j = i + 1;"));
  const run = p.url();
  await click("Submit");
  await p.waitForURL((u) => u.href !== run);
  await p.locator(".results h3").waitFor();
  console.log("Repaired example", await p.locator(".results h3").innerText());
  await p.locator(".oralLink").click();
  await click("5 questions");
  await p.getByLabel(/Read questions aloud/).uncheck();
  await p.getByLabel(/Save submitted/).check();
  await click("Preview voice");
  await p.getByText("Speaking · Kokoro").waitFor();
  await click("Stop preview");
  await click("Begin interview");
  const answers = [
    "I use nested loops over indices. I start the inner index one beyond the outer index so I compare distinct positions even if the values are equal. I return the first pair whose sum equals the target, or NONE after both loops finish.",
    "For target 6 and values 3, 4, 5 I check 3 plus 4, then 3 plus 5, then 4 plus 5. The sums are 7, 8 and 9. No pair sums to 6 and I cannot use the 3 twice so I print NONE.",
    "For every distinct pair one index is smaller. I visit it as the outer index and the larger one as the inner index. This covers every pair once and skips every self-pair.",
    "The two nested loops do n times n minus one divided by two comparisons in the worst case, so time is quadratic. I need constant extra space for the indices.",
    "I would use the nested loops with constant extra space when memory is tight. With more memory I can use a hash map to check for complements in linear expected time using linear extra space.",
  ];
  for (const [i, answer] of answers.entries()) {
    await p.locator("#reply").fill(answer);
    await click("Submit answer");
    await p.locator("article .rubric").waitFor();
    await click(i === 4 ? "See summary" : "Next question");
  }
  await p.getByText("Interview complete", { exact: true }).waitFor();
  const [record] = await p.evaluate(() =>
    JSON.parse(localStorage.getItem("cl.local-interviews.v1")),
  );
  assert.equal(record.turns.length, 5);
  for (const t of record.turns) {
    console.log(
      t.stage,
      t.source,
      t.grade.source,
      t.grade.understanding,
      t.grade.reasoning,
      t.grade.feedback,
    );
    assert.equal(t.grade.source, "Qwen3 4B");
  }
  assert.equal(await p.locator(".recap li").count(), 5);
  if (
    record.turns.every(
      (t) => t.grade.understanding === 2 && t.grade.reasoning === 2,
    )
  ) {
    assert.equal(await p.locator(".takeaways").count(), 0);
    await p.getByText(/Full points on every question/).waitFor();
  }
  assert.deepEqual(errors, []);
  console.log("Complete browser journey passed.");
} finally {
  await b.close();
}
