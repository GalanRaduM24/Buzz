import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

// LIVE mode calls /api on the same origin; the dev server forwards it to the
// backend so no API key or backend URL is embedded in the client bundle.

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const target =
    process.env.HITLAB_API_TARGET ||
    env.HITLAB_API_TARGET ||
    "http://127.0.0.1:8000";
  return {
    plugins: [react()],
    server: {
      proxy: {
        "/api": { target, changeOrigin: true },
      },
    },
  };
});
