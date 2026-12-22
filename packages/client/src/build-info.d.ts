/**
 * Set by `vite.config.ts`'s `define` at build time: the short git commit the bundle was built from (Netlify's
 * `COMMIT_REF`, else `git rev-parse`), or "" when neither is available. Undeclared under Vitest, which doesn't run the
 * `define` — read it through `view/app-version.ts`'s `buildCommit()`, which guards for that.
 */
declare const __BUILD_COMMIT__: string;

/**
 * Set the same way: the web channel this bundle was built for (`MC_CHANNEL`): "release" (the live site, from a release
 * tag), "beta" (the beta site, from main) or "" (anything else). Read it through `view/app-version.ts`'s
 * `buildChannel()`, which guards for Vitest.
 */
declare const __BUILD_CHANNEL__: string;

/**
 * Set the same way: the language of the card scans this bundle carries (`MC_CARD_LANG`, default "en"). Read it through
 * `art/card-language.ts`'s `cardLanguage()`.
 */
declare const __CARD_LANG__: string;

/**
 * Every language whose card scans this bundle carries, comma-separated (`MC_CARD_LANGS`; the build language alone when
 * unset). Read it through `art/card-language.ts`'s `availableCardLanguages()`.
 */
declare const __CARD_LANGS__: string;

/**
 * True when this build ships its card pictures and music inside the installer (`MC_CARD_ART` is not `none`), so the
 * installed app's media downloader has nothing to offer for them. Read it through `platform/media-bundled.ts`.
 */
declare const __MEDIA_BUNDLED__: boolean;

/**
 * True when this build carries the full-size pictures of `art/` (the same rule as `__MEDIA_BUNDLED__`). A shipped build
 * without them holds `mcart:` placeholders instead (`art/art-url.ts`). Read it through `platform/media-bundled.ts`.
 */
declare const __ART_BUNDLED__: boolean;

/**
 * True when this build carries music tracks in the bundle (the `music/` folder was fetched), so the installed app has no music to download.
 * Read it through `platform/media-bundled.ts`.
 */
declare const __MUSIC_BUNDLED__: boolean;

/**
 * Set the same way: a short hash of the rules source (engine, cards, content, mod SDK, client session code) (`rules-fingerprint.ts`), so live rooms
 * can tell two builds with the same version strings but different rules code apart. Read it through
 * `view/app-version.ts`'s `rulesFingerprint()`, which guards for Vitest.
 */
declare const __RULES_FINGERPRINT__: string;

/**
 * True where the dev and test hooks are built in: the dev server (`vite`), the e2e build (`vite build --mode e2e`) and
 * Vitest; false in every shipped build. It gates every `window.__mc*` hook, the `?screen=` dev jumps and their
 * fixtures, the dev demo scenes and the dev-only address switches, so a build can carry them without being a
 * development build: `import.meta.env.DEV` keeps meaning a development build. A constant, so a shipped build drops
 * the code it gates.
 */
declare const __MC_TEST_HOOKS__: boolean;
