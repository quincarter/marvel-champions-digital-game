import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const packages = fileURLToPath(new URL("..", import.meta.url));

// The server's own tests, plus the Worker's room tests (`game-room*.test.ts`, `room-*.test.ts` in packages/sync-worker)
// run a second time here with every store they make backed by SQLite (test/sqlite-setup.ts), so the room logic is
// proven on both hosts. One project, so the root `pnpm test` (projects: packages/*/vitest.config.ts) runs it all.
export default defineConfig({
  test: {
    name: "@mc/room-server",
    globals: true,
    dir: packages,
    include: ["room-server/src/**/*.test.ts", "sync-worker/src/game-room*.test.ts", "sync-worker/src/room-*.test.ts"],
    setupFiles: [fileURLToPath(new URL("test/sqlite-setup.ts", import.meta.url))],
  },
});
