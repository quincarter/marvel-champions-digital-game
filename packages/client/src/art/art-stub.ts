/**
 * Which imports an installer without its art stubs (`vite-art-stub.ts`), as a pure function. Only a plain `?url` import
 * of a picture under the repo's `art/` folder: the small copies (`?roster`, `?display`), `focus.json`, the title pictures
 * (drawn before anything can be downloaded) and the client's own `src/art/` are left alone.
 */
import { ART_PLACEHOLDER } from "./art-url.js";

const PICTURE_FILE = /\.(?:png|jpe?g|webp|avif)$/i;

/** The placeholder for module `id`, given the repo's `art/` folder, or null when the file ships as it is. */
export function artPlaceholderOf(id: string, artRoot: string): string | null {
  const q = id.indexOf("?");
  if (q < 0 || id.slice(q + 1) !== "url") return null;
  const file = id.slice(0, q).replaceAll("\\", "/");
  const root = `${artRoot.replaceAll("\\", "/").replace(/\/+$/, "")}/`;
  // A Windows drive letter may come in either case.
  if (!file.toLowerCase().startsWith(root.toLowerCase())) return null;
  const underArt = file.slice(root.length);
  if (!PICTURE_FILE.test(underArt) || underArt.startsWith("title/")) return null;
  return `${ART_PLACEHOLDER}${underArt}`;
}
