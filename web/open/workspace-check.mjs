import { chromium } from "playwright";
import assert from "node:assert/strict";
import fs from "node:fs";
const b = await chromium.launch({
  channel: "chrome",
  args: ["--mute-audio", "--use-fake-device-for-media-stream"],
});
const base = "http://127.0.0.1:5186",
  dir = "private/craft/after/";
fs.mkdirSync(dir, { recursive: true });
try {
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
  p.setDefaultTimeout(12000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("request", (r) => {
    if (/^https?:/.test(r.url()) && new URL(r.url()).origin !== base)
      errors.push("external request");
  });
  const button = (name) => p.getByRole("button", { name, exact: true });
  const capture = async (name) => {
    await p.waitForTimeout(450);
    await p.screenshot({ path: dir + name + ".png" });
  };
  await p.goto(base + "/lab/#problems");
  await p.locator(".catalog>a").first().waitFor();
  const links = await p
    .locator(".catalog>a")
    .evaluateAll((nodes) => nodes.map((n) => n.pathname));
  assert.equal(new Set(links).size, 230);
  const drills = await (
    await p.request.get(base + "/lab/practice.json")
  ).json();
  assert.equal(drills.length, 170);
  for (const t of drills) assert(links.includes("/practice/" + t.id));
  const open = async (query) => {
    await p.fill(".filters input", query);
    await p.locator(".catalog>a").first().click();
    await p.locator(".editor .monaco-editor").waitFor();
    const left = await p.locator("aside h1").boundingBox(),
      right = await p.locator(".editor").boundingBox();
    assert(left && right && left.x + left.width < right.x && right.width > 750);
    console.log(
      query,
      new URL(p.url()).pathname,
      await p.locator("aside h1").innerText(),
    );
  };
  await open("Add Two Numbers");
  assert.equal(new URL(p.url()).pathname, "/practice/nc33");
  await capture("1440-add");
  await button("Plain text").click();
  const code = p.getByLabel("C++ source", { exact: true });
  const source = (await code.inputValue()).replace(
    "    return 0;",
    `
    int carry=0;
    while(a || b || carry){
        int sum=carry;
        if(a){sum+=a->digit; a=a->next;}
        if(b){sum+=b->digit; b=b->next;}
        cout<<sum%10<<" ";
        carry=sum/10;
    }
    return 0;`,
  );
  await code.fill(source);
  for (const [i, expected] of ["7 0 8", "0 0 1"].entries()) {
    if (i) {
      await p.waitForTimeout(650);
      await p.locator("#stdin").fill("2 9 9\n1 1");
    }
    await button("Run").click();
    await p.locator(".caseGrid pre").waitFor({ timeout: 100000 });
    assert.equal(
      (await p.locator(".caseGrid pre").innerText()).trim(),
      expected,
    );
    console.log("Linked-list run returned", expected);
  }
  await p.reload();
  await button("Plain text").click();
  assert.equal(await code.inputValue(), source);
  assert.equal(await p.locator("#stdin").inputValue(), "2 9 9\n1 1");
  await p.goBack();
  await p.locator(".filters input").waitFor();
  assert.equal(await p.inputValue(".filters input"), "Add Two Numbers");
  await open("A07");
  await capture("1440-variant");
  await button("Plain text").click();
  assert.notEqual(await code.inputValue(), source);
  await p.goBack();
  await open("A04");
  assert.equal(new URL(p.url()).pathname, "/solve/two-sum");
  await capture("1440-solve");
  await button("Run").waitFor();
  await button("Submit").waitFor();
  await p.goBack();
  await open("A01");
  assert.equal(await p.locator("aside h1").innerText(), "Maximum value");
  console.log("Editor navigation passed", errors);
  assert.deepEqual(errors, []);
} finally {
  await b.close();
}
