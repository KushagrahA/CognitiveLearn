import { defineConfig } from "vite";
export default defineConfig({
  server: {
    host: "127.0.0.1",
    port: 5186,
    strictPort: true,
    cors: false,
    fs: { allow: [process.cwd()] },
    proxy: { "/api": "http://127.0.0.1:8126" },
  },
});
