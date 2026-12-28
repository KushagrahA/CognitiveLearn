// Serve the built app against a disposable database. Never seed the local lab.
import { spawn } from "node:child_process";
import { createInterface } from "node:readline";
import { chromium } from "playwright";
import assert from "node:assert/strict";

const server = spawn(
  ".venv/bin/python",
  [
    "-c",
    `
import os,socket,json,uvicorn
os.environ["DATABASE_URL"]="sqlite://"
from test_classes import *
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
engine=create_engine("sqlite://",connect_args={"check_same_thread":False},poolclass=StaticPool)
Session.configure(bind=engine)
Base.metadata.create_all(engine)
codes=[invite(r,"Staff"+str(i)) for i,r in enumerate(["instructor","reviewer","reviewer","adjudicator"])]
app.mount("/assets",StaticFiles(directory="../web/dist/assets"))
@app.get("/solve/{slug}")
@app.get("/staff/quality")
@app.get("/staff/problems")
@app.get("/staff")
def home():return FileResponse("../web/dist/index.html")
sock=socket.socket()
sock.bind(("127.0.0.1",0))
sock.listen()
# Accept only this ephemeral test origin in the isolated ASGI fixture.
@app.middleware("http")
async def test_origin(request, call_next):
    local = ("http://127.0.0.1:"+str(sock.getsockname()[1])).encode()
    request.scope["headers"] = [(k,b"http://127.0.0.1:5186" if k==b"origin" and v==local else v) for k,v in request.scope["headers"]]
    return await call_next(request)
for i in range(5): learner("Person"+str(i),research=i==0)
from test_bank import grade_row
probe=client()
wid=probe.post("/api/v1/sessions?slug=b02").json()["id"]
probe.put("/api/v1/me/consent",json={"enabled":True}).raise_for_status()
with Session.begin() as s:
    now=time.time()
    s.get(Learning,wid).since=now-10
    grade_row(s,wid,"b01",now-3,"suite2:last_match")
    grade_row(s,wid,"b02",now-2,"suite2:last_match")
print(json.dumps([sock.getsockname()[1],codes,probe.cookies["practice"]]),flush=True)
uvicorn.Server(uvicorn.Config(app,log_level="error")).run(sockets=[sock])
`,
  ],
  { cwd: "api", stdio: ["ignore", "pipe", "inherit"] },
);
let browser;
try {
  const line = await createInterface({ input: server.stdout })
    [Symbol.asyncIterator]()
    .next();
  const [port, codes, practice] = JSON.parse(line.value);
  browser = await chromium.launch({ channel: "chrome" });
  const url = "http://127.0.0.1:" + port;
  const mobile = await browser.newPage({
    viewport: { width: 390, height: 844 },
  });
  mobile.setDefaultTimeout(6000);
  await mobile
    .context()
    .addCookies([{ name: "practice", value: practice, url }]);
  await mobile.goto(url + "/solve/b02");
  await mobile.getByRole("button", { name: "Progress •", exact: true }).click();
  const check = mobile.locator(".trace");
  await check.getByText("First occurrence", { exact: true }).waitFor();
  await check.getByRole("button", { name: "3", exact: true }).click();
  await check.getByText(/Check the left boundary/).waitFor();
  assert.equal(await check.getByText(/Label the two values/).count(), 0);
  assert(await check.evaluate((el) => el.scrollWidth <= el.clientWidth + 1));
  await mobile.getByRole("button", { name: "Close progress" }).click();
  for (const [slug, example, expected] of [
    ["b02", "Missing", "Return −1"],
    ["g03", "Split", "Return NO"],
    ["d03", "Two stairs", "This is the top"],
  ]) {
    await mobile.goto(url + "/solve/" + slug);
    await mobile.getByText(/Start prerequisite lesson/).click();
    await mobile.locator(".guideCard .walkCases button").first().click();
    await mobile.locator(".guided [role=status] p").waitFor();
    await mobile.getByText(/Explore the algorithm/).click();
    const lesson = mobile.locator(".guided");
    await lesson.getByRole("button", { name: example, exact: true }).click();
    const next = lesson.getByRole("button", { name: "Next step" });
    for (let i = 0; i < 12 && (await next.isEnabled()); i++) await next.click();
    await lesson.getByText(expected, { exact: false }).waitFor();
    await lesson.getByRole("button", { name: "Previous step" }).click();
    await lesson.getByRole("button", { name: "Restart example" }).click();
    await lesson.getByText(/Step 1 of/).waitFor();
    assert.equal(await lesson.locator("pre").count(), 0);
    await mobile.getByText(/Show pseudocode/).click();
    await lesson.locator("pre").waitFor();
    await mobile.reload();
    await lesson.locator("pre").waitFor();
    assert(await lesson.evaluate((el) => el.scrollWidth <= el.clientWidth + 1));
  }
  console.log(
    "Mobile lesson stepping, alternate examples and hint persistence passed",
  );
  await mobile.close();
  console.log("Mobile bank diagnostic and worked explanation passed");
  for (const [i, code] of codes.entries()) {
    const page = await browser.newPage({
      viewport: { width: i === 1 ? 390 : 1280, height: 800 },
    });
    page.setDefaultTimeout(5000);
    await page.goto("http://127.0.0.1:" + port + "/staff");
    await page.locator("[name=code]").fill(code);
    await page.getByText("Open workspace").click();
    if (!i) {
      await page.getByText("Person0").click();
      await page.getByText("Suggest practice").click();
      await page.getByText(/Suggested ·/).waitFor();
    } else {
      await page.getByText("Submission evidence").waitFor();
      assert.equal(
        await page.getByText(/Review [12] ·/).count(),
        i === 3 ? 2 : 0,
      );
      assert.equal(await page.getByText("Person0").count(), 0);
      for (const box of await page
        .locator(".reviewGrid > div:first-child input")
        .all())
        await box.check();
      await page
        .locator(
          '[value="' +
            (i === 2 ? "no_pattern" : "index_reuse") +
            '"][type=radio]',
        )
        .check();
      assert(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
      await page.getByText("Submit final decision").click();
      await page.getByText("Queue clear").waitFor();
    }
    if (i === 0 || i === 1) {
      await page.getByText("Open problem studio →").click();
      await page.getByLabel("Problem title").waitFor();
      const button = (name) =>
        page.getByRole("button", { name, exact: true }).click();
      if (i === 0) {
        await page.getByLabel("Problem title").fill("Two Sum in a list");
        await page
          .getByLabel("Correction explained to learners")
          .fill("Test a pair with a negative target.");
        await page.getByText(/Private tests ·/).click();
        await button("Add private test");
        await page.getByLabel("Additional input 1").fill("2 -17\n-11 -6");
        await button("Save draft");
        await button("Test revision");
        await button("Submit for review");
        await page.getByText("Sent for independent review.").waitFor();
        await page.getByText("← Curriculum quality").click();
        await page.getByText("80 of 80 problems").waitFor();
        for (const task of ["b02", "b07", "g03", "g07", "d03"]) {
          const preview = page;
          preview.setDefaultTimeout(5000);
          await preview.goto(url + "/staff/problems?task=" + task);
          await preview.getByText("Preview guided practice").click();
          await preview.locator(".guided pre").waitFor();
          await preview.getByText("← Curriculum quality").click();
        }
        console.log("Staff previews for all five lessons passed");
        await page.getByRole("button", { name: /Difficulty flags/ }).click();
        await page.getByText("5 of 80 problems").waitFor();
        await page.getByLabel("Search bank").fill("B02");
        await page.getByText("1 of 80 problems").waitFor();
        await page.setViewportSize({ width: 390, height: 844 });
        for (const view of [
          "Problem bank",
          "Misconceptions",
          "Diagnostics",
          "Revision history",
        ]) {
          await button(view);
          assert(
            await page.evaluate(
              () => document.documentElement.scrollWidth <= innerWidth,
            ),
          );
          if (view === "Misconceptions")
            await page.getByText(/5 eligible/).waitFor();
          if (view === "Diagnostics")
            await page.getByText(/Quick checks · 14/).waitFor();
        }
        await page.getByText(/A04 .*v2/).click();
        await page.getByLabel("Problem title").waitFor();
        console.log(
          "Instructor quality filters, small-screen views and revision link passed",
        );
      } else {
        assert.equal(
          await page.getByLabel("Problem title").inputValue(),
          "Two Sum in a list",
        );
        await page
          .getByLabel("Independent review")
          .fill("Verified the example, title, bounds and added input.");
        await button("Approve revision");
        page.on("dialog", (d) => d.accept());
        await button("Publish revision");
        await page.getByText("Live · v2").waitFor();
        assert(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        );
      }
    }
    await page.close();
  }
  console.log(
    "Instructor suggestion, mobile review, blinded disagreement and adjudication passed",
  );
} finally {
  server.kill();
  await browser?.close();
}
