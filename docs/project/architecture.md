# Architecture

[README](../../README.md) · [Current status](current-status.md) · [Architecture](architecture.md) · [Downloads](downloads.md) · [Save data](save-data.md) · [Contributing](../../CONTRIBUTING.md)

This monorepo is organized with **pnpm workspaces** under `packages/`. The dependency graph is strictly
`client → cards → engine → content`, and the client also draws its panel screens with `@mc/ui`, which imports none of
the others.

```
marvel-champions-digital-game/
├── packages/
│   ├── content/     # (@mc/content) Card data schema, normalization & MarvelCDB ingestion
│   ├── engine/      # (@mc/engine) Headless rules engine, state machine, timing windows, legal actions
│   ├── cards/       # (@mc/cards) Card ability DSL, card scripts, scenarios, campaigns
│   ├── client/      # (@mc/client) The game: Phaser 4 table + Lit routed pages; desktop, Android and iOS shells
│   ├── ui/          # (@mc/ui) Presentational Lit web components and design tokens for the panel screens
│   ├── mod-sdk/     # (@mc/mod-sdk) Pack schema, ability DSL and the mc-pack CLI for community packs
│   └── sync-worker/ # (@mc/sync-worker) Cloudflare Worker: device sync, shared replays, global stats and live game rooms
├── content-packs/   # The sample packs and the community packs this repo publishes to the Mod Store
├── assets/          # manifest.json: the media bundles `pnpm assets:fetch` downloads
├── docs/            # Specifications, per-wave plans and rules QA reports
├── CLAUDE.md        # Engineering conventions & specialist agent roles
├── CONTRIBUTING.md  # How to set up, test and contribute
├── PLAN.md          # Master roadmap and phase tracking
└── package.json     # Monorepo scripts and root dependencies
```

