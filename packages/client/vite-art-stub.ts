/**
 * Leaves the full-size pictures of `art/` out of an installer built without its media (`MC_CARD_ART=none`, #1486): each
 * plain `?url` import of one resolves to a placeholder string (`src/art/art-url.ts`) instead of emitting the file. The
 * app downloads them as media packs. Which imports: `src/art/art-stub.ts`.
 */
import type { Plugin } from "vite";
import { ART_ROOT } from "./src/art/art-copy.js";
import { artPlaceholderOf } from "./src/art/art-stub.js";

export function artStubPlugin(): Plugin {
  return {
    name: "mc-art-stub",
    apply: "build",
    enforce: "pre",
    load(id) {
      const placeholder = artPlaceholderOf(id, ART_ROOT);
      return placeholder === null ? null : `export default ${JSON.stringify(placeholder)};`;
    },
  };
}
