/**
 * A pack's web links (`PackManifest.links`): where its creator posts it or talks about it (a Discord thread, a shared
 * folder, a blog post), shown on the pack's Mod Store page. Data only, and the one place a pack's text turns into an
 * address the game opens, so only `https` addresses pass.
 */

/** The languages a link may say it is written in. Absent means it suits every player. */
export const PACK_LINK_LANGUAGES = ["en", "es"] as const;

/** One link of a pack. */
export interface PackLink {
  /** What the button says: 1 to `PACK_LINK_LABEL_MAX` characters. */
  readonly label: string;
  /** An `https` address of at most `PACK_LINK_URL_MAX` characters. */
  readonly url: string;
  /** The language the page is in, when it is one language only. */
  readonly lang?: (typeof PACK_LINK_LANGUAGES)[number];
}

export const PACK_LINKS_MAX = 6;
export const PACK_LINK_LABEL_MAX = 60;
export const PACK_LINK_URL_MAX = 500;

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

/** Whether `url` is an `https` address with a host, no sign-in part, and no longer than `PACK_LINK_URL_MAX`. */
export function isPackLinkUrl(url: unknown): url is string {
  if (typeof url !== "string" || url.length === 0 || url.length > PACK_LINK_URL_MAX) return false;
  if (/\s/.test(url)) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" && parsed.hostname !== "" && parsed.username === "" && parsed.password === "";
  } catch {
    return false;
  }
}

/** The problems with one link's own shape. Messages start with the field. */
function linkShapeProblems(entry: unknown): string[] {
  if (!isRecord(entry)) return ["must be an object { label, url }"];
  const problems: string[] = [];
  for (const key of Object.keys(entry))
    if (!["label", "url", "lang"].includes(key)) problems.push(`${key} is not a link field`);
  if (typeof entry.label !== "string" || entry.label.trim() === "") problems.push("label must be non-empty text");
  else if (entry.label.trim().length > PACK_LINK_LABEL_MAX)
    problems.push(`label is ${entry.label.trim().length} characters, over the ${PACK_LINK_LABEL_MAX} limit`);
  if (typeof entry.url !== "string" || entry.url === "") problems.push("url must be an https address");
  else if (entry.url.length > PACK_LINK_URL_MAX)
    problems.push(`url is ${entry.url.length} characters, over the ${PACK_LINK_URL_MAX} limit`);
  else if (!isPackLinkUrl(entry.url)) problems.push("url must be an https address (https://...)");
  if (entry.lang !== undefined && !PACK_LINK_LANGUAGES.some((lang) => lang === entry.lang))
    problems.push(`lang must be one of ${PACK_LINK_LANGUAGES.join(", ")}`);
  return problems;
}

/**
 * Everything wrong with a pack's `links`, as messages (each starts with its entry, `[0] ...`; the caller adds the
 * `pack.json links` path): list shape and size, each entry's shape, an https address, no address twice.
 */
export function packLinkProblems(links: unknown): string[] {
  if (links === undefined) return [];
  if (!Array.isArray(links)) return ["must be a list of { label, url }"];
  const problems: string[] = [];
  if (links.length > PACK_LINKS_MAX) problems.push(`has ${links.length} links, over the ${PACK_LINKS_MAX} limit`);
  const seen = new Set<string>();
  (links.slice(0, PACK_LINKS_MAX) as unknown[]).forEach((entry, index) => {
    for (const message of linkShapeProblems(entry)) problems.push(`[${index}] ${message}`);
    const url = isRecord(entry) ? entry.url : undefined;
    if (typeof url === "string") {
      if (seen.has(url)) problems.push(`[${index}] url is used by two links`);
      seen.add(url);
    }
  });
  return problems;
}

/**
 * A pack's links from untrusted data (a `pack.json` or a `preview.json`): the valid entries, in order, with at most
 * `PACK_LINKS_MAX`; an invalid one is dropped, never thrown on, and anything but a list gives `[]`.
 */
export function parsePackLinks(data: unknown): readonly PackLink[] {
  if (!Array.isArray(data)) return [];
  const out: PackLink[] = [];
  const seen = new Set<string>();
  for (const entry of data as unknown[]) {
    if (out.length >= PACK_LINKS_MAX) break;
    if (linkShapeProblems(entry).length > 0) continue;
    const one = entry as PackLink;
    if (seen.has(one.url)) continue;
    seen.add(one.url);
    out.push({ label: one.label.trim(), url: one.url, ...(one.lang ? { lang: one.lang } : {}) });
  }
  return out;
}
