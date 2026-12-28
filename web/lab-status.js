// This route exposes only local service readiness and a summary of the
// current workspace's recent direct practice. No IDs, submissions or secrets.
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
const path = fileURLToPath(new URL("../private/", import.meta.url));
async function check(url, cookie) {
  try {
    const r = await fetch(url, {
      headers: cookie ? { cookie } : {},
      redirect: "error",
      signal: AbortSignal.timeout(2000),
    });
    return r.ok ? await r.json() : null;
  } catch {
    return null;
  }
}
export async function labStatus(req, res) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Content-Type", "application/json");
  if (
    req.method !== "POST" ||
    req.socket.remoteAddress !== "127.0.0.1" ||
    req.headers.host !== "127.0.0.1:5186" ||
    req.headers.origin !== "http://127.0.0.1:5186" ||
    req.headers["x-cl-demo"] !== "1" ||
    req.headers["content-type"] !== "application/json"
  )
    return res.writeHead(403).end();
  const cookie = req.headers.cookie
    ?.split(";")
    .map((v) => v.trim())
    .find((v) => /^practice=[a-zA-Z0-9_-]+$/.test(v));
  const [ready, tags, jobs] = await Promise.all([
    check("http://127.0.0.1:8126/api/ready"),
    check("http://127.0.0.1:11434/api/tags"),
    cookie ? check("http://127.0.0.1:8126/api/v1/me/history", cookie) : [],
  ]);
  const ids = new Set();
  if (Array.isArray(jobs))
    for (const j of jobs) {
      if (
        j?.mode !== "docker" ||
        j.kind !== "submit" ||
        j.result?.verdict !== "accepted" ||
        j.review_needed ||
        j.corrected ||
        typeof j.slug !== "string"
      )
        continue;
      const id =
        j.slug === "two-sum"
          ? "A04"
          : j.slug === "pair-difference"
            ? "A05"
            : j.slug.toUpperCase();
      if (/^[ASBLKTQRGD]0[1-6]$/.test(id)) ids.add(id);
    }
  const has = (name) =>
    Array.isArray(tags?.models) && tags.models.some((x) => x?.name === name);
  res.end(
    JSON.stringify({
      runner: ready?.mode === "docker",
      interviewer: has("qwen3:4b-instruct-2507-q4_K_M"),
      hints: has("qwen2.5:1.5b"),
      speech: [
        "voice-venv/bin/python",
        "voice/model.onnx",
        "voice/af_heart.bin",
        "voice/whisper/config.json",
        "voice/whisper/vocabulary.txt",
        "voice/whisper/model.bin",
        "voice/whisper/tokenizer.json",
      ].every((name) => existsSync(path + name)),
      recent: ids.size,
      history: Array.isArray(jobs),
    }),
  );
}
