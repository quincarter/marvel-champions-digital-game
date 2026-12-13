/**
 * Which platforms take part in LAN games (#956): the one place the in-app "what works where" page reads, kept in step with
 * the table in `docs/lan-games.md` (change both together). Plain data; the words come from `i18n` (`lanSupport.*`).
 */
import { DOCS_URL } from "../site/site-urls.js";

export type LanSupport = "yes" | "no" | "untested";
export type LanPlatform = "desktop" | "android" | "ios" | "chromium" | "browser";

export interface LanSupportRow {
  readonly platform: LanPlatform;
  /** Can host a LAN room. */
  readonly host: LanSupport;
  /** Finds LAN games by itself and lists them. */
  readonly finds: LanSupport;
  /** Can join a LAN room from its link. */
  readonly joins: LanSupport;
}

export const LAN_SUPPORT_ROWS: readonly LanSupportRow[] = [
  { platform: "desktop", host: "yes", finds: "yes", joins: "yes" },
  { platform: "android", host: "no", finds: "yes", joins: "yes" },
  { platform: "ios", host: "no", finds: "no", joins: "untested" },
  { platform: "chromium", host: "no", finds: "no", joins: "yes" },
  { platform: "browser", host: "no", finds: "no", joins: "no" },
];

/** The full guide on the docs site, in the player's language. */
export function lanGuideUrl(language: string): string {
  return `${DOCS_URL}${language === "es" ? "es/" : ""}online/lan-games/`;
}
