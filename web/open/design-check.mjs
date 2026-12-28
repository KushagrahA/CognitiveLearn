import assert from "node:assert/strict";
import { chromium } from "playwright";
const b = await chromium.launch({
  channel: "chrome",
  args: ["--mute-audio", "--use-fake-device-for-media-stream"],
});
const url = "http://127.0.0.1:5186/lab/";
try {
  const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
  p.setDefaultTimeout(6000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text().slice(0, 80));
  });
  await p.goto(url);
  const l = (s) => p.locator(s);
  await l(".dropButton").focus();
  await p.keyboard.press("Enter");
  await l(".companionOption").last().click();
  await p.screenshot({ path: "private/craft/companions.png" });
  await p.keyboard.press("Escape");
  await p.reload();
  await l(".dropButton .Pip").waitFor();
  const button = l(".mapTools button");
  await button.hover();
  const rect = await button.boundingBox();
  await p.mouse.down();
  assert(await l(".mapTools .pressed").count());
  assert.deepEqual(await button.boundingBox(), rect);
  await p.mouse.move(0, 0);
  await p.mouse.up();
  assert(await l(".mapTools .swell").count());
  await p.emulateMedia({ reducedMotion: "reduce" });
  await l(".recommend a").click();
  await l(".lessonIntro .Pip").waitFor();
  await p.goto(url + "#problems");
  await l(".catalog").waitFor();
  const links = await l(".catalog>a").evaluateAll((rows) =>
    rows.map((x) => x.pathname),
  );
  assert.equal(new Set(links).size, 230);
  assert.equal(links.filter((x) => !x.startsWith("/practice/nc")).length, 80);
  assert.equal(links.filter((x) => x.startsWith("/practice/nc")).length, 150);
  await l(".filters input").fill("Two Sum");
  console.log("Two Sum", await l(".catalog>a").allInnerTexts());
  await l('.catalog>a[href="/solve/two-sum"]').click();
  await l(".editor .monaco-editor").waitFor();
  await p.goBack();
  await l(".catalog").waitFor();
  assert.equal(await l(".filters input").inputValue(), "Two Sum");
  await l(".filters input").fill("_____no matching title_____");
  await l(".noResults button").click();
  assert.equal(await l(".catalog>a").count(), 230);
  for (const name of [
    "arrays",
    "strings",
    "sorting",
    "links",
    "hash",
    "search",
    "queue",
    "graph",
    "recursion",
    "trees",
    "stairs",
  ]) {
    await p.goto(url + "#learn/" + name);
    await l(".switch button:last-child").click();
    for (let n = 0; n < 3; n++) {
      await l("article select").selectOption(String(n));
      let count = await l(".timeline button").count();
      for (let i = 0; i < count; i++) {
        await l(".timeline button")
          .nth(i)
          .evaluate((e) => e.click());
        await p.waitForFunction(
          (i) =>
            document
              .querySelectorAll(".timeline button")
              [i].getAttribute("aria-current") === "step",
          i,
        );
        assert.equal(
          await l("pre [aria-current=step]").count(),
          1,
          name + "/" + n + "/" + i,
        );
      }
    }
  }
  console.log("All 33 examples highlighted a line on every frame", errors);
  assert.deepEqual(errors, []);
} finally {
  await b.close();
}
