import { chromium } from "playwright";
import assert from "node:assert/strict";

const browser = await chromium.launch({ channel: "chrome" });
try {
  const context = await browser.newContext();
  const page = await context.newPage();
  page.setDefaultTimeout(30000);
  await page.goto("http://127.0.0.1:5186/solve/two-sum");
  await page.getByText(/LOCAL RUNNER/).waitFor();
  await page.getByRole("button", { name: "Plain text" }).click();
  const editor = page.getByLabel("C++ source", { exact: true });
  async function submit(source, expected, action = "Submit") {
    await editor.fill(source);
    const previous = page.url();
    await page.getByRole("button", { name: action, exact: true }).click();
    await page.waitForURL((u) => u.href !== previous);
    await page.locator(".results h3").waitFor();
    const id = page.url().split("/").pop();
    const response = await page.request.get(
      "http://127.0.0.1:5186/api/v1/submissions/" + id,
    );
    const data = await response.json();
    assert.equal(data.mode, "docker");
    assert.equal(data.result.verdict, expected, JSON.stringify(data.result));
    assert.ok(data.result.rows.length <= 3);
    assert.ok(!("receipts" in data || "tag" in data));
    console.log(action, expected, data.result.rows.length);
    const invitation = page.locator(".oralLink");
    if (expected === "accepted" && action === "Submit") {
      await invitation.waitFor();
      const link = await invitation.getAttribute("href");
      assert.equal(link, "/lab/#oral/accepted-" + id);
      const newPage = await page.context().newPage();
      await newPage.goto("http://127.0.0.1:5186" + link);
      await newPage.getByRole("button", { name: "Begin interview" }).waitFor();
      assert.equal(await newPage.locator("h1").innerText(), "Two Sum");
      const home = "http://127.0.0.1:5186/lab/";
      await newPage.goto(home);
      await newPage
        .locator(".summaryRow[href='/solve/two-sum'] strong")
        .getByText("1", { exact: true })
        .waitFor({ timeout: 6000 });
      const outsider = await browser.newPage();
      await outsider.goto(home);
      await outsider
        .locator(".summaryRow[href='/solve/two-sum'] strong")
        .getByText("0", { exact: true })
        .waitFor({ timeout: 6000 });
      await outsider.close();
      await newPage.close();
      console.log("Accepted task interview loaded in workspace");
    } else assert.equal(await invitation.count(), 0);
    const check = await page.request.post(
      "http://127.0.0.1:5186/lab/interview",
      {
        headers: {
          Origin: "http://127.0.0.1:5186",
          "Content-Type": "application/json",
          "X-CL-Demo": "1",
        },
        data: { op: "context", id: "accepted-" + id },
      },
    );
    assert.equal(
      check.status(),
      expected === "accepted" && action === "Submit" ? 200 : 400,
    );
    if (check.ok())
      assert.deepEqual(Object.keys(await check.json()).sort(), [
        "name",
        "text",
      ]);
    const guard = await fetch("http://127.0.0.1:5186/lab/interview", {
      method: "POST",
      headers: {
        Origin: "http://127.0.0.1:5186",
        "Content-Type": "application/json",
        "X-CL-Demo": "1",
      },
      body: JSON.stringify({ op: "context", id: "accepted-" + id }),
    });
    assert.equal(guard.status, 400);
    return data.result;
  }
  const code = `#include <bits/stdc++.h>
using namespace std;
int main(){
 int n; long long t;
 cin>>n>>t;
 map<long long,int> seen;
 for(int i=0;i<n;i++){
   long long x;cin>>x;
   if(seen.count(t-x)){cout<<i<<" "<<seen[t-x];return 0;}
   seen[x]=i;
 }
 cout<<"NONE";
}`;
  const result = await submit(code, "accepted");
  assert.equal(result.skipped, 0);
  assert.equal(result.rows[1].actual, "1 0");
  await page.reload();
  await page.getByRole("button", { name: "Plain text" }).click();
  await page.getByText(/accepted · submit/i).waitFor();
  const bad = await submit("int main(){bad syntax;}", "compile_error");
  assert.match(bad.message, /main.cpp:1/);
  await submit("int main(){while(true){}}", "time_limit", "Run");
  await submit("int main(){return 9;}", "runtime_error", "Run");
  await submit(
    "#include <iostream>\nint main(){std::cout<<std::string(66000,65);}",
    "output_limit",
    "Run",
  );
  const privateFailure = await submit(
    code.replace(
      "map<long long,int>",
      'if(n==0){cout<<"PRIVATE_MARKER"; return 0;} map<long long,int>',
    ),
    "wrong_answer",
  );
  assert.equal(privateFailure.rows.length, 3);
  assert.ok(privateFailure.rows.every((r) => r.passed));
  assert.ok(!JSON.stringify(privateFailure).includes("PRIVATE_MARKER"));
} finally {
  await browser.close();
}
