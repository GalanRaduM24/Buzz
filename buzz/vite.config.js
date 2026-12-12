import { defineConfig } from "vite";
import { handleAccess } from "./access.mjs";

export default defineConfig({
  plugins: [
    {
      name: "buzz-access",
      configureServer(server) {
        server.middlewares.use(handleAccess);
      },
    },
  ],
  server: {
    fs: {
      deny: [".env", ".env.*", "*.{crt,pem}", "**/.git/**", "**/.access/**"],
    },
  },
});
