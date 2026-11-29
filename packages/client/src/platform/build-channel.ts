/**
 * The web channel this bundle was built for (`MC_CHANNEL`, `__BUILD_CHANNEL__`; CONTRIBUTING.md "Deploy channels"):
 * "release" for the live site, built from a release tag; "beta" for the one beta site, rebuilt from main on every
 * merge; "" for anything else (a Netlify preview, a local or native build, a test run). Its own small module so the
 * link helpers (`app-links.ts`) can read it without the Title's version text and its translations.
 */
export type BuildChannel = "release" | "beta" | "";

/** This bundle's channel, or "" (a test run, a preview, a local or native build). */
export function buildChannel(): BuildChannel {
  const channel = typeof __BUILD_CHANNEL__ === "string" ? __BUILD_CHANNEL__ : "";
  return channel === "release" || channel === "beta" ? channel : "";
}
