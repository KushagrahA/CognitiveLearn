import { chromium } from "playwright";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { randomBytes, X509Certificate, createHash } from "node:crypto";
import assert from "node:assert/strict";
const dir = "private/pilot/";
const ip = readFileSync(dir + "config.env", "utf8").match(/^LAN_IP=(.+)$/m)[1];
const origin = "https://" + ip + ":8443";
const leaf = new X509Certificate(readFileSync(dir + "tls/site.crt"));
const issuer = new X509Certificate(readFileSync(dir + "Pilot-CA.crt"));
assert(leaf.verify(issuer.publicKey) && leaf.checkIP(ip));
assert(Date.parse(leaf.validFrom) <= Date.now() && Date.now() < Date.parse(leaf.validTo));
const pin = createHash("sha256")
  .update(leaf.publicKey.export({ type: "spki", format: "der" }))
  .digest("base64");
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--ignore-certificate-errors-spki-list=" + pin],
});
const group = "StudioCheck" + randomBytes(8).toString("hex");
const admin = (...args) => execFileSync("docker", ["exec", "cognitive-pilot-api-1",
  "python", "pilot_admin.py", ...args], {encoding:"utf8", stdio:"pipe"});
try {
  for (const role of ["instructor", "reviewer"]) {
    const page = await browser.newPage({viewport:{width:role==="reviewer"?390:1280,height:844}});
    page.setDefaultTimeout(8000);
    await page.goto(origin + "/staff/problems");
    await page.getByText("Activate account or reset password").click();
    const code = admin("invite",group,role,"--role",role);
    try {
      await page.locator('[name=cohort]').fill(group);
      await page.locator('[name=alias]').fill(role);
      await page.locator('[name=code]').fill(code);
      await page.locator('[name=password]').fill(randomBytes(20).toString("hex"));
      await page.getByText("Save and sign in").click();
      const picker = page.getByLabel("Choose problem");
      await picker.waitFor();
      assert.equal(await picker.locator("option").count(),84);
      await picker.selectOption("a01");
      await page.getByText(/Staff review · v1/).waitFor();
      assert(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth+1));
      console.log(role,"HTTPS studio passed");
    } finally {
      admin("revoke",group,role);
    }
  }
} finally {
  await browser.close();
}
