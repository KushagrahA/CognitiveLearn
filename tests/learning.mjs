import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage();
  page.setDefaultTimeout(35000);
  const base = "http://127.0.0.1:5186";
  const call = async (path) =>
    (await page.request.get(base + "/api/v1/" + path)).json();
  const button = (name) =>
    page.getByRole("button", { name, exact: true }).click();
  const progress = () =>
    page.getByRole("button", { name: /^Progress/ }).click();
  await page.goto(base + "/solve/two-sum");
  await progress();
  await button("Enable learning insights");
  await page.getByText("Seven indicators").waitFor();
  await button("Close progress");
  async function submit() {
    const url = page.url();
    await button("Submit");
    await page.waitForURL((u) => u.href !== url);
    await page.getByText("Practice feedback", { exact: true }).waitFor();
    const job = await call("submissions/" + page.url().split("/").pop());
    assert.equal(job.mode, "docker");
    assert.ok(["ready", "fallback"].includes(job.feedback_status));
    console.log(job.feedback.source);
    return job;
  }
  await button("Load example");
  const first = await submit();
  assert.equal(first.result.verdict, "wrong_answer");
  await submit();
  assert.equal((await call("me/profile")).trace, null);
  await page.getByText(/Reveal hint/).click();
  await page.getByText(/Trace the first comparison/).waitFor();
  await button("Plain text");
  const input = page.getByLabel("C++ source", { exact: true });
  await input.fill((await input.inputValue()).replace("j = i;", "j = i + 1;"));
  assert.equal((await submit()).result.verdict, "accepted");
  await page.getByLabel("Practice problem").selectOption("pair-difference");
  await page.getByRole("heading", { name: "Pair Difference" }).waitFor();
  await button("Plain text");
  await input.fill('#include <iostream>\nint main(){std::cout<<"0 0";}');
  await submit();
  await progress();
  await page.getByText("QUICK CHECK", { exact: true }).waitFor();
  const p = await call("me/profile");
  assert.equal(p.report.metrics.length, 7);
  assert.equal(p.report.metrics[4].value, 50);
  assert.equal(p.report.unaided, 0);
  assert.equal(p.slots.length, 0);
  assert.equal(
    (await page.request.get(base + "/api/v1/problems/pair-budget")).status(),
    404,
  );
  await button("0 1 and NONE");
  await page.getByText(/Correct. Check/).waitFor();
  const after = await call("me/profile");
  assert.equal(after.slots.length, 2);
  assert.equal(after.slots[1].slug, null);
  await page.setViewportSize({ width: 390, height: 844 });
  assert.ok(
    await page
      .locator("dialog[open]")
      .evaluate((el) => el.scrollWidth <= el.clientWidth),
  );
  await page.reload();
  await page.getByText("Practice feedback", { exact: true }).waitFor();
  await progress();
  page.on("dialog", (d) => d.accept());
  await button("Turn off and delete insights");
  await page.getByText("Enable learning insights").waitFor();
  assert.equal((await call("submissions/" + first.id)).feedback, null);
  assert.equal((await call("me/profile")).enabled, false);
  console.log(
    "Real C++ recurrence, hint, recovery, diagnostic, locked follow-ups, refresh and withdrawal passed",
  );
} finally {
  await browser.close();
}
