// Run against the loopback launcher. Synthetic Kokoro audio only.
import { chromium } from "playwright";
import assert from "node:assert/strict";
const origin = "http://127.0.0.1:5186",
  base = origin + "/lab/",
  full = process.argv.includes("--five"),
  fixture = process.argv.includes("--fixture");
const b = await chromium.launch({
  channel: "chrome",
  args: ["--mute-audio", "--use-fake-device-for-media-stream"],
});
try {
  const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
  p.setDefaultTimeout(50000);
  const mistakes = [];
  p.on("pageerror", (e) => mistakes.push(e.message));
  const sound = [];
  const answers = full
    ? [
        "I compare each pair using nested loops. The inner loop starts after the outer index to avoid using the same position twice.",
        "For target six the sums are seven, eight and nine. No pair matches. I print none because I cannot reuse the three.",
        "Every pair has a smaller index. Starting the second loop after it checks all distinct pairs exactly once.",
        "The nested loops compare every pair in the worst case. That takes quadratic time and constant extra space.",
        "With limited memory I keep the nested loops. If memory is available a hash map uses linear space for expected linear time.",
      ]
    : [
        "I use a hash map. I look for the complement before I insert the current index so I cannot use the same position twice.",
        "I could use two nested loops for constant extra space, but then I need quadratic time.",
      ];
  for (const text of answers) {
    const r = await p.request.post(base + "interview", {
      timeout: 45000,
      headers: { Origin: origin, "X-CL-Demo": "1" },
      data: { op: "speak", text },
    });
    assert(r.ok());
    sound.push((await r.json()).result);
  }
  await p.addInitScript((sound) => {
    window.streams = [];
    window.start = [];
    navigator.mediaDevices.getUserMedia = async () => {
      const ctx = new AudioContext(),
        src = ctx.createBufferSource(),
        dest = ctx.createMediaStreamDestination();
      const n = window.streams.length;
      window.streams.push(dest.stream);
      src.buffer = await ctx.decodeAudioData(
        Uint8Array.from(atob(sound[n % sound.length]), (x) => x.charCodeAt(0))
          .buffer,
      );
      src.connect(dest);
      await ctx.resume();
      const timer = setInterval(() => {
        if (document.querySelector(".speaking")) {
          clearInterval(timer);
          window.start.push(performance.now() + 450);
          src.start(ctx.currentTime + 0.45);
        }
      }, 20);
      return dest.stream;
    };
  }, sound);
  if (fixture)
    await p.route(base + "interview", (route) => {
      const d = route.request().postDataJSON();
      if (d.op === "ask")
        return route.fulfill({
          json: {
            question: d.turn
              ? "How would you handle memory limits with a hash map?"
              : "How would you solve Two Sum and what do you track?",
            source: "Fixture",
            stage: d.turn ? "Trade-offs" : "Approach",
          },
        });
      if (d.op === "grade")
        return route.fulfill({
          json: {
            understanding: 1,
            reasoning: 1,
            source: "Fixture",
            feedback: "Think.",
            next: "Trace.",
          },
        });
      return route.continue();
    });
  const button = (name) => p.getByRole("button", { name, exact: true });
  if (full) {
    p.on("dialog", (d) => d.accept());
    await p.goto(base);
    await p.locator(".recommend a").click();
    await button("Next step").click();
    await button("Pseudocode").click();
    await p.locator("pre [aria-current=step]").waitFor();
    await button("Quick check").click();
    await p.locator(".answers button:nth-child(2)").click();
    await p.locator("section .submit").click();
    await p.getByText("Correct!", { exact: true }).waitFor();
    await p.locator('header a[href="#problems"]').click();
    await p.fill(".filters input", "Two Sum");
    await p.locator('.catalog>a[href="/solve/two-sum"]').click();

    await p.getByText(/LOCAL RUNNER/).waitFor();
    await button("Plain text").click();
    await button("Load example").click();
    const source = p.getByLabel("C++ source", { exact: true });
    await button("Run").click();
    await p.getByText(/Both indices point to the same element/).waitFor();
    await source.fill(
      (await source.inputValue()).replace("j = i;", "j = i + 1;"),
    );
    await button("Submit").click();
    await p.locator(".oralLink").click();
  } else await p.goto(base + "#oral/A04");
  await button(answers.length + " questions").click();
  await p.getByLabel("Live conversation", { exact: true }).check();
  await p.getByLabel(/Save submitted/).check();
  assert.equal(await p.evaluate(() => window.streams.length), 0);
  await button("Begin interview").click();
  for (let i = 0; i < answers.length; i++) {
    await p.locator(".presence .speaking").waitFor();
    await p.locator(".presence .listening").waitFor();
    const lag = await p.evaluate((i) => performance.now() - window.start[i], i);
    console.log("Interruption ms from scheduled synthetic speech", lag);
    assert(lag > 0 && lag < 1200);
    await p.waitForFunction(
      () => document.querySelector("#reply")?.value.length > 4,
    );
    if (!i) await p.screenshot({ path: "private/craft/live-caption.png" });
    await p.locator(".exchange .rubric").waitFor();
    assert.equal(
      await p.evaluate(() => window.streams.some((s) => s.active)),
      false,
    );
  }
  await p.locator(".recap").waitFor();
  const rows = await p.evaluate(
    () => JSON.parse(localStorage.getItem("cl.local-interviews.v1"))[0].turns,
  );
  console.log(
    rows.map((r) => [r.question, r.answer, r.source, r.grade.source]),
  );
  if (full) {
    assert.match(rows[0].answer, /pair|loop/i);
    assert.match(rows[3].answer, /space|time|quadratic/i);
    assert.equal(rows.length, 5);
    assert(
      rows.every(
        (r, i) =>
          r.grade.source === "Qwen3 4B" ||
          (i === 1 && r.grade.source === "Verified trace"),
      ),
    );
    assert.equal(rows[1].grade.understanding, 2);
    assert.equal(rows[1].grade.reasoning, 2);
    await p.waitForTimeout(500);
    await p.screenshot({
      path: "private/craft/voice-report.png",
      fullPage: true,
    });
    await p.getByRole("link", { name: "History", exact: true }).click();
    await p.reload();
    await p.locator(".historyItem").first().waitFor();
    await p.waitForTimeout(500);
    await p.screenshot({ path: "private/craft/voice-history.png" });
    await p.goto(base);
    await p.reload();
    await p
      .locator('main a[href="/solve/two-sum"], main a[href*="attempts/"]')
      .first()
      .waitFor();
    assert.match(await p.locator(".metrics").innerText(), /Correct\s+1/);
  } else {
    assert.match(rows[0].answer, /hash|complement/i);
    assert.match(rows[1].answer, /loop|constant|time/i);
    assert.equal(rows.length, 2);
    if (!fixture) {
      assert(rows.every((r) => r.grade.source === "Qwen3 4B"));
      assert.match(
        rows[1].question,
        /map|hash|complement|index|position|insert/i,
      );
    }
  }
  assert.deepEqual(mistakes, []);
  console.log(
    "Hands-free conversation passed",
    fixture ? "fixture prompts" : "real model",
  );
} finally {
  await b.close();
}
