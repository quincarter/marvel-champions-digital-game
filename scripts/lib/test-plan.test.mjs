import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync, writeFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it } from "node:test";
import { affectedBy, everything } from "./test-plan.mjs";

const ALL = everything().projects;
const projects = (...paths) => affectedBy(paths).projects;

describe("affectedBy: files outside packages/", () => {
  it("runs no unit tests for docs, .claude/, root or .github Markdown and unreleased fragments", () => {
    for (const path of [
      "docs/phase7-wave9.md",
      "docs/guided-mode.md",
      ".claude/agents/lit-expert.md",
      ".claude/skills/release-announcement/SKILL.md",
      "README.md",
      "CLAUDE.md",
      ".github/pull_request_template.md",
      ".github/ISSUE_TEMPLATE/bug.md",
      ".changes/unreleased/Changed-20261207-151011.yaml",
    ])
      assert.deepEqual(projects(path), [], path);
  });

  it("runs the client's tests for the docs the client's tests read", () => {
    for (const path of [
      "docs/rules/mc_rulesreference_v18_compressed.md",
      "docs/rules/mc_rulesreference_v18_compressed.pdf",
      "docs/rulings/marvel-champions-rulings-post-rrg-1-7.md",
      "docs/releases/history.json",
      "docs/releases/es/v1.4.1.md",
      "docs/screenshots/releases/v1.4.1/release-notes-header.md",
      "docs/progression.md",
      ".changes/v1.4.1.md",
    ])
      assert.deepEqual(projects(path), ["client"], path);
  });

  it("runs everything for the campaign rulebooks, a workflow, the lockfile and Markdown a test reads", () => {
    for (const path of [
      "docs/campaign-modes/markdown/mc50_agents_of_shield.md",
      ".github/workflows/tests.yml",
      "pnpm-lock.yaml",
      "art/campaigns/trors/rulebook/SOURCE.md",
    ])
      assert.deepEqual(projects(path), ALL, path);
  });

  it("runs the Worker and room server job, and not the client, for a room server change", () => {
    assert.deepEqual(projects("packages/room-server/src/server.ts"), ["sync-worker", "room-server", "room-admin"]);
    assert.deepEqual(projects("packages/sync-worker/src/game-room.ts"), [
      "client",
      "sync-worker",
      "room-server",
      "room-admin",
    ]);
  });

  it("runs the admin panel's tests for the panel and for the components it is built from", () => {
    assert.deepEqual(projects("packages/room-admin/src/main.ts"), ["sync-worker", "room-server", "room-admin"]);
    assert.deepEqual(projects("packages/ui/src/panel.ts"), ["client", "room-admin", "ui"]);
  });

  it("keeps a skipped doc from hiding a package change beside it", () => {
    assert.deepEqual(projects("docs/phase7-wave9.md", "packages/engine/src/x.ts"), [
      "engine",
      "cards",
      "client",
      "mod-sdk",
    ]);
  });
});

