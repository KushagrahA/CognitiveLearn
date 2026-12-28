import { chromium } from "playwright";
import { existsSync, readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { randomBytes, X509Certificate, createHash } from "node:crypto";
import assert from "node:assert/strict";
const dir = "private/pilot/";
const live = existsSync(dir + "remote.enabled");
const ip = readFileSync(dir + "config.env", "utf8").match(/^LAN_IP=(.+)$/m)[1];
const origin = "https://" + ip + ":8443";
const leaf = new X509Certificate(readFileSync(dir + "tls/site.crt"));
const issuer = new X509Certificate(readFileSync(dir + "Pilot-CA.crt"));
assert(leaf.verify(issuer.publicKey) && leaf.checkIP(ip));
const pin = createHash("sha256")
  .update(leaf.publicKey.export({ type: "spki", format: "der" }))
  .digest("base64");
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--ignore-certificate-errors-spki-list=" + pin],
});
const group = "Browser" + randomBytes(6).toString("hex");
const password = randomBytes(18).toString("hex");
const invited = [];
const admin = (...args) => execFileSync("infra/pilot", args, { stdio: "pipe" });
async function open(role, activate, mobile = false) {
  const p = await browser.newPage({
    viewport: mobile
      ? { width: 390, height: 844 }
      : { width: 1300, height: 850 },
  });
  p.setDefaultTimeout(10000);
  p.on("pageerror", (err) => console.log(err.name));
  p.on("console", (msg) => {
    if (msg.type() === "error")
      console.log(
        "Console error",
        msg.text().includes("Content Security Policy") ? "CSP" : "request",
      );
  });
  await p.goto(origin + (role === "student" ? "/solve/two-sum" : "/staff"));
  await p.getByText("Welcome back").waitFor();
  if (activate) {
    admin(
      "invite",
      group,
      role,
      "--role",
      role,
      ...(role === "student" ? ["--split", "dev"] : []),
    );
    invited.push(role);
    await p.getByText("Activate account or reset password").click();
    await p
      .locator('[name="code"]')
      .fill(readFileSync(dir + "codes/" + group + "-" + role + ".txt", "utf8"));
  }
  await p.locator('[name="cohort"]').fill(group);
  await p.locator('[name="alias"]').fill(role);
  await p.locator('[name="password"]').fill(password);
  await p.locator("form button").click();
  await p.getByRole("button", { name: "Sign out" }).waitFor();
  return p;
}
try {
  const first = await open("student", true);
  await first.getByRole("button", { name: "Class", exact: true }).click();
  await first.getByText(/Research enrollment is closed/).waitFor();
  await first.getByRole("button", { name: "Close class" }).click();
  await first.getByText("Plain text", { exact: true }).click();
  await first.getByLabel("C++ source").fill("int main(){return 42;}");
  await first.getByText("Saved", { exact: true }).waitFor();
  const submit = first.getByRole("button", { name: "Submit", exact: true });
  if (live) {
    const program = readFileSync("api/reference.cpp", "utf8");
    await first.getByLabel("C++ source").fill(program);
    await first.getByText("Saved", { exact: true }).waitFor();
    for (const kind of ["Run", "Submit"]) {
      await first.getByRole("button", { name: kind, exact: true }).click();
      await first
        .locator(".results h3")
        .filter({ hasText: "accepted · " + kind.toLowerCase() })
        .waitFor({ timeout: 45000 });
    }
  } else assert(await submit.isDisabled());
  const second = await open("student", false);
  await second.getByText("Plain text", { exact: true }).click();
  assert.equal(
    await second.getByLabel("C++ source").inputValue(),
    live ? readFileSync("api/reference.cpp", "utf8") : "int main(){return 42;}",
  );
  await second.reload();
  await second.getByText(live ? /REMOTE RUNNER/ : /GRADING LOCKED/).waitFor();
  await second.getByRole("button", { name: "Sign out" }).click();
  await second.getByText("Welcome back").waitFor();
  const reviewer = await open("reviewer", true, true);
  await reviewer.getByText("Queue clear").waitFor();
  assert(
    await reviewer.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  const instructor = await open("instructor", true);
  await instructor.getByText("Waiting for a group of five").waitFor();
  console.log(
    "Passed browser activation, multi-device draft sync, reload, logout, mobile reviewer and instructor sign-in.",
  );
} finally {
  await browser.close();
  for (const alias of invited) admin("revoke", group, alias);
}