| Package                                             | Purpose                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| --------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **[`@mc/content`](../../packages/content)**         | Typed card schemas, normalized card data for every ingested pack, starter decks, and the ingestion scripts that curate card text and stats from MarvelCDB. Stores artwork references rather than image bytes.                                                                                                                                                                                                                                                                                                                                                                                        |
| **[`@mc/engine`](../../packages/engine)**           | The authoritative rules engine: game state, phase loops, interrupt/response timing, keyword resolution, the villain phase, deck legality (`validateDeck`), legal action generation (`legalActions`) and replayable command logs.                                                                                                                                                                                                                                                                                                                                                                     |
| **[`@mc/cards`](../../packages/cards)**             | The ability DSL that turns printed card text into engine `AbilityDefinition`s, one module per hero kit, aspect and encounter set, plus scenario and campaign builders.                                                                                                                                                                                                                                                                                                                                                                                                                               |
| **[`@mc/client`](../../packages/client)**           | A 2D tabletop client in the mold of _Sentinels of the Multiverse_, built with **Vite**. **Phaser 4** and **rexUI** draw the table, the card overlays and everything animated; the menus, lists, settings, lobby, deck and campaign screens are **Lit** routed pages (see [Client: Phaser table, Lit pages](#client-phaser-table-lit-pages)). The engine runs in a Web Worker. Packaged for desktop with Tauri and for Android and iOS with Capacitor. Online play lives in `live/` and `platform/room.ts`, off the main thread in a room worker that starts only when a player chooses to go online. |
| **[`@mc/ui`](../../packages/ui)**                   | Pure Lit web components (Lit 3, no decorators) for the panel screens, the shared style layers and the design tokens as CSS (`tokens.css`). Presentational only: no Phaser, no engine, no game state; the client passes every value in, already translated.                                                                                                                                                                                                                                                                                                                                           |
| **[`@mc/room-admin`](../../packages/room-admin)**   | The self-hosted room server's admin panel: a small Vite + Lit app built from `@mc/ui` and served by the server's admin port. A Web Worker signs in, polls, searches and writes every page's words; the page only draws.                                                                                                                                                                                                                                                                                                                                                                              |
| **[`@mc/mod-sdk`](../../packages/mod-sdk)**         | What a community pack is built with: the `pack.json` schema, the `@mc/cards` ability DSL re-exported, and the `mc-pack` CLI (`validate`, `build`, `test`, `import-marvelcdb`). Bundled with the engine and published to npm as `@champions-digital-game/mod-sdk`, and as a tarball on each release.                                                                                                                                                                                                                                                                                                  |
| **[`@mc/sync-worker`](../../packages/sync-worker)** | A Cloudflare Worker with Durable Objects. It moves saves between devices through one-time, end-to-end encrypted rooms (it never sees a save in the clear), stores shared replays and global stats, and hosts live game rooms: one `GameRoom` Durable Object per room relays the host's game to watchers and seated players, with lobby codes, seats, chat and several tables.                                                                                                                                                                                                                        |

## Client: Phaser table, Lit pages

The client is two layers in one page, both views of the engine's state, never an authority over it:

- **Phaser 4 + rexUI** draws the table (the Board scene, the deal and the scenario intro), the decision sheet, the
  villain phase and every animated card surface. The campaign's guided comic pages (scenario intro and story pages,
  `scenes/guided-comic.ts`) are Phaser on purpose, as they share one reader and animate a picture. Overlays over the
  table, such as Pause and Inspect, are Lit elements drawn over the canvas. Their card pictures are images in the page,
  never canvas drawings seen through a hole, so they still show when the overlay opens over a routed page, whose canvas
  is hidden.
- **Lit** draws the text-heavy screens: Title, Settings, the decks and the deck builder, the setup flow, rooms and the
  lobby, the Trophy Room, Past games, the Mod Store, Your stats, Extras, How to play and the campaign screens
  (moved one screen at a time since 2026-11-26). They are pure Lit custom elements, each in its own folder
  (`McThing.ts` the class, `mc-thing.styles.ts` its constructible stylesheet, `mc-thing.ts` registering the tag, a
  README and `__tests__/`), composed into sections and pages, with no builder layer. Styles are layered arrays
  (`static styles = [BaseStyles, ..., ThingStyles]`) that read the design tokens from `:root` as CSS custom
  properties. Reusable pieces live in `@mc/ui` and `packages/client/src/components/`, routed pages in
  `packages/client/src/views/`.
- **Routing** (the seven-PR stack #1072 to #1131, all merged by 2026-12-02): `<mc-app>` (`src/router/mc-app.ts`) is the one element
  in `index.html`. It holds Phaser's `#game` box and the outlet where the current route's Lit page renders.
  `AppRouter` (`src/router/app-router.ts`) owns the route and the address: a navigation is requested, and committed
  only once its screen is up, so the URL path never names a screen that isn't showing. While a Lit page is up the
  canvas is hidden and Phaser's loop sleeps. Routed pages extend `McRoutePage` (`src/router/route-page.ts`) and read
  shared state through `@lit-labs/signals` (`src/shared/stores/signals.ts`).
- **Workers.** Anything that doesn't draw runs off the main thread (`src/workers/`, plus the engine worker in
  `src/engine/`): the rules engine, deck and settings search, player stats, progression, replays, card picture
  baking, finding the printed stat bursts on a scan, text painting, pack loading and validation, Discord presence, and the online room and seat connections.
- **Saves** are kept on the device in IndexedDB (`src/engine/idb-*-storage.ts`), and single player never needs the
  network.

### Table layouts

A table layout says where the zones sit at each screen size and, optionally, what is drawn behind them; everything a
player does belongs to the shared table. Each one is a folder under
[`src/table-layouts/`](../../packages/client/src/table-layouts) and a line in its `index.ts` list. Classic is the
default and the fallback for a saved choice that is gone or cannot be loaded.

- **To remove a layout,** delete its folder, its line and its browser tests (`packages/client/e2e/table-layouts/<id>/`,
  which `playwright.config.ts` must pick up by a pattern). `table-layouts.guard.test.ts` fails if any other source file
  of the client, `@mc/ui` or `scripts/` names it, so shared code asks what a layout can do, never which one it is.
- **`tabbed` and `smallScreen` are two questions.** `BoardLayout.tabbed` is whether this layout keeps its zones behind
  tabs. `BoardLayout.smallScreen` (or `isSmallScreen(formFactor)` before there is a layout) is whether the screen is a
  phone or a portrait tablet, whatever the layout: thumbnail cards that open before they play, no key
  hints, and a log that covers the table. It says nothing about hover, which a landscape tablet lacks too
  (`hoverArea` in `view/card-hover.ts`).
- **What a layout can ask for** is on what its `place` returns (`PlacedZones` in `table-layout.ts`), and shared code
  reads it off `BoardLayout`. `looseCards` lays cards on the table instead of in panels, and `pictureTiles` draws them
  as tiles of their pictures; the Board picks one set of zone painters by them: `PANEL_DRAWERS`
  (`scenes/board/zone-drawers.ts`), `LOOSE_DRAWERS` (`loose/index.ts`) or `TILE_DRAWERS` (`loose/tiles/index.ts`), each
  built on the one before. `cardGroups` is how a crowded row's closed stacks fan out, `sides` splits the table between
  the villain and the player, and `prompt` is where a question shows.
- **What a layout can do** beyond placing zones is optional: `drawGround` paints its mat or scenery and `enter` plays
  its way in on a switch, `villainPhase` says where that phase docks, `prepare` and
  `setTable` set a game up on the layout's own table instead of the setup screen, and `leave` frees what its ground
  holds.
- **The list drives Table view,** where a player picks a layout: the button on the table, the Pause row, the section in
  Settings > Display and the shortcuts (Shift+V, or Shift+/ on the right hand, and LT + View) all ask
  `tableViewOffered()` and show only with more than one layout. A layout's name, short description and picture are in
  its own line of the list, in English and Spanish.
- **Switching** (`scenes/board/table-swap.ts`) fades a picture of the old table over the new one, then calls the
  layout's optional `enter`, which moves its pieces in and returns a function that ends that at once. Reduced motion
  plays only the fade. The Board watches `settings.tableLayout`, so a pick made anywhere plays the same switch.
- **To try it with a second layout,** open the dev server with `?tableLayouts=test` (`dev-table-layout.ts`, never in a
  shipped build).
- **Classic's positions are recorded** in `classic/classic-positions.txt`, for 17 screen sizes. A changed line is a
  zone that moved on every player's table.

## The other repositories, and how their content gets in

The game is this repo, but its media and its community content live in three more. None of them is a build
dependency of the engine: the client reads what they publish, as data, at run time or at build time.

| Repository                                                                                                | What it holds                                                                                                                                                                                | How it reaches the game                                                                                                                                                                                                                                                                                                                                                             |
| --------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [`quincarter/marvel-champions-content`](https://github.com/quincarter/marvel-champions-content)           | Card scans (English and Spanish), music and art, as versioned zip bundles on its releases. They are kept out of git here because of their size.                                              | `assets/manifest.json` in this repo names each bundle's release, size and sha256. `pnpm assets:fetch` downloads and checks them into a cache shared by every checkout, and the client build serves them. `pnpm assets:pack <bundle>` uploads a changed bundle.                                                                                                                      |
| [`quincarter/marvel-champions-mod-template`](https://github.com/quincarter/marvel-champions-mod-template) | A GitHub template repository for making a community pack: `pack.json`, cards, abilities written with the DSL, scenarios, decks, art, `CREDITS.md`, `PERMISSION.md`, a sample hero and tests. | A creator makes their own repo from it. That repo's CI runs `mc-pack validate` and `mc-pack test` from the mod SDK on every push. A `v*` tag runs `mc-pack build` and attaches the pack's zip and `pack.json` to a release.                                                                                                                                                         |
| [`quincarter/marvel-champions-mods`](https://github.com/quincarter/marvel-champions-mods)                 | The Mod Store registry: one `packs/<id>.yaml` entry per approved pack, naming the creator's repo, the tag, the exact commit and the creator's permission.                                    | A creator opens a pull request adding their entry. The registry's CI rebuilds the pack at that commit with the SDK version the pack's lockfile pins and checks the result byte for byte against the released zip. Merging the PR approves the pack, and the registry's publish workflow uploads it to R2 (and to a release of the registry, as a fallback) and updates the catalog. |

The Mod Store's catalog and packs are on Cloudflare R2 at `packs.champions-digital-game.com`:

```mermaid
flowchart LR
  T[mod template] -- "Use this template" --> C[creator's pack repo]
  C -- "tag v*: mc-pack build, release zip" --> R[marvel-champions-mods<br/>registry PR]
  R -- "merge: publish" --> B[(R2: packs.champions-digital-game.com<br/>index.json + pack zips)]
  K[marvel-champions-mods<br/>packs kept there: packs/&lt;id&gt;/] -- "merge: publish" --> B
  B -- "catalog, install zip" --> S[Mod Store in the client]
  S --> P[PackStore on the device]
  P -- "validated in a worker" --> E[pool + AbilityRegistry for a new game]
```

- **One publisher, the registry.** It publishes the packs creators submit from their own repos, and the community
  packs the owner imported with their creators' permission, which it keeps itself as `packs/<id>/` folders (they
  moved there from this repo's `content-packs/community/` on 2026-11-15, keeping their ids and every published
  version). A published version is never overwritten, older versions stay so saves that used them still load, and a
  pack whose permission isn't recorded is refused (`mc-pack validate --publish`). This repo fetches the community
  packs only as test fixtures (`pnpm packs:fetch`).
- **In the client**, `packs/catalog.ts` reads `index.json` and keeps the last good copy for offline use. The Mod Store
  installs a pack's zip into the `PackStore` (`packs/pack-store.ts`) on every platform. At boot and after each
  install, `packs/active-packs.ts` validates every installed pack in a worker and adds the ones that pass to the card
  pool and to a new game's abilities. A pack's abilities are plain data, so the engine runs them like the base game's.
  A pack that fails, or needs a newer app, is skipped with a reason the store shows.
- The full design, schema and review process are in [custom content packs](../custom-content-packs.md), and the
  steps for publishing are in [CONTRIBUTING.md](../../CONTRIBUTING.md).

## Online play: live game rooms

Online play is opt-in: single player never opens a socket or starts the room worker, and works fully offline. The
host's device runs the only authoritative engine; everyone else follows its command log. The full design is in
[Live game rooms](../live-game-rooms.md), with [Epic Multiplayer](../epic-multiplayer-plan.md) and
[Civil War Competitive](../competitive-mode-plan.md) in their own plans.

```mermaid
flowchart LR
  H[Host device<br/>engine worker + room worker] -- "game log chunks, lobby" --> R[(sync Worker<br/>GameRoom Durable Object)]
  R -- "log feed" --> W[Watchers<br/>replay viewer]
  R -- "log feed, lobby, chat" --> G[Seated guests<br/>seat worker]
  G -- "proposed moves, requests" --> R
  R -- "proposals" --> H
```

- **Watching** (#876): the host streams its log to the room; a watcher replays it live in the replay viewer.
- **Rooms and the lobby** (#880): a 6-character code (`RoomCode` Durable Object), names, seats with seat tokens kept
  on the device, host settings, chat and a build check so every device runs the same rules code.
- **Playing together** (#881): a seated guest proposes a move against the table it saw; the host's engine judges it
  (`live/proposal-judge.ts`) and the result reaches everyone through the log.
- **Host migration** (#884): a hosting row per slot in the lobby, a claim the room judges (one arbiter, one atomic write
  of token and epoch), and a successor that rebuilds the host from its own mirror. See `docs/host-migration.md`.
- **LAN games** (#956): the desktop app runs the Node room server on the player's computer, found by a UDP question on
  the network. [LAN games](../lan-games.md) has the platform table and the design.
- **Epic Multiplayer** (#882): several tables, each with its own host and log, joined by a pod coordinator for the
  shared Loki and Worlds Collide.
- **Civil War Competitive** (#883): two teams in one engine, with sealed scenarios handed only to the host.
- **Results** (#909): each device keeps its own result of a room game; achievements and points follow the seats it
  played.

## Running it locally

You need [Node.js](https://nodejs.org/) (>= 24) and [pnpm](https://pnpm.io/) (>= 12.29); [mise](https://mise.jdx.dev/) installs the whole toolchain from `mise.toml`.

```bash
git clone https://github.com/quincarter/marvel-champions-digital-game.git
cd marvel-champions-digital-game
pnpm install
pnpm assets:fetch    # card art, music and art from the content repo (about 2 GB, once per machine)
pnpm dev
```

Then open [http://localhost:5173](http://localhost:5173). For online rooms, run the sync Worker too with `pnpm dev:sync` (it listens on `localhost:8787`, the dev build's sync address). Tests, the e2e suite, card data ingestion and the release
flow are covered in [CONTRIBUTING.md](../../CONTRIBUTING.md).
