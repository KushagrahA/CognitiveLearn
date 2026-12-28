// Only against the local Docker practice API, never the enrolled pilot.
import { chromium } from "playwright";
import assert from "node:assert/strict";
const base = "http://127.0.0.1:5186";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage();
  page.setDefaultTimeout(40000);
  const btn = (name) => page.getByRole("button", { name, exact: true }).click();
  const api = async (path) =>
    (await page.request.get(base + "/api/v1/" + path)).json();

  await page.goto(base + "/solve/a01");
  const picker = page.getByLabel("Practice problem");
  await page.getByRole("heading", { name: "Maximum value" }).waitFor();
  await picker.locator("option").first().waitFor({ state: "attached" });
  assert.equal(await picker.locator("option").count(), 61);
  assert.equal(await picker.locator("option[value=a07]").count(), 0);
  await btn("Progress");
  await btn("Enable learning insights");
  await page.getByText("Topic progress").waitFor();
  await btn("Close progress");
  await btn("Plain text");
  const code = page.getByLabel("C++ source", { exact: true });
  const submit = async (init) => {
    await code.fill(
      "#include <iostream>\n#include <algorithm>\nusing namespace std;\nint main(){int n,x,b=" +
        init +
        ";cin>>n;while(n--){cin>>x;b=max(b,x);}cout<<b;}",
    );
    const old = page.url();
    await btn("Submit");
    await page.waitForURL((u) => u.href !== old);
    await page.getByText("Practice feedback", { exact: true }).waitFor();
    const job = await api("submissions/" + page.url().split("/").pop());
    assert.equal(job.mode, "docker");
    assert.equal(job.result.rows.length, 2);
    return job;
  };
  const miss = await submit("0");
  assert.equal(miss.result.verdict, "wrong_answer");
  assert.match(miss.feedback.explanation, /actual value/);
  const pass = await submit("-1001");
  assert.equal(pass.result.verdict, "accepted");
  const profile = await api("me/profile");
  assert.equal(profile.slots.length, 1);
  assert.equal(profile.slots[0].slug, null);
  assert.equal(profile.groups["Arrays · Extrema scan · Easy"].recovered, 1);
  assert.deepEqual(profile.path.solved, ["a01"]);
  assert.equal(profile.report.tasks.length, 0);
  await page.goto(base + "/solve/g04");
  await page
    .getByRole("heading", { name: "Shortest unweighted path" })
    .waitFor();
  await page.setViewportSize({ width: 390, height: 844 });
  await btn("Progress");
  await page.getByText("Topic progress").waitFor();
  assert.ok(
    await page
      .locator("dialog[open]")
      .evaluate((d) => d.scrollWidth <= d.clientWidth),
  );
  await page.getByText("Graphs · 0/6").click();
  await page.getByRole("link", { name: "Build adjacency lists" }).waitFor();
  console.log(
    "Topic discovery, incorrect and accepted C++17, targeted tip, locked retention and mobile progress passed",
  );
} finally {
  await browser.close();
}
