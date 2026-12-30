# @mc/mod-sdk

The mod SDK for custom content packs (docs/custom-content-packs.md §5, §6, §11.2): the pack source layout, the DSL
feature list, `validatePack` and `buildPack`.

## What a pack's source repo looks like

```
pack.json              the author-written part of the manifest
cards/                 one card record per file, named after the card code (x.<pack-id>.<nn>[a].json)
abilities/index.ts     default export: the pack's abilities, built with the DSL
decks/                 optional: one StarterDeck record per file
scenarios/             optional: one Scenario record per file (id `<pack-id>-<name>`)
encounter-sets/        optional: one EncounterSet record per file (id `<pack-id>-<name>`): a nemesis set, a modular set, a scenario's own set
campaigns/             optional: one PackCampaign per file (id `<pack-id>-<name>`): a CampaignDefinition, a content record, an optional story
printings/             optional: alternate printings of identities the pack does not own, one per file (see below)
art/                   images (copied to the pack as art/...)
CREDITS.md             who made the pack and its art (required)
PERMISSION.md          the creator's permission for the store to distribute it (required)
```

`packages/mod-sdk/src/fixtures/tiny-pack/` is a complete minimal example.

### `pack.json` (author part)

```json
{
  "id": "fan-moon-knight",
  "version": "1.0.0",
  "kind": "hero",
  "name": "Moon Knight",
  "authors": ["..."],
  "description": "A fan-made hero pack.",
  "license": "Fan-made, non-commercial; see CREDITS.md",
  "requires": { "app": ">=0.40.0", "packs": [] },
  "pictures": { "hero": { "x.fan-moon-knight.01a": "art/hero.webp" } }
}
```

`pictures` is optional. The build fills in `schema`, `requires.dslFeatures`, `contents`, `files` (path, size, sha256 of
every shipped file) and `totalBytes`.

Optional fields the build copies through: `languages` (`{ base, available, text? }`), `altArt`, `permission`
(`{ by, evidence?, date?, scope? }`), `templateCredit` and `translators` (`{ es: "Name" }`).

`cover` (optional) names the pack's store cover, a `.webp` file in the source folder (`"cover": "cover.webp"`): portrait
box art (600x984 is the curated packs' size; width/height 0.5 to 0.8, 300 to 4096 pixels tall, at most 1 MB). The build
ships it in the pack and writes it as `thumb.webp`, the store tile's picture, in place of the featured card's.

`achievements` (optional) lists up to 24 data-only achievements, worth no points, shown in the Trophy Room under the pack:
`{ "id": "sentinel-rising", "name": "Sentinel Rising", "description": "Win a game with Sample Sentinel.", "when": { "win": true, "hero": "x.my-pack.01a" } }`.
`when` has exactly one of `win`, `play`, `gamesWon: N`, `gamesPlayed: N` or `campaignWon: "<campaign id>"`, plus optional
filters `hero`, `villain`, `expert` and `houseRule` that name the pack's own content (docs/custom-content-packs.md
section 11.12). `mc-pack validate` checks them.

`settings` (optional) declares up to 12 settings of your own, data only, that the player changes under Extras with the pack:
`{ "id": "hard-mode", "kind": "toggle", "default": false, "label": "Hard mode", "detail": { "en": "Adds a threat.", "es": "Añade amenaza." } }`
or `{ "id": "art-style", "kind": "choice", "default": "classic", "label": "Art", "options": [{ "value": "classic", "label": "Classic" }, { "value": "dark", "label": "Dark" }] }`.
`id` and option `value`s are lowercase letters, digits and single dashes (at most 48, unique); `label` is at most 48 characters
and `detail` at most 200, each plain text or `{ "en": ..., "es": ... }` (`es` optional). A toggle's `default` is true or false;
a choice has 2 to 8 options and its `default` is one of their values. `mc-pack validate` checks them.

