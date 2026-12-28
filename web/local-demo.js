import { execFile } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
const root = fileURLToPath(new URL("../", import.meta.url));
let verified = null,
  busy = false,
  after = 0;
function execute(source, input) {
  return new Promise((resolve, reject) => {
    const proc = execFile(
      root + "api/.venv/bin/python",
      ["-B", root + "api/demo_runner.py"],
      {
        cwd: root + "api",
        timeout: 90000,
        maxBuffer: 512 * 1024,
        env: { HOME: process.env.HOME, PATH: process.env.PATH },
      },
      (err, stdout) => {
        if (err) return reject(err);
        try {
          const out = JSON.parse(stdout);
          verified = out.verified;
          resolve(out.result || "(no output)");
        } catch (e) {
          reject(e);
        }
      },
    );
    proc.stdin.on("error", reject);
    proc.stdin.end(JSON.stringify({ source, input, verified }));
  });
}
export async function handle(req, res, base) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Content-Type", "application/json");
  if (
    req.socket.remoteAddress !== "127.0.0.1" ||
    req.headers.host !== "127.0.0.1:5186" ||
    req.method !== "POST" ||
    req.headers.origin !== "http://127.0.0.1:5186" ||
    req.headers["x-cl-demo"] !== "1" ||
    req.headers["content-type"] !== "application/json"
  ) {
    res.writeHead(403).end();
    return;
  }
  if (busy || Date.now() < after) {
    res.writeHead(429).end();
    return;
  }
  busy = true;
  try {
    let data = [],
      size = 0;
    for await (const chunk of req) {
      size += chunk.length;
      if (size > 65536) throw Error();
      data.push(chunk);
    }
    const body = JSON.parse(Buffer.concat(data).toString());
    let result;
    if (req.url === "/lab/run") {
      if (
        typeof body.source !== "string" ||
        !body.source.trim() ||
        typeof body.input !== "string"
      )
        throw Error();
      result = await execute(body.source, body.input);
    } else {
      const material = JSON.parse(readFileSync(base + "hints.json", "utf8"))[
        body.id
      ];
      if (typeof material !== "string") throw Error();
      const answer = await fetch("http://127.0.0.1:11434/api/generate", {
        method: "POST",
        redirect: "error",
        signal: AbortSignal.timeout(45000),
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          model: "qwen2.5:1.5b",
          stream: false,
          system:
            "Give a concise C++ DSA coaching hint in two English sentences. Suggest a concrete first step and a small edge case. No code or final solution.",
          prompt: material,
          options: { temperature: 0.2, num_predict: 120, num_ctx: 1536 },
        }),
      });
      if (!answer.ok) throw Error();
      result = (await answer.json()).response.trim();
      if (!result) throw Error();
    }
    res.end(JSON.stringify({ result }));
  } catch {
    res.writeHead(503).end();
  } finally {
    busy = false;
    after = Date.now() + 500;
  }
}
