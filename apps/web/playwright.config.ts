import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "e2e",
  timeout: 45000,
  use: {
    baseURL: "http://127.0.0.1:18921",
    launchOptions: { executablePath: process.env.PW_BROWSER },
  },
  webServer: {
    command:
      "uv run alembic upgrade head && uv run uvicorn app.main:app --port 18921",
    cwd: "../api",
    url: "http://127.0.0.1:18921/health",
    timeout: 120000,
    env: {
      DATABASE_URL: "sqlite:///e2e-" + Date.now() + ".db",
      ADMIN_PASSWORD: "test-local-only",
      REDIS_URL: "",
      OLLAMA_MODEL: "",
      OTLP_URL: "",
      SECURE_COOKIE: "0",
    },
  },
});
