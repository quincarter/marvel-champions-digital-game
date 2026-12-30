# Contributing

Thanks for helping build Marvel Champions: Digital Edition. This guide covers setting up the repo, the checks a change
has to pass, and the conventions the project follows. The roadmap is in the [README](README.md#roadmap), what is playable in
[Current status](docs/project/current-status.md) and how the packages fit together in
[Architecture](docs/project/architecture.md);
the full plan is in [PLAN.md](PLAN.md), and the engineering conventions in [CLAUDE.md](CLAUDE.md).

## Reporting issues

Use the [issue chooser](https://github.com/quincarter/marvel-champions-digital-game/issues/new/choose): there are
templates for a bug report, a feature request and a tested deck request. In the game, Report an issue (the bug icon in
the top bar or on the Title screen) copies or downloads the game log, and the pause menu shows the game's seed, so a
bug can be replayed exactly.

Before filing a rules bug, check the [Rules Reference](docs/rules/mc_rulesreference_v18_compressed.pdf) and
[FFG's rulings](https://hallofheroeslcg.com/latest-ffg-rulings-post-rrg-1-7/).

To talk about the game, ask a question or plan a change before you start on it, join the
[community Discord](https://discord.gg/tCy5tqu46j). Bugs and feature ideas still go to an issue, so they are tracked and the reporter is credited.

## Setting up

You need [Node.js](https://nodejs.org/) (>= 24) and [pnpm](https://pnpm.io/) (>= 12.29). [mise](https://mise.jdx.dev/)
is optional: `mise.toml` pins the toolchain and wraps the `pnpm` scripts.

```bash
git clone https://github.com/quincarter/marvel-champions-digital-game.git
cd marvel-champions-digital-game
pnpm install
pnpm assets:fetch
pnpm dev
```

`pnpm install` also installs the versioned git hooks in `.githooks/` (pre-commit, commit-msg and pre-push).
`pnpm assets:fetch` downloads the card art, music and art (about 2 GB, once per machine; see
[Media assets](#media-assets)). Until the history rewrite in issue #495 lands, `git clone --filter=blob:none` skips the
old media still in the history.

## Checks

```bash
# Lint, format check, YAML lint, changelog fragments, typecheck, unit tests and build, as one command
pnpm check

# Or one at a time
pnpm lint
pnpm fmt:check
pnpm yaml:lint
pnpm changelog:check
pnpm typecheck
pnpm test
```

- **Lint and format**: oxlint (`.oxlintrc.json`) and oxfmt (`.oxfmtrc.json`, 120 columns, otherwise Prettier
  defaults). The pre-commit hook runs both on staged files. Write code to the width; don't reflow by hand.
- **Unit and scenario tests**: Vitest, colocated as `src/**/*.test.ts`. The full suite is large; locally, run the test
  files your change touches (`pnpm --filter @mc/cards exec vitest run <path>`) and let CI run the rest.

### End-to-end tests

`packages/client/e2e/` is a [Playwright](https://playwright.dev/) suite that drives the client through a real browser.
It runs against the **e2e build**: `pnpm --filter @mc/client build:e2e` (`vite build --mode e2e`) builds the client
once into `packages/client/dist-e2e/`, and `vite preview` serves it. It is a production build (`import.meta.env.PROD`
true, `DEV` false) with one switch on, `__MC_TEST_HOOKS__` (`src/build-info.d.ts`), which is also on for the dev server
and Vitest and off in every shipped build. `DEV` keeps meaning a development build. The switch turns on, exactly:

- the test and debug hooks: every `window.__mc*` object (`__mcGame`, `__mcCampaign`, `__mcFocusState`, the screens'
  `__mc*Debug` hooks), the `?screen=` dev jumps and their fixtures (`scenes/boot-dev-jump.ts`,
  `src/store/dev-*.ts`, `campaign/dev-fixtures.ts`), the dev demo scenes (`scenes/scene-table.ts`), and the dev-only
  address switches (`?padfake`, `?padhold`, `?nativelang`, the room previews);
- the Mod Store's local catalog (`public/packs/index.json` in place of the live one, `packs/catalog.ts`), so the Mod
  Store specs read the packs `pnpm packs:fetch` put on disk.

The e2e build also adds the `/src/...` and `/@fs/...` modules specs import in the page, as extra entries the preview
server answers (`vite-e2e-modules.ts`; the build fails if a module a spec names is missing or gets no entry, or if the
build is not a production one). Two dev-only behaviours stay on `DEV` and so follow production in the e2e build: how an
unknown glossary id shows (`view/term-text-model.ts`) and Discord presence trusting unrecorded packs
(`platform/discord-presence.ts`).

Nothing else differs: minification, chunking, the workers and every production code path are the shipped build's. The
other way round is checked on every build: a `vite build` that is not the e2e one fails if any chunk names a test hook
(any `__mc<Name>` identifier, or code from a dev-only file: `src/dev/`, a `dev-*.ts` file or `boot-dev-jump.ts`;
`testHookLeaksIn` in `packages/client/src/dev/e2e-modules.ts`, checked by `vite-e2e-modules.ts`). Name a new hook
`__mc<Name>` and a new dev-only file `dev-<name>.ts`, and the check covers them.

```bash
# Install Chromium once
pnpm --filter @mc/client exec playwright install --with-deps chromium

# Run the suite (builds the e2e bundle first, a minute or two)
pnpm e2e

# Rerun specs on unchanged code without building again
E2E_PREBUILT=1 pnpm e2e <spec> ...

# Debug a spec against the Vite dev server (source maps, edits picked up)
E2E_DEV_SERVER=1 pnpm e2e <spec>

# Reuse an e2e build server you left running on the port (it must serve the dist-e2e/ on disk)
E2E_REUSE_SERVER=1 pnpm e2e <spec>
```

A build run never reuses a server it finds on its port: one already there fails the run, so a leftover dev server or
a preview of an older build can't be tested in place of a fresh build. `E2E_REUSE_SERVER=1` reuses it only after it
proves it serves the `dist-e2e/` on disk (its `e2e-build.json` id).

Every test gets a fresh browser context and page, as Playwright gives it. Add `--trace off` when you are not debugging: traces slow every test down.

It does not run in CI. The pre-push hook runs it on what you are about to push whenever the push changes `packages/`
or `pnpm-lock.yaml`, refuses the push if it fails or if the working tree differs from the commit, and remembers a pass
so the same code is not tested twice. `pnpm e2e:verify` runs the same gate ahead of time. Don't push past it with
`--no-verify`: fix the game or the spec.

### What CI runs

- **CI** (`.github/workflows/netlify-deploy.yml`): lint and format, typecheck, the unit tests in shards, a client
  build, and a Netlify deploy: a preview for each pull request, production for `main`. Its "All checks" job passes
  when everything but the deploy passes, and is the one check the branch ruleset requires. On a pull request it runs
  only the unit-test shards the changed files can affect (`scripts/lib/test-plan.mjs`), and none for a pull request of
  only docs, Markdown or `.claude/` changes.
- **Release on Merge to Main** (`.github/workflows/release-on-merge.yml`): keeps the release pull request current and
  publishes the release when it merges. It runs the tests only before tagging a release; updating the release pull
  request relies on CI's run for the same push to `main`.
- **E2E** (`.github/workflows/e2e.yml`): dispatch only.
- **Deploy the game** (`.github/workflows/game-deploy.yml`): builds the client as the Netlify production build does,
  with `packages/client/cloudflare/game/`'s `_headers` and `_redirects`
  (`pnpm --filter @mc/client game:build:cloudflare`), and deploys it to Cloudflare on one of the two channels below
  (`packages/client/wrangler.game.jsonc`). It deploys the beta site whenever a CI run for a push to `main` ends (a
  `workflow_run`, outside CI's cancellable run, so a newer push can't cancel it); Release on Merge to Main calls it
  for the live game once a release is published. It skips until the Cloudflare secrets below exist, and
  "All checks" ignores it. Pull requests keep their Netlify previews.
- **Deploy the sync Worker** (a job in the CI workflow): deploys `packages/sync-worker` to Cloudflare, production on
  `main` and the staging Worker on pull requests. It skips until the Cloudflare secrets below exist, and "All checks"
  ignores it.
- **Platform builds** (`.github/workflows/pr-platform-builds.yml`): a pull request's native builds, only for the
  platforms it is labelled with (below). None of them is required.

### Deploy channels

The web game has two sites on Cloudflare, so the live site always runs exactly what the installers run and players on
the web and in the apps can share a room:

| Channel     | Address                                   | Worker         | Deploys                                                | Version shown                       |
| ----------- | ----------------------------------------- | -------------- | ------------------------------------------------------ | ----------------------------------- |
| **Release** | https://marvel.champions-digital-game.com | `mc-game`      | when a release is published, built from its tag        | `v1.0.0`, the same as the apps      |
| **Beta**    | https://beta.champions-digital-game.com   | `mc-game-beta` | on every push to `main`, replacing the last beta build | `v1.0.0-abc1234`, with a Beta badge |

- There is one beta site, overwritten in place: a merge never makes a site of its own. Its room version is
  `<version>-<commit>`, so a room tells a beta player from a release player and says they are on different versions;
  its join, watch and replay links point at the beta address, since they hang off the page's own origin. Saves and mod
  packs still see the plain release version, so the beta reads the same saves and installs the same packs.
- The build reads its channel from `MC_CHANNEL` (`release` or `beta`; `packages/client/vite.config.ts`,
  `src/view/app-version.ts`). Netlify previews and local builds have none and keep the `v1.0.0+abc1234` stamp.
- The beta address is set once, as the `beta` environment's custom domain in `wrangler.game.jsonc`. The sync Worker's
  `ALLOWED_ORIGINS` lists it too, and a test (`packages/client/src/site/beta-site.test.ts`) fails if the two
  drift.
- Every deploy run reconciles: it builds GitHub's latest release (for beta, the newest main commit whose CI "Tests
  passed" check succeeded; a newer one still running or failed is passed over) as it stands when the run starts, not
  the tag or commit that started it, and if a newer one arrives during the build it starts a fresh run for it
  (`scripts/lib/deploy-target.mjs`). So a queued, dropped or rerun deploy always ends on the latest. To redeploy the
  latest release, run **Deploy the game** by hand (`gh workflow run game-deploy.yml -f channel=release -f ref=latest`);
  to roll back to an older one, `-f ref=vX.Y.Z -f rollback=true`. A draft release published by hand as a full
  release deploys the live game when it is published.
- **A hotfix ships as a patch release.** Merge the fix to `main` (it reaches the beta site at once), then cut a patch:
  `gh workflow run release-on-merge.yml -f bump=patch` regenerates the release PR as `vX.Y.(Z+1)`, and merging it tags
  the release, builds the installers and, once the release is published, deploys the live game from that tag. Nothing
  reaches the live site any other way.
- The sync Worker is not on these channels: it still deploys from `main`. The landing page
  (https://champions-digital-game.com, `landing-deploy.yml`) deploys after a release is published, twice a day to
  refresh the download stats at `/stats/`, and by hand, but not on a merge. CI builds the site pages on a pull request
  only when it changes a file they are built from (`scripts/site-build-needed.mjs`, which traces the imports from
  `vite.site.config.ts` and the pages and adds the data the config reads; `--list` prints them all). Neither is the old
  Netlify address: with the repository variable `SITE_MOVED` set to `true` (it is), its production deploy is the
  "we have moved" page, not a playable build, so no web build of `main` still calls itself the plain release.

#### If the live address stops resolving

A Workers custom domain belongs to whichever Worker last deployed it, and Cloudflare creates and deletes its DNS record
with it. A deploy that names the live domain under another Worker moves the domain there, and that Worker's next deploy
without it deletes the record. The live site then answers "site not found" while the beta site works.

This happened on 2026-11-29. The first beta deploy after #1068 built `e9dac711`, the newest main commit whose tests had
passed (#1068's own CI run was cancelled by the next merge). That commit's `wrangler.game.jsonc` has no `beta`
environment, so `wrangler deploy --env=beta` only warned (`No environment found in configuration with name "beta"`)
and deployed the top-level config as `mc-game-beta`, live custom domain included. The next beta deploy listed only
the beta domain, and Cloudflare deleted the live record. The site was down from 20:39 UTC until a release redeploy the
next morning.

- **Check it:** look up the live hostname's A record (for example `https://dns.google/resolve?name=marvel.champions-digital-game.com&type=A`;
  add `&cd=1` to skip Google's cached answer). `"Status":3` (NXDOMAIN) with Cloudflare's SOA means the record is gone.
- **Find the cause:** search the **Deploy the game** run logs for a `Deployed <worker> triggers` block that lists
  `marvel.champions-digital-game.com` under a Worker other than `mc-game`, or for the `No environment found` warning.
- **Fix it:** run **Deploy the game** with the release channel (`gh workflow run game-deploy.yml -f channel=release -f ref=latest`).
  It redeploys the latest release to `mc-game`, and wrangler re-creates the domain and its record. Resolvers that
  cached the "not found" answer can take up to 30 minutes to see it.
- It can't recur from that cause on its own, since every main commit a beta deploy can pick now has the `beta`
  environment. It could recur if a deploy runs a config from before #1068, or if anything else claims the domain.

### Platform builds on a pull request

A pull request builds the native apps only for the platform labels it carries. With no label, none of them runs.

| Label     | What it builds                                                                                |
| --------- | --------------------------------------------------------------------------------------------- |
| `Windows` | The Windows 11 installers (`-setup.exe`), as workflow artifacts (`desktop-build.yml`)         |
| `MacOS`   | The macOS `.dmg` for Apple silicon only, as the pre-release `macos-preview-pr-<number>`       |
| `Linux`   | The Linux AppImage, as the pre-release `linux-preview-pr-<number>`, linked in a PR comment    |
| `Android` | The Android APK signed with the release key, as the pre-release `android-preview-pr-<number>` |
| `iOS`     | The unsigned `.ipa` and a Simulator build, as the pre-release `ios-preview-pr-<number>`       |

The previews ship without card pictures, music or full-size art, like a release's installers (#1486): the app downloads the
published media on first launch and keeps what an earlier install downloaded. While [`incoming/`](#contributing-images-and-music)
holds media the app can't download yet, from the pull request or still waiting on `main`, the previews carry their media
instead, and their comments say so (the run's summary, for Windows). New Spanish scans are in neither kind, which the
comment says too: see those on the pull request's web preview, with its cards set to Spanish. A
derived bundle the manifest names but nobody has packed yet only warns in a preview's build log.

- Adding a label builds that platform once, right away; adding any other label builds nothing. Opening a pull request
  that already carries labels builds each of them once. A later push rebuilds nothing, to save Actions minutes (macOS
  bills ten times Linux): to refresh a preview after pushing, remove its label and add it again.
- A build starts only after the tests pass. The CI workflow's "Tests passed" job succeeds when lint and format, the
  typecheck and every unit-test job pass, and the platform workflow waits for that check on the head commit. If it
  fails, is cancelled or is skipped, nothing builds. The suite runs once per push.
- The labels are read when the run starts, so re-running a run after labelling picks them up.
- Only the top pull request of a stack builds: one that another open pull request is based on skips its platform
  builds and says so in the "Pick the platforms" job. Push to the top one, or re-run it once the one above it closes.
- Re-adding a label cancels that platform's older build, and its wait for the tests, for the same pull request.
  A build from an older commit never publishes (re-add the label once the new push's tests pass): right before its pre-release, PR comment or desktop artifacts, and
  again after the pre-release goes up, it checks that the pull request's head is still the commit it built. The pre-releases are deleted when the
  pull request closes (`android-preview-cleanup.yml`).
- A fork's pull request gets no secrets or write token: its Android and Linux builds skip, its iOS build keeps a
  workflow artifact only, and its macOS build is unsigned and kept as a workflow artifact only.

## The save-transfer Worker

Settings → More → Save data → **Send to another device** uploads an encrypted save to a small Cloudflare Worker
(`packages/sync-worker`) and shows a code and a QR code; **Receive** on the other device fetches it once. **Sync across
devices** in the same screen keeps a player's devices in step through the same Worker (`/sync`, one `SyncSpace`
Durable Object per player). Opt-in, anonymous global win rates use the same Worker (`/global`, one `GlobalStats`
Durable Object). The Worker runs on Cloudflare's free plan, apart from the Netlify site, so it can never
bill or take down the game. The design is in [docs/cloud-sync-plan.md](docs/cloud-sync-plan.md) and the format in
[docs/save-data.md](docs/save-data.md).

### Running it locally

No Cloudflare account is needed. In a second terminal next to `pnpm dev`:

```bash
pnpm dev:sync
```

That is `wrangler dev`, which runs the Worker and its Durable Objects on `http://localhost:8787` with local storage
under `packages/sync-worker/.wrangler/`. The client's dev build talks to that address unless `VITE_SYNC_URL` says
otherwise. The Worker's unit tests (`pnpm --filter @mc/sync-worker test`) use an in-memory fake and need neither.

### One-time Cloudflare setup (the owner)

Until this is done the Worker isn't deployed, and the game says online transfer is unavailable and points to Export.

1. Create a free account at [dash.cloudflare.com](https://dash.cloudflare.com/sign-up). No payment method is needed.
2. Open **Workers & Pages** once and choose a `workers.dev` subdomain. The Workers become
   `https://mc-sync.<subdomain>.workers.dev` (production) and `https://mc-sync-staging.<subdomain>.workers.dev`
   (pull request previews).
3. **My Profile → API Tokens → Create Token**, use the **Edit Cloudflare Workers** template (all accounts or just
   yours, all zones), and copy the token.
4. Copy the **Account ID** from the Workers & Pages overview (right-hand column).
5. In GitHub, **Settings → Secrets and variables → Actions**: add the secrets `CLOUDFLARE_API_TOKEN` and
   `CLOUDFLARE_ACCOUNT_ID`, and on the **Variables** tab the variable `CLOUDFLARE_WORKERS_SUBDOMAIN` (just the
   subdomain, without `.workers.dev`).
6. Re-run CI on `main` (or merge anything). The deploy job publishes the Worker, and the next web, Android and desktop
   builds point at it.

Optional: to turn on [Turnstile](https://developers.cloudflare.com/turnstile/) bot checks for uploads, create a
Turnstile widget and set its secret with `pnpm --filter @mc/sync-worker exec wrangler secret put TURNSTILE_SECRET`
(add `--env staging` for the staging Worker). The client doesn't send a token yet, so while it is set transfer uploads fail
and so does setting up or joining device sync (the engine calls createSpace on a first sync); leave it off until the
client side lands.

**Kill switch:** set `TRANSFERS_ENABLED` to anything but `"true"` in `packages/sync-worker/wrangler.jsonc` and deploy
(or edit the variable in the dashboard). Every transfer then answers 503 and the game falls back to its export message.
`SYNC_ENABLED` does the same for device sync: the game then says online sync is unavailable and keeps saving on the
device. Each switch leaves the other feature running, with one overlap: "Link another device" (QR or short code) moves
the recovery code through transfer rooms, so `TRANSFERS_ENABLED=false` stops that linking too (typing the recovery
code on the other device still works). `GLOBAL_STATS_ENABLED` does the same for global win rates: uploads wait and the
stats screens say the numbers are unavailable.

The `GLOBAL_STATS` Durable Object needs no setup of its own: its binding and migration are in `wrangler.jsonc` and go
out with the next deploy. A new pack's villains, modular sets and heroes count only once they are in
`packages/sync-worker/src/global-allowlist.ts`: the `global-pool` client test fails until it is regenerated and prints
the command.

## Conventions

- **Branches**: `feature/<descriptive-name>` or `bug-fix/<descriptive-name-and-issue-id>`, off `main`.
- **Pull requests**: describe what a player would see, before and after. Include screenshots for UI changes. Anywhere
  the client shows a card face, desktop mouseover should open the card hover popover; show it in the screenshots.
- **Screen sizes**: check and screenshot a changed screen at each `scripts/shoot-app.mjs --size` preset that matters:
  `se` (the smallest phone we design for), `pixel`, `tablet-portrait`, `tablet` (landscape) and `desktop`. A tablet is its
  own layout, not a small desktop. The e2e suite runs only desktop and phone.
- **Changelog**: every change that lands on `main` carries a [changie](https://github.com/miniscruff/changie)
  fragment. Run `changie new -k <Kind> -b "<one line>"` (kinds in `.changie.yaml`: Added, Changed, Fixed, Engine,
  Content, Docs) and commit the `.changes/unreleased/*.yaml` file with the code. Wait a second between two
  `changie new` calls: fragments are named by kind and timestamp to the second. `pnpm changelog:check` (also run by
  `pnpm check`, the pre-commit hook and CI's "Changelog fragments" check) parses them the way the release job does.
- **Rules accuracy**: the [Rules Reference v1.8](docs/rules/mc_rulesreference_v18_compressed.pdf) is the
  authority, then current errata, then FFG's rulings
  ([transcribed here](docs/rulings/marvel-champions-rulings-post-rrg-1-7.md)). Community sites are pointers, not authorities. Cite
  the RRG page or ruling in a code comment when behavior is not obvious from the card text, and flag a conflict
  between sources in a comment rather than silently picking one.
- **Stacked pull requests**: a batch of related pull requests that touch the same files is opened as a GitHub stack
  with the [`gh stack`](https://github.com/github/gh-stack) extension, each pull request based on the one below and
  merged bottom-up. Only the top of a stack runs its platform builds.
- **Pull request review**: every pull request gets a deep review of its correctness, design and tests, with the findings
  as inline comments ([CLAUDE.md](CLAUDE.md) has the details, under "Every PR gets a deep review"). If you don't use
  Claude Code, a maintainer runs it before the merge.
- **Codex review**: where the Codex plugin for Claude Code is set up, `node scripts/codex-pr-review.mjs <pr-number>`
  posts a second, read-only review to a pull request as inline `[Codex]` comments (CLAUDE.md has the details). It is
  not a rules authority: the Rules Reference and FFG's rulings win.
- **Lit screens**: the menus, lists, settings, lobby, deck and campaign screens are pure Lit custom elements, one folder
  per element (`McThing.ts`, `mc-thing.styles.ts`, `mc-thing.ts` registering the tag, `mc-thing.types.ts`, a README
  and `__tests__/`), styled with constructible stylesheets over the design tokens. See
  [Architecture](docs/project/architecture.md#client-phaser-table-lit-pages).
- **Architecture**: dependencies point one way, `client → cards → engine → content`. The engine never names a specific
  card; card behavior goes through the ability DSL in `@mc/cards`. The client is a view: game state and move legality
  live only in the engine.

## Card data

Card data is ingested from MarvelCDB and normalized into `@mc/content`:

```bash
# Ingest Core Set card data from MarvelCDB
pnpm ingest

# Re-normalize from the committed offline cache
pnpm --filter @mc/content ingest -- --pack core --offline
```

### Card art in other languages

Card scans are a build input in `assets/card-art/`. A card language other than English is a second set in
`assets/card-art-locales/<lang>/`, saved under the English scans' own paths, which `pnpm card-art:localize --lang es`
fetches and pairs by art (`scripts/fetch_card_art.py`). `MC_CARD_LANG=es` builds the client with that set laid over the
English scans, so a card without a Spanish scan keeps its English one; the build decides this and the app never falls
back at runtime. The web build carries every language (`MC_CARD_LANGS`). The installers carry no card scans: the
installed app downloads the language the player picks on first launch (#1486), and the media pipeline's
`card-art-es-fill` bundle holds the English scans Spanish lacks.

```bash
# Refresh the Spanish set
pnpm card-art:localize --lang es

# Run or build the client with Spanish card art
MC_CARD_LANG=es pnpm --filter @mc/client dev
MC_CARD_LANG=es pnpm --filter @mc/client build
```

A pull request's Netlify preview is English. Add the `Spanish preview` label and re-run the deploy job to build it with
the Spanish art instead.

Turning a pack into playable content (data, ability scripts, rules QA, client wiring) follows the per-wave process in
[docs/card-scripting-process.md](docs/card-scripting-process.md) and the wave specs in [`docs/`](docs).

## Media assets

Card scans, the Spanish scans, music and art are not in git. They are zip bundles on the releases of
[quincarter/marvel-champions-content](https://github.com/quincarter/marvel-champions-content/releases), and
[`assets/manifest.json`](assets/manifest.json) names each bundle's release, size and sha256 (issue #495). The folders
keep their paths (`assets/card-art/bundles/cards/`, `assets/card-art-locales/<lang>/`, `music/`, `art/`), so the game,
the Vite card-art copy, Tauri and Capacitor don't know the difference. READMEs, `SOURCE.md` files, `focus.json`, the
TSV manifests and the card backs stay in git.

```bash
# Everything the game uses (every media bundle)
pnpm assets:fetch

# Only some: groups (card-art, card-art-es, card-art-v2, card-art-es-v2, music, art) or bundle names (card-art-aoa, music-scenarios ...)
pnpm assets:fetch card-art music

# Nothing, for engine-only work or a typecheck build
MC_ASSETS=none pnpm assets:fetch
```

The downloads go to one cache per machine (`%LOCALAPPDATA%\mc-assets` on Windows, `~/.cache/mc-assets` elsewhere;
`MC_ASSETS_CACHE` moves it), and each checkout gets hard links to the cached files, so another worktree costs no
download and almost no disk. Because a hard link shares its bytes with the cache, replace a media file (save a new
file over it) rather than editing it in place. (`pnpm card-art` and its subcommands already do; a file edited in place
is noticed and the cache unpacked again, but other checkouts linked to it then report it as a local edit until
`pnpm assets:fetch --force`.) A bundle already installed at the manifest's checksum is skipped
without reading it. A file you changed locally is kept, with a warning, until you publish it or run
`pnpm assets:fetch --force`.

Each bundle is one folder, or for card scans one cycle's packs: a scan's name is its card code, and the code's first
two digits are its pack, so `card-art-aoa` holds the scans whose names start `45` to `49`.

The version 2 style scans (Settings, Cards, Card art style) are bundles of their own, `card-art-v2` and
`card-art-es-v2`, in `bundles/cards-v2/` beside the official `bundles/cards/`, under the same card codes with no suffix
(`bundles/cards-v2/01001a.png`). The one exception is the B side of Kang's three alternate stages, `11007.png` to
`11009.png`, whose A sides end in `a`. The installed app offers them only to a player who turns the style on, and
keeps them current once they are installed; the all-media file has them too.

### Contributing images and music

Anyone can add or replace media through a normal pull request, from a fork too, without access to the content repo:

1. Run `pnpm assets:fetch` so you have the current media.
2. Put each new or changed file under [`incoming/`](incoming/) at the path it belongs at in the repo, keeping its file
   name. A Spanish scan of card 45001a goes to `incoming/assets/card-art-locales/es/bundles/cards/45001a.png`, a battle
   track for Rhino to `incoming/music/scenarios/rhino/battle.mp3`, a hero portrait to
   `incoming/art/heroes/<folder>/<file>.png`. Replacing a file is the same: use the path of the one you are replacing.
   Leave `incoming/.gitkeep` where it is.
3. Run `pnpm assets:fetch` again: it lays the files in `incoming/` over the fetched media, so `pnpm dev` shows them.
   `node scripts/assets-incoming.mjs` lists the bundle each file joins and names any file that has nowhere to go.
4. Commit the files in `incoming/` and open a pull request. Reviewers see them in its diff (and in its preview build,
   for a branch of this repository; fork pull requests get no preview), and CI's "Lint and format" job fails if one
   has nowhere to go (not a media file, or a card scan of a pack
   no bundle lists yet: add its two-digit prefix to a bundle's `prefixes` in `assets/manifest.json` in the same pull
   request).
5. Once it merges, the "Incoming media" workflow uploads the bundles those files joined and opens a pull request
   that points `assets/manifest.json` at the new releases and empties `incoming/` (its `.gitkeep` stays). The owner
   merges that one.

Only media goes through `incoming/`: PNG, JPEG, WebP, AVIF, GIF, MP3, OGG, WAV, M4A, FLAC and Opus. Text next to the
media (a `SOURCE.md`, `focus.json`, a README) is committed at its own path as before. Removing a file from a bundle is
done by the owner with `assets:pack`.

### Packing bundles yourself (the owner)

With `gh` signed in with write access to the content repo, you can skip `incoming/`: put the files in place, then pack
and upload the bundles they belong to.

```bash
# Zip and hash without uploading; shows which bundles changed
pnpm assets:pack --all --dry-run

# Upload a changed bundle and point the manifest at it, then commit assets/manifest.json
pnpm assets:pack card-art-aoa
```

A new release is tagged with the bundle's name and the start of its checksum; old releases are never deleted, so an
old commit still fetches the media it was built with. A scan whose pack prefix no bundle lists is reported by
`assets:pack`; add the prefix to its cycle's bundle (or a new bundle) in the manifest. Each bundle must stay under
GitHub's 2 GiB limit per asset.

`card-art-es-fill` is a derived bundle (`missingFrom` in the manifest): the English scans of the cards the Spanish
set lacks, which the installed app downloads beside `card-art-es` instead of every English bundle. It is never fetched
into a checkout. `assets:pack` packs it again whenever it packs an English or Spanish card bundle, from those bundles
as released (fetched or just packed), and uploads it only when its files or their bytes changed.

The installed app can also take all its media from one file per card language (Settings > Downloaded media > Add from a
file). `node scripts/assets-all-media.mjs en es --out <folder>` writes those files, and the "All-media files" workflow,
run by hand, uploads them to the content repo's `all-media` release, where the app's Get the file button leads. Run it
again when a game release changes the media, or when what goes in the files changes.

The QA and design screenshots in `artifacts/` never ship. They are the `artifacts` archive bundle, fetched only by
name: `pnpm assets:fetch artifacts`.

CI fetches the bundles each job needs through `.github/actions/assets`, caching the zips by the manifest's hash.

## Community packs

The community content packs (Carnage, Gwenpool, Mephisto and the rest) live in the Mod Store registry repo,
[quincarter/marvel-champions-mods](https://github.com/quincarter/marvel-champions-mods), as `packs/<id>/` folders,
and the registry's own workflow publishes them to the store
([docs/custom-content-packs.md §11](docs/custom-content-packs.md#11-the-mod-store-issue-677-2026-11-10)). Change a
pack there, by pull request. This repo publishes no packs.

Some of this repo's tests use them as fixtures: the mod SDK's per-pack tests, the client's pack and house-rule tests and
the Mod Store e2e specs. `pnpm packs:fetch` (`scripts/packs-fetch.mjs`) puts them in `content-packs/community/`
(gitignored) from the registry at the commit `content-packs/community.json` pins, and CI runs it before the unit tests
and wherever it fetches media. Run it once in a fresh checkout, next to `pnpm assets:fetch`, and again after the pin
changes; `--from <registry checkout>` copies a local checkout's packs instead. To test against newer packs, bump the
pinned commit.

## Releases

Releases are automated. Every merge to `main` regenerates an open `chore(release): vX.Y.Z` pull request from the
unreleased changie fragments. Merging it tags the version, writes `CHANGELOG.md`, and builds and publishes the GitHub
release:

- **Desktop (Tauri)**: macOS for Apple silicon and Intel (`.dmg`, `.app.tar.gz`), Linux (`.deb`, `.rpm`,
  `.AppImage`), Windows 11 (`.msi`, `-setup.exe`).
- **Android (Capacitor)**: a release `.apk`.

Asset names spell out the OS, architecture and installer kind (`MarvelChampions-<version>-Windows-x64-Setup.exe`,
`-macOS-AppleSilicon-arm64.dmg`, `-Linux-x64.AppImage`, `-Android.apk` and so on). One installer per system serves every
language: it carries no card pictures, music or full-size art, which the app downloads on first launch (#1486). From
#337 to v1.9.0 every installer was built once per language and named `-EN-` or `-ES-`; finalize-release still attaches
`-EN-` and `-ES-` copies of each installer (`scripts/release-legacy-copies.mjs`) so the updaters and Install for Steam
scripts of those versions find their update.
`scripts/lib/release-collector.mjs` names them for both the workflow (`scripts/stage-release-assets.mjs`) and local
builds, and every release's notes end with the table in `.github/release-downloads.md`. The README's download buttons name
the version they fetch and link to that release's files. The release PR doesn't touch them: a release is marked latest
only after every installer has been uploaded, which is what the apps' update notice
(`packages/client/src/platform/update-check.ts`) reads, and only then does `.github/workflows/readme-downloads.yml` open a
`chore(readme): point the downloads at vX.Y.Z` PR (`scripts/readme-downloads.mjs`: the README links and the version on
each `.github/assets/readme/download-*.svg`). It refuses a draft, a prerelease or a release missing a linked file, and
skips one that isn't GitHub's latest. A release published by hand as a full release starts it too. Like the release
PR, it is opened by the workflow's own token, so CI doesn't run on it: merge it the same way.

Every release thanks the people behind it. `scripts/release-credits.mjs` reads GitHub for the issues a release fixes
and the pull requests it merges, and the release notes and release PR get a **Special thanks** section that
@-mentions each reporter and code contributor (the repository owner and bots are left out). The release PR also
refreshes the README's Special thanks lists with avatars. The Watchers are reporters with at least two issues closed as
done (a bug fixed or a feature built, by anyone; `watcherMinimum` in `.github/credits.json`), and the Committers are
everyone with a merged pull request, led by `pinnedContributors` (the maintainer). People GitHub can't see, such as a bug sent on Discord or through the in-game
reporter, go in `.github/credits.json`.

A release with a report page in `packages/client/public/releases/<version>/` also moves the Title screen's notice bar
to it: set `RELEASE_NOTICE_VERSION` in `packages/client/src/view/release-notice.ts` and the `/shadowland-info.html`
redirect in `netlify.toml` and `packages/client/cloudflare/game/_redirects`, which older builds' bar opens.

`mise ship-it` (or `pnpm ship-it`) builds and stages the native packages locally.

The release history page (`/releases/`) picks each release up from `.changes/` at build time. Its headline and images
come from the release's `docs/screenshots/releases/<version>/release-notes-header.md`, or `docs/releases/history.json`
for releases older than that, and a release with a report at `public/releases/<version>/` shows the report.
The `release-announcement` Claude skill (`.claude/skills/release-announcement/`) writes the header and report from the open
release PR. A report may merge before its release: the list stops at GitHub's latest release.

### macOS signing

The `.dmg` is signed and notarized only when these repository secrets are set: `APPLE_CERTIFICATE` (a Developer ID
Application `.p12`, base64-encoded), `APPLE_CERTIFICATE_PASSWORD`, `APPLE_SIGNING_IDENTITY` (for example
`Developer ID Application: Name (TEAMID)`), and for notarization `APPLE_ID`, `APPLE_PASSWORD` (an app-specific
password) and `APPLE_TEAM_ID`. Without them the app is unsigned.

## License

By contributing, you agree that your contributions are licensed under the project's
[GNU Affero General Public License v3.0 or later](LICENSE). Card text, rules, artwork and characters belong to Fantasy
Flight Games and Marvel and are not covered by that license.
