// Plans the unit-test jobs of .github/workflows/netlify-deploy.yml: prints the job matrix as JSON.
//
// One job per wave folder of the cards package (found on disk, so a new wave needs no workflow edit; the largest
// waves split in two or three), one for the cards tests outside the wave folders and one for each of their slowest
// files, and up to four for the other packages. The "cards (shared)" group is defined by exclusion, so a test file
// outside the wave folders can never fall between the groups. Jobs the changed files can't affect are left out
// (scripts/lib/test-plan.mjs has the rule); with no list of changed files, as on a push to main, every job runs.
//
//   node scripts/ci-test-plan.mjs [file listing the changed paths, one per line]
import { readFileSync } from "node:fs";
import { affectedBy, everything, WAVES_DIR, wavesOnDisk } from "./lib/test-plan.mjs";

const changedFile = process.argv[2];
const changedPaths = changedFile ? readFileSync(changedFile, "utf8").split("\n").filter(Boolean) : [];
// No list of changed files (a push) runs everything. A pull request whose files can't affect any test (docs,
// Markdown, `.claude/`, changelog fragments) plans no unit-test job; tests.yml skips the job on an empty matrix.
const plan = changedPaths.length === 0 ? everything() : affectedBy(changedPaths);

const has = (project) => plan.projects.includes(project);
const lower = ["engine", "content"].filter(has);
const LOWER_TITLE = { engine: "core engine", content: "card data" };
// The slowest files of the cards package, each a few hundred seeded games, run in jobs of their own. Vitest's
// `--shard` splits by file count, not time, so these landed wherever their path hashed: one shard took 21 to 31
// minutes while another took three (2026-10-16). A runner runs only two or three such files at once, and they slow
// each other down (a 13-minute file took 17 beside two others), so each gets a job, or shares one with a single
// other. Paths are from the repository root; a listed file that is renamed fails its job ("No test files found")
// rather than falling out of the run.
const SOAKS = [
  // One soak dealt over four files (./testing/modular-soak.ts), about seven minutes each.
  {
    name: "modular soak 1-2",
    title: "Modular set soak, parts 1 and 2",
    paths: ["packages/cards/src/modular-matrix-soak-1.test.ts", "packages/cards/src/modular-matrix-soak-2.test.ts"],
  },
  {
    name: "modular soak 3-4",
    title: "Modular set soak, parts 3 and 4",
    paths: ["packages/cards/src/modular-matrix-soak-3.test.ts", "packages/cards/src/modular-matrix-soak-4.test.ts"],
  },
  // The MarvelCDB decklist games, dealt over four files the same way (./playable/marvelcdb-decklists.ts).
  {
    name: "MarvelCDB decklists 1-2",
    title: "MarvelCDB decklists, parts 1 and 2",
    paths: [
      "packages/cards/src/playable/marvelcdb-decklists-1.test.ts",
      "packages/cards/src/playable/marvelcdb-decklists-2.test.ts",
    ],
  },
  {
    name: "MarvelCDB decklists 3-4",
    title: "MarvelCDB decklists, parts 3 and 4",
    paths: [
      "packages/cards/src/playable/marvelcdb-decklists-3.test.ts",
      "packages/cards/src/playable/marvelcdb-decklists-4.test.ts",
    ],
  },
  { name: "random decks", title: "Random deck soak", paths: ["packages/cards/src/playable/random-decks.test.ts"] },
  { name: "modular matrix", title: "Modular matrix pairings", paths: ["packages/cards/src/modular-matrix.test.ts"] },
];
const soakExcludes = SOAKS.flatMap((soak) => soak.paths)
  .map((path) => `--exclude "**/${path.replace(/^packages\/cards\//, "")}"`)
  .join(" ");
