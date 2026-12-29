/** The image types a normal scan may have, most common first. */
const SCAN_EXTENSIONS = [".png", ".webp", ".jpg", ".jpeg", ".avif"] as const;

/**
 * The normal scans an edited scan stands in for, in the order to try them: a Balanced scan
 * (`bundles/cards/16106a-balanced-nokree.png`, `balanced-scans.ts`) or a V2-style scan
 * (`bundles/cards-v2/01001a.png`, `v2-scans.ts`) gives `bundles/cards/16106a.png` or `bundles/cards/01001a.png`,
 * then the other image types, because a normal scan need not be a PNG. Empty for any other path. Plain and
 * import-free: `vite-card-art.ts` runs it in the build's Node process.
 */
export function normalScansFor(relative: string): readonly string[] {
  const v2 = /^bundles\/cards-v2\/(\w+)\.png$/.exec(relative)?.[1];
  // Three Kang stages' B sides, whose official scan is the A side's stem as a JPG (`v2-scans.ts`).
  if (v2 !== undefined && /^1100[789]$/.test(v2)) return [`bundles/cards/${v2}a.jpg`];
  const stem = v2 === undefined ? /^(.*)-balanced(?:-[a-z]+)?\.[a-z]+$/.exec(relative)?.[1] : `bundles/cards/${v2}`;
  return stem === undefined ? [] : SCAN_EXTENSIONS.map((extension) => `${stem}${extension}`);
}
