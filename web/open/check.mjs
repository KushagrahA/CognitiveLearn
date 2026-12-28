import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch({ channel: "chrome" });
const url = "http://127.0.0.1:5186/lab/";
try {
  for (const path of ["hint", "run", "interview", "status"]) {
    const r = await fetch(url + path, {
      method: "POST",
      headers: {
        Origin: "https://example.org",
        "Content-Type": "application/json",
        "X-CL-Demo": "1",
      },
      body: "{}",
    });
    assert.equal(r.status, 403);
  }
  await Promise.all(
    [390, 1366].map(async (width) => {
      const p = await b.newPage({ viewport: { width, height: 870 } });
      p.setDefaultTimeout(5000);
      const errors = [];
      p.on("pageerror", (e) => errors.push(e.message));
      p.on("request", (req) => {
        if (new URL(req.url()).origin !== new URL(url).origin)
          errors.push("non-local request");
      });
      const r = await p.goto(url);
      assert(
        r.headers()["content-security-policy"].includes("default-src 'none'"),
      );
      assert.equal(await p.locator(".node").count(), 11);
      const fit = async () =>
        assert(
          await p.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
          "overflow " + width,
        );
      const click = async (s) => p.locator(s).click();
      await fit();
      await click(".mapTools button");
      assert.equal(await p.locator(".compact .node").count(), 11);
      await fit();
      await click(".mapTools button");
      await click(".health");
      await p.getByRole("dialog", { name: "Local tools" }).waitFor();
      await p.keyboard.press("Escape");
      await p.keyboard.press("Control+k");
      await p.getByLabel("Find a topic or exercise").fill("A04");
      await p.keyboard.press("Enter");
      await p.waitForURL("**/solve/two-sum");
      await p.locator("aside h1").waitFor();
      await p.goto(url);
      await click(".recommend a");
      await p.getByText("Step 1", { exact: true }).waitFor();
      await p.keyboard.press("ArrowRight");
      await p.getByText("Step 2", { exact: true }).waitFor();
      await p.keyboard.press("ArrowLeft");
      await click(".answers button:first-child");
      await click("section .submit");
      await p.getByText("Try again.", { exact: true }).waitFor();
      await p.goto(url + "#roadmap");
      await p.reload();
      await p.getByText("Review question", { exact: true }).waitFor();
      await click(".recommend a");
      await click(".answers button:nth-child(2)");
      await click("section .submit");
      await p.getByText("Correct!", { exact: true }).waitFor();
      await click("section .submit");
      await p.getByText(/last valid index/).waitFor();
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
        await p.locator("article select").waitFor();
        await click(".switch button:last-child");
        await p.locator("pre").waitFor();
        for (let n = 0; n < 3; n++) {
          await p.locator("article select").selectOption(String(n));
          if (!(await p.getByLabel("Next step").isDisabled()))
            await click('[aria-label="Next step"]');
          await p.locator(".timeline button").last().click();
          assert(await p.getByLabel("Next step").isDisabled());
          await fit();
        }
      }
      await p.goto(url + "#problems");
      await p.locator(".catalog").waitFor();
      assert.equal(await p.locator(".catalog>a").count(), 230);
      await p.locator("[type=search]").fill("Two Sum");
      assert((await p.locator(".catalog>a[href^='/practice/nc']").count()) > 0);
      await p.locator("[type=search]").fill("A04");
      await click(".catalog>a");
      await p.getByRole("link", { name: "Sample predictions" }).click();
      await p.locator('[aria-label="Output 1"]').fill("NONE");
      await p.locator('[aria-label="Output 2"]').fill("1 0");
      await p.locator('[aria-label="Output 3"]').fill("0 1");
      await click("article .submit");
      await p.getByText(/Samples matched/).waitFor();
      await fit();
      await p.goto(url + "#interview");
      await p.getByText("230 of 230 problems", { exact: true }).waitFor();
      await p.locator("[type=search]").fill("NeetCode");
      assert.equal(await p.locator(".catalog>a").count(), 150);
      await click(".tracks summary");
      assert.equal(await p.locator(".tracks button").count(), 18);
      await fit();
      await p.locator(".catalog>a").last().click();
      async function plain() {
        if (width === 390) await click("nav button:nth-child(2)");
        await p
          .getByRole("button", { name: "Plain text", exact: true })
          .click();
      }
      await plain();
      await fit();
      const scratch = p.getByLabel("C++ source", { exact: true });
      await scratch.fill("int main(){return 0;}");
      if (width === 390) await click("nav button:last-child");
      await p.locator("#stdin").fill("1234");
      if (width === 390) await click("nav button:first-child");
      await click(".invite");
      await p.getByRole("link", { name: "Return to exercise" }).click();
      await p.locator("aside h1").waitFor();
      await p.reload();
      await plain();
      assert.equal(await scratch.inputValue(), "int main(){return 0;}");
      assert.equal(await p.locator("#stdin").inputValue(), "1234");
      await click("footer .primary");
      await p.reload();
      if (width === 390) await click("nav button:nth-child(2)");
      await p.getByText("Completed · Undo").waitFor();
      await p.goto(url);
      await p.getByText("1 / 150", { exact: true }).waitFor();
      await p.getByText("1 / 80", { exact: true }).waitFor();
      assert.deepEqual(errors, []);
      console.log(
        width,
        "passed including all 33 traces, 80 local entries and 150 interview entries",
      );
      await p.close();
    }),
  );
} finally {
  await b.close();
}
