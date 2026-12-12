import { defineConfig } from "vite";

/** Where `pnpm dev` finds a running room server's admin port. */
const ADMIN = process.env.MC_ROOM_ADMIN_URL ?? "http://localhost:8788";

export default defineConfig({
  build: {
    target: "es2023",
    // Every file is served by the admin port itself, whose content policy allows no data: addresses.
    assetsInlineLimit: 0,
    modulePreload: { polyfill: false },
  },
  // ES, as the game's workers are.
  worker: { format: "es" },
  // The server takes a form only from its own address, so it must see the one the browser asked.
  server: { proxy: { "/api": { target: ADMIN, changeOrigin: false } } },
});
