import { defineConfig } from "vitest/config";

export default defineConfig({
  // The dev and test hooks are in, as on the dev server (`src/build-info.d.ts`).
  define: { __MC_TEST_HOOKS__: "true" },
  resolve: {
    // Community packs import the SDK by its published npm name (mod-sdk's scripts/build-npm.mjs), as a creator's repo
    // installs it; the store tests build them from source here (src/packs/community-packs-start.test.ts).
    alias: { "@champions-digital-game/mod-sdk": "@mc/mod-sdk" },
  },
  test: {
    globals: true,
    include: ["src/**/*.test.ts"],
    passWithNoTests: true,
    // The store tests build and play real games (2 to 3 s each on a quiet machine); the 5 s default times out on a
    // four-core CI runner and whenever several suites run at once. Same headroom as `@mc/cards`.
    testTimeout: 30_000,
    // A table layout is fetched on demand, so the first hook that picks one may read much of the app with it: 3 to 4 s
    // on a quiet machine, over the 10 s default beside many other files.
    hookTimeout: 30_000,
  },
});