`links` (optional) lists up to 6 places the pack is posted or talked about, `{ "label": "Discord thread", "url": "https://discord.com/channels/...", "lang": "en" }`:
`label` is 1 to 60 characters, `url` an `https` address (anything else fails `mc-pack validate`), `lang` is `en` or `es` when the page is in one
language. They show as buttons on the pack's Mod Store page, each with the site it goes to beside the label. The desktop app
opens only `discord.com/channels/*` and `discord.com/invite/*`, `discord.gg`, `drive.google.com`, `1drv.ms`, `onedrive.live.com` and
`gideonsgaming.com` addresses; for any other site it shows the address to copy. The web build opens any https site.

`tags`, `wave` and `unlock` (all optional) shape how the pack shows up in the game:

- `tags`: your own search tags for the Mod Store (`["Symbiote", "Aggression", "Spider-Verse"]`). At most 8, each 1 to 24
  characters, no duplicates ignoring case. The store lists them after the pack's kind.
- `wave`: the release wave whose shelf the pack's heroes and scenarios sit beside when the player mixes custom content
  in with the official content: `core`, `wave1`, `cycle1`, `cycle3` to `cycle11` (`PACK_WAVE_IDS` in `@mc/content`).
- `unlock`: how the heroes and scenarios unlock when the player has turned "Custom content starts unlocked" off.
  `open` (the default) is always playable, `points` needs champion points spent by hand like an official hero, `wins`
  opens free after winning games (or by points).

### Pictures, languages and alternate art

A card's picture is `cards/<lang>/<card code>.webp`, in the source folder and in the built pack alike (the card records
are the `*.json` files directly in `cards/`; its sub-folders are pictures). Both faces of a double-sided card have
one (`x.p.01a.webp`, `x.p.01b.webp`), and a hero's further hero forms follow in order (`x.p.01c.webp`). `languages.base` is the fallback: a client shows the player's language where the
pack has that picture and the base language's where it does not (`resolvePackCardImage` in `@mc/content`). Alternate
art is `alt-art/<lang>/<card code>.webp`, listed in `altArt: { <lang>: { <card code>: <path> } }`. The code is a
base-game card (`"01088"`) or one of the pack's own faces, and any pack kind may carry it (an `art` pack is only alt
art). `validatePack` checks the tags, that `base` is available, that every picture is of a pack card, and that
alternate art names a known card and a listed file.

Multi-stage cards letter their pictures in order from the card's code (derived from the record's stages): a villain's
stages are `<code>`, `<code>b`, `<code>c`... (`x.p.01`, `01b`, `01c`); a main scheme's stages are A then B each,
`02a` (1A), `02b` (1B), `02c` (2A) ... `02f` (3B). A missing one falls back to the card's own picture. If a pack ships
any picture of such a card, `validatePack` requires all of them.

### Cards and ability ids

- Every card code is `x.<pack-id>.<number>` with an optional face letter (`x.fan-moon-knight.01a`).
- A card names its abilities as `<card code>.<slug>` (`x.fan-moon-knight.02.moonlight-action`), the same convention as
  the base game with the card code swapped. The base game's `defineAbilities` only accepts 5-digit codes, so a pack
  uses `definePackAbilities`, which runs the same `validateDefinition` checks:

```ts
import { definePackAbilities, heroAction, thwartAScheme } from "@mc/mod-sdk";

export default definePackAbilities({
  "x.fan-moon-knight.02.moonlight-action": heroAction({ label: "thwart" }, thwartAScheme(2)),
});
```

A card may also name a base-game ability id.

### Alternate identity printings

A printing of an identity is more than alternate art: it replaces the **hero face** (any of `faceName`, `atk`, `thw`,
`def`, `handSize`, `traits`, `keywords`, `text`, `abilities`) and may change the identity's `hp` and `subtitle`. The
alter-ego, obligation, nemesis set and the rest of the deck stay the same, and every field a printing leaves out keeps
the main printing's. The player picks one per deck in the deck builder. A printing has its own code under the pack's
prefix: its abilities are scripted under it (`<printing code>.<slug>`) and its hero picture is
`cards/<lang>/<printing code>.webp`.

- **Your own identity:** list them on its card record.

  ```jsonc
  // cards/x.ff-thing.01a.json
  {
    "id": "x.ff-thing.01a",
    "type": "hero_identity",
    // ...the main printing's fields...
    "alternatePrintings": [{ "id": "x.ff-thing.01g", "name": "Guardian", "hero": { "traits": ["GUARDIAN"] } }],
  }
  ```

