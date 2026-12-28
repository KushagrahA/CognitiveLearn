import { labStatus } from "./lab-status.js";
import { privateInterview } from "./interviewer.js";
import { handle } from "./local-demo.js";
import { defineConfig } from "vite";
import { readFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

export default defineConfig({
  plugins: [
    {
      name: "loopback-lab",
      apply: "serve",
      configureServer(server) {
        const base = fileURLToPath(
          new URL("../private/mac-lab/", import.meta.url),
        );
        const files = new Map([
          ["/lab/", "index.html"],
          ["/lab/pcm.js", "pcm.js"],
          ["/lab/practice.json", "practice.json"],
          ["/lab/mark.svg", "mark.svg"],
          ["/favicon.ico", "mark.svg"],
          ["/lab/northern-lake.png", "northern-lake.png"],
          ["/lab/ui.woff2", "ui.woff2"],
          ["/lab/display-normal.woff2", "display-normal.woff2"],
          ["/lab/display-italic.woff2", "display-italic.woff2"],
        ]);
        const interview = privateInterview(server, base);
        server.middlewares.use((req, res, next) => {
          if (req.url === "/lab/status") return labStatus(req, res);
          if (req.url === "/lab/interview") return interview(req, res);
          if (req.url === "/lab/run" || req.url === "/lab/hint")
            return handle(req, res, base);
          const name = files.get(req.url?.split("?")[0]);
          if (!name) return next();
          if (
            req.headers.host !== "127.0.0.1:5186" ||
            req.socket.remoteAddress !== "127.0.0.1" ||
            req.method !== "GET"
          ) {
            res.statusCode = 403;
            res.end();
            return;
          }
          if (!existsSync(base + name)) {
            res.statusCode = 503;
            res.end(
              "Build local lab with api/.venv/bin/python web/open/build.py",
            );
            return;
          }
          const ext = name.split(".").pop();
          res.setHeader(
            "Content-Type",
            {
              html: "text/html; charset=utf-8",
              js: "text/javascript",
              wasm: "application/wasm",
              txt: "text/plain",
              json: "application/json",
              svg: "image/svg+xml",
              png: "image/png",
              woff2: "font/woff2",
            }[ext],
          );
          for (const line of readFileSync(base + "_headers", "utf8").split(
            "\n",
          )) {
            const i = line.indexOf(": ");
            if (i > 0)
              res.setHeader(line.slice(0, i).trim(), line.slice(i + 2));
          }
          res.setHeader("Cache-Control", "no-store");
          res.end(readFileSync(base + name));
        });
      },
    },
  ],
  server: {
    host: "127.0.0.1",
    port: 5186,
    strictPort: true,
    cors: false,
    fs: { strict: true, allow: [fileURLToPath(new URL(".", import.meta.url))] },
    proxy: { "/api": "http://127.0.0.1:8126" },
  },
});
