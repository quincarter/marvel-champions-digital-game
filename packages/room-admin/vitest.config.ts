import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    name: "@mc/room-admin",
    globals: true,
    environment: "happy-dom",
    include: ["src/**/*.test.ts"],
  },
});
