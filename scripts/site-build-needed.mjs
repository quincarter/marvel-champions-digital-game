// `node scripts/site-build-needed.mjs <changed-files.txt> [<base-ref>]`: prints `build=true` when a pull request's
// changed files (one repo-relative path a line, a rename's old name and a deleted file's included) can change the site
// pages' build, else `build=false`, with the reason on stderr, for CI's "Build the site pages" job
// (netlify-deploy.yml).
// `<base-ref>` is the commit before the pull request (HEAD^1 of its merge commit), traced too so a deleted or renamed
// input counts; when it can't be read, the build is needed. With `--list` it prints every input of the working tree.
// The rule is scripts/lib/site-inputs.mjs.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { gitTree, SITE_DATA, siteBuildNeeded, siteCodeInputs, workingTree } from "./lib/site-inputs.mjs";

const repo = resolve(import.meta.dirname, "..");
const head = workingTree(repo);

if (process.argv[2] === "--list") {
  const { files, unresolved } = siteCodeInputs(head);
  console.log([...files, ...SITE_DATA, "packages/*/package.json", ".changes/vX.Y.Z.md"].join("\n"));
  for (const miss of unresolved) console.error(`unresolved: ${miss}`);
  process.exit(0);
}

const changed = readFileSync(process.argv[2], "utf8").split("\n").filter(Boolean);
let base = null;
try {
  if (process.argv[3]) base = gitTree(repo, process.argv[3]);
} catch {
  base = null;
}
// GitHub lists at most 3,000 of a pull request's files: one that big may have changed one it didn't list.
const { build, reason } =
  changed.length >= 3000
    ? { build: true, reason: "GitHub lists only 3,000 of this pull request's files" }
    : siteBuildNeeded(changed, head, base);
console.log(`build=${build}`);
console.error(`Site pages ${build ? "built" : "skipped"}: ${reason}.`);