// Every `docs/` file or folder the packages' code reads must run some tests when it changes, so a new test that reads
// docs can't silently fall into the "affects nothing" rule. A read is a string that is a path: relative
// (`"../../../../docs/…"`, as a glob or a URL takes it) or from the repository root (`"docs/…"` or `` `docs/…/${x}` ``,
// joined to a root). Prose that cites a doc (`"docs/phase7-wave9.md §3.49: …"`), a comment and a URL's
// `…/blob/main/docs/…` are not reads.
describe("affectedBy: docs the packages read", () => {
  const QUOTES = new Set(['"', "'", "`"]);
  // Read, but only if present, so a change there can't fail a test.
  const OPTIONAL_READS = new Map([
    ["docs/cards/by_pack/", "packages/cards/tools/card-brief.test.ts, a dev tool, reads it only when it exists"],
  ]);
  // Native shells, static files and build output hold no test code.
  const SKIP = new Set(["node_modules", "dist", "android", "ios", "src-tauri", "public", "resources"]);
  function* sources(dir) {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (SKIP.has(entry.name) || entry.name.startsWith(".")) continue;
      const path = join(dir, entry.name);
      if (entry.isDirectory()) yield* sources(path);
      else if (/\.(ts|mts|mjs)$/.test(entry.name)) yield path;
    }
  }
  /** The docs paths a source file reads, by the rule above. */
  function docsRead(text) {
    const paths = [];
    for (let at = text.indexOf("docs/"); at !== -1; at = text.indexOf("docs/", at + 5)) {
      const path = /^docs\/[A-Za-z0-9_./*-]*/.exec(text.slice(at, at + 300))[0];
      let start = at;
      while (text.startsWith("../", start - 3)) start -= 3;
      if (!QUOTES.has(text[start - 1])) continue;
      const end = at + path.length;
      const wholeString = QUOTES.has(text[end]) || text.startsWith("${", end);
      if (start === at && !wholeString) continue;
      const line = text.slice(text.lastIndexOf("\n", at) + 1, at).trimStart();
      if (/^(\/\/|\*|\/\*)/.test(line)) continue;
      paths.push(path.replace(/\*.*$/, "x"));
    }
    return paths;
  }
  let named;
  function docsNamed() {
    if (named) return named;
    named = new Map();
    for (const file of sources("packages")) {
      const text = readFileSync(file, "utf8");
      if (text.includes("docs/")) for (const path of docsRead(text)) named.set(path, file);
    }
    return named;
  }

  it("tells a read from prose, a comment and a URL", () => {
    assert.deepEqual(docsRead('const a = "docs/rules/x.md";'), ["docs/rules/x.md"]);
    assert.deepEqual(docsRead("const a = `docs/campaign-modes/${file}`;"), ["docs/campaign-modes/"]);
    assert.deepEqual(docsRead('glob("../../../../docs/rulings/*.md")'), ["docs/rulings/x"]);
    assert.deepEqual(docsRead('new URL("../../docs/progression.md §2 prose", root)'), ["docs/progression.md"]);
    assert.deepEqual(docsRead('describe("docs/phase7-wave9.md §3.49: a title", () => {})'), []);
    assert.deepEqual(docsRead('  // reads "docs/rules/x.md"\n  /** "docs/rules/x.md" */'), []);
    assert.deepEqual(docsRead("const u = `${REPO}/blob/main/docs/project/ios-install.md`;"), []);
  });

  it("finds both relative and root-relative paths", () => {
    const found = docsNamed();
    assert.ok(found.has("docs/rules/mc_rulesreference_v18_compressed.md"), "relative glob in books.ts");
    assert.ok(found.has("docs/rules/mc_rulesreference_v18_compressed.pdf"), "root-relative path in books.ts");
    assert.ok(found.has("docs/releases/es/"), "root-relative folder in release-notes-es.test.ts");
    assert.ok(![...found.keys()].some((path) => path.startsWith("docs/project/")), "a GitHub URL is not a read");
  });

  it("runs some tests for every one of them", () => {
    for (const [path, source] of docsNamed()) {
      if (OPTIONAL_READS.has(path)) continue;
      // A folder (no extension) stands for a file inside it.
      const file = /\.\w+$/.test(path) ? path : path.replace(/\/?$/, "/x");
      assert.notDeepEqual(projects(file), [], `${path} (read in ${source}) runs no tests when it changes`);
    }
  });

  it("lists no path in OPTIONAL_READS that the code no longer reads", () => {
    const found = docsNamed();
    for (const path of OPTIONAL_READS.keys()) assert.ok(found.has(path), `${path} is no longer read; drop it`);
  });
});

describe("ci-test-plan.mjs", () => {
  const plan = (lines) => {
    const dir = mkdtempSync(join(tmpdir(), "mc-test-plan-"));
    const file = join(dir, "changed.txt");
    writeFileSync(file, lines.join("\n"));
    try {
      return JSON.parse(execFileSync(process.execPath, ["scripts/ci-test-plan.mjs", file], { encoding: "utf8" }));
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  };

  it("plans no job for a docs-only pull request", () => {
    assert.deepEqual(plan(["docs/phase7-wave9.md", "README.md"]), { include: [] });
  });

  it("plans the client's jobs for a rulings change", () => {
    const names = plan(["docs/rulings/marvel-champions-rulings-post-rrg-1-7.md"]).include.map((job) => job.name);
    assert.ok(names.length > 0 && names.every((name) => name.startsWith("client")), names.join(", "));
  });

  it("runs the room server's tests in the sync Worker's job", () => {
    const jobs = plan(["packages/room-server/src/server.ts"]).include;
    assert.deepEqual(
      jobs.map((job) => job.args),
      ["--project @mc/sync-worker --project @mc/room-server --project @mc/room-admin"],
    );
  });

  it("runs the admin panel's tests in the components' job when the sync Worker's isn't running", () => {
    const args = plan(["packages/ui/src/panel.ts"]).include.map((job) => job.args);
    assert.ok(args.includes("--project @mc/ui --project @mc/room-admin"), args.join("\n"));
  });

  it("plans every job when there is no list of changed files", () => {
    const out = JSON.parse(execFileSync(process.execPath, ["scripts/ci-test-plan.mjs"], { encoding: "utf8" }));
    assert.ok(out.include.some((job) => job.name.startsWith("cards wave")));
  });
});
