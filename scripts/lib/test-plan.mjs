// Which unit tests a set of changed files can affect. Shared by CI (scripts/ci-test-plan.mjs) and the local
// `pnpm test:affected` (scripts/test-affected.mjs), so both skip by the same rule.
//
// The rule follows the import direction, which only points one way (checked 2026-10-09):
//   - packages: client → cards → engine → content. A change to a package can break it and the packages above it.
//   - waves of the cards package: a wave's scripts import only from earlier waves. A change inside wave folders can
//     break those waves and later ones, so the earlier waves are skipped. Anything else in the cards package (core,
//     campaigns, the DSL, the test harness) runs every wave.
//   - the sync Worker (packages/sync-worker) stands outside that chain, but the client imports its wire protocol, so
//     a change there runs its own tests and the client's. The self-hosted room server (packages/room-server) runs the
//     Worker's room code and its room tests again over SQLite, so it runs in the same job: a change to either package
//     runs both, and a change to the room server alone runs no client tests (nothing imports it).
//   - the mod SDK (packages/mod-sdk) sits above the cards package and below the client, which imports it to load
//     installed packs. A change there, or to the sample packs in `content-packs/` (the client's pack tests build the
//     sample), runs its tests and the client's; a change to cards, engine or content runs them too.
//   - the Lit components (packages/ui) sit below the client and import nothing of ours; the client imports them. A
//     change there runs their tests and the client's.
//   - the room server's admin panel (packages/room-admin) is built from the Lit components and the Worker's protocol,
//     and the room server serves it and tests it against a real port: a change to any of the four runs its tests, and
//     a change to the panel runs the room server's. The client imports neither.
//   - `docs/`, `.claude/` and Markdown at the root or under `.github/` affect nothing, except the files the client's
//     tests read (the release notes in `docs/releases/` and `.changes/v*.md`, the Rules Reference and rulings in
//     `docs/rules/` and `docs/rulings/`, `docs/progression.md`, the release screenshots' headers), which run the
//     client's tests, and the campaign rulebooks in `docs/campaign-modes/`, which the content package's tests read and
//     so run everything. An unreleased changelog fragment affects nothing. Any other file outside `packages/` (the
//     lockfile, a config, a workflow, art a test may read) runs everything.
import { readdirSync } from "node:fs";

export const WAVES_DIR = "packages/cards/src";

// Lowest in the dependency chain first: a change to one affects it and everything after it.
const PROJECTS = ["content", "engine", "cards", "client"];
const PACKAGE_FILE = /^packages\/(content|engine|cards|client)\//;
const WAVE_FILE = /^packages\/cards\/src\/wave(\d+)\//;
const SYNC_WORKER_FILE = /^packages\/sync-worker\//;
const ROOM_SERVER_FILE = /^packages\/room-(server|admin)\//;
const UI_FILE = /^packages\/ui\//;
const MOD_SDK_FILE = /^(packages\/mod-sdk|content-packs)\//;
// Read by the client's tests (release-notes-es, release-history-notes, release-notice, release-report-spanish,
// progression-guide, vite-release-history, and books.test.ts for the Rules Reference and rulings text and PDFs).
const CLIENT_DOC_FILE =
  /^(docs\/releases\/|docs\/screenshots\/releases\/|docs\/rules\/|docs\/rulings\/|docs\/progression\.md$|\.changes\/v[^/]*\.md$)/;
// Read by the content package's tests (aos-campaign.test.ts), so they run everything.
const CONTENT_DOC_FILE = /^docs\/campaign-modes\//;
// Markdown only at the root or under `.github/`: elsewhere (art/, content-packs/) a test reads SOURCE.md and CREDITS.md.
const NEVER_AFFECTS_TESTS = /^(\.changes\/|\.claude\/|docs\/)|^(\.github\/(.*\/)?)?[^/]+\.md$/;

/** The wave numbers that have a folder in the cards package, ascending. */
export function wavesOnDisk() {
  return readdirSync(WAVES_DIR, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && /^wave\d+$/.test(entry.name))
    .map((entry) => Number(entry.name.slice(4)))
    .sort((a, b) => a - b);
}

/**
 * `projects`: the packages whose tests to run, in dependency order (empty when nothing changed that a test could
 * see). `firstWave`: the earliest cards wave to run, or 0 for every wave.
 */
export function affectedBy(changedPaths) {
  let lowest = PROJECTS.length;
  let firstWave = Infinity;
  let syncWorker = false;
  let ui = false;
  let modSdk = false;
  for (const path of changedPaths) {
    if (CLIENT_DOC_FILE.test(path)) {
      lowest = Math.min(lowest, PROJECTS.indexOf("client"));
      continue;
    }
    if (CONTENT_DOC_FILE.test(path)) return everything();
    if (NEVER_AFFECTS_TESTS.test(path)) continue;
    if (MOD_SDK_FILE.test(path)) {
      modSdk = true;
      lowest = Math.min(lowest, PROJECTS.indexOf("client"));
      continue;
    }
    if (UI_FILE.test(path)) {
      ui = true;
      lowest = Math.min(lowest, PROJECTS.indexOf("client"));
      continue;
    }
    if (ROOM_SERVER_FILE.test(path)) {
      syncWorker = true;
      continue;
    }
    if (SYNC_WORKER_FILE.test(path)) {
      syncWorker = true;
      lowest = Math.min(lowest, PROJECTS.indexOf("client"));
      continue;
    }
    const pkg = PACKAGE_FILE.exec(path);
    if (!pkg) return everything();
    lowest = Math.min(lowest, PROJECTS.indexOf(pkg[1]));
    if (pkg[1] === "cards") {
      const wave = WAVE_FILE.exec(path);
      firstWave = Math.min(firstWave, wave ? Number(wave[1]) : 0);
    }
  }
  // A change below the cards package reaches every wave.
  if (lowest < PROJECTS.indexOf("cards") || firstWave === Infinity) firstWave = 0;
  if (lowest <= PROJECTS.indexOf("cards")) modSdk = true;
  return {
    projects: [
      ...PROJECTS.slice(lowest),
      ...(syncWorker ? ["sync-worker", "room-server"] : []),
      ...(syncWorker || ui ? ["room-admin"] : []),
      ...(ui ? ["ui"] : []),
      ...(modSdk ? ["mod-sdk"] : []),
    ],
    firstWave,
  };
}

export function everything() {
  return { projects: [...PROJECTS, "sync-worker", "room-server", "room-admin", "ui", "mod-sdk"], firstWave: 0 };
}