- **An identity you do not own** (a base-game hero): one file per printing in `printings/`, naming the identity.

  ```jsonc
  // printings/x.ff-future.10f.json
  {
    "identityCardId": "01001a",
    "id": "x.ff-future.10f",
    "name": "Future Foundation",
    "hp": 11,
    "hero": {
      "handSize": 4,
      "traits": ["FUTURE FOUNDATION"],
      "abilities": [{ "id": "x.ff-future.10f.lab-work" }],
      "text": { "printed": "Action: ...", "current": "Action: ..." },
    },
  }
  ```

`mc-pack validate` checks the codes, the names, every field's value and that the named identity is a hero identity of
the base game, a required pack or the pack itself.

## API

Browser-safe (`@mc/mod-sdk`):

- `validatePack(input, options?)`: returns `{ path, message, category? }[]`, empty when valid. A card that names an
  ability nobody has written yet is reported with `category: "unscripted-ability"`; `splitIssues(issues)` separates
  those from real defects, so a converted pack shows "valid, N abilities to script". A DSL feature this SDK lacks (used by
  the scripts or listed in `requires.dslFeatures`) is reported with `category: "unsupported-feature"`: the pack needs a
  newer app, not a fix. `options.declaredFeatures` is `"exact"` by default (`requires.dslFeatures` must list exactly
  the features used, as `mc-pack build` writes it); an app loading an installed pack passes `"supported"`, which needs
  only every listed and used feature to be supported (#1581). `input` is `{ manifest, files, cards,
  abilities, decks?, scenarios?, encounterSets?, campaigns? }` (`PackInput`), so it runs without a disk. `readPackInput(manifest, files)` builds one
  from an unzipped pack.
- Campaigns (`src/campaigns.ts`, docs/custom-content-packs.md §11.10): `validatePack` checks each `PackCampaign` (ids, declared
  log fields, effects through the DSL validator, scenarios and sets resolving, story node ids) and holds the first version's
  limits (linear graph, fixed scenarios, no market or roles, no expert campaign or elimination policy, base heroes). `dslFeatures(registry, campaignDefinitions)`
  covers campaign instructions. From `@mc/mod-sdk/game`: `packCampaignRecords(packs)`, `packCampaignDefinitionOf(packs, id)`,
  `packCampaignDefinitions(packs)`, `campaignDepsWithPacks(pool, packs)` (the campaign runner's deps) and
  `campaignGameWithPacks(start, packs)` (the `GameSetupConfig` for a composed node). `mc-pack test` plays each campaign headlessly.
- Games with a pack's scenarios and modular sets (`src/game.ts`; the client's seams):
  `scenarioWithPacks(scenarioId, options, packs)` is the `GameSetupConfig` for a base scenario or any scenario of the
  packs, with the packs' cards in the pool and their modular sets allowed in `options.modularSetIds` (mixed with base
  ones; a pack set counts toward the scenario's modular count). Run it on `gameDepsWithPacks(PLAYABLE_DEPS, packs)`.
  `packScenarioRecords(packs)` lists the pack scenarios, `packEncounterSetRecords(packs)` the sets (display names), and
  `packModularSetChoices(scenario, packs)` the pack sets that may be a modular pick at a given scenario. They build on
  the cards package's `playableScenarioWithCustom` / `customModularSetChoices` / `customScenarioProblems`
  (`packages/cards/src/playable/custom.ts`). A pack scenario uses the plain `Scenario` fields only
  (`CUSTOM_SCENARIO_FIELDS`); other fields, and a pack set at a Civil War or pool scenario, are refused with a sentence.
- `dslFeatures(registry, campaigns, { cards, printings })`, `SUPPORTED_DSL_FEATURES`: see the key naming in
  `src/features.ts`. Card fields an older app would ignore (`CARD_DATA_FEATURES`) are recorded too.
- `definePackAbilities`, `sha256Hex`, and everything `@mc/cards` exports (the DSL builders).

Node-only (`@mc/mod-sdk/build`, `src/build.ts`):

- `buildPack(srcDir, outDir)`: loads the source, validates it, writes `data/*.json`, the art, `pack.json` and the
  deterministic `<id>-<version>.zip` (sorted entries, fixed timestamp), and returns the manifest and the zip's sha256.
- `loadPackSource`, `assemblePack`, `zipPack` for the steps on their own.

`abilities/index.ts` is TypeScript. `buildPack` / `loadPackSource` import it with a plain `import()` by default
(Vitest can); pass `importModule: packModuleImporter()` (`src/loader.ts`, jiti) to load it anywhere, as the CLI does.

Node-only, for tests (`src/smoke.ts`; `<sdk>/testing` in the published package):

- `smokeTestPack(pack, { games, scenario, maxCommands, requiredPacks })`: what `mc-pack test` runs (below).
- `abilityTest(pack, options)` (`src/ability-test.ts`): a targeted test of one ability on a real engine game: stage a state
  (cards in hand, play, deck, encounter deck, damage, threat, statuses, form), play a card or use an ability, answer
  its prompts, read the result and `legalActions` (so a test can assert an ability is not offered). Built on the cards
  package's test harness (`@mc/cards/testing`). Usage and the method list: `npm/README.md`, "Testing one ability"; an
  example: `src/ability-test.test.ts`.
- `playToOutcome`: the greedy headless driver `smokeTestPack` uses.

## `mc-pack`

`src/cli.ts` (`runCli`), run by `src/bin.ts`. In this repo: `pnpm --filter @mc/mod-sdk mc-pack <command> ...`
(paths relative to `packages/mod-sdk`; slow to start, since jiti transforms the workspace sources). The published
package's `npx mc-pack` starts in under a second.

```
mc-pack validate <dir> [--allow-unscripted] [--publish] [--skip-typecheck] [--with <pack>]...
mc-pack build <dir> --out <dir> [--with <pack>]...
mc-pack test <dir> [--games <n>] [--scenario rhino|klaw|ultron] [--max-commands <n>] [--with <pack>]...
mc-pack import-marvelcdb <src> [--out <dir>] [--id <pack-id>] [--app <range>]
```

- **`validate`, `build` and `test` run the pack's code.** They import its `abilities/index.ts` (with jiti) in the
  same process, so a pack can do anything its runner can: read files and environment variables, open network
  connections. Run them only on a pack you trust, or in a sandbox with nothing to steal: no publishing tokens or other
  secrets in the environment, a read-only GitHub token, no saved credentials. The store's workflows do that: the
  jobs that run pack code have no secrets, and the jobs that hold them run no pack code
  (docs/custom-content-packs.md §11.9; `scripts/check-workflow-secrets.mjs` checks it). `import-marvelcdb` only reads
  JSON and runs no pack code.
- Exit codes: 0 success, 1 the pack has a problem (invalid, fails to load, a smoke game failed), 2 a usage error.
- `validate` lists real problems first and the `unscripted-ability` issues as their own group; `--allow-unscripted`
  passes a pack whose only issues are those. `build` and `test` never allow them.
- `validate` first type-checks the pack's `abilities/` (`src/typecheck.ts`, issue #943): jiti strips types without
  checking them, so `gainsKeyword("guard", …)` (a string where the DSL takes `{ name: "guard" }`) once loaded,
  validated and then crashed a game. It runs `tsc --noEmit` (strict, bundler resolution, `skipLibCheck`) with a
  tsconfig it writes to a temp folder, whose `paths` map `@mc/mod-sdk` and the published name to the SDK's own types,
  and reports each error in the pack's own files as a problem at `abilities/<file>:<line>:<col>` (never as
  unscripted). tsc is found from the SDK first (the published package depends on `typescript`), then from the pack's
  folder; when there is none, validate fails and says so. `--skip-typecheck` leaves the check out. `build` and `test`
  do not type-check.
- `test` plays `--games` (default 3) games, standard mode, with the cards package's greedy driver (the one the sample
  packs' tests use), of: each deck in `decks/` against a Core scenario (default Rhino, with its recommended modular set);
  each of the pack's scenarios, in standard and in expert mode, with a base precon (Core Spider-Man) and the scenario's recommended modular set; each of
  the pack's modular sets, picked with a base precon at the Core scenario. Hero games use the Core scenario's recommended modular set (earlier versions used none). A game fails on an
  engine error, an illegal driver command, no outcome inside `--max-commands` (default 4000: stuck), a prompt left
  open, or a log that does not replay to the same state. A pack with no deck, scenario or modular set plays a base
  precon with its cards in the pool, and says so.
- **Box sets** (`pack.json` `includes.packs`): the packs the Mod Store installs with this one that it does not need in
  order to load (a campaign box's heroes). `validate` checks it is a non-empty list of other pack ids, each once and none
  that `requires.packs` already names; `build` copies it into the built `pack.json`. Nothing is loaded from it.
- **Required packs** (issue #1222): `validate`, `build` and `test` load the packs `pack.json`'s `requires.packs` lists
  (`src/required-load.ts`). Each id is found among the `--with` packs (repeatable, matched by the id in their
  `pack.json`: a pack source folder, a built pack folder, a built `.zip`, or a `.tgz` of either folder, also with
  `npm pack`'s `package/` top folder), else in the sibling folder `../<id>/` next to the pack that requires it, which is
  the mods registry's `packs/<id>/` layout. A required pack's own `requires.packs` are found the same way, next to it.
  A pack that is not found fails the command (exit 1) with `<pack> requires pack "<id>", which was not found`, the
  `--with` ids and the sibling path it looked in; a `--with` pack nothing requires is a note. Validation gets the
  required packs' content as the game's pack loader passes it (`requiredPackCards`, `requiredPackContent`, built by
  `requiredPackValidateOptions(requiredPackContentOf(packs))` in `src/required-packs.ts`), so the pack may name their
  cards, encounter sets and scenarios; the `test` games install them beside the pack (`smokeTestPack`'s
  `requiredPacks`, through `gameDepsWithPacks` and `scenarioWithPacks`), so a deck may hold their cards and a scenario
  may recommend their modular set. Required packs are loaded as given, not validated: validate each on its own. Like
  the game's loader (`active-packs.ts`), the commands refuse a deck, scenario or encounter set id that the pack shares
  with a required pack, or that two required packs share (a deck with a base game deck's id is dropped by the loader,
  so it is no conflict: `requiredPackConflicts`), and a pack that requires itself anywhere in the chain (a loop).
- The pack's `abilities/index.ts` is loaded with jiti, whose `virtualModules` give its `import ... from "@mc/mod-sdk"`
  (or the published package name) the SDK that is already running. jiti over tsx: an in-process API with no loader
  hooks and no native binary, and the virtual module keeps one SDK in memory whatever name the pack imports.

## The published package

`pnpm --filter @mc/mod-sdk build:dist` (`scripts/build-npm.mjs`) writes `dist-npm/package/` and `npm pack`s it into
`dist-npm/<name>-<version>.tgz` (both git-ignored):

- `dist/`: an esbuild ESM bundle (index, build, import, testing and the `mc-pack` bin, sharing chunks) carrying the
  engine, cards and content code, so it depends on none of the private `@mc/*` packages. Its dependencies are jiti
  and `typescript` (the root's version, the one that wrote `types/`, for `validate`'s type check; a dependency rather
  than a peer so a creator's own TypeScript version never conflicts with it).
  The `import` and `mc-pack` entries register the content package's MarvelCDB normalizer up front
  (`npm/register-normalizer.ts`), since a bundle has no `packages/content/scripts` to import at run time.
- `types/`: tsc's declarations (`tsconfig.npm.json` maps `@mc/*` to the workspace sources so they are emitted too),
  with every `@mc/*` specifier rewritten to a relative path.
- `package.json`: the name is `--name`, `MC_SDK_PACKAGE_NAME` or `@champions-digital-game/mod-sdk`; the version is
  `--version`, `MC_SDK_VERSION` or the app's (the root `package.json`, which the release PR bumps).
  AGPL-3.0-or-later, `bin: { "mc-pack": ... }`, and the README in `npm/README.md`.

`pnpm --filter @mc/mod-sdk smoke:dist [--build]` (`scripts/smoke-npm.mjs`) installs the tarball into a temp pack repo
made from `content-packs/sample-hero` (importing the SDK by its published name), runs what the registry's CI runs
(`npm ci --ignore-scripts`, `mc-pack validate`, `test`, `build`), a strict `tsc --noEmit` over the pack's abilities
and an import of each entry point. It needs the npm registry for jiti.

`.github/workflows/mod-sdk.yml` builds and smoke-tests the tarball for each release, attaches it, and publishes it to
npm through npm trusted publishing (`npm publish --provenance --access public`, no npm token). `release-on-merge.yml` calls it,
since a release that workflow publishes starts no other workflow; a manual run is a dry run by default.

## Importing a MarvelCDB-shaped pack

`importMarvelCdbPack(srcDir, { packId, outDir })` (`src/import-marvelcdb.ts`, Node-only, needs a runtime that imports
`.ts`) converts a community folder (`mod.json`, `<id>.json` in MarvelCDB public-API shape, `images/<lang>/`,
`alt-art/<lang>/`) into the source layout above:

- the cards go through the content package's own normalizer (`packages/content/scripts/marvelcdb`, what
  `pnpm --filter @mc/content ingest` runs) with a bare curation, so a converted card has an ingested card's shape;
- codes are renumbered `x.<packId>.<NN>[a|b]` in order (a double-sided card keeps its number), and every reference
  is rewritten: ability ids, obligation, aspect, nemesis and modular set ids (`<packId>-nemesis`), deck lists;
- MarvelCDB art paths are dropped, pictures are mapped to `cards/<lang>/<code>.webp`, alt art to `alt-art/`;
- `pack.json`, `CREDITS.md` and `PERMISSION.md` come from `mod.json`; the author's `x_*` fields are kept in
  `extensions.json`; `abilities/index.ts` is a stub listing every ability id that needs a script with its printed
  text (an existing one is never overwritten);
- curation: pass `curation: { corrections: [...], cardNotes: {...}, ... }` (the ingest's `PackCuration` fields, cards
  named by source or final code). The importer adds one correction itself: a permanent upgrade or support with no cost is
  a printed dash cost (`specialCost: "dash"`), and a same-type linked card gets `hidden: true` as the API sends it, so
  a flip upgrade such as Night Thrasher's Battle Board converts. Both are listed in the report;
- the result is validated in memory. `report.validationIssues` are real defects; `report.unscriptedIssues` are the
  abilities still to script. Without `outDir` it is a dry run.

`MC_IMPORT_REAL_DIR=<folder of pack folders> [MC_IMPORT_REAL_OUT=<out>] pnpm --filter @mc/mod-sdk exec vitest run
import-marvelcdb` prints a report per folder (the real packs are not checked in).

## The DSL builder index for pack creators

`node packages/mod-sdk/scripts/dsl-reference.mjs [--out <file>]` writes a markdown index of every builder the pack DSL exports
(name, signature and the first sentence of its doc comment, grouped by the section banners in `packages/cards/src/dsl/`),
scanning `abilities.ts`, `effects.ts`, `values.ts` and `extra-encounter-deck.ts`, plus the `on`/`when`/`after` event
patterns. The creator template repo ships its output as `docs/dsl-reference-generated.md`; regenerate it for each SDK
release and copy it over. It is a text scan with no dependencies (the repo's TypeScript 7 has no JS compiler API), so a
new export style (for example a builder defined inside another object) needs the script taught about it.

## Known limits

- `SUPPORTED_DSL_FEATURES` is what the base game's own scripts use (the engine's types are erased at runtime), not
  every kind the types allow.
- A pack scenario is built by the generic path: no several villains, set-aside cards, villain choice, modular set pool,
  difficulty-set alternatives or extra modular sets. A pack encounter set may not be an extra, auto-included, campaign,
  competitive, sided or separate-deck set. Scenario packs sample: `content-packs/sample-scenario`.
