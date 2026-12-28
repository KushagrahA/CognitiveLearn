import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage();
  page.setDefaultTimeout(9000);
  page.on("dialog", (d) => d.accept());
  await page.goto("http://127.0.0.1:5186/solve/two-sum");
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).click();
  await page.locator(".monaco-editor").first().waitFor();
  await click("Load example");
  await click("Submit");
  await page.getByText(/wrong answer · submit · No hints/i).waitFor();
  const first = page.url();
  await page.getByText(/Reveal hint/).click();
  await page.getByText(/Trace the first comparison/).waitFor();
  await click("Plain text");
  const input = page.getByLabel("C++ source", { exact: true });
  await input.fill((await input.inputValue()).replace("j = i;", "j = i + 1;"));
  await page.getByText("Saved", { exact: true }).waitFor();
  await click("Submit");
  await page.getByText(/accepted · submit · Assisted/i).waitFor();
  await page.reload();
  await page.getByText(/accepted · submit · Assisted/i).waitFor();
  await click("History");
  assert.equal(await page.locator(".entry").count(), 2);
  await page.locator(".entry").last().click();
  assert.equal(page.url(), first);
  await page.getByText(/wrong answer · submit · No hints/i).waitFor();
  await page.setViewportSize({ width: 390, height: 844 });
  await click("Code");
  await click("Plain text");
  assert.match(await input.inputValue(), /j = i \+ 1;/);
  await click("Run");
  await page.getByText(/accepted · run/i).waitFor();
  console.log("Desktop and mobile journeys passed");
} finally {
  await browser.close();
}
