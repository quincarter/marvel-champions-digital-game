# Custom content packs: design proposal

Status: **unparked by the owner on 2026-11-10 (§10), with a mod store layer added (§11, issue #677).** The owner is
buying a domain and setting up R2 (§11.8) while the code is built against a local catalog.

**What changed in this pass (2026-11-10):** the owner approved Cloudflare R2 for packs and asked for a **mod store**: an
in-game browser of approved community packs, and a **creator template** that authors fork to build a pack and submit it
for approval. Packs are now authored in creators' own repos, not this one; the store lists only packs the owner has
approved; the mod SDK is published to npm and as a tarball on each release; and every platform installs a pack as one
zip download (§11).

**What changed in this pass (2026-10-30):** media left git for release bundles in the content repo (#495), so pack
images follow them there (§3). Netlify is near its bandwidth limit after a Reddit post, so the site's own hosting is
now part of the question: §4.1 recommends moving the site to Cloudflare, and §4.2 moves packs to Cloudflare R2 on every
platform. jsDelivr is dropped.

## 1. What we want

Fan-made heroes and scenarios (and later modular sets, campaigns, alt art) that:

- are reviewed, versioned and scripted like the base game: text and scripts in this repo, images in the content
  repo, the way the base game's media is split since #495;
- are **never part of the app build**: not in `dist/`, so not in the web bundle and not embedded in the Tauri binary
  or the Android APK;
- are a **separate download** in the native apps (a "pack" the player chooses to install), and stream on demand on the
  web;
- carry their own card data and scripts, since MarvelCDB knows nothing about them.

## 2. How art reaches the client today

What the proposal has to fit into, read from the code:

- **Card scans are a build input.** `packages/client/vite-card-art.ts` serves `assets/card-art/` at `/card-art/` in
  dev and copies the pool's share of it (`src/art/bundled-art.ts`, `poolArtPaths`) into `dist/card-art/` at build.
  The web deploy, Tauri (`frontendDist`) and Capacitor (`webDir`) all wrap that one `dist/`. Nothing is fetched at
  runtime.
- **Art must be same-origin** (or CORS-clean): `src/art/art-source.ts` says so, because WebGL refuses a cross-origin
  image as a texture. `artFor(card, face)` turns a card's `ArtRef` / `ImageRef` into `{ key, url }`, and
  `src/art/card-art.ts` (`CardArt`) loads it lazily through Phaser's loader, with an LRU budget and a remembered 404
  that falls back to the generated frame.
- **Full-bleed pictures** (`art/heroes/`, `art/scenarios/`, `art/packs/`, …) are found by `import.meta.glob` in
  `src/art/*-art.ts`, so they are bundled by Vite: every file in those folders ships.
- **Media lives in release bundles (#495).** Card art, music and art are zips on the releases of
  `quincarter/marvel-champions-content`. `assets/manifest.json` names each one's release, size and sha256;
  `pnpm assets:fetch` installs them and `pnpm assets:pack <bundle>` uploads a changed one. Zips are deterministic and
  each upload gets its own release, tagged `<bundle>-<first 12 hex of its sha256>`.
- **Size is already the constraint.** The bundles hold about 406 MB of English card art, 451 MB of Spanish, 234 MB of
  art and 1.19 GB of music. `carriedLanguagesOf` notes that a native installer carries one language because two sets
  would pass GitHub's 2 GiB limit on a release asset.
- **The web deploy is Netlify, on a `netlify.app` address.** `netlify-deploy.yml` uploads a built `dist/`, and
  `netlify.toml` adds the MarvelCDB proxy, the SPA fallback and immutable cache headers.
- **There is already a Cloudflare account.** The `mc-sync` Worker (`packages/sync-worker`) runs save transfer and device
  sync on Cloudflare's free plan.
- **Native HTTP exists.** `src/platform/native-http.ts` (`nativeGet`) does GETs through Tauri's HTTP plugin or
  CapacitorHttp, outside webview CORS. Tauri's capability allows only `https://marvelcdb.com/*` today
  (`src-tauri/capabilities/`).
- **IndexedDB is in use** for saves, decks and campaigns (`src/engine/idb-*.ts`), on every platform.
- **Card data and scripts are code-bundled.** The pool is `POOL_CARDS` (`src/content/pool-cards.ts`), a static list;
  abilities are the `AbilityRegistry` from `@mc/cards`. But an `AbilityDefinition` is **plain data**:
  `packages/cards/src/dsl/validate.ts` (`checkPlain`) already rejects anything that isn't JSON. That is what makes
  downloadable scripts possible at all (§6).

## 3. The content folder

A new top-level folder for what git should hold, outside every glob and every Vite root, so the build cannot pick it
up by accident:

```
content-packs/
  README.md                       how to author a pack
  <pack-id>/                      e.g. fan-moon-knight, fan-scenario-kingpin-rising
    pack.json                     the manifest (§5), hand-written
    cards.ts                      card records, typed against @mc/content's AnyCard
    abilities/*.ts                ability scripts, written with @mc/cards' DSL
    scenario.ts                   optional: Scenario record(s) for a scenario pack
    images/                       gitignored; a bundle on the content repo fills it
      cards/<code>.png
      hero.png, villain.png, …    full-bleed pictures, named like art/README.md's slots
    CREDITS.md                    who made the art and text, and under what terms
    *.test.ts                     the pack's own tests (a smoke game at least)
```

Since 2026-11-15 the community packs live in the Mod Store registry repo (`packs/<id>/`, pictures included) and are
published from there; this repo fetches them as test fixtures only (`pnpm packs:fetch`, at the registry commit
`content-packs/community.json` pins; CONTRIBUTING.md, "Community packs").

Nothing in `packages/` imports from `content-packs/`. A guard test (like `campaign-art.test.ts`'s) fails if one
does, and `bundled-art.ts` never sees these cards because they are not in `POOL_CARDS`.

**Card codes** are namespaced so they can never collide with MarvelCDB's: `x.<pack-id>.<nn>[a|b]`
(`x.fan-moon-knight.01a`). The `x.` prefix is how every layer can tell a custom card from an official one.

## 4. Hosting

Two questions share one answer. The site needs a host that doesn't charge for traffic, and packs need a host that any
client can read. Prices below are from each provider's own pricing page on 2026-10-30 unless noted. The monthly figures
assume **1 TB a month of traffic**, ten times this month's, from North America and Europe, with 10 GB stored.

### 4.1 Where the site lives

**Recommendation: move the site from Netlify to Cloudflare Workers static assets.** Cloudflare's docs say "Requests to
static assets are free and unlimited", and that storing them costs nothing. That is the closest thing to unlimited
egress on offer, and the project already has the account.

| Host                                 | Cost at 1 TB   | What limits it                                                                                     |
| ------------------------------------ | -------------- | -------------------------------------------------------------------------------------------------- |
| **Cloudflare Workers static assets** | **$0**         | 20,000 files and 25 MiB per file on the free plan; 100,000 files on a paid plan                    |
| Cloudflare Pages                     | $0             | The same file limits. Its limits page states no bandwidth cap, but doesn't promise none in writing |
| AWS CloudFront flat-rate Pro         | $15            | 50 TB and 10M requests, "no overage charges". 1 TB of ~100 KB scans is about 10M requests          |
| AWS CloudFront flat-rate Free        | over its limit | 100 GB and 1M requests: no better than today                                                       |
| Vercel Pro                           | $20            | 1 TB and 10M requests included, then from $0.15/GB. Hobby is non-commercial, capped at 100 GB      |
| Netlify Pro (credit plan)            | ~$130          | 20 credits per GB, 3,000 credits included, about $0.13/GB beyond                                   |
| Azure Static Web Apps                | not usable     | 100 GB included. The free plan stops serving past it; Standard's overage rate didn't render        |
| GitHub Pages                         | not usable     | 1 GB site, soft 100 GB a month                                                                     |

**We fit the limits.** The last `en,es` build has about 9,500 card-art and asset files, under half of the 20,000. The
largest file on disk is an 8.4 MB picture, far under 25 MiB. A third card language adds thousands of files, and that is
when a paid plan's 100,000 would be needed.

**"Unlimited" has one caveat.** Cloudflare's Developer Platform terms say it "can be used to host content", which the
ordinary CDN does not allow for "a disproportionate percentage of pictures, audio files, or other large files". The
same terms let Cloudflare "temporarily limit" requests or storage that "put an undue burden" on its network, and give
no number. A viral month of a card game is unlikely to get there, but it is a policy, not a guarantee.

**Why Workers rather than Pages.** Both would work. Workers has the written statement above, and a Worker in the same
project can answer the one route that needs code. Pages' PR previews are closer to today's flow, so it is the fallback
if Workers' previews fall short.

**What moving involves:**

- **The MarvelCDB proxy needs code.** `_redirects` on Cloudflare can't proxy an external domain ("You cannot proxy
  external domains"), so `/api/marvelcdb-import/*` becomes a few lines of Worker, with `run_worker_first` on that path
  only. Those requests count toward the free plan's 100,000 a day, which `mc-sync` also spends. Everything else stays
  free, and past the limit only the proxy fails.
- **Saves don't follow the site.** IndexedDB and `localStorage` belong to an origin, so **every web player's saves stay
  behind on `netlify.app`** when the address changes. This is the real cost of the move. The old address has to become
  a small page, not a plain redirect, that lifts saves across using what exists (`exportSaveData` /
  `importSaveData` and the `mc-sync` transfer), and only then forwards the player. It should stay up for months, since
  it costs almost no bandwidth.
- **Buy a domain first, so this is the last move.** On a domain we own, a future host change never strands saves again,
  and R2 needs one anyway (§4.2). Moving to a `workers.dev` address would mean doing the save migration twice. Marvel's
  name in a fan project's own domain is a trademark risk the `netlify.app` subdomain doesn't carry, so the name should
  leave it out. Candidate names and where the choice stands are in §10.
- **Smaller pieces:** port the cache headers and SPA fallback, rewrite `netlify-deploy.yml`, including PR preview URLs
  and the deploy secrets, and update the site address in four client files, the Tauri capability and the README.
  Installed apps still link to the old address, which is one more reason to keep it answering.

**Where it stands (2026-11-14).** The landing page is the assets-only Worker `mc-landing` at
`champions-digital-game.com`. The game is the Worker `mc-game` (`packages/client/wrangler.game.jsonc`), deployed from
`main` by CI, for `marvel.champions-digital-game.com`: its static assets carry every card scan in both languages
(about 10,300 files and 1.6 GB, with an 8.4 MB largest file), and its only code is the MarvelCDB proxy above
(`src/edge/game-routes.ts`, `run_worker_first` on that path). `packages/client/cloudflare/game/` holds the cache
headers and the redirects that send `/releases/*` to the landing site. Netlify keeps the PR previews and, once
`SITE_MOVED` is set, serves the moved page at the old address.

### 4.2 Where packs live

**Recommendation: Cloudflare R2 for every platform, behind a subdomain of the new domain (`packs.<domain>`).** With the
site on Cloudflare too, there is one vendor and one bill, and R2's egress is free at any volume.

| Host                          | Cost at 1 TB | Stored price                | Notes                                                                                                                                 |
| ----------------------------- | ------------ | --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| **Cloudflare R2**             | **$0**       | 10 GB free, then $0.015/GB  | 10M reads a month free, then $0.36 per million. `r2.dev` is rate-limited and "development" only, so it needs a domain                 |
| Backblaze B2 + Bunny CDN      | ~$10         | 10 GB free, then ~$0.007/GB | The best non-Cloudflare pick. B2 to Bunny is free; Bunny is $0.01/GB here, $0.03 to $0.06 elsewhere, or $0.005 on its smaller network |
| DigitalOcean Spaces           | $5           | 250 GiB included            | 1 TiB of transfer included, then $0.01/GiB                                                                                            |
| Tigris                        | ~$5          | 5 GB free, then $0.02/GB    | "Zero egress fees", but reads cost $0.50 per million. A newer company                                                                 |
| AWS S3 + CloudFront flat-rate | $15          | 50 GB included              | The cheapest way to stay on AWS, and shares the 10M request ceiling above                                                             |
| Azure Blob direct             | ~$78         | ~$0.018/GB                  | First 100 GB free, then $0.087/GB                                                                                                     |
| AWS S3 direct                 | ~$81         | ~$0.023/GB                  | First 100 GB free, then about $0.09/GB. The tier table didn't load, so $0.09 is AWS's own worked example                              |
| Azure Blob + Front Door       | ~$118        | ~$0.018/GB                  | $35 a month base, plus $0.083/GB                                                                                                      |
| Wasabi                        | not usable   | 1 TB minimum, $7.99         | Free egress only while it doesn't exceed storage, 90-day minimum: built for backups, not for serving a website                        |

S3 and Azure aren't bad services. They are priced for egress as a profit line, which is the exact thing to avoid here,
and neither offers unmetered traffic at any list price. CloudFront's flat rate is the only real competitor from either,
and it trades a bandwidth ceiling for a request ceiling. Nothing on the page says what happens past 10M requests.

**Fit for packs:** the 30 packs on the community list come to about 150–200 MB, so they sit inside R2's free 10 GB. Even
the whole media set (about 2.3 GB) would.

**Why not the others from the first pass:**

- **GitHub Releases** remains the source of record, not the delivery host. A `curl` of a content repo asset shows the
  redirect target sends no CORS headers, so the web can't read it. It stays as the native fallback (§5.2).
- **jsDelivr** serves files in a repo or npm package, not release assets, so it can't read the content repo's zips at
  all. Its caps of 150 MB per package and 20 MB per file would also be spent by this first batch of packs.

**Cross-origin art.** R2 on `packs.<domain>` isn't the site's origin, and WebGL refuses a cross-origin texture without
CORS. So the bucket's CORS rule allows the site's origin, and the client fetches each picture and hands Phaser a
`blob:` URL (§7.3), rather than the loader reading the URL itself. Nothing in the client sets `crossOrigin` today.
Zips need a Cache Rule, since R2 custom domains only cache certain file types by default.

**If we'd rather not buy a domain yet:** a Worker on the site's own address can read the bucket through a binding, which
is same-origin and needs no CORS at all. But every picture is then a Worker request against the 100,000 a day, so it
needs a paid Workers plan to survive another Reddit day.

### 4.3 How a pack is published

`scripts/build-content-packs.mjs` (run in CI on `content-packs/**` changes):

1. Fetches the pack's image bundle, type-checks and runs the pack's tests.
2. Compiles `cards.ts`, `scenario.ts` and `abilities/*.ts` to JSON by importing them and serialising what they export.
   The DSL's builders already produce plain data; `validate.ts` runs on every definition.
3. Re-encodes images to WebP at the size the game draws (the same `fetch_card_art.py compress` settings the base scans
   use) and hashes each file.
4. Writes the manifest's `files` list, then the pack in two shapes: a **zip**, which native downloads, built with the
   same deterministic `writeZip` as the bundles, and an **unpacked tree**, which the web reads file by file.
5. Uploads both to R2 under `<pack-id>/<version>/`, attaches the zip to a `pack-<pack-id>-v<version>` release on the
   content repo, and updates the catalog.

## 5. Manifest format

### 5.1 `pack.json` (one per pack, in the zip and the tree)

```jsonc
{
  "schema": 1,
  "id": "fan-moon-knight",
  "version": "1.2.0",
  "kind": "hero", // hero | scenario | modular | campaign | art | house-rule | player-cards (loose player cards: no identity, villain or encounter set)
  "name": "Moon Knight",
  "authors": ["…"],
  "description": "A fan-made hero pack.",
  "requires": {
    "app": ">=0.40.0", // the oldest client whose engine has every primitive the scripts use
    "dslFeatures": ["form-change-cost", "find-with-choice"], // checked against the client's own list
    "packs": [], // other packs this one needs (a scenario that uses a fan modular set)
  },
  "contents": {
    "cards": "data/cards.json",
    "abilities": "data/abilities.json",
    "scenarios": "data/scenarios.json", // Scenario records (scenario packs): villain, main scheme, set choices
    "encounterSets": "data/encounter-sets.json", // EncounterSet records: id "<pack-id>-<name>", a display name, a nemesis link
    "decks": "data/decks.json", // the precon, in the app's own deck format
    "campaigns": "data/campaigns.json", // PackCampaign records: the engine's CampaignDefinition plus a display record and an optional story (§11.10)

    "printings": "data/printings.json", // PackIdentityPrinting records: alternate printings of identities the pack does not own (§11.14)
  },
  "pictures": { "hero": { "x.fan-moon-knight.01a": "pictures/hero.webp" } },
  // optional: a scenario pack's own Game Over scenes, keyed by the villain's card code (shown ahead of the generic
  // victory / defeat picture), with an optional credit line per picture (series, issue, creators), shown on that screen:
  // "pictures": { "villain-wins": { "x.fan-namor.01": "art/villain-wins.webp" }, "villain-loses": { ... } },
  // "pictureCredits": { "villain-wins": { "x.fan-namor.01": "Sub-Mariner #1 (Marvel, 1968), art by John Buscema" } },
  // optional, added 2026-11-10 so community packs in several languages convert:
  "languages": { "base": "en", "available": ["en", "es"], "text": "en" }, // card pictures are cards/<lang>/<code>.webp; a missing language falls back to base
  // `text` is the language of the card records. Packs ship one language of card text today; per-language text (names,
  // rules text, traits) follows the game's translation layer (PR #664) once it covers card text, as a later additive field.
  "altArt": { "en": { "01088": "alt-art/en/01088.webp" } }, // alternate art for base-game cards (or the pack's own); any kind, an art pack is only this
  "permission": {
    "by": "Neptune",
    "evidence": "DM, 2026-11-05",
    "date": "2026-11-05",
    "scope": "inclusion and translation",
  },
  "templateCredit": "Hitch",
  "translators": { "es": "Francisco Merchán" },
  // optional, added 2026-11-13: the store cover, a portrait .webp file of the pack (600x984 box art, the same in every
  // language). `mc-pack build` makes it the version's thumb.webp (§11.5); a cover is at most 1 MB, width/height 0.5-0.8.
  "cover": "cover.webp",
  // optional, added 2026-11-15 (Mod Store playtest feedback, #734): how the pack is listed and unlocked.
  // optional, added 2026-12-06: a box set. Packs the Mod Store installs with this one (a campaign box's heroes) that it
  // does not need in order to load; what it does need stays in requires.packs (never both). A non-empty list makes the
  // pack a "Box set" in the store, whose one Install fetches every missing pack it needs or includes, needed ones first.
  // Any pack's Install also fetches the packs its requires.packs lists. The catalog copies it to versions[v].includes.
  "includes": { "packs": ["fan-thing", "fan-human-torch"] },
  // Where the pack is posted or talked about: up to 6 { label (1-60 characters), url (https only), lang ("en" or "es", optional) },
  // shown as buttons on the pack's Mod Store page (each shows the site it goes to beside its label; the desktop app opens only discord.com/channels and /invite, discord.gg, drive.google.com, 1drv.ms, onedrive.live.com and gideonsgaming.com, and for any other site shows the address to copy; the web build opens any https site).
  "links": [{ "label": "Discord thread", "url": "https://discord.com/channels/1/2/3", "lang": "en" }],
  "tags": ["Symbiote", "Aggression"], // the creator's own store search tags: at most 8, each 1-24 characters, unique ignoring case
  "wave": "cycle5", // the release wave (a Cycle.id) whose shelf the pack's heroes and scenarios sit beside when custom content is mixed in
  "unlock": "wins", // "open" (default) | "points" | "wins": how heroes and scenarios unlock when "Custom content starts unlocked" is off
  // optional, added 2026-12-02 (#1135): the mod's own user settings, shown under Extras with the pack (see below).
  "settings": [
    { "id": "hard-mode", "kind": "toggle", "default": false, "label": { "en": "Hard mode", "es": "Modo difícil" } },
  ],
  "files": [
    { "path": "cards/x.fan-moon-knight.01a.webp", "bytes": 182044, "sha256": "…" },
    // every file, so a download can be verified and resumed file by file
  ],
  "totalBytes": 6120345,
  "license": "Fan-made, non-commercial; see CREDITS.md",
}
```

**Listing and unlock fields (`tags`, `wave`, `unlock`; all optional).** The `PackManifest` fields, with readers
`parsePackTags`, `parsePackWave` and `parsePackUnlock` in `@mc/content` that drop or default anything malformed:

- `tags`: the creator's search tags in the Mod Store (`"Symbiote"`, `"Aggression"`, `"Spider-Verse"`). At most
  `PACK_TAGS_MAX` = 8, each 1 to `PACK_TAG_MAX_LENGTH` = 24 characters after trimming, no duplicates ignoring case. The
  catalog entry's `tags` (§5.2) are the pack's `kind` followed by these, deduped against the kind, so the store's tag
  chips and search find a pack by either.
- `wave`: the release wave, one of `PACK_WAVE_IDS` (`core`, `wave1`, `cycle1`, `cycle3` to `cycle11`: the `Cycle.id`s
  of the client's unlock path). When the player mixes custom content in with the official content, the pack's heroes
  and scenarios sit on that wave's shelf. Absent: the pack stays in the custom shelf.
- `unlock`: `open`, `points` or `wins` (`PACK_UNLOCK_MODES`; absent is `open`). It applies only when the player has
  turned "Custom content starts unlocked" off (it is on by default, and then everything is open). `open` is always
  playable; `points` needs champion points spent by hand like an official hero; `wins` opens free once the player has
  won 5 different scenarios (or by points before that). It covers the pack's heroes and scenarios; a pack's campaigns
  stay open.

`mc-pack validate` refuses more than 8 tags, a tag over 24 characters or empty, a duplicate tag, a `wave` that is not in
`PACK_WAVE_IDS` and an `unlock` that is not one of the three modes. `mc-pack build` copies the three fields into the
built `pack.json`. The registry repo's `scripts/update-index.mjs` writes the catalog's `tags` the same way.

**Mod settings (`settings`; optional, #1135).** A list of the mod's own user settings, shown under Extras with the pack.
Data only: a setting names a value the player can change and never carries code; any field other than the ones below is
refused. Added without a `PACK_SCHEMA_VERSION` bump, like `achievements` and `tags`. Type `PackSetting` in `@mc/content`;
read it with `parsePackSettings(manifest.settings)` (drops malformed entries) and show text with `resolvePackText`.

- A toggle: `{ "id": "hard-mode", "kind": "toggle", "default": false, "label": "Hard mode", "detail": "Optional help." }`.
- A checklist (#1443): a list of independent switches, `{ "id": "heroes", "kind": "checklist", "label": "Heroes", "options": [{ "value": "spider-man", "label": "Spider-Man" }, ...] }`, with 2 to 24 options (`PackChecklistSetting`). It has no `default`:
  each option may carry `"default": false` (absent means on). The player's value is a record of option value to
  on or off, and an option missing from it (one a pack update added) reads as its own default. See "Checklist" below.
- A choice: `{ "id": "art", "kind": "choice", "default": "classic", "label": "Art", "options": [{ "value": "classic", "label": "Classic" }, { "value": "dark", "label": "Dark" }] }`.
- `id` and option `value`s: lowercase letters, digits and single dashes, at most 48 characters; ids are unique in the
  list, option values unique in a choice. At most `PACK_SETTINGS_MAX` = 12 settings; a choice has 2 to 8 options.
- `label` (at most 48 characters, option labels too) and `detail` (optional, at most 200) are a `PackText`: plain text,
  or `{ "en": "...", "es": "..." }` with `es` optional (the game falls back to `en`). Lengths count after trimming.
- A toggle's `default` is a boolean; a choice's `default` is one of its option values.
- A toggle may carry an `effect` (#1443), a declarative action the game takes itself while the toggle is on, with no
  pack code (type `PackSettingEffect`, so more kinds can follow). `effect` on a choice is refused. There are two kinds,
  `hideModularSets` (below) and `deckBuilderAvailability` (see "Deck builder availability" after this list).
  `hideModularSets` leaves modular sets out of the optional modular choices in scenario setup: the picker, the Random
  draw and the set-aside steppers. `sets` (optional) lists which; without it every modular set the pack brings is hidden.
  A modular set the pack brings is one of its own encounter sets that is no hero's nemesis set, is not `scenarioBound`
  and is not named by a pack scenario's `standardEncounterSetIds` or `expertEncounterSetIds` (a scenario's own set
  counts, since the pack's own scenario always keeps its sets);
  `mc-pack validate` refuses `sets` entries that are not one, and a list that is empty or repeats an id. A scenario of
  the pack (or one that plays one of its sets as its own) keeps all of the pack's sets, and a scenario's own recommended
  sets are never hidden. Games already set up, resumed games, replays, rematches (the same game again, keeping its
  sets) and recorded campaign picks are untouched: the choice is recorded in the game's config at setup. Online, the host runs setup, so the host's setting governs.

  ```json
  {
    "id": "no-modulars",
    "kind": "toggle",
    "default": false,
    "label": "Hide my modular sets",
    "detail": "Leaves this pack's modular sets out of setup.",
    "effect": { "kind": "hideModularSets", "sets": ["my-pack-street-gang"] }
  }
  ```

**Deck builder availability (`deckBuilderAvailability`, #1443).** A toggle effect that lifts limits on the pack's own
player cards while the toggle is on: `{ "kind": "deckBuilderAvailability", "cards": [...], "lift": [...] }`.

- `lift` (required) lists the limits to lift, each once: `"teamUp"` (the Team-Up keyword's deckbuilding check, RRG 1.8
  "Team-Up", p. 43, so a deck for any identity may hold the card; playing it still needs both named characters friendly
  and in play, as printed), `"identityTrait"` (`playRestrictions.requiresIdentityTrait`, "Play only if your identity
  has the X trait", checked when the card is played) and `"limitedTo"` (the card's own `limitedTo`, below).
- `cards` (optional) lists the pack's own player cards it covers (not an identity set's cards); without it every player
  card the pack brings. A card is lifted only from the listed limits it has, so name only the cards meant: the Fantastic
  Four toggle names its Team-Up events and its two FANTASTIC FOUR allies, and leaves Force Majeure (which needs PSIONIC)
  out.
- `mc-pack validate` refuses a `cards` entry that is not one of the pack's non-identity player cards, or that has none
  of the limits in `lift`; a `lift` value that no covered card has; and an empty or repeated list.
- An older app that does not know the effect drops it with the setting (`parsePackSettings` refuses an unknown effect
  kind), so the cards behave as printed there: Team-Up names and identity traits apply.

```json
{
  "id": "ff-for-every-hero",
  "kind": "toggle",
  "default": false,
  "label": { "en": "FF cards for every hero", "es": "Cartas de los 4F para todos" },
  "effect": {
    "kind": "deckBuilderAvailability",
    "cards": [
      "x.ff-player-cards-dh.01",
      "x.ff-player-cards-dh.05",
      "x.ff-player-cards-dh.07",
      "x.ff-player-cards-dh.08",
      "x.ff-player-cards-dh.09",
      "x.ff-player-cards-dh.10",
      "x.ff-player-cards-dh.11",
      "x.ff-player-cards-dh.12"
    ],
    "lift": ["teamUp", "identityTrait"]
  }
}
```

**A pack's own limit on a card (`limitedTo` on a card record, #1443).** A player card may say which decks it belongs in,
beyond the printed rules: `"limitedTo": { "campaign": "<campaign id>" }` (only a deck built for that campaign) and/or
`"limitedTo": { "identities": ["<identity a code>", ...] }` (only a deck for one of those identities). Every field named
must hold. Not on an identity set's cards (refused). `identities` entries are identity `a` codes; `mc-pack validate`
refuses any other. When the pack brings campaigns, `campaign` must be one of them; a pack with none may name another
pack's campaign (the Fantastic Four campaign cards ship apart from the campaign box), which the validator cannot
check. It is card data released apps do not know, so a pack that uses it
declares `card:limitedTo` in `requires.dslFeatures` (§6). Odysseus' aspect cards for his Namor, and the Fantastic Four
campaign's cards:

```json
{ "id": "x.ody-aspect-cards.01", "...": "...", "limitedTo": { "identities": ["x.namor-ody.01a"] } }
{ "id": "x.ff-campaign-cards-dh.30", "...": "...", "limitedTo": { "campaign": "<the FF campaign's id>" } }
```

The deck builder offers such a card only where its limit holds (or where a switched-on `deckBuilderAvailability`
toggle lifts `limitedTo` for it). A saved deck that already holds it elsewhere is not refused: it gets a warning and
stays playable, and nothing is taken out of it (the owner's call, #1443).

How the game uses both (engine, `@mc/engine` `deck.ts`): the client works out the lifts from every loaded pack and the
player's values (`packDeckLifts` in `@mc/mod-sdk`): `on` from toggles that are on, `off` from toggles that are off. The
deck builder passes them to `validateDeck` (`DeckContext.lifts`) and to its per-card questions (`cardOfferedToDeck`,
`cardLegalForIdentity`, `copiesUpToLimit`, `aspectOutsideDeck`, as `DeckCardOffer`). A deck that breaks a limit a
switched-off toggle would lift is warned (`pack_setting_off`) and a deck holding a `limitedTo` card outside its limit
with no toggle to lift it is warned too (`pack_card_limited`); warnings sit in `DeckValidation.warnings` and never make
a deck illegal. A game records each seat's lifts at setup, cut to its deck (`deckLiftsForDeck`, as
`CorePlayer.deckLifts` / `PlayerSetup.deckLifts`), and the play check for `identityTrait` reads that record
(`PlayerState.deckLifts`), never the live setting, so a resume and a replay play the same and an older save (with
none) plays as before. Online, each seat's lifts travel with its own deck, so a guest's settings count for the guest.
Inside a campaign the campaign's own choices and grants judge cards with the campaign's id, so a card limited to that
campaign is offered and kept there; a campaign seat records no setting lifts yet.

**Checklist and `houseRuleScope`.** A checklist's one effect so far, `{ "kind": "houseRuleScope" }`, lets a house-rule
pack (§11.11) apply only to the parts the switched-on options name. An option's `scope` names them; today only
three parts are read, combinable in one option: `"identities"`, a list of hero identity codes (the `a` code of the card,
`01001a`), `"cards"` and `"changes"` (below). An option that is off removes its identities' trait additions and the identity
printings derived from them (§11.11); an identity no option names stays on, as does any addition on a card that is no
identity. At most one `houseRuleScope` per pack, on a checklist only (a toggle's effects are `hideModularSets` and
`deckBuilderAvailability`).
`mc-pack validate` refuses an identity named by two options, and one that none of the pack's `houseRule.traitAdditions`
covers (a `b` alter-ego addition counts under its `a`), and a pack that names identities needs a `houseRule` with
`traitAdditions`.

```json
{
  "id": "heroes",
  "kind": "checklist",
  "label": { "en": "Heroes that regain a trait", "es": "Héroes que recuperan un rasgo" },
  "options": [
    { "value": "spider-man", "label": "Spider-Man", "scope": { "identities": ["01001a"] } },
    { "value": "hulk", "label": "Hulk", "scope": { "identities": ["01019a"] } },
    { "value": "quicksilver", "label": "Quicksilver", "default": false, "scope": { "identities": ["14001a"] } }
  ],
  "effect": { "kind": "houseRuleScope" }
}
```

The scope is applied once, when a game or a campaign is set up (`scopedHouseRulePack`, `packs/pack-runtime.ts`), from the
player's values as they are then: the pack the game or run embeds is the cut copy, so the engine, a save, a resume and a
replay see only the switched-on heroes, and an older save (a full copy) keeps everything. A hero switched off gets no
derived printing in the deck builder, and a saved deck that stored one plays its printed identity. Online, the host runs
setup, so the host's values govern every seat. Extras draws a checklist as an "All on" / "All off" strip over one switch
per option.

**`cards`: a pack's own optional cards.** A pack whose `houseRule` is `{}` and that brings optional cards for an
official hero (`optionalForIdentity`) can let the player switch each one: an option's `scope.cards` lists card ids, and
each must be one of the pack's own cards and be named by one option only (the pack needs a `houseRule`, `{}` will do; no
`traitAdditions` or `enablesMode` needed).
A switched-off option's cards are not offered in the deck builder (by the player's own values; a card the deck already
holds stays listed so it can be removed) and are taken out of every seat's deck when a game is dealt (by the host's
values, a precon seat of a pack deck included), so the game is deterministic; a campaign launch does the same. A saved
deck that still holds one gets a line in its deck check saying it is switched off and left out when the game starts. The
check judges the deck as it will be dealt: when leaving those cards out makes it illegal (under 40 cards, or any other
check; optional cards count toward deck size), the line is blocking and gives the engine's own problems, so the refusal
is explained before Start. A room judges each seat's deck the same way, by the host's values, and the campaign Briefing
says on the seat's row that the switched-off cards were left out. A pack precon is judged like any other deck. Otherwise
the line is only a note.

```json
{
  "id": "cards",
  "kind": "checklist",
  "label": { "en": "Hulk's cards", "es": "Cartas de Hulk" },
  "options": [
    { "value": "angry", "label": "Don't Make Me Angry!", "scope": { "cards": ["x.hulk-angry-bf.01"] } },
    { "value": "second", "label": "Second card", "scope": { "cards": ["x.hulk-angry-bf.02"] } },
    { "value": "third", "label": "Third card", "scope": { "cards": ["x.hulk-angry-bf.03"] } }
  ],
  "effect": { "kind": "houseRuleScope" }
}
```

**`changes`: a mode's optional changes.** On a pack whose `houseRule` has `enablesMode`, an option's `scope.changes`
names that mode's optional changes by id (`PACK_HOUSE_RULE_CHANGES` in `@mc/content`; for `balanced`, the five run-start
toggles `spacePirates`, `expertGallery`, `trimStandard`, `milanoExhausted` and `kreeSupremacy`). The mode's always-on
changes are not options. The checklist does not force a change: an option that is on is the default of that change's
choice on the run-start screen, which still lets the player change it, and the run locks what it was started with. Declare
`"default": false` to keep a change off until the player ticks it in Mod settings. `mc-pack validate` refuses
`changes` on a pack with no `enablesMode` and an id the mode does not offer.

```json
{
  "id": "balanced-changes",
  "kind": "checklist",
  "label": { "en": "Optional changes", "es": "Cambios opcionales" },
  "options": [
    { "value": "pirates", "label": "Space Pirates", "default": false, "scope": { "changes": ["spacePirates"] } },
    { "value": "kree", "label": "Kree Supremacy", "default": false, "scope": { "changes": ["kreeSupremacy"] } }
  ],
  "effect": { "kind": "houseRuleScope" }
}
```

`mc-pack validate` checks all of this (`packSettingProblems`) and `mc-pack build` copies `settings` into the built
`pack.json`.

Where the player changes them, and how the game reads them: Extras has a "Mod settings" tab listing each loaded pack
that declares settings, with a switch per toggle and a strip of cells per choice, in the app's language
(`resolvePackText`). The values are kept on the device (`localStorage`, `mc-pack-settings`;
`packs/pack-settings-store.ts`) by pack id and setting id. A saved value that no longer fits the declaration (wrong
type, a choice option the pack dropped, a setting the pack removed) is ignored and the declared default holds. The
client reads a pack's values with `packSettingValues(packId)` (`packs/pack-settings-store.ts`, main thread only), which
gives every declared setting's value. Packs stay data only: there is no script hook, so a value changes behaviour only
where the client reads it (e.g. at game setup); this is the one reader to use.

**Picture naming (multi-stage cards).** A card's picture is `cards/<lang>/<code>.webp`. A card with several printed
pictures letters them in order from its own code, derived from the card record's stage data, with no extra manifest
field:

- A **villain**'s stages are its pictures in order (every side's stages, side by side). A code without a face letter
  is its own first picture: stage I is `<code>`, then `<code>b`, `<code>c`... (`x.p.01`, `01b`, `01c`).
- A **main scheme**'s stage n side A and side B are two pictures each, in order: A then B. A code ending in a letter
  starts the run: 1A `<code>` (`02a`), 1B `02b`, 2A `02c`, 2B `02d`, 3A `02e`, 3B `02f`.
- A double-sided card's flip side (`03a`/`03b`) and a hero identity's alter-ego face (`01a`/`01b`) are the `b` sibling. A hero
  identity's further hero forms (`additionalHeroForms`) follow it in order: `01c`, `01d`. One without its own picture
  shows the hero face's, so give an alternate printing of such an identity a code past them.
- Anything else has one picture. The client tries the stage's own picture, then the card's own code, then draws the
  generated face. `validatePack` requires that a pack which ships any picture of a villain or main scheme with more
  than one picture ships all of them; a pack with none is fine.

**Which face carries `encounterSetIds`.** A double-sided encounter card whose faces are two records (`otherFaceId`,
for example an environment `50a` that flips to an attachment `50b`) is one card in the deck per copy: its front face.
Put the set in the front's `encounterSetIds` and `quantityInSet`. A back face that lists the set too is not dealt as a
card of its own: `encounterCardsOf` leaves out a record whose `otherFaceId` names a record of the same set and whose
id sorts after it (the `a`/`b` code suffix), so keep the front's code first. List only the front's sets on the back, or
none. Set `otherFaceId` on both records: a back with no `otherFaceId` is dealt as a card of its own. (A villain or
main scheme's other face is never dealt either way.) `mc-pack validate` refuses two faces whose `otherFaceId`s don't
name each other, and two faces that list the same set unless their codes are `<code>a` (front) and `<code>b` (back).

### 5.2 `index.json` (the catalog)

Served from `https://packs.<domain>/index.json` with a short cache. Only this file's address is built into the client;
every other URL comes from it, so a host change is a catalog change.

```jsonc
{
  "schema": 1,
  "generated": "2026-11-01T00:00:00Z",
  "packs": [
    {
      "id": "fan-moon-knight",
      "kind": "hero",
      "name": "Moon Knight",
      "latest": "1.2.0",
      "versions": {
        "1.2.0": {
          "manifest": "https://packs.<domain>/fan-moon-knight/1.2.0/pack.json",
          "base": "https://packs.<domain>/fan-moon-knight/1.2.0/",
          "zip": "https://packs.<domain>/fan-moon-knight/1.2.0/fan-moon-knight-1.2.0.zip",
          "zipFallback": "https://github.com/quincarter/marvel-champions-content/releases/download/pack-fan-moon-knight-v1.2.0/fan-moon-knight-1.2.0.zip", // native only
          "zipBytes": 6240012,
          "zipSha256": "…",
          "requires": { "app": ">=0.40.0" }, // with "packs": [...] when pack.json lists requires.packs
          // "includes": { "packs": [...] }, // a box set's pack.json includes, copied so the store can install them
        },
      },
      "cover": "https://packs.<domain>/fan-moon-knight/1.2.0/pictures/cover.webp",
    },
  ],
}
```

Versions are immutable once published; a fix is a new version. Paths under a version are content-addressed by that
version, so `max-age=31536000, immutable` is safe.

## 6. Scripting custom cards

**Packs ship data, never code.** A downloaded pack carries JSON: card records, `AbilityDefinition`s, scenario records
and deck lists. The client never `import()`s or `eval`s anything from a pack. This is what keeps it safe, keeps the
engine deterministic and replayable, and keeps the Android (and any future iOS/store) build inside store rules
against downloading executable code.

That works because the engine already takes abilities as data (`EngineDeps.abilities`, an `AbilityRegistry` of plain
objects). An author writes a pack's scripts in TypeScript with the same DSL builders `@mc/cards` uses, so they get
types, `validate.ts` and the same tests; the pack build serialises the result.

What this means in practice:

- **A card that needs only existing primitives** is pure pack work: no app release.
- **A card that needs a new primitive** (a new effect kind, cost or trigger the engine doesn't have) needs that
  primitive built in `@mc/engine` first, by the usual specialists, and shipped in an app release. The pack then
  declares `requires.app` and the `dslFeatures` it uses, and an older client shows the pack as "needs an update"
  instead of loading it.
- The client keeps a list of the DSL features it supports (generated from the engine's effect/cost/trigger kinds),
  and refuses a pack whose scripts use a kind it doesn't know, by walking the JSON before the game starts.
- `mc-pack build` and `mc-pack validate` (and so the registry) require `requires.dslFeatures` to list exactly the
  features the scripts use. An app loading an installed pack requires only that every listed feature, and every
  feature its own walk finds, is one it supports (#1581): a published zip never changes, so an SDK that later reads
  the same scripts a little differently (a new query field, a reclassified key) must not stop a pack loading.
- **Card data** a released app would read past without a word is recorded in `requires.dslFeatures` too
  (`CARD_DATA_FEATURES` in `@mc/mod-sdk`): `card:completionToCardText` (a main scheme stage, #1192), `card:limitedTo`
  (a pack's own limit on a player card's decks, #1443),
  `identity:copyLimits`, `identity:alliesShareTrait`, `identity:offAspectAllowance.maxCardsPerAspect` (deckbuilding,
  #1164), `identity:alternatePrintings`, `identity:alternatePrintings.alterEgo` (a paired alter-ego face) and
  `pack:printings` (#1186), `scenario:setupVariants` (#1194) and `scenario:mainSchemeModularSets` (#1193) on a
  scenario, `set:scenarioBound` (#1220) on an encounter set, `campaign-story:comic` (#1227) and
  `campaign-story:translations` (#1275) on a campaign's story, and `keyword:<name>` for a keyword released apps do not
  know (`keyword:focus`, #1169). `mc-pack build` writes them and `mc-pack validate` checks them like the ability keys.
- **A value added to a known field** is recorded the same way where an older app would misread it: a lasting stat,
  keyword or trait grant with `until: "whileInPlay"` (#1213) records `effect:modifyStatUntil.until.whileInPlay` (and
  `grantKeywordUntil` / `grantTraitUntil` likewise). "If no minions were put into play this way, Subterranean Packbeast
  gets +1 ATK and +1 SCH" is `modifyStat("atk", 1, self, "whileInPlay")` plus the same for `"sch"`: no phase or round
  ends it; it ends as the card leaves play (defeated, discarded, returned to hand or deck) and does not come back if
  that card re-enters play (RRG 1.8 "Leaves Play", p. 27). `gainKeywordUntil` and `gainTraitUntil` take
  `"whileInPlay"` too. Flipping is not leaving play, whatever the new face's type. A villain keeps it through a new
  stage of the same title and loses it with a stage of another title (RRG 1.8 "Villain Defeat", p. 47). It needs a
  fixed target in play: the DSL validator refuses it without a `target`, and the engine creates nothing on a card out
  of play.
- **Ranking by remaining hit points, one per player** (#1223): `highestBy` / `lowestBy` take `"remainingHp"` beside
  ATK, THW, DEF, REC and SCH (`query:rankedBy.stat.remainingHp`), and `{ per: "engagedPlayer" }` ranks each player's
  engaged matches on their own (`query:rankedBy.per`). "The minion with the most remaining hit points engaged with each
  player gains villainous" (New York Villainy B) is `constant(gainsKeyword({ name: "villainous" },
  highestBy(query("minion"), "remainingHp", { per: "engagedPlayer" })))`. Remaining hit points are the maximum less
  damage (RRG 1.8 "Hit Points", p. 22), re-read every check, so damage moves the keyword; a player with no engaged
  match gets nothing, and an unengaged minion is in no group. The card is silent on ties: a tie in a player's group
  is settled as every ranking's is (#1183), by the first player for an encounter card or the controller for a player
  card (RRG 1.8 "First Player", p. 19; FFG ruling March 16, 2025), who may keep the current holder while it stays
  tied. A ranked keyword grant asks about a tie as a ranked stat modifier does.
- **Reducing the damage a source deals** (#1231): `reduceDamageTaken.fromSource` reduces any damage whose source
  matches, an attack's or an ability's alike, read as `cannotTakeDamage.fromSource` reads it (the attacking character
  for an attack, the card whose ability dealt it otherwise, or the card it came through). "Reduce the damage dealt by
  each minion engaged with that player by 1 until the end of the round" (Enhanced Equipment) is
  `choosePlayer("player")` then `applyRuleUntil(reduceDamageTakenFrom({}, 1, query("minion", { engagedWithPlayer:
  chosenPlayer("player") })), "endOfRound")`
  (`expr:reduceDamageTaken.fromSource`); as a constant it is `constant(reducesDamageTakenFrom(target, 1, source))`
  (`rule:reduceDamageTaken.fromSource`). It reaches a minion's "When Revealed", "Forced Response" or Retaliate damage as
  well as its attacks, while the minion is in play and engaged with that player (a "When Defeated" is not reduced). Every filter given must hold:
  `fromAttack: true` keeps only the source's attacks, and with `onlyAttacker` the attacking character must match too.
- **A cap on a stat** (#1229): "Namor's ATK cannot exceed 4" is `constant(statCannotExceed({ self: true }, "atk", 4))`
  (`rule:statCannotExceed`). It caps the computed ATK, THW, DEF, REC, SCH or hit points (`"hp"`) of each matching
  character after everything else: the base, every bonus and penalty, a doubling or halving and the rounding ("cannot"
  is absolute, RRG 1.8 "Cannot", p. 11). The bonuses still count: remove the cap and the stat reads its full sum again.
  Of two caps the lower one holds, and a printed dash stays 0. A "+3 ATK until the end of the phase", a "+2 ATK for
  this attack" and an enemy's boost icons (RRG 1.8 "Boost", p. 11) count toward the stat and are capped with it. An
  attack's additional damage ("deals 2 additional damage") is not ATK and is added after the cap, as is a change to
  the threat a scheme places. A hit point cap on a villain printed with ∞ hit points gives it that many, so it can be
  defeated. The cap is a whole number of 0 or more; it takes an optional `while`.
- **Counting the resources of one type spent on another card** (#1230): "Alter-Ego Response: After you spend X
  [mental] resources on an upgrade, place X item counters here." (Find Invisible Components) is
  `alterEgoResponse(on.youPaidFor(query("upgrade"), { amountOf: "mental" }), addCounters("item",
  eventPaidAmount("mental")))` (`pattern:paidAmountOf`, `expr:eventPaidAmount`). It answers a card's play once its
  costs are paid, before the card resolves (RRG 1.8 "Initiating Abilities", p. 24), when at least 1 of the resources
  paid toward the cost was that type, with no further condition on the amount; `eventPaidAmount` reads how many. It counts resources, not cards: a card printing
  two [mental] icons paid two. A wild counts only as the type its player declares it (RRG 1.8 "Wild Resource", p. 48),
  and the player is asked whenever the declaration changes X; when more is generated than the cost takes, only the
  resources that paid count, and the player says which they were (RRG 1.8 "Cost", p. 13). A cost of 0 takes nothing.
  Only a card's play is read, not a resource cost of a card's ability. `eventPaidAmount` needs the trigger's
  `amountOf` of the same type (the validator refuses it otherwise).
- **Entering play only by a reveal** (#1214): "This card cannot enter play unless it is revealed." (Giganto) is
  `constant(rule(cannotEnterPlay({ self: true }, { exceptRevealed: true })))` on the card
  (`rule:cannotEnterPlay.exceptRevealed`). The card's own rule is read while it is out of play: in the encounter deck,
  a discard pile or the set-aside area. Only this rule is read there: any other `cannotEnterPlay` printed on a card
  ("Minions cannot enter play") works only while that card is in play. Revealing it, from the encounter deck or from wherever card text reveals it,
  puts it into play as usual (RRG 1.8 "Reveal", p. 38). Any other way does not: an effect that puts it into play (a
  Dig, "put into play from the set-aside area") or a swap leaves it where it was, and the game log says why; a choice
  of a card to put into play does not offer it. A boost card is turned face up, not revealed, and never enters play.
- **Discarding a facedown boost card by its icons** (#1216): "Look at each of the villain's facedown boost cards and
  discard the card with the fewest boost icons." (Stolen Proto Spectrolyzer) is
  `discardFacedownBoostCards(theVillain, 1, { pick: "fewestBoostIcons" })` (`effect:discardFacedownBoostCards.pick`),
  after `giveBoostCard` for "give it 1 additional boost card". The count of cards (the second argument) with the fewest
  icons go, unturned; no log line names a card's face or icons. Icons are read as the game reads them
  (printed plus modifiers; a star icon is not one, RRG 1.8 "Boost, Boost Icon", p. 11). When the cut falls inside a tie,
  the player looking at the cards chooses among the tied ones, who see them face up in the prompt (RRG 1.8 "Look,
  Looked-At", p. 27): the first player for an encounter card (RRG 1.8 "First Player", p. 19); it replaces `choose`.
- **Counting an enemy's boost cards** (#1219): "When Namor attacks with 3 or more boost cards" (Neptune's Trident) is
  `forcedInterrupt(on.villainAttacks(), { cost: discardThis, while: valueAtLeast(boostCardsOf(theVillain), 3) },
  modifyAttack({ keywords: ["ranged"] }))` (`expr:boostCardCount`). `boostCardsOf(of)` counts the boost cards on the
  enemy (facedown or faceup) plus, in an interrupt to its attack or scheme, the cards the activation is about to give it:
  its own, if it gets one, and each additional one the activation was started with or an interrupt before it added (RRG
  1.8 "Attack (Enemy Activation)" step 1, p. 8). An activation told to give no boost card adds none.
- **A cost that gives several status cards** (#1217): "Give your hero a tough status card. Then, stun and confuse your
  hero →" (Stolen Unstable Molecules) is `giveStatusesCost(yourIdentity, ["tough", "stunned", "confused"])`
  (`cost:giveStatuses`), given in the order listed, after a `giveStatusCost` in the same cost. A cost is paid in full or
  not at all (RRG 1.8 "Cost", p. 14), so the ability is offered only while every card the cost names can hold all the
  status cards it gives it at once: a hero already tough, stunned or confused, a stalwart one, or one under a "cannot be
  stunned" rule cannot pay it (RRG 1.8 "Status Cards", p. 41), and two stunned cards to one character need steady.
  A card whose cost is left unpaid as it is paid (an interrupt replaces a status card it gives, or prevents damage it
  takes) is not played: an ally, support or upgrade does not enter play, and the card is discarded with what was paid
  staying paid (FFG ruling October 12, 2026 - Ruling 5; #1235).
  An additional cost to change form (`formChangeCost`) or a basic power's additional cost (`basicPowerCosts`) left
  unpaid the same way stops the change or the power: the form does not change, the attack or thwart is not made, and
  what was paid (the exhausted character included) stays paid (RRG 1.8 "Cost", p. 14; #1235). An additional cost to
  attack an enemy (`additionalAttackCost`) left unpaid stops the attack on that enemy: a basic attack or an `attack`
  effect is not made (a divided basic attack skips only that enemy's share, and its damage is not dealt to the other
  enemies), and an "(attack)" ability's damage or defeat aimed at that enemy is not dealt and the enemy is
  not attacked, while the rest of the ability resolves (its other enemies, a division's other shares) except text after
  a "then". Costs to attack an enemy already known to be unpayable are not paid at all.
  **Limit (#1235):** this and `giveStatusCost` (one status card) are settled properly as the cost of an action,
  interrupt or response ability, as any card's additional cost to play, in a form-change cost, in an additional attack
  cost, in a basic power's additional cost and on a play cost reduction (`playCostReduction`; unpaid, the card is not
  played and is discarded). The status cards several costs of one payment give (two resource abilities, a reduction
  and the card's own cost, an ability's own cost and a resource ability paying for it) are checked for room together,
  so a payment they cannot all fit is refused before anything is spent (RRG 1.8 "Cost", p. 13). On a resource ability
  they are settled too: a card an interrupt replaces means the ability's resources were not generated, so they come off
  the payment; if the rest no longer covers the cost, the player may pay the shortfall from other sources, or the card
  is not played (the ability does nothing), and nothing already spent comes back. The same holds for a basic power's
  or a form change's additional cost, a defense's additional cost and a "spend resources" effect: a defense not covered
  is not made (the character stays exhausted) and the Declare Defender step stays open for another character; the
  attack is undefended only if no one else defends. A defender an effect declares is not declared.
  The base game's own cards that give a status card as a cost are not held to this.
  **Each player's discard (#1218, #1235):** `eachPlayer.discardFromHand` (and `heroesOnly`) is settled the same way
  in a play cost reduction, a form-change cost, an additional attack cost and a basic power's additional cost, as on
  an action, interrupt or response ability and any card's additional cost to play (a resource ability refuses it, by
  the DSL validator). A player left with too few cards by the time they are asked leaves the cost unpaid, with the
  outcomes above. Combined with `discardRandomFromHand` (with or without `discardRandomFromHandFilter`) in one cost, the
  random discard is drawn from what every player's picks leave, so the two never take the same card. The random
  discard's payer is never offered picks that would leave it unpayable (costs are paid together and in full, RRG 1.8
  "Cost", p. 13-14): a pick that takes the cards it needs is refused. Only a hand changed from outside in between
  leaves it unpaid (nobody discards).
  **A discard at random among one play's costs (#1235):** the hand discards a play's costs ask for (the card's own
  additional cost to play, an event's played ability and its play cost reductions) are checked together, and a random
  draw leaves the other costs' picks alone. Two validator rules keep a pack to the combinations the engine pays
  exactly: a play cost reduction's cost has no `discardRandomFromHand` (`no-random-draw-on-reduction`), and a card's
  own additional cost to play, or the cost of an event's played ability, has no `discardRandomFromHandFilter`
  (`unfiltered-random-draw-to-play`). An action, interrupt or response on any other card may combine them freely.
- **A cost each player pays by discarding from hand** (#1218): "Each hero discards 2 cards from hand →" (Atlantis) is
  `eachPlayerCost({ discardFromHand: 2, heroesOnly: true })` (`cost:eachPlayer.discardFromHand`,
  `cost:eachPlayer.heroesOnly`). "Each hero" means only players whose identity is in hero form (RRG 1.8 "Form, Change
  Form", p. 20; "Identity", p. 22): an alter-ego player neither discards nor stops the cost being paid. Without
  `heroesOnly` every player still in the game pays, whatever their form. Each paying player picks that many cards from
  their own hand, discarded as a cost before the effects, and the ability is offered only while every one of them can
  discard that many (not counting the ability's own card, cards spent to pay, or a card the cost's
  own `discardFromHandCost` takes). The picks travel in the command as `costChoices["cost.eachPlayer.discard"]`, so
  one player's command names every player's cards; with no more cards than that in any hand they are forced and may be
  left out, but once any picks are named every paying player's are listed.
- **A status card given to a character that already has one** (#1224): "Forced Interrupt: When a tough status card
  would be given to Doctor Doom while he already has a tough status card, deal 1 damage to each friendly character in
  play instead." (Reflection Spell) is `forcedInterrupt(on.wouldGainStatus(query("villain"), "tough", { alreadyHas:
  true }), instead(dealDamage(1, each(query("character", { not: { controller: "encounter" } })))))`
  (`pattern:alreadyHasStatus`). It is heard only while the character already holds a status card of that type, and it
  is the one pattern that hears a give the character has no room for (RRG 1.8 "Status Cards", p. 41: one of each type,
  two stunned or confused with steady); every other `wouldGainStatus` stays deaf to that give. Not replaced, such a
  card is still not placed. A steady character holding one stunned card hears the second (which lands) and a third
  (which does not).
- **Replacing the defeat a card's own damage would cause** (#1221): "Deal 3 damage to your identity. If you would be
  defeated this way, you may discard your hand and exhaust your identity instead." (Invisible Suckerpunch) is
  `dealDamage(3, yourIdentity, { ifWouldDefeat: { instead: [discardFromHand(handCountOf(you), you),
  exhaust(yourIdentity)], optional: true } })` (`effect:dealDamage.ifWouldDefeat`). The damage is dealt and placed as
  usual ("after … takes damage" abilities answer it; RRG 1.8 "Damage", p. 14, step 5). If it brings the character to
  zero remaining hit points, the replacement is one of the defeat's "would be defeated" interrupts (step 6), beside any
  other (Captain America's Helmet): taken, the defeat is replaced (RRG 1.8 "Replacement Effect", p. 37), **the
  character is left at 1 hit point** (the owner's decision of 2026-12-05, as every official survival
  replacement does), then the `instead` effects resolve as the damage effect's own (its card, its "you"). Once one
  replacement has replaced the defeat, no other can trigger. `optional` is the printed "may": an optional interrupt
  offered to the defeated character's controller on the same prompt as the other optional "would be defeated"
  interrupts; declined, the defeat goes ahead. Without `optional` it is a forced interrupt, and the first player orders
  it among the other forced ones (RRG 1.8 "Simultaneous Resolution", p. 39). Allies and minions defeated together share
  one window, and the replacement sits in it with the rest. Damage that does not defeat
  (prevented, reduced, a tough status card, a character that cannot be defeated) offers nothing. The target must be one
  character: `validateDefinition` refuses a target that can name several ("each …", each player's identity).
- **A card a player discards from a host** (#1228): "Forced Response: After you discard an attachment from Doctor
  Doom, place 2[per_hero] threat here." (Limitless Arsenal) is `forcedResponse(on.cardDiscardedFromPlay({ who:
  query("attachment"), by: "you", from: query("villain") }), placeThreat(perHero(2), self))`
  (`pattern:discardedByYou`, `pattern:hostIs`). It hears a card leaving play for any discard pile, a player's or the
  encounter discard pile; `who` names which cards (`query("attachment")` is the encounter card type, RRG 1.8
  "Attachment", p. 8; leave `who` out for any card). A player discards the card when they use an action ability on it
  ("Hero Action: Spend [mental] [wild] resources → discard this card": the player resolving the ability performs it,
  RRG 1.8 "You, Your", p. 49), resolve a player card's effect that discards it (its own included), or pay a cost that
  does. An encounter card's own effect discarding it (a When Revealed, a Boost, a forced ability) is no player's
  discard and is not heard. On a card no player controls (a side scheme, the villain's attachment) "you" is whichever
  player discarded it; on an attachment on a player's card or an obligation it is that player only. `from` is the card
  it was attached to as it left (`hostIs`, recorded before the move as `cardLeavesPlay.attachedTo`), read as that card
  is now, even when the host has left play too (then its out-of-play copy is read): an attachment discarded from a
  minion does not match `query("villain")`, and a card attached to nothing never matches.
  `on.encounterCardDiscardedFromPlay(who, { by: "you" })` is the same `by` for encounter cards only.
- **The Core 2 preview statuses** (#1827): Weakened, Empowered and the Buff and Debuff traits, for packs only until the
  box is out. **Preview wording:** the text below was read from preview photos, not from the printed cards or their
  Rules Reference, and may change when they arrive; a pack that uses it may then play differently.
  - Weakened (Debuff): "When this character activates, it gets −1 to that activation, then discard this card. When this
    character would be empowered, discard this card instead." Empowered (Buff) is the mirror, with +1.
  - Tough and Empowered are Buffs; Stunned, Confused and Weakened are Debuffs.
  - **How the game plays them.** An enemy activates when it attacks or schemes, a hero, alter-ego or ally when it uses a
    basic power (a hero's basic defense included, an ally's defense not); an "(attack)" or "(thwart)" ability is no
    activation. The ±1 is added with every other modifier and the total stops at 0. If the activation never happens
    (stunned, confused, "cannot", a "would … instead") the card stays; if it is cancelled once begun the card is spent.
    A card given by an interrupt to an activation already under way waits for the next one. One card of each at most,
    and steady and stalwart do not apply.
  - **"Hero Action: Weaken an enemy."** is `heroAction(anEnemy("enemy"), weaken(chosen("enemy")))`, and
    `empower(target)` is the other. `"weakened"` and `"empowered"` also work wherever a status is named: `giveStatus`,
    `removeStatus`, `hasStatus`, `canTakeStatus`, `statusCount`, `cannotHaveStatus`, `youAre`, `giveStatusCost`,
    `on.statusPlaced`, `on.statusDiscarded` (whose `cause` is `"activated"` when spent and `"opposed"` when the opposite
    card was given).
  - **"+1 ATK for this attack for each different Debuff status on the target"** (Black Widow, preview) is
    `heroInterrupt(on.attacks(YOUR_HERO, { basic: true }), bindTargets("foe", eventTarget),
    modifyStat("atk", statusTraitCount("debuff", chosen("foe")), yourIdentity, "endOfAttack"))`. A lasting bonus is
    worked out again whenever it is read (RRG 1.8 "Lasting Effects", p. 26), so a Debuff the target gains or loses
    during the attack still counts. By then there is no event left: `bindTargets` keeps the target for it, and `mc-pack`
    refuses `eventTarget`, `eventAmount()` and the like inside a `modifyStat` or `modifyBasicPower` amount. Two Stunned
    cards count once; `statusTraitCount("debuff", chosen("foe"), { cards: true })` counts every card.
  - **Other trait builders:** `discardBuff(target)` and `discardDebuff(target)` discard one, picked by the ability's
    controller when there are several kinds (`{ each: true }` discards them all, `bind` counts them); `giveBuff(target)`
    and `giveDebuff(target)` offer the cards the character has room for; `query("enemy", withStatusTrait("debuff"))` is
    "an enemy with a Debuff".
  - **Official cards that say "a status card"** (White Queen, Vapors of Valtorr, The Night Nurse…) work on a Weakened or
    Empowered card too. One that gives a status card of your choice offers only the three printed ones.
  - **A pack's own status**, kept as counters, can have a trait: Sentinel's Exposed is
    `constant(statusCounter("exposed", "debuff"))`, put on both faces of the identity that brings it so it holds in
    either form. Each counter is then one Exposed card to everything above. `giveDebuff` does not offer it: write a
    `chooseOne` with an option of your own.
  - A pack using any of this lists it in `requires.dslFeatures` (`status:weakened`, `status:empowered`,
    `query:hasStatusTrait`, `expr:statusTraitCount`, `effect:removeStatusWithTrait`, `rule:statusCounter`, …), so an app
    from before them refuses the pack with "Needs newer app features: status:weakened" instead of playing it wrongly. In
    an ability test, `t.setStatus(id, "weakened")` puts one on.
- **Moving damage between characters** (#1827): "Move 1 damage from one character to another", such as the
  damage token That Shouldn't Be There can move, is

  ```ts
  chooseTarget("from", query("character")),
  chooseTarget("to", query("character")),
  moveDamage(chosen("from"), chosen("to"), { amount: 1 }),
  ```

  (`effect:moveDamage`). What leaves `from` counts as healed there and what reaches `to` counts as dealt there (RRG 1.8
  "Move", p. 30), so "after … is healed" and "after … takes damage" abilities each hear their half, in one window once
  both halves have happened. At most the damage on `from` moves; without `amount`, all of it does. On `to` it is damage
  like any other: a tough status card is discarded for it, it can be prevented, and it can defeat the character; `from`
  is healed all the same. It is not an attack.
  Nothing moves, neither half, when `from` has no damage or cannot be healed, when `to` cannot take damage, or when both
  are the same character: the two choices above offer only characters the damage can move from and to, and an ability or
  a `chooseOne` option that could only make such a move is not offered. Both are judged early only when nothing
  before the move, its cost included, could change the answer; after "take 1 damage →", a cost in resources (a card's own
  cost included) or a card put into play, the move is offered and decided as it resolves. `validatePack` refuses a
  move of damage, `attack`'s `moveDamageFrom` included, written as a cost (`costEffects`). With `bind: "moved"`,
  `varOf("moved.amount")` is the damage moved and `varOf("moved.dealt.amount")` the damage `to` took. A following
  `andThen` is skipped when the move is not made in full (RRG 1.8 "'Then'", p. 44). Each end names one character:
  `validatePack` refuses `each(...)` and a choice of more than one.

  For an "(attack)" ability whose damage is moved ("Special (attack): Move 1 damage from your hero to an enemy"), use
  `attack(1, chosen("enemy"), { moveDamageFrom: yourIdentity })`, which guard, retaliate and "after you attack" see, and
  which a cancelled attack does not make. `validatePack` refuses `moveDamage` to an enemy there. An "(attack)" ability
  may still use `moveDamage` to a character that can only be friendly (your identity, this card, or one chosen among
  identities, heroes, alter-egos and allies).

- **Scenarios** are `Scenario` records from `@mc/content` plus the encounter cards' scripts. A scenario whose setup
  fits the generic builder is pure data; one that needs a bespoke builder (like the Civil War leaders) needs app code
  first, the same rule as a new primitive. The generic builder takes the plain `Scenario` fields only (the ids and
  names, the villain and main scheme, the set lists, `villainStages`, the modular set count); `validatePack` lists any
  other field. A pack's **encounter sets** (its scenario's own set, a modular set, a nemesis set) are `EncounterSet`
  records with ids `<pack-id>-<name>`; every encounter set id on a pack card that starts with the pack id, and every
  hero's nemesis set (which also carries `nemesisOfIdentityId`), must have one. A pack set may set
  `scenarioBound: true` (#1220) to belong to the scenarios that list it in `encounterSetIds` or set it aside with a main
  scheme in `mainSchemeModularSets` (#1256, fixed or as an option): it is never offered or accepted as a modular pick at
  any other scenario (Atlantean Wilds beside Namor), while its own scenario still deals it or sets it aside. A bound set
  must be named by one of those two fields in some scenario (in the pack or a required pack). `campaignSpecific` stays unavailable to a pack (it means a base campaign's set).
  A pack set may list `setAsideCardIds` (#1238; DSL feature `set:setAsideCardIds`): cards set aside, out of play, whenever
  the set is in the game, as the scenario's own set, a Standard or Expert set or a chosen modular set (Doctor Doom's
  Possession set sets aside the Franklin Richards ally for "Tuck the set-aside Franklin Richards ally under this
  scheme"). Each id is a card of the pack or of a pack it requires (`requires.packs`), a player card with no encounter
  set included, never a villain, main scheme or evidence card; `encounterSetAside(query(...))` finds it, and it has no
  owner until `grantOwnedCards` puts it in a hand. A scenario's own `setAsideCardIds` likewise takes such a card of a
  required pack, beside the cards of its own, Standard or Expert sets.
  Without the field, a pack modular set may be picked at a
  base scenario, and a pack scenario may name base or pack sets. `scenarioWithPacks` in `@mc/mod-sdk` builds the game.
  **Scenario decks** (#1191): a pack scenario may declare `separateDecks` (`ScenarioSeparateDeck`: a `name`, `contents`
  by `cardIds`, `encounterSetIds` + `cardType` / `trait`, or `wholeEncounterSetIds`, a `discardPile`, `whenEmpty`). The
  game starts each one empty; the scenario's own text makes it, as the base game's does, with `buildScenarioDeck(name)`
  (from the encounter deck) or `buildScenarioDeck(name, { from: ["setAside"] })` for cards the scenario's
  `setAsideCardIds` held back ("Set aside the four environment cards ... to create the Stabilized Powers deck").
  `scenarioDeck(name, { top: 1 })` / `revealTopOfScenarioDeck`, `toScenarioDeck` and `scenarioDeckCountOf(name)` (the
  cards remaining, for "heal 2 damage for each card remaining in the deck") then work as for a base scenario. A deck
  needs a name no base-game deck uses; a pack set may still not declare `separateDecks`.
  **Setup variants** (#1194): a pack scenario may declare `setupVariants` (`ScenarioSetupVariant`: an `id`, a `name`, a
  `description`, an optional `mode` of `"standard"` or `"expert"` it is offered in, `villainStages` `[first, last]` and an
  optional `revealCardId`), for a printed option such as Doom Mode ("Setup: You may reveal this card and use Doctor Doom
  (III) and Doctor Doom (IV) instead while playing expert mode"). Table setup shows each variant offered in the mode being
  played as an option card (a toggle, after the scenario's other options); turning one on swaps its stage range for the
  mode's, and the villain must have every stage in it. At most one is on, and none is offered in skirmish mode. The
  `revealCardId` card (any non-villain, non-main-scheme card of the pack or base game) is never dealt into the encounter
  deck; with the variant on it is created set aside and the first player reveals it after the Setup abilities (RRG 1.8
  Appendix II step 12, p. 51), so its When Revealed text resolves. `scenarioWithPacks(id, { setupVariantId })` takes the
  choice and refuses an id the scenario does not offer in that mode. The campaign Briefing does not offer variants yet.
  **Modular sets set aside with a main scheme** (#1193): a pack scenario may declare `mainSchemeModularSets`
  (`MainSchemeModularSets`: a `mainSchemeCardId`, `always` sets set aside with it, and `choices`, the options of "choose 1
  of the following", each one or more sets). The fixed sets and the option taken are created set aside, bound to that
  scheme, and never dealt; the scheme's When Revealed uses `shuffleInBoundModularSet()` ("Shuffle the selected modular set
  into the encounter deck"), which shuffles in every set bound to its own card and no other (a random
  `shuffleInSetAsideModularSet` never takes a bound set). The option is `recommendedChoice` (the booklet's fixed pick) or,
  with none, a seeded random one; `scenarioWithPacks(id, { mainSchemeModularChoices: { [schemeCardId]: index } })`
  overrides it. Every set must be a valid modular pick at the scenario and not also in `recommendedModularSetIds`. Table
  setup offers it as a stepper per scheme (a first stop of Random when there is no `recommendedChoice`); the campaign
  Briefing does not offer the choice yet. When the schemes are named stages of one card (below), give each entry the
  stage's `printedCardId` as its `mainSchemeCardId`: each stage then sets its own sets aside, its When Revealed
  `shuffleInBoundModularSet()` shuffles in only those (and any bound to the whole card), and Table setup names the row
  for the stage.
  **Main schemes that card text advances between** (#1192): model the schemes as named stages of one `main_scheme` card
  (each stage a `printedCardId`, a `name` and the same `stageNumber`), set `completionToCardText: true` on each stage, and
  have the card text that moves the game on say `advanceMainScheme({ to: { stageNumber, name } })` ("Advance to the set-aside
  scheme Latverian Industriousness A"). Completing such a stage (threat at target, or `completeMainScheme`) never loses and
  never advances by itself: the stage is marked complete, its When Completed abilities resolve and `on.mainSchemeCompleted`
  fires ("After a main scheme is completed", Leyline Network), the final stage included. Losing stays a card's own text
  (`endGame`). The stage cannot also set `completionLoses` or `onCompletion`. This replaces the `mainSchemeCompleting` +
  `instead` workaround, which would swallow the completion that Leyline Network and Protection Spell read.
- **Rules authority** for custom cards is the pack's own text, then the RRG and FFG rulings for everything the text
  doesn't override. Questions go to the `rules-expert` the same way; the pack's `CREDITS.md` or a `RULINGS.md` holds
  the author's own answers.

## 7. In the client

### 7.1 One `PackStore`, the same on every platform

Installed packs are stored in **IndexedDB** as `Blob`s (one object store for manifests, one for files keyed by
`<pack-id>@<version>/<path>`). IndexedDB already works in WebView2, WebKitGTK, WKWebView and Android's WebView, so the
first version needs no new native code. The client calls `navigator.storage.persist()` before the first install so
the browser or webview doesn't evict it under pressure, and Settings shows each pack's size with a Remove button.

A file served from the store is a `blob:` URL created from the stored Blob, which is **same-origin**, so WebGL takes
it as a texture with no CORS question at all.

If IndexedDB ever proves too small or too slow for large packs on a platform, a native backend can replace it behind
the same interface: Tauri's fs plugin with a custom URI scheme, or Capacitor's Filesystem with `convertFileSrc` (which
is same-origin on Android). That is deliberately not in the first version.

### 7.2 Native: download as a pack

1. **Extras ▸ Packs** (or a section of the hero and scenario pickers) reads the catalog, filters out packs whose
   `requires` this client can't meet, and shows each with its size.
2. **Download** fetches the zip with `nativeGet` (adding `packs.<domain>` and the release-download hosts to the Tauri
   HTTP scope), falls back to `zipFallback` if that fails, checks `zipSha256`, and unzips **in a worker** (offload-the-main-thread rule) with a small library such as `fflate`,
   checking each file's `sha256` from the manifest.
3. Files go into the `PackStore`; the pack is registered (§7.4). A failed or interrupted download leaves nothing
   half-installed: the manifest is written last.
4. On launch, a newer version in the catalog offers an update the same way `update-check.ts` offers app updates.

### 7.3 Web: stream, with optional offline

The web never has to download a pack. Turning a pack **on** fetches only its `pack.json` and data JSON (small). Each
card's art is then fetched on demand from R2 when the existing lazy `CardArt` loader asks for it, in a worker with CORS,
and handed to Phaser as a `blob:` URL. The browser's cache and Cloudflare's edge cover repeat visits. The URL is revoked
when `CardArt`'s budget evicts the texture. A "Keep offline" toggle can run the native install path (§7.2, fetching the
zip) for players who want it.

### 7.4 Wiring a pack into the game

- **Art:** a custom card's `ImageRef` is `pack:<pack-id>/cards/<code>.webp`. `artFor` sends `pack:` refs to a
  `packArtUrl` resolver: the `blob:` URL when the file is in the `PackStore`, otherwise one fetched from R2 (§7.3).
  The texture key stays `art:pack:<pack-id>@<version>/…`, so the `CardArt` cache, LRU and 404 fallback work unchanged.
  Full-bleed pictures (hero select, villain art, Game Over) get a matching lookup beside the `import.meta.glob`
  catalogs.
- **Card pool:** `POOL_CARDS` stays the base pool. A `poolWithPacks()` adds the enabled packs' cards, and the deck
  builder, pickers and engine worker read through it. The engine worker receives the packs' cards and abilities with
  the game setup, merged into its `AbilityRegistry`.
- **Saves and replays** record the packs (id and version) a game used, beside its fingerprint. Loading a save whose
  pack is missing or a different version says so and offers the download, rather than starting a game with cards
  that don't exist.
- **Decks** that include custom cards are marked as such and are not offered to MarvelCDB export.
- **Campaigns (#978):** a custom hero, a pack's precon and a saved deck holding custom cards are offered on the
  campaign roster like any other deck. Signing copies the packs the seats draw on (with what they require) into the run
  as `CampaignRecord.heroPacks` (`campaign/run-packs.ts`), the way a pack campaign's run keeps `CampaignRecord.pack`.
  Every issue's game carries those copies (`CampaignService.launchConfig`), the campaign's choices draw from them, and
  the campaign screens and the campaign deck editor read `content/campaign-pool.ts` (the installed pool with the open
  run's copies swapped in: its own version of each pack it carries wins, and cards a newer installed version added are
  left out). So a run never depends on what is installed: updating the pack changes nothing in it, and removing it
  leaves the run playing on from its own copy, with no reinstall asked for (a removed pack's card pictures fall back
  like any missing art). A deck edited between issues may also take cards from an installed pack the run doesn't carry
  yet; saving the deck copies that pack in, unless it needs another version of a pack the run already keeps:
  the campaign's choices and deck editor leave such a pack's cards out, and a save that holds one anyway is refused
  with a line naming both.

## 8. Phasing

Step 1 stands alone, and doesn't wait for any pack work. It is the urgent one.

1. **Move the site:** buy the domain, serve the site from Cloudflare Workers static assets at that address, add the
   MarvelCDB proxy and PR previews, and turn the Netlify address into the save-carrying page (§4.1).
2. **Spike (one PR):** the `content-packs/` folder with one small sample pack (a test hero with two or three
   existing-primitive cards and placeholder art), the pack build script, the `pack:` art resolver and `PackStore`, and
   a dev-only toggle that installs it from a local folder. Proves art, data and scripts end to end without any
   hosting.
3. **Hosting:** the R2 bucket with its CORS and cache rules, the catalog, and the pack publish workflow.
4. **Player-facing UI:** the Packs screen, download progress, sizes, remove, updates; the save/replay pack check.
5. **First real pack**, scripted and QA'd like a wave.

The same pipeline could later slim the native installers by making Spanish card art or music a download. That is out of
scope here, but nothing above blocks it.

## 9. Questions for the owner

1. **Site and pack hosting:** Cloudflare Workers static assets for the site and R2 for packs (recommended), or Backblaze
   B2 + Bunny for packs if you'd rather not put everything with one vendor?
2. **Where packs are authored:** this repo's `content-packs/` (recommended, reviewed like the game), or a separate
   repo so outside authors can contribute without touching the game?
3. **Who can publish:** only packs merged into this repo appear in the catalog (recommended), or should players be
   able to add a catalog URL or sideload a zip?
4. **Domain:** which name, and are you happy to buy one (recommended)? It avoids a second save migration, and a
   custom domain is how R2 is meant to be served.
5. **Web offline:** stream only at first (recommended), or build "Keep offline" in the first player-facing version?
6. **Licensing of fan art:** each pack's `CREDITS.md` states the artist's permission; is that enough, or do you want a
   standard grant the artist signs off on in the PR?

## 10. Decisions and discussion so far

**Unparked, with a mod store (2026-11-10).** The owner approved Cloudflare R2 for packs. He's buying a domain, will put
the store on R2, and will do the Cloudflare and npm setup (§11.8) while the code is built. He asked for a mod store and
a creator template (§11, issue #677). He decided the following:

- All of this work goes on #489's branch.
- Create the template repo `marvel-champions-mod-template` and the registry repo `marvel-champions-mods`.
- Publish the mod SDK to npm, and also attach it as a tarball to each release.

**Domain and npm scope (2026-11-10).** The owner bought `champions-digital-game.com`, created the R2 bucket with
`packs.champions-digital-game.com` as its custom domain, and created the npm organization `@champions-digital-game`.
The mod SDK publishes as `@champions-digital-game/mod-sdk`. The client reads `https://packs.champions-digital-game.com/index.json`
(a dev server reads the local `public/packs/index.json`). Packaged apps fetch packs through native HTTP, so only the
web needs the bucket's CORS entry. This settles §9.4 for packs; moving the site itself to the domain (§4.1) is a
separate step.

This settles §9.1 (R2) and §9.2, §9.3 and §9.5 (§11.1). §9.4 (the domain name) and §9.6 (fan-art licensing) stay open,
though §11.4's permission record covers the store side of §9.6.

**Parked (2026-10-31).** The owner hasn't chosen a domain and can't move hosts yet, so the work is on hold. Nothing
gets built, and the site stays on Netlify, until a domain is picked. Cloudflare for both the site and packs (§9.1)
is still the recommendation but isn't approved yet. The other §9 questions are still open.

**Domain (§9.4), open.** The owner suggested `marvel-champions-digital-game.app` and `marvel-champions-digital.game`.
The recommendation is against both. A fan project's own domain with "marvel" in it can be claimed outright by the
trademark holder through a domain dispute, and losing the address would strand web saves again, which is the problem
the domain is meant to solve. The `netlify.app` address is only a subdomain, so it doesn't carry that risk. Names that
hint at the game without naming it are safer, for example `champions-digital.app`, `champsdigital.game` or
`mcdigital.app`, since "Champions" alone is a common word. Their availability hasn't been checked, and this is not
legal advice. Either ending works: `.app` is HTTPS-only, which the site needs anyway. Wherever it's bought, the
domain's DNS has to run on Cloudflare for R2 to serve from it.

**Netlify's limit.** The pricing pages read for §4.1 don't say what the site's current plan does at 100 GB. Check
Netlify's usage page for that before the limit is reached.

**Pack size (2026-10-28).** A precon hero pack fits comfortably: base scans average about 100 KB each, so a 40-card
hero with its art comes to roughly 4–6 MB as one zip. The per-file size is not what ruled out jsDelivr; its 150 MB
cap per package is (§4.2).

**The community list (2026-10-28).** BluefireF5ran's list of fan content, grouped by the official expansions, has 30
packs, three per expansion:

- **20 heroes:** Agent Coulson, Dum Dum Dugan, Gwenpool, Mantis, Ebony Maw, Quasar, Spiderling, Spiders-Man, Ink,
  Dazzler, Deathlok, Sunspot, Blink, Sabretooth (counted as a hero by the list's pattern; it doesn't say), Quake,
  Mockingbird, Night Thrasher, Kate Bishop, Howard the Duck and Black Cat.
- **9 scenarios:** Baron Zemo, Escape the Church, The Magus, The Lizard (with its own modular set), Black King,
  Sentinel City, Hellfire Gala, Secret Invasion and The Rose.
- **1 PvP pack:** Magneto & Professor X, in two Drive folders.

The list also links JustATuna's whole campaign as an option, and suggests unlocking packs as "secret" heroes and
scenarios tied to each expansion's progression. **Only Gwenpool has its creator's permission** (PatataSaurio); each of
the other 29 needs its creator's permission before it ships (§9.6). The set comes to about 150–200 MB.

## 11. The mod store (issue #677, 2026-11-10)

The owner's ask: a store inside the game that lists the custom packs available to pull in, and a sample project
creators use as a template to make their own pack and submit it to the community store for approval. This section
builds on §3 to §8 and wins where it differs from them.

### 11.1 What changes from §3 to §8

- **Packs are authored outside this repo.** Each pack lives in its creator's own repo, made from the template
  (§11.3). This repo keeps the engine, the mod SDK (§11.2), the client's `PackStore` and store screen, and one sample
  pack under `content-packs/` for its tests to build. This answers §9.2: a separate repo per pack.
- **Only approved packs are listed.** The store reads one catalog, and a pack gets into it only through the registry
  repo's review (§11.4). There's no sideloading in the first version. A developer toggle, off by default, installs a
  pack from a local folder so a creator can test before submitting. This answers §9.3.
- **Every platform installs a zip.** The web also downloads the pack's zip into the `PackStore`, instead of streaming
  card art file by file (§7.3). An install is one request, and a game never fetches a pack's art during play. That
  keeps the store well inside Cloudflare's free tiers, and the web gets offline play at no extra cost. This answers
  §9.5.
- **The catalog is the store's `index.json`** (§5.2), with the fields §11.5 adds.

### 11.2 The mod SDK

The mod SDK is one package, built from this repo and versioned with the app. Every pack depends on it. It contains:

- **The pack schema:** types for `pack.json` and for the card, scenario and deck records a pack may carry, plus a JSON
  Schema generated from those types for editors.
- **The ability DSL:** the `@mc/cards` builders, re-exported, so a pack's abilities are written the same way as the
  base game's.
- **`mc-pack validate`**, which checks:
  - that the pack's `abilities/` type-check (strict `tsc --noEmit` against the SDK's types; each error is a problem
    at its file and line, and `--skip-typecheck` leaves the check out). The game runs the abilities without checking
    their types, so a string where the DSL takes a keyword object once passed validation and crashed a game (#943);
  - the pack against the schema;
  - that every custom card code is `x.<pack-id>.<nn>`;
  - that every ability a card names is defined, and passes `dsl/validate.ts`;
  - that the scripts use only DSL features this SDK's engine has (it writes the list to `requires.dslFeatures`);
  - that every file in `files` exists with the listed size and sha256;
  - that `CREDITS.md` and `PERMISSION.md` are present.
- **`mc-pack build`:** writes the abilities out as `data/abilities.json`, fills in `pack.json`'s `files`, `totalBytes`
  and `requires`, and makes the deterministic zip.
- **`mc-pack test`:** plays headless smoke games on the real engine and fails on an engine error or a stuck game. A
  hero pack plays its precon; a scenario pack plays its scenario. The template's own Vitest tests use the same game
  builder to check that a card does what its text says.

The SDK ships two ways (the owner, 2026-11-10), so a creator can pin either:

- on **npm**, as `@<scope>/mod-sdk`;
- as a **tarball attached to each game release**.

The npm scope must not contain "Marvel" (§10). The SDK is bundled: it carries the engine and DSL code it needs and
doesn't depend on this repo's private workspace packages. It is AGPL-3.0-or-later, like the rest of this repo. A
pack's own data and art are under the pack's own license.

`requires.app` is the oldest app whose engine matches the pack's SDK version. Before the client offers a pack, it
checks `requires.app` and `dslFeatures` against its own version and feature list (§6).

### 11.3 The creator template repo

The template is `quincarter/marvel-champions-mod-template`, a GitHub template repository. A creator clicks "Use this
template" and gets:

- `pack.json`, with the pack's id, kind, name, authors and description filled in by a first-run script;
- `cards/`, with card records as one JSON file per card;
- `abilities/`, with TypeScript abilities written with the SDK's DSL, one module per card group;
- `scenarios/` and `decks/`;
- `art/`, with placeholder images at the expected sizes;
- `CREDITS.md`, saying who made the pack and its art;
- `PERMISSION.md`, recording the creator's permission for the store to distribute the pack;
- a sample pack: a small test hero whose cards use only existing primitives, so a creator sees one card of each kind
  done;
- `test/`, with a smoke test and a sample card test;
- **CI**: `validate` and `test` on every push and pull request; on a `v*` tag, `build`, which attaches the zip and
  `pack.json` to a GitHub release of the creator's repo;
- `SUBMITTING.md`, explaining how to submit to the store (§11.4).

### 11.4 Submission and approval

The store's registry is a second repo, `quincarter/marvel-champions-mods`. Its `packs/<pack-id>.yaml` files are the
list of approved packs:

```yaml
id: fan-gwenpool
repo: https://github.com/<creator>/<pack-repo>
tag: v1.0.0
commit: <full sha the tag points at>
creator: PatataSaurio
permission:
  by: PatataSaurio # the creator, or who granted permission on their behalf
  evidence: https://… # where the permission was given
  date: 2026-10-28
tags: [hero, justice]
```

1. **Submit:** the creator tags a release in their pack repo and opens a pull request that adds
   `packs/<pack-id>.yaml`. The PR template asks for the permission evidence.
2. **Check:** the registry's CI checks out the pack at `commit` rather than the tag, because a tag can move. It builds
   the pack with the SDK version the pack pins, runs `validate` and `test`, and compares the result with the release's
   zip. **The creator's tagged release must carry the zip `mc-pack build` wrote, byte for byte:** a release without
   it fails the check, as does one whose zip differs, so what players get is what the creator published. It then
   comments the pack's size, the DSL features it uses and the oldest app it needs.
3. **Review:** the owner, or a reviewer the owner names, reads the cards and tries the pack with the store's developer
   toggle. Merging the PR approves the pack.
4. **Publish:** on merge, the registry's publish workflow:
   - refuses a pack id that `index.json` lists with `source: "game"` or no `source` (this repo publishes those;
     §11.5, "One publisher per pack id");
   - uploads the built zip, `pack.json`, `preview.json`, `thumb.webp` and the card pictures to
     `mc-packs/<pack-id>/<version>/` in R2;
   - attaches the same zip to a release of the registry repo, as the fallback (§5.2's `zipFallback`);
   - regenerates `index.json`, marking its entries `source: "registry"`.
5. **Update:** a new version is a PR that changes `tag` and `commit`. Older versions stay in R2, so saves that used
   them still load (§7.4).
6. **Withdraw:** removing a pack's file drops it from the catalog (only a `source: "registry"` entry: the registry
   never drops one of this repo's packs) (a publish never lists a withdrawn pack again,
   §11.5). The client keeps an installed copy and marks it
   "withdrawn": it's still playable, so saves still load, but the store doesn't offer it.

**The repo's own packs** (`content-packs/`: the samples and the community packs the owner imported with permission)
don't go through the registry. `.github/workflows/publish-packs.yml` in this repo builds them on a push to `main` and
publishes them to the same bucket and the same `index.json`, with the same rules: versions are immutable, older ones
stay, and `approved` keeps its first date (CONTRIBUTING.md, "Publishing packs"). The registry's publish must
therefore keep the packs it didn't publish when it regenerates `index.json`, and a pack id is published by one of the
two only (§11.5, "One publisher per pack id").

**The approval gate for the repo's own packs (2026-11-13).** A merged registry PR is the approval for a registry pack;
a pack in `content-packs/community/` has no PR review of its own, so its approval is recorded in its `pack.json`, and
the publish workflow reads it there:

```jsonc
"permission": {
  "status": "granted",            // or "pending": anything missing or second-hand
  "by": "Neptune",                // who gave it: the creator, or who granted it on their behalf
  "date": "2026-11-05",           // YYYY-MM-DD
  "evidence": "https://…",        // where it was given, or where the message is kept
  "scope": "inclusion and translation",
  "languages": ["en", "es"],      // the original's language and each translation the grant covers
  "note": "…"                     // while pending: what is still missing
}
```

- `mc-pack validate` checks the fields' shape, and that a `granted` permission has `date`, `evidence`, `scope` and
  `languages`. `mc-pack validate --publish` also requires `status: "granted"` and `languages` covering every language
  in `languages.available` and every language a campaign story is translated into (a translation needs the creator's
  permission too), unless the folder has a `DRAFT` file; the SDK exports the check as `publishIssues(pack)`, which
  takes the whole pack so its campaigns are always counted. Imported packs (`mc-pack import-marvelcdb`) start
  `pending`.
- `publish-packs.yml` runs `validate --publish` on every community pack without a `DRAFT` file in its build job, and
  **fails closed**: if any pack is not approved, the run fails before anything is uploaded and the log lists each one
  with its `note`. The owner then records the missing evidence, or adds a `DRAFT` file to hold the pack back.
- `PERMISSION.md` stays the human-readable record; the `pack.json` fields mirror it and are what the gate reads.
- The gate decides what this repo publishes next. **Versions already on R2 are not affected:** a pack that turns
  `pending` keeps its published versions in the bucket and in `index.json`, so installs and saves keep working. To take
  it off the store, withdraw it (§11.5); the gate itself never removes anything.

A pack without permission evidence is never merged. Of BluefireF5ran's 30 packs, only Gwenpool has it so far (§10).
Neptune's packs (issue #661) are free to use by their creator's own statement, and that statement is the evidence.

### 11.5 The store's `index.json`

The store's catalog is §5.2's, with the extra fields the store screen shows:

```jsonc
{
  "schema": 2,
  "generated": "2026-11-10T00:00:00Z",
  "packs": [
    {
      "id": "fan-gwenpool",
      "kind": "hero",
      "name": "Gwenpool",
      "creator": "PatataSaurio",
      "summary": "One line for the store list.",
      "tags": ["hero", "justice"],
      "thumbnail": "https://packs.<domain>/fan-gwenpool/1.0.0/thumb.webp",
      "approved": "2026-11-12",
      "latest": "1.0.0",
      "versions": {/* as §5.2 */},
      "withdrawn": false,
      "source": "registry", // or "game": who publishes it (below)
    },
  ],
}
```

Each version may carry `"preview": "<base>preview.json"`. `mc-pack build` writes `preview.json` (and `thumb.webp`: the
pack's `cover` when it has one, else the featured card's picture when it has one) next to the zip, never inside it, so
the zip bytes do not depend on it. A pack with a cover says so in `preview.json` (`"cover": "cover.webp"`), so the
store shows the thumbnail as a cover, whole and in every language, where it would otherwise show a non-base-language
player the featured card's picture in their language; an installed pack shows the cover from its own files, offline.
Neither publisher changes for it: the cover reaches the catalog as the `thumbnail` it already lists. It holds the
featured card (a hero pack's identity with both faces, a scenario pack's villain, a campaign pack's first scenario's
villain), the pack's own full card records, each precon deck as card ids and quantities (base-game ids stay ids) and the
list of `cards/<lang>/<code>.webp` pictures the pack ships (`PackPreview` in `@mc/content`). The client reads it
before an install to show the browse tile's card and the pack page's gallery. It is untrusted data: capped at 1 MiB,
validated, and only the pack's own well-formed cards are kept. Both publishers upload it: the registry's publish puts
`preview.json`, `thumb.webp` and the unpacked card pictures (`cards/<lang>/<code>.webp`) beside each version's zip and
sets that version's `preview`, as this repo's `publish-packs.yml` does.

The client fetches the catalog when the store opens, with a short cache. It keeps the last copy, so the store still
opens offline and shows what's installed.

**One publisher since 2026-11-15.** The community packs moved to the registry repo, and this repo's
`publish-packs.yml` (with `scripts/publish-pack-index.mjs`, `scripts/check-pack-ownership.mjs` and
`scripts/upload-staged-packs.mjs`) is gone. The registry took the ids over with `adopt: game` on each pack's entry:
its publish keeps every version this repo published exactly as listed (it rebuilds and checks one, but doesn't upload
it again, since a rebuild with the npm SDK doesn't always give the same bytes) and makes the entry
`"source": "registry"`. The rest of this section describes the two-publisher design both repos ran until then;
`scripts/lib/pack-index.mjs` stays, since the e2e specs build their local catalog with it.

**Two publishers, one `index.json` (2026-11-13).** This repo's `publish-packs.yml` and the registry's `publish.yml`
both read `index.json`, upsert their own packs and write it back. A workflow `concurrency` group only serializes runs
inside one repo, so each write is conditional (`scripts/r2-conditional-update.mjs`, a copy in each repo):

1. read `index.json` and its ETag (`aws s3api get-object`);
2. merge this run's packs into it (`scripts/lib/pack-index.mjs` here, `scripts/update-index.mjs` in the registry);
3. put it with `--if-match <ETag>`, or `--if-none-match '*'` when there was no `index.json` yet;
4. on `412 PreconditionFailed` (the other repo wrote in between) or `409 ConditionalRequestConflict`, wait (500 ms,
   doubling, with jitter), then read, merge and put again, up to 6 times before the run fails.

R2 evaluates `If-Match` and `If-None-Match` on PutObject atomically, and the aws cli has the two options on
`s3api put-object` from 2.22 (ubuntu-latest has 2.39). A run that gives up leaves the packs uploaded and the old
catalog in place; re-running it lists them, since a re-published version with the same files is skipped.

**Published versions are immutable (2026-11-14).** The two publishers write the same `<id>/<version>/` prefixes too,
so each version's objects (`pack.json`, `preview.json`, `thumb.webp`, the card pictures and the zip) go up the same
way on both sides: `scripts/upload-staged-packs.mjs` here, `scripts/upload-staged.mjs` in the registry.

1. **Plan every object of every staged pack first.** Each object's sha256 comes from its `sha256` object metadata, or,
   for an object put without it (as this repo's workflow did before), by downloading and hashing it.
2. A version whose objects are all there with the same sha256 (a retry after the upload went through) is skipped. If
   any object of any pack is there with other bytes, the run fails before anything is put ("bump the version").
3. Otherwise only the missing objects are put, the zip last (its presence marks the version complete), each with
   `s3api put-object --if-none-match '*'` and `--metadata sha256=<hex>`, so no put ever overwrites an object.
4. A put answered `412 PreconditionFailed` or `409 ConditionalRequestConflict` means the other publisher wrote that
   object after the plan: the object there is hashed, and the run goes on only when it is the same bytes, failing
   otherwise.

So two publishers racing on one new version never leave one's zip beside the other's `pack.json`, preview or pictures:
the one whose files differ stops at the first object the other wrote. (It may leave an object the winner's pack does
not name, such as a card picture only it staged.) In this workflow the check (`--check`) runs in a dry run too, and
uploads nothing.

The merge rules on both sides:

- `latest` is the highest version by SemVer precedence (numeric identifiers as numbers, so `1.0.0-beta.10` is newer
  than `1.0.0-beta.2`, and a release is newer than its pre-releases), not the version a run happened to publish. The
  pack's name, summary and thumbnail follow `latest`.
- `withdrawn` is never cleared by a publish, whether of a new version or the same one again. In this repo only the
  workflow's manual `unwithdraw` input lists a pack again. In the registry a deleted `packs/<id>.yaml` drops the
  pack, and adding the file back lists it again; a pack the other publisher withdrew stays withdrawn.

**One publisher per pack id (2026-11-13).** Every entry carries `"source": "game"` (this repo's `publish-packs.yml`)
or `"source": "registry"` (the registry's `publish.yml`). An entry without `source` was written before the field
existed, by this repo, so both sides read it as `"game"`.

- A publisher writes its own `source` on every entry it publishes, and refuses to publish (or, here, `unwithdraw`) an
  id whose entry has the other source. The run fails before it uploads anything: this repo checks the public
  `index.json` in its build job (`scripts/check-pack-ownership.mjs`, no secret needed), the bucket's copy again in its
  publish job before the upload, and the merge (`upsertPackIndex`) refuses it as a last line.
- Withdrawing touches only the writer's own entries: the registry drops only `"registry"` entries whose
  `packs/<id>.yaml` is gone, and this repo's `unwithdraw` only lists its own packs again.
- Moving a pack from this repo to the registry is the registry's `adopt: game` (above); nothing else changes a
  `source`.

### 11.6 The store screen

The store screen is **Extras ▸ Mod Store**. Like every other screen, it's drawn in Phaser with the `Mc*` widgets.

- **Browse:** tabs for All, Heroes, Scenarios, House rules (§11.11) and Installed. Each pack is a tile with its thumbnail, name, creator,
  kind, size and state: Install, Installed, Update, Needs app update or Withdrawn.
- **Pack page:**
  - the pack's cards as a gallery, with the hover popover on desktop;
  - its description, credits and permission;
  - its size, its version and what it needs;
  - Install, Update and Remove.
- **Install:** a progress bar shows while the zip downloads and unzips **in a worker** (offload-the-main-thread
  rule). A failed install leaves nothing installed (§7.2.3).
- **Input:** every press uses `onTap` or `McButton`, never a bare `pointerup`, and no control sits on a scrolling
  region. Every control is reachable with a controller, with its glyphs shown.
- **Screenshots:** at the five sizes (iPhone SE, Pixel, tablet portrait, tablet landscape and desktop).

Installed packs then show in the hero and scenario pickers with a small "Custom" badge (§7.4).

### 11.7 Build order

Each step is its own commit on #489's branch, pushed as soon as it lands. All of this goes on #489's branch (the
owner, 2026-11-10).

1. This section.
2. The mod SDK: the schema, `validate`, `build` and the sample pack under `content-packs/`, with tests.
3. The `PackStore` (IndexedDB) and the zip install worker, with tests.
4. The store screen, running from a local `index.json` built from the sample pack.
5. Wiring an installed pack into the pool, the pickers and the engine worker (§7.4). This is the largest step, because
   the app's pool is a constant fixed at build time today.
6. `mc-pack test` (headless smoke games), and the SDK's npm and tarball builds.
7. The registry repo with its check and publish workflows, and the template repo.
8. Once §11.8 is done, switching the catalog address to `packs.<domain>`, then Gwenpool as the first real pack.

### 11.8 The owner's Cloudflare and npm steps

The owner does these steps while the code is built. The code doesn't wait on them.

1. Buy a domain without "Marvel" in it through Cloudflare Registrar, so its DNS is already on Cloudflare.
2. Turn on R2 and create the bucket `mc-packs`. R2 asks for a payment method even on the free tier.
3. In the bucket's settings, connect `packs.<domain>` as its custom domain, and leave the `r2.dev` URL off.
4. Add a CORS policy that allows `GET` and `HEAD` from the site's address and from `http://localhost:5173`.
5. Create an R2 API token with Object Read & Write, scoped to `mc-packs`. Add its values as the Actions secrets
   `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID` and `R2_SECRET_ACCESS_KEY` on `marvel-champions-mods`.
6. Create an npm organization for the SDK's scope. Once the package exists on npm, add trusted publishers in its
   Settings ▸ Trusted Publisher (GitHub Actions, this repository, "Allow npm publish" ticked): one with the workflow
   filename `release-on-merge.yml`, and one with `mod-sdk.yml` for a release published by hand. No npm token.

7. Add the same three R2 secrets to this repo too, and the repository variable `PACKS_BASE_URL`
   (`https://packs.<domain>`), for `publish-packs.yml`, which publishes the packs under `content-packs/` (§11.4).

R2's free tier covers 10 GB of storage, 1 million writes and 10 million reads a month, and egress is free. The 30
community packs come to about 150 to 200 MB (§10), so even every version of every pack stays far under the limit.

### 11.9 Pack code never sees a secret (2026-11-13)

`mc-pack validate`, `build` and `test` import the pack's `abilities/index.ts` (with jiti) in their own process. That is
running the pack author's code, with everything the process can reach: files, environment variables, the network. The
CLI's help and the SDK README say so. The workflows are built around it:

- **This repo's `publish-packs.yml`:** the `build` job runs `mc-pack build` with a read-only token, no secrets and a
  checkout that keeps no credentials, and hands the staged packs on as an artifact. The `publish` job (the `store`
  environment) holds the R2 secrets, installs nothing and runs no pack code: it uploads the staged files and runs
  this repo's own index scripts, which use Node built-ins only. The two publish gates (§11.4's approval gate, §11.5's
  one publisher per pack id) run before any upload: the approval gate in the `build` job (`mc-pack validate
  --publish`), the ownership check first in the `build` job, before any dependency is installed or any pack code runs,
  on the public `index.json`, and again in the `publish` job on the bucket's copy.
- **This repo's `mod-sdk.yml`:** the `build` job builds the SDK tarball and smoke-tests it on the sample pack with no
  secrets; the `publish` job attaches the tarball to the release and publishes it to npm through trusted publishing (the
  run's OIDC token, no npm secret), and runs no pack code.
- **The registry's `check.yml`** runs a submitted pack's code with a read-only token and no secrets, and its
  `publish.yml` builds in a job without secrets; only its `upload` job has the R2 secrets, and it runs no pack code.

`scripts/check-workflow-secrets.mjs` (in both repos; here run by `pnpm test:scripts`, in the registry by its CI)
fails if a job that runs pack code (`mc-pack`, `smoke:dist`, `build-entry.sh`) references `secrets.`, runs in a
deployment environment, has a write permission or keeps its checkout token, or if a job in the same workflow that
holds secrets installs dependencies. It also checks the GitHub token step by step: in a job that runs pack code, no
step that runs pack code or installs dependencies may have `GH_TOKEN`, `GITHUB_TOKEN` or `github.token`, the job's own
env may not have one, and no step may use one after pack code ran (a fetch with the token goes first); and every
checkout in a workflow that runs pack code sets `persist-credentials: false`.

### 11.10 Campaigns

A pack may carry campaigns, as data only (no engine change). Each file in `campaigns/*.json` is one `PackCampaign`:

```jsonc
{
  "id": "<pack-id>-<name>", "version": "1", "name": "…", "description": "…", "tagline": "A story in two issues",
  "definition": { /* the engine's CampaignDefinition: campaignId === id, version === version */ },
  "record": { "scenarioIds": ["…"], "campaignSetIds": [], "prohibited": { … } }, // the @mc/content Campaign shape, minus box fields
  "story": { "blurb": "…", "rosterBanner": "…", "issues": [{ "nodeId": "…", "title": "…", "villain": "…", … }], "finale": { … } },
  "art": { "cover": "art/cover.webp" } // a file of the pack, never a base-game picture
}
```

`record.scenarioIds` lists the nodes' scenarios in order; each is a scenario of the pack, a base scenario or one of a
required pack's. `story` mirrors the data fields of the client's `CampaignStory` and `IssueStory` (no art, no
functions); a campaign without one gets the client's plain wording. `validatePack` checks the id (the pack's prefix, not
a base campaign's, `definition.campaignId` and `version` matching), that instruction, log field and node ids are
unique, that every field a step reads or writes is declared, that conditional instruction keys are the instructions'
ids, that every in-game effect and node rule passes the DSL validator (including the `campaignLog` read checks), that
literal card ids and campaign sets resolve, that the definition is plain JSON, and that the story's node ids exist.
`requires.dslFeatures` covers the campaign's instructions too (`campaign:<op>`, `effect:*`, `expr:campaignLog`).

`art.cover` is the campaign's picture on every campaign screen: whole on The Saga and the cover page, faded behind the
others. Use an upright full-page picture that fills its frame, like the official boxes' (the store's `cover` is the place for
a picture of the box itself); it may be one of the story's comic pages. A campaign without one shows its last scenario's
villain picture (`pictures.villain`), else its first letter. The pages about one issue show that issue's villain, by the
same `pictures.villain` of its scenario's pack.

**Pictures to earn (`art.extras`).** A campaign may give away pictures. Each joins Extras ▸ Artwork locked, with what
opens it, and opens once a run of this campaign has won that issue, or the campaign:

```jsonc
"art": {
  "cover": "art/cover.webp",
  "extras": [
    { "file": "art/pages/06-c2-4.webp", "title": "The Baxter Building", "at": { "after": 1 }, // once issue 1 is won
      "credit": "Fantastic Four #35 (2021)", "translations": { "es": { "title": "El Edificio Baxter" } } },
    { "file": "art/pages/28-c7-1.webp", "title": "Doomquest", "at": { "end": true } } // once the campaign is won
  ]
}
```

`after` is an issue number, as in `comic` below. `credit` and `translations` are optional; `mc-pack validate --publish`
needs `permission.languages` to cover each translation's language. Each `file` is a `.webp` picture of the pack, listed
once here; it may also be one of the story's comic pages. A picture for an issue also opens once the campaign is won,
but not by an issue whose own text ends the campaign as lost. The pictures are listed while the pack is on, and runs won
before the pack listed them count. An adjusted run opens nothing, and the game's own extras still open only with its own
campaigns. An older app leaves the list out.

**Story comic pages (#1227).** A `story` may carry `comic`, the campaign told as comic pages in the comic reader, the way
the base boxes show `art/campaigns/<id>/pages/`. It is a list of groups, each a point in the campaign and its pages in
reading order:

```jsonc
"story": {
  "blurb": "…",
  "comic": [
    { "at": { "before": 1 }, "pages": [ // before issue 1's scenario: the opener
      { "file": "art/pages/01-c1-1.webp", // width and height are filled in by `mc-pack build`
        "credit": "Fantastic Four (Marvel, 1961) #1 · Stan Lee, Jack Kirby" }, // credit is optional
      { "file": "art/pages/01-c1-2.webp" } ] },
    { "at": { "after": 2 }, "pages": [ … ] }, // after issue 2 is won: its Aftermath
    { "at": { "end": true }, "pages": [ … ] } // after the campaign: the Finale
  ]
}
```

`before` and `after` are issue numbers: a node's 1-based position in the definition's graph, 1 to the node count. They
will need node ids instead once choice graphs exist. Groups at one point read in the order listed; the Finale's "read
the page" opens the end pages. Each `file` is a `.webp` picture of the pack, listed in `pack.json` and used once in the
whole story, at most 3200 pixels tall. It is shown whole, fitted into the reader's frame rather than panned across, with
the page's own lettering (the reader draws no captions of its own over it). `mc-pack build` writes each page's `width`
and `height` from the file's header (a size you write is kept, and `validatePack` requires the built pack to have both
and checks them against the file). A `credit` is printed on screen under the page counter in the comic reader (the
opener and the Aftermath read) and over the Finale's page; the Run and Rewind screens show a page's picture as a crop
without it. The pictures are served from the installed pack like its cover, read ahead when the pack loads; a page
whose picture is missing draws nothing and never blocks play. A pack that uses `comic` declares the feature
`campaign-story:comic` in `requires.dslFeatures` (an older app refuses it rather than playing the campaign without its
pages). A story without `comic` is unchanged.

**Story in other languages (#1275).** A `story` may carry `translations`, its words in the game's other languages by
language code (`es` for now; English is the story's own fields):

```jsonc
"story": {
  "blurb": "The first family returns.",
  "issues": [{ "nodeId": "n1", "title": "The Coming of Galactus", "villain": "Galactus", … }],
  "translations": {
    "es": {
      "blurb": "La primera familia regresa.",
      "rosterBanner": "…",
      "issues": [{ "nodeId": "n1", "title": "La llegada de Galactus", "briefing": { "speaker": { "kind": "narrator" }, "text": "…" } }],
      "finale": { "headline": "Fin", "heroLines": ["…"] }
    }
  }
}
```

A translation may give the campaign's `tagline`, `blurb`, `rosterBanner`, `issues` (by `nodeId`: `title`, `villain`,
`blurb`, `briefing`, `aftermath`, `rewindTaunt`) and `finale` (`caption`, `headline`, `villainLine`, `heroLines`). Every
field is optional: the game reads the player's language and falls back to the English field for anything a translation
leaves out, as it does for the base boxes. A translated line is a whole line (`speaker` and `text`), so an npc's name
can be translated too. `comic` pages are pictures and are the same in every language. `validatePack` checks each
translated field the way it checks the English one, that the language is one the game has, that every `nodeId` is a node
of the campaign with an English issue in `story.issues` (once per language), that a translated `finale` has an English
`finale` to translate, and that no other field is translated. A pack that uses `translations` declares the feature
`campaign-story:translations` in `requires.dslFeatures` (`mc-pack build` writes it). A story translation is a
translation of the creator's work, so `mc-pack validate --publish` requires `permission.languages` to cover its
language, as it does for card pictures.

Between-games carry-over works as in the base campaigns. `setAsideCards` (in a Setup or Victory instruction, not a log
upgrade) brings cards from outside the game, set aside and ownerless, for a paired in-game instruction to pick up by
name: `grantOwnedCards(encounterSetAside(query("ally", { name })), "hand", superlativePlayer("lowest", remainingHpOf(identityOf(thatPlayer)), { ties: "first" }))`
puts an ally into the hand of the player with the fewest remaining hit points, a `chooseCards` per seat followed by
`putIntoPlay(chosen(slot), thatPlayer, { controllerStated: true })` lets each choose a card to put into play under
their control (`copies: { "kind": "seatCount" }` sets one aside per seat), and `selectCards` plus `putIntoPlay` puts an
upgrade into play. A literal card id must be a card of the game, a required pack or the pack itself.

Expert campaign rules work too. An instruction or log field may carry `whenModes: { "expertCampaign": true }`; a
per-seat `remainingHp` field written by `{ "kind": "remainingHitPointsCappedAtBase" }` in a `record` step and read by
`setRemainingHitPoints(campaignLogValue("remainingHp", { seat: thatPlayer }), identityOf(thatPlayer))` at the next setup
records and restores hit points; a flag written from `{ "kind": "atLeast", "of": { "kind": "cardsDefeated", "name": "…" },
"amount": 1 }` gates a "heal all remaining damage" instruction (`heal(damageOn(identity), identity)`); a Defeat
instruction with `endCampaign` ("the players lose the campaign") needs `loss.retry: "byInstruction"`, because `"free"`
skips every Defeat block (refused with a sentence); and an `elimination` policy lets a defeated player sit out the
Victory steps, its `rejoinAtPrintedHitPoints.field` a declared per-seat number field. `mc-pack test` plays the
campaign in normal mode, so a gated instruction is not exercised by it.

A seat can switch hero mid-campaign ("add the Namor hero pack to the campaign pool; if desired, a player may switch
their hero with Namor for the rest of the campaign"). `{ "kind": "offerHeroSwitch", "seat": "each", "identity":
"<hero identity card id>", "record": [{ "field": "remainingHp", "value": 11 }] }` offers the hero to each seat (or `"self"`
inside a `forEachSeat`) that does not already play it; nothing changes until the player takes it. In the Dossier's Heroes
tab the seat then has a "Switch to <hero>" button, which opens the deck builder with an empty deck for the new hero
(aspects, set cards and the usual deck rules); saving it makes the switch. The seat's identity and deck are replaced,
its per-seat log fields (which belonged to the old hero) are cleared, and `record` writes the fields the booklet records
for a switching player (a per-seat field of the matching type: a number, a flag or text). No official rule covers a
switch mid-campaign (the official campaigns forbid one), so the pack chooses what happens to the cards the campaign
added to the seat's deck with `"keepGrants"`: `"legal"` (the default) keeps each one the new hero's deck may hold (a
player card of any aspect that is not another hero's card or the new hero itself, with a copy left under its limit after
the copies the player chose, or a campaign card, scenario card or obligation that is not the new hero itself) and drops the rest;
`"none"` drops them all; `"all"` keeps them all, legal or not. Kept cards go into the new deck as they were given (a
reward the player had left out stays out). Any per-seat
field a later setup reads (such as recorded hit points in an expert campaign) must be in `record`, or it reads as 0. The
offer stays open until it is taken, and is refused while an issue is composed. "If there is no Namor player" is
`{ "kind": "not", "of": { "kind": "seatPlays", "identity": "<id>" } }` as an instruction's `when` (either face of the
identity matches). The hero's pack must be one the campaign pack requires (`requires.packs`), so its cards are in the
pool. `validatePack` checks the identity, the seat and the record's fields.

A pack scenario's `setupVariants` (Doom Mode, #1194) show on the campaign Briefing as a toggle per variant (in the modes the
issue is played under), off by default; the choice is kept on the run for that issue only and dropped when its game is
folded, so a retry starts with it off. The expert campaign toggle is offered on a pack campaign's cover once a standard run
of it has been won, as for a base campaign. A scenario's `mainSchemeModularSets` with a `recommendedChoice` (the booklet's
fixed pick) is applied to a campaign game without any choice; one without it draws seeded at random.

Putting an obligation into the villain's game area is not part of this (it is its own gap, issue #1198).

First version limits, each refused with a sentence naming it:

- the graph is `linear` and every node's scenario is `fixed`;
- no market or shop (the `spend` op, Unit Cost filters), no roles, no `composition` (villain or set choice between
  games), `requiredModularSetIds` or per-seat sets;
- `mc-pack test` plays a pack campaign with a base precon; a custom hero may still join it in the game (§7.4).

`mc-pack test` plays each campaign through the real campaign runner with a base precon: between-games setup, a played
game, the result folded into the log, at every node until the campaign ends. A loss is allowed (the loss policy runs, then
a staged win advances the run so later nodes are still covered); an engine error, a stuck game or a campaign that writes
none of its log fields fails. What it cannot cover, and `mc-pack test` says so in its notes: the greedy driver loses even the Core scenarios, so a Defeat block runs only when a game is lost and a node it always wins never runs one; optional between-games choices are declined and every other choice takes its first options; an instruction behind a `when` gate or mode that is false in these runs is not exercised; and after a loss the next node is reached by a staged win (the lost game's own log writes are not folded twice). `failOnAlwaysLost` (off by default, because the driver loses everything) makes a campaign fail when every seed loses at the same node. `content-packs/sample-scenario/campaigns/sample-scenario-crisis.json` ("Clockwork Crisis",
two nodes, a number and a flag written between games and read by a game's setup) is the example. A client lists packs'
campaigns with `packCampaignRecords(packs)`, finds a definition with `packCampaignDefinitionOf(packs, id)` (the campaign
service's `definitionOf`), and builds a node's game with `campaignGameWithPacks(start, packs)`.

### 11.11 House rules (2026-11-13)

The owner's decisions: a house-rule mod is its own pack kind, `house-rule`, with its own **House rules** tab in the
store. A house rule adds no card and no ability: it changes official cards, as data, and is switched on per game.

```jsonc
// pack.json
"kind": "house-rule",
"houseRule": {
  "traitAdditions": [{ "code": "01001a", "traits": ["Web-Warrior"] }, { "code": "14001b", "traits": ["Mutant"] }],
  // or, instead of (or beside) traitAdditions:
  "enablesMode": "balanced"
}
```

- **Faces.** The rule's rebuilt card faces are its ordinary pictures, `cards/<lang>/<code>.webp`, filed under the
  official face code they rebuild (`01001a`, an alter-ego's `14001b`, a scheme stage's `16107b`). So the language
  fallback, `preview.json`, `thumb.webp` (the first face) and the client's pack art work as for any pack. They show
  only while the rule is on, in that game.
- **`mc-pack validate`** checks: `houseRule` on a `house-rule` pack only, and required there; no cards, abilities,
  decks, scenarios, encounter sets, campaigns or `altArt`; each trait addition's code is an official face (a card id,
  or a hero identity's `b` alter-ego) listed once, with at least one trait; the fields are only `code` and `traits`
  (additions only, nothing is removed); `enablesMode` is a known mode; the rule does something; every picture's code is
  an official picture code (`officialCardsByPictureCode`, from the cards' own scans).
- **Trait additions** (`traitAdditions`): the rule is a toggle in Table setup ("House rule: Lost Traits"). On, the game
  carries the pack (`SessionConfig.houseRules` lists it, `withLoadedPacks` embeds it in `SessionConfig.packs`), and the
  game's pool has the traits added (`applyTraitAdditions`) before the engine starts: the engine is unchanged and reads
  them as printed. The browsing pool (`currentPool`) never applies them. A trait is written as printed and normalized
  like any other (`trait`); the content has no translated traits yet, so a Spanish name lives only on the Spanish face.
- **Modes** (`enablesMode: "balanced"`): the rules are the game's own scripted Balanced option (issue #609); the pack is
  what offers it. Galaxy's Most Wanted asks Normal or Rebalance only with the pack installed and loaded. A run signed
  Balanced carries `modes.campaign.balanced` and plays its rules with or without the pack. With the pack, its faces
  replace the old edited scans for the Balanced cards on screen (a toggle's cards only with that toggle on; a second
  version of a scan it does not rebuild keeps its scan); without it, the old scans show.
- **Which faces show (2026-11-13 review).** A rule shows a rebuilt face only for a card it owns: for `traitAdditions`,
  a picture whose code is a listed addition (an identity's alter-ego `b` included); for `enablesMode: "balanced"`, only
  the Balanced campaign's own cards (`BALANCED_FACE_CODES`: the Balanced scans plus the fixed schemes' stage codes
  16107a/b). `mc-pack validate` refuses any other picture code, and the client ignores one (`houseRuleMayRebuild`). A
  trait rule's faces show only when the installed pack's version is the one embedded in the game; otherwise the
  printed face shows. A pack cannot carry both `traitAdditions` and `enablesMode` (the runtime reads a mode pack as a
  mode only): make two packs.
- **Progression.** A house-rule pack is not custom content: a game played with one counts like a Balanced campaign does
  (`isCustomSave` skips house-rule packs). Owner decision (Quin, 2026-11-13): house-rule games count for progression
  like any game. Follow-up, issue #689: house-rule packs that replace official cards, and GMW Fixes carrying the
  Balanced rules itself (today the rules are the game's own scripted Balanced option and the pack only offers it).
- First version limits: trait additions only on a card's front or a hero identity's alter-ego (no flip sides, no
  three-sided identity's inside form); house rules are offered in Table setup, not inside a campaign run.

The repo's two: `content-packs/community/lost-traits-bf` (Lost Traits, trait additions) and
`content-packs/community/gmw-fixes-gg` (GMW Fixes, `enablesMode: "balanced"`).

### 11.12 Mod achievements (2026-11-13)

The owner's decisions: mods get achievements, and **no mod achievement awards points**, built in or pack-defined, so
mods never move a rank or lifetime points. They live in a Trophy Room family called **Mods**, and earning one shows the
ordinary achievement toast.

- **Built in** (`progression/mod-achievements.ts`): installing mods (1, 5, 10, one of every kind), playing and winning
  with a community hero, beating a community scenario's villain, a community campaign, two community heroes in one game,
  a house rule on (and Lost Traits specifically), an Expert win with community content, and win counts. Each is 0 points.
- **Read from custom games.** Base progression skips a custom-content game (`isCustomSave`), so base `factsOf` never sees
  one. The mod facts read the same save rows separately (`modFactsOf`): every finished (won or lost) real game, custom or
  not, feeding only the Mods family. Base stats, points and rank are unchanged by custom games; a test pins that.
- **Installs are the one stored fact.** An uninstalled pack leaves nothing in the saves, so each installed pack is noted
  once (`mc-mod-installs`, `{ <pack id>: <kind> }`, synced with the other progress keys) the first time the pack store
  lists it. Removing a mod never takes an install achievement back.
- **Pack-defined**: `pack.json` carries `achievements: [{ id, name, description, when }]`, data only, no code:

  ```jsonc
  "achievements": [
    { "id": "sentinel-rising", "name": "Sentinel Rising", "description": "Win a game with Sample Sentinel.",
      "when": { "win": true, "hero": "x.sample-hero.01a" } }
  ]
  ```

  `when` has exactly one **measure** and any **filters**:

  | Measure               | Meaning                                          |
  | --------------------- | ------------------------------------------------ |
  | `win: true`           | win one game                                     |
  | `play: true`          | finish one game, won or lost                     |
  | `gamesWon: N`         | win N games (1 to 1000)                          |
  | `gamesPlayed: N`      | finish N games, won or lost (1 to 1000)          |
  | `campaignWon: "<id>"` | win one of the pack's own campaigns (no filters) |

  | Filter              | Meaning                                                                           |
  | ------------------- | --------------------------------------------------------------------------------- |
  | `hero: "<card id>"` | the game seats this hero (a hero identity card of the pack, e.g. `x.my-pack.01a`) |
  | `villain: "<id>"`   | the game's scenario is this one of the pack's scenarios                           |
  | `expert: true`      | the game was played on Expert                                                     |
  | `houseRule: "<id>"` | the game switched the pack's own house rule on (a trait-addition house-rule pack) |

  A game counts only if it carries the pack (`SessionConfig.packs`), so one pack's achievements are never earned by
  playing another's. Limits: at most 24 per pack; `id` lowercase letters, digits and dashes (48 characters), unique in
  the pack and scoped by the game as `pack:<pack-id>/<id>`; `name` 48 characters; `description` 160.

- **`mc-pack validate`** checks the list's shape and size, each entry, ids unique, and that every `hero`, `villain`,
  `campaignWon` and `houseRule` names the pack's OWN content (a hero identity of the pack, one of its scenarios, one of
  its campaigns, its own id on a house-rule pack with trait additions). `mc-pack build` carries the list into the built
  `pack.json` and `preview.json`.
- **Where they show.** The Trophy Room's Mods family lists the game's own first, then a heading per installed pack with
  its achievements. A pack that is no longer installed is listed only for what was earned from it (read from the copy
  its games embedded), under the pack's name. The pack's Mod Store page lists them with a note that they give no points.
- The template repo (`quincarter/marvel-champions-mod-template`) needs the same `achievements` example in its sample
  pack's `pack.json`.

### 11.13 Built-in content as packs (2026-11-13)

The pattern, the steps to move a wave, what is left and the gaps found are in
[`docs/builtin-content-packs.md`](builtin-content-packs.md); this section is the summary.

The base game's products are being defined the way a store pack is, one product at a time, so the SDK proves itself
on content we already trust and each product's folder is a worked example. Every product has moved: the Core Set and
waves 1 to 11, 64 packs (`BUILTIN_PACKS`).

- **One product is one built-in pack** (`packages/cards/src/builtin-packs/define.ts`): a manifest (the product's set
  code as its id, its kind and its `@mc/content` product record), its cards, encounter sets, scenarios and precons,
  and the abilities that script its cards. The field names are `PackInput`'s, so the SDK's aggregation
  helpers (`customContentOfPacks`) take a built-in pack as they take an installed one. Each product
  defines itself in its own `pack.ts` (`core/pack.ts`, `wave<N>/<product>/pack.ts`) with `defineBuiltinPack`, which
  refuses another product's card, precon, scenario or set, and a script for a card the product doesn't have. A
  script a rule grants (`gainsAbility`) is named by no card record, so it counts as the card its `<card code>.<slug>` id
  names, the way a store pack's ability ids are checked. A campaign box (`trors`, `gmw`) is kind `campaign`; its
  campaign definition still lives in `packages/cards/src/campaigns/` and isn't part of the pack yet.
- **Still compiled into the app.** A built-in pack's data is the generated `@mc/content` modules and its abilities are
  the `@mc/cards` modules, imported at build time as before; nothing is JSON on disk or loaded at runtime, so startup
  doesn't change. Card codes, ability ids and deck ids keep their MarvelCDB form (`01001a`), so saves and replays are
  untouched.
- **The registries come from the packs.** `CORE_ABILITIES` is the Core pack's abilities. Each later pack carries the
  reprint aliases its cards use (`abilitiesForCards` over the wave's alias layer), so the packs together hold every
  script of the wave 3 pool, which takes in waves 1 and 2. Each wave's registry still merges its earlier layers, its
  reprint aliases as one layer, then each pack's own scripts (`ownScriptsOf`), in the order they merged before, so
  every registry is identical to what it was.
- **The SDK checks them.** `validateBuiltinPack` (`@mc/mod-sdk`) runs the card, ability, DSL-feature, deck, encounter
  set and scenario checks `validatePack` runs on a store pack, minus the ones about `x.` codes, ids and files, plus
  the cross references: a scenario's sets (`validateScenarioEncounterSets`), villain and main scheme, a card's
  encounter set, an identity's obligation and nemesis set, and a precon's cards. They resolve only against the pack
  and the built-in packs it `requires` (Core plus its declared dependencies, in CI), so a script dropped from a pack
  is reported as unscripted. CI runs it on every built-in pack with no defects and no unscripted abilities
  (`builtin.test.ts`).
- **Games from the packs.** `builtinGameDeps(BUILTIN_PACKS)` is the engine's deps from the packs alone, and a game of
  each wave played on it matches one played on that wave's own deps (waves 1 to 3) or the playable pool's (waves 4 to 11) move for move. `scenarioWithPacks` stays for
  installed packs: it treats its packs as custom content and refuses base-game ids, so built-in scenarios are still set
  up by the wave builders (`wave1Scenario` … `wave11Scenario`, `playableScenario`) until the plan's named setup
  recipes exist.
- **Next:** the client's pool (`POOL_CARDS`, `POOL_DEPS`) can be assembled from `BUILTIN_PACKS` with the merge
  helpers installed packs use (gaps in `docs/builtin-content-packs.md` §4).

### 11.14 Alternate identity printings (issue #1186, 2026-12-03)

Some community heroes ship a second printing of an identity that is not just alternate art: The Thing's Guardian
printing changes the hero face's traits, and the Future Foundation faces of She-Hulk, Wolverine, Black Panther and
Spider-Man change the stats, hand size, hit points, traits, text and hero ability. A printing replaces the **hero face**,
and the alter-ego face too when it prints one (`alterEgo`, below); the obligation, the nemesis set, the deckbuilding
rules and the rest of the deck stay the identity's own. The player picks a printing per deck in the deck builder; the deck stores it (`Deck.identityPrinting`),
and the game, a save, a replay, a campaign and a live room all seat that printing.

A printing (`IdentityPrinting`, `@mc/content`) has its own card code under the pack's prefix, a display `name`, and the
fields it changes; every field it leaves out keeps the main printing's. `hero` is any part of a hero face (`faceName`,
`atk`, `thw`, `def`, `handSize`, `traits`, `keywords`, `text`, `abilities`, `statStars`, `schemeIcons`); its
`abilities` and `keywords` replace the main face's lists whole. `hp` and `subtitle` are the identity's. The printing's
abilities are scripted under its own code (`<printing code>.<slug>` in `abilities/index.ts`), and its hero face picture
is `cards/<lang>/<printing code>.webp`.

**Paired printings.** A printing printed as a pair of faces (The Thing's Guardian printing: `01c` hero, `01d`
alter-ego) gives `alterEgo`: the alter-ego face's own code (`id`, under the pack's prefix like the printing's) and any
alter-ego face fields it changes (`faceName`, `rec`, `handSize`, `traits`, `keywords`, `text`, `abilities`,
`statStars`, `schemeIcons`; `abilities` and `keywords` replace the main face's lists whole). Its picture is
`cards/<lang>/<alterEgo.id>.webp`, so when the seat flips to alter-ego the paired face follows the choice; the hover,
Inspect and the generated face read its fields. Without `alterEgo`, the alter-ego face and picture are the main
printing's.

```jsonc
"alternatePrintings": [
  { "id": "x.the-thing-dh.01c", "name": "Guardian",
    "hero": { "traits": ["FANTASTIC FOUR", "GUARDIAN", "STONE"] },
    "alterEgo": { "id": "x.the-thing-dh.01d" } }, // same data as the main alter-ego: only the picture differs
]
```

Two shapes, by who owns the identity:

```jsonc
// 1. The pack's own identity: on its card record (cards/x.ff-thing.01a.json).
{
  "id": "x.ff-thing.01a",
  "type": "hero_identity",
  // ...the main printing...
  "alternatePrintings": [{ "id": "x.ff-thing.01g", "name": "Guardian", "hero": { "traits": ["GUARDIAN", "FANTASTIC FOUR"] } }],
}

// 2. An identity the pack does not own (a base-game hero): one file per printing in printings/, built into
//    data/printings.json and named by contents.printings.
// printings/x.ff-future.10f.json
{
  "identityCardId": "01001a",
  "id": "x.ff-future.10f",
  "name": "Future Foundation",
  "hp": 11,
  "hero": {
    "faceName": "Spider-Man",
    "atk": 2, "thw": 2, "def": 3, "handSize": 5,
    "traits": ["FUTURE FOUNDATION"],
    "keywords": [],
    "text": { "printed": "Action: ...", "current": "Action: ..." },
    "abilities": [{ "id": "x.ff-future.10f.lab-work" }],
  },
}
```

- **Pool.** A pack's `printings` are merged onto the identity they name when the pool is built with the pack installed
  (`withPackPrintings`, from `cardPoolWithPack`, `cardPoolWithPacks` and `scenarioWithPacks`), so the deck builder lists
  them (`identityPrintingChoices`). A game that seats one carries the pack (`packsUsedBySeats`), and a live-room deck
  names it among its mods.
- **Seating.** The seat's `identityPrinting` reaches the engine as `PlayerSetup.identityPrinting`; `createGame` puts the
  printed record (`withIdentityPrinting`) in the game's card pool, so every rule reads the printing as printed, and the
  state records it in `PlayerState.identityPrinting`. A printing the identity lacks is refused.
- **`mc-pack validate`** checks: a printing has its own code under the pack's prefix, not any card's or another
  printing's; a name; valid values for every field it gives; ability ids not on the alter-ego or another hero form; an
  `alterEgo` with its own code under the pack's prefix (unique like a printing's, and the code its picture may be filed
  under), valid alter-ego fields and ability ids not on a hero face; a
  `printings` entry names a hero identity of the base game, a required pack or the pack itself, and one it does not
  already list. A printing's unscripted ability is reported like a card's.
- **Playability.** `unscriptedCards` judges a deck on its chosen printing's abilities.

## Sources

Prices and quotes were read from these pages on 2026-10-30.

- Cloudflare: [Workers static assets billing](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/), [Workers limits](https://developers.cloudflare.com/workers/platform/limits/), [Pages limits](https://developers.cloudflare.com/pages/platform/limits/), [Pages redirects](https://developers.cloudflare.com/pages/configuration/redirects/), [R2 pricing](https://developers.cloudflare.com/r2/pricing/), [R2 public buckets](https://developers.cloudflare.com/r2/buckets/public-buckets/), [Developer Platform terms](https://www.cloudflare.com/service-specific-terms-developer-platform/), [CDN terms](https://www.cloudflare.com/service-specific-terms-application-services/).
- Netlify: [pricing](https://www.netlify.com/pricing/), [April 2026 credit rates](https://www.netlify.com/changelog/2026-04-14-pricing-updates-april-2026/).
- AWS: [CloudFront pricing](https://aws.amazon.com/cloudfront/pricing/), [S3 pricing](https://aws.amazon.com/s3/pricing/).
- Azure: [bandwidth](https://azure.microsoft.com/en-us/pricing/details/bandwidth/), [Front Door](https://azure.microsoft.com/en-us/pricing/details/frontdoor/), [Static Web Apps](https://azure.microsoft.com/en-us/pricing/details/app-service/static/). The Blob and S3 storage prices are from third-party summaries.
- Others: [Backblaze B2](https://www.backblaze.com/cloud-storage/pricing) (its pages disagree on storage, $6.95/TB against $0.005/GB), [bunny.net](https://bunny.net/pricing/cdn/), [Wasabi FAQ](https://wasabi.com/pricing/faq), [Tigris](https://www.tigrisdata.com/pricing/), [DigitalOcean Spaces](https://www.digitalocean.com/pricing/spaces-object-storage), [Vercel](https://vercel.com/pricing), [GitHub Pages limits](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits).
- jsDelivr's restrictions: [github.com/jsdelivr/jsdelivr](https://github.com/jsdelivr/jsdelivr).
- GitHub release asset limits: [About large files on GitHub](https://docs.github.com/en/repositories/working-with-files/managing-large-files/about-large-files-on-github).
