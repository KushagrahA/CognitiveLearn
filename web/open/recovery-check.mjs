// Session persistence and retry test. Synthetic prompts, no device capture.
import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch({
  channel: "chrome",
  args: ["--mute-audio", "--use-fake-device-for-media-stream"],
});
try {
  for (const persist of [true, false]) {
    const p = await b.newPage();
    p.setDefaultTimeout(5500);
    let denyAsk = true,
      denyScore = true,
      speeches = 0,
      previous;
    await p.addInitScript(() => {
      window.captures = 0;
      navigator.mediaDevices.getUserMedia = async () => {
        window.captures++;
        throw Error("Denied");
      };
    });
    await p.route("**/lab/interview", (route) => {
      const d = route.request().postDataJSON();
      if (d.op === "ask") {
        if (denyAsk) {
          denyAsk = false;
          return route.fulfill({ status: 503 });
        }
        previous = d.previous;
        return route.fulfill({
          json: {
            question: d.turn
              ? "What if memory is limited?"
              : "How will you find a pair?",
            stage: d.turn ? "Trade-offs" : "Approach",
            source: "Fixture",
          },
        });
      }
      if (d.op === "grade") {
        if (denyScore) {
          denyScore = false;
          return route.fulfill({ status: 503 });
        }
        return route.fulfill({
          json: {
            understanding: 2,
            reasoning: 2,
            feedback: "Pair found.",
            next: "Consider space.",
            source: "Fixture",
          },
        });
      }
      if (d.op === "speak") {
        speeches++;
        return route.fulfill({ status: 503 });
      }
      return route.continue();
    });
    const click = (name) =>
      p.getByRole("button", { name, exact: true }).click();
    await p.goto("http://127.0.0.1:5186/lab/#oral/A04");
    await p.getByLabel(/Read questions aloud/).uncheck();
    if (persist) await p.getByLabel(/Save submitted/).check();
    await click("2 questions");
    await click("Begin interview");
    await click("Retry question");
    const answer = "Look up the complement in a map of earlier values.";
    await p.fill("#reply", answer);
    await click("Submit answer");
    await p.getByText(/draft is intact/).waitFor();
    assert.equal(await p.inputValue("#reply"), answer);
    await click("Submit answer");
    await p.locator("article .rubric").waitFor();
    await p.reload();
    await p.getByLabel(/Read questions aloud/).waitFor();
    if (persist) {
      await click("Resume interview");
      assert.equal(
        await p.locator("article .myanswer").first().textContent(),
        answer,
      );
      await click("Next question");
      await p.locator("#reply").waitFor();
      assert.equal(previous[0].answer, answer);
      await p.fill("#reply", "Use two loops and compare every pair.");
      await click("Submit answer");
      await click("See summary");
      await p.locator(".report").waitFor();
      const rows = await p.evaluate(() =>
        JSON.parse(localStorage.getItem("cl.local-interviews.v1")),
      );
      assert.equal(rows.length, 1);
      assert.equal(rows[0].turns.length, 2);
    } else {
      assert.equal(
        await p.getByText("Resume interview", { exact: true }).count(),
        0,
      );
      assert.equal(
        await p.evaluate(() => localStorage.getItem("cl.local-interviews.v1")),
        null,
      );
    }
    assert.equal(speeches, 0);
    assert.equal(await p.evaluate(() => window.captures), 0);
    if (!persist) {
      await p.evaluate(() => {
        navigator.mediaDevices.getUserMedia = async () => {
          window.ctx = new AudioContext();
          window.stream = window.ctx.createMediaStreamDestination().stream;
          return window.stream;
        };
      });
      await p.getByLabel(/Read questions aloud/).uncheck();
      await p.getByLabel("Live conversation", { exact: true }).check();
      await click("Begin interview");
      await p.getByText(/Live draft/).waitFor();
      await p.evaluate(() => {
        Object.defineProperty(document, "hidden", {
          configurable: true,
          get: () => true,
        });
        document.dispatchEvent(new Event("visibilitychange"));
      });
      await p.getByText(/Recording stopped/).waitFor();
      assert.equal(await p.evaluate(() => window.stream.active), false);
      await p.evaluate(() => window.ctx.close());
      assert.equal(await p.getByText("Pause live", { exact: true }).count(), 0);
      console.log(
        "Tab hiding stopped synthetic stream and paused the interview",
      );
    }
    await p.close();
    console.log(
      "Retry, refresh and voice privacy passed. Saving enabled",
      persist,
    );
  }
} finally {
  await b.close();
}