// Waves 6 to 10 have no single slow file but 15 to 28 CPU-minutes of 70 to 120 files each, which made them the slowest
// jobs once the soaks moved out (11 to 19 minutes, 2026-10-16). Vitest's `--shard` splits them by file count; with
// that many files of similar length the parts come out about even. About eight CPU-minutes a job.
const WAVE_SHARDS = { 6: 2, 7: 3, 8: 3, 9: 3, 10: 2 };
// The client's one slow file, a two-hero Breakout soak (5 to 6 minutes), runs alone; the other ~490 files are mostly
// import time (Phaser) and split in two. The client job took 10 to 13 minutes as one (2026-10-16).
const CLIENT_SOAK = "packages/client/src/view/breakout-two-hero-soak.test.ts";
const CLIENT_SHARDS = 2;
// The mod SDK's community pack tests (content-packs/community, fetched by packs-fetch.mjs) run in a job of their own:
// each pack is built and then played through dozens of seeded smoke games, about two CPU-minutes in all, and sharing a
// runner with the SDK's other tests pushed single tests past the 30 s timeout. A pack's rulings file shares the job
// because it reads the same build (packages/mod-sdk/src/fixtures/community-pack.ts builds each pack once per run). A
// new pack's rulings file runs in the other mod-sdk job until it is listed here, and so does a listed file that is
// renamed (it is then no longer excluded there), so no file falls out of the run.
const MOD_SDK_PACK_TESTS = [
  "community-packs",
  "carnage-nep",
  "gwenpool-ptt",
  "mephisto-nep",
  "night-thrasher-dh",
  "punisher-pk",
  "throg-ptt",
  "yondu-dh",
].map((name) => `packages/mod-sdk/src/${name}.test.ts`);
const modSdkPackExcludes = MOD_SDK_PACK_TESTS.map(
  (path) => `--exclude "**/${path.replace(/^packages\/mod-sdk\//, "")}"`,
).join(" ");
const shards = (count) => Array.from({ length: count }, (_, index) => index + 1);
const capitalized = (text) => text[0].toUpperCase() + text.slice(1);

// `name` is the job's name in the checks list; `title` heads its test report on the run's summary page.

const include = [
  ...(lower.length > 0
    ? [
        {
          name: lower.join(" and "),
          title: capitalized(`${lower.map((project) => LOWER_TITLE[project]).join(" and ")} tests`),
          args: lower.map((project) => `--project @mc/${project}`).join(" "),
        },
      ]
    : []),
  // The save-transfer Worker's tests take seconds and need nothing from the other packages. The self-hosted room
  // server runs the Worker's room tests again over SQLite, so it shares the job.
  ...(has("sync-worker")
    ? [
        {
          name: "sync-worker",
          title: "Sync Worker and room server tests",
          args: "--project @mc/sync-worker --project @mc/room-server --project @mc/room-admin",
        },
      ]
    : []),
  // The Lit components' tests take seconds in a DOM stand-in (happy-dom) and need nothing from the other packages. The
  // room server's admin panel is built from them, so its tests come along when the job above isn't running them.
  ...(has("ui")
    ? [
        {
          name: "ui",
          title: "UI component tests",
          args: has("sync-worker") ? "--project @mc/ui" : "--project @mc/ui --project @mc/room-admin",
        },
      ]
    : []),
  // The mod SDK's tests build and validate the sample packs; they import the cards package but nothing imports them.
  ...(has("mod-sdk")
    ? [
        { name: "mod-sdk", title: "Mod SDK tests", args: `--project @mc/mod-sdk ${modSdkPackExcludes}` },
        {
          name: "mod-sdk (community packs)",
          title: "Community pack tests",
          args: `--project @mc/mod-sdk ${MOD_SDK_PACK_TESTS.join(" ")}`,
        },
      ]
    : []),
  ...(has("client")
    ? [
        ...shards(CLIENT_SHARDS).map((part) => ({
          name: `client (${part}/${CLIENT_SHARDS})`,
          title: `Game client tests, part ${part} of ${CLIENT_SHARDS}`,
          args: `--project @mc/client --exclude "**/${CLIENT_SOAK.replace(/^packages\/client\//, "")}" --shard=${part}/${CLIENT_SHARDS}`,
        })),
        {
          name: "client (Breakout soak)",
          title: "Breakout two-hero soak",
          args: `--project @mc/client ${CLIENT_SOAK}`,
        },
      ]
    : []),
  ...(has("cards")
    ? [
        {
          name: "cards (shared)",
          title: "Shared card tests (core set, campaigns, ability DSL)",
          args: `--project @mc/cards --exclude "**/src/wave*/**" ${soakExcludes}`,
        },
        ...SOAKS.map((soak) => ({
          name: `cards (${soak.name})`,
          title: soak.title,
          args: `--project @mc/cards ${soak.paths.join(" ")}`,
        })),
        ...wavesOnDisk()
          .filter((wave) => wave >= plan.firstWave)
          // The trailing slash keeps wave1 from also matching wave10.
          .flatMap((wave) => {
            const count = WAVE_SHARDS[wave] ?? 1;
            const args = `--project @mc/cards ${WAVES_DIR}/wave${wave}/`;
            if (count === 1) return [{ name: `cards wave ${wave}`, title: `Wave ${wave} card tests`, args }];
            return shards(count).map((part) => ({
              name: `cards wave ${wave} (${part}/${count})`,
              title: `Wave ${wave} card tests, part ${part} of ${count}`,
              args: `${args} --shard=${part}/${count}`,
            }));
          }),
      ]
    : []),
];

console.log(JSON.stringify({ include }));
