// node --test scripts/ (pnpm test:scripts). What removing the Linux game does about the pictures and music it downloaded:
// the package's script and the Install for Steam script each have the game itself delete them (--remove-media,
// packages/client/src-tauri/src/media_folder.rs). Everything around them is a stand-in in a temp folder.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, beforeEach, describe, it } from "node:test";

const repo = path.join(import.meta.dirname, "..", "..");
const windows = process.platform === "win32";
const temp = fs.mkdtempSync(path.join(os.tmpdir(), "mc-remove-media-"));
after(() => fs.rmSync(temp, { recursive: true, force: true }));
// As the shells see it: Git's own on Windows.
const posix = (file) =>
  windows ? file.replaceAll("\\", "/").replace(/^(\w):/, (_, d) => `/${d.toLowerCase()}`) : file;

const home = path.join(temp, "home", "q");
const bin = path.join(temp, "bin");
const data = path.join(home, ".local", "share", "com.quincarter.marvelchampions");
const calls = path.join(temp, "calls");

function write(file, text, mode) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text, { mode });
}
const program = (file, body) => write(file, `#!/bin/sh\n${body}\n`, 0o755);
/** The game: notes how it was called, prints `left` and answers `code`. */
const game = (file, left = "", code = 0) =>
  program(file, `echo "$* as $HOME" >> "${posix(calls)}"\nprintf '%s' "${left}"\nexit ${code}`);
const called = () => (fs.existsSync(calls) ? fs.readFileSync(calls, "utf8").trim() : "");

beforeEach(() => {
  fs.rmSync(temp, { recursive: true, force: true });
  write(path.join(data, "save.json"), "save");
  write(path.join(data, "media", "a.mp3"), "a");
  program(path.join(bin, "pgrep"), "exit 1");
});

/** The shell: on Windows the one that comes with Git, wherever Git is, or null. */
function findShell() {
  if (!windows) return "sh";
  const core = spawnSync("git", ["--exec-path"], { encoding: "utf8" }).stdout?.trim();
  // <Git>/mingw64/libexec/git-core
  const found = core && path.resolve(core, "..", "..", "..", "bin", "sh.exe");
  return found && fs.existsSync(found) ? found : null;
}
const shell = findShell();

describe("linux/preremove-media.sh", { skip: shell === null }, () => {
  const script = path.join(repo, "packages/client/src-tauri/linux/preremove-media.sh");
  const theGame = path.join(bin, "the-game");
  const remove = (argument) =>
    spawnSync(
      shell,
      ["-c", `PATH="${posix(bin)}:$PATH" MC_GAME="${posix(theGame)}" sh "${posix(script)}" ${argument}`],
      {
        encoding: "utf8",
      },
    );

  beforeEach(() => {
    // root, a service, two players (one never played) and nobody.
    const users = [
      ["root", 0, "/root"],
      ["mail", 8, posix(home)],
      ["q", 1000, posix(home)],
      ["r", 1001, `${posix(temp)}/home/r`],
      ["nobody", 65534, posix(home)],
    ];
    program(path.join(bin, "getent"), users.map(([u, id, h]) => `echo "${u}:x:${id}:${id}::${h}:/bin/sh"`).join("\n"));
    program(path.join(bin, "runuser"), `echo "runuser $2" >> "${posix(calls)}"\nshift 3\nexec "$@"`);
  });

  it("has the game delete them, as each player who has any", () => {
    game(theGame);
    for (const argument of ["remove", "0"]) {
      const result = remove(argument);
      assert.equal(result.status, 0, result.stderr);
      assert.equal(result.stdout, "");
      assert.equal(called(), `runuser q\n--remove-media as ${posix(home)}`);
      fs.rmSync(calls);
    }
  });

  it("leaves them alone when the package is updated or purged", () => {
    game(theGame);
    for (const argument of ["upgrade", "1", "purge", ""]) assert.equal(remove(argument).status, 0);
    assert.equal(called(), "");
  });

  it("names what is left, and never stops the removal", () => {
    game(theGame, "/mnt/usb/Marvel Champions Media", 3);
    const result = remove("remove");
    assert.equal(result.status, 0);
    assert.match(result.stdout, /still be files here: \/mnt\/usb\/Marvel Champions Media/);
    fs.rmSync(theGame);
    assert.equal(remove("remove").status, 0);
  });

  it("deletes nothing itself", () => {
    game(theGame);
    remove("remove");
    assert.ok(fs.existsSync(path.join(data, "media", "a.mp3")));
  });
});

// It works on Linux paths throughout (Steam's folders, Python's).
describe("install-for-steam.sh --uninstall", { skip: windows }, () => {
  const folder = path.join(home, "Applications", "MarvelChampions");
  const appimage = path.join(folder, "MarvelChampions.AppImage");
  const record = (values) =>
    write(path.join(home, ".marvel-champions", "install.json"), JSON.stringify({ method: "steam-script", ...values }));
  const uninstall = () =>
    spawnSync("bash", [path.join(repo, "scripts/linux/install-for-steam.sh"), "--uninstall"], {
      encoding: "utf8",
      env: { PATH: `${bin}:${process.env.PATH}`, HOME: home },
    });

  beforeEach(() => {
    program(path.join(bin, "uname"), "echo Linux");
    fs.mkdirSync(path.join(home, ".local/share/Steam/userdata/123/config"), { recursive: true });
    record({ game: appimage, kept: false, version: "1.13.0" });
  });
  /** An AppImage where there is no libfuse2: it only starts when told to unpack itself. */
  const fuseless = (left = "", code = 0) =>
    program(
      appimage,
      `[ -n "$APPIMAGE_EXTRACT_AND_RUN" ] || exit 127\necho "$*" >> "${calls}"\nprintf '%s' "${left}"\nexit ${code}`,
    );
  const chosen = { folder: "/mnt/usb/Marvel Champions Media", leftovers: [{ root: "/mnt/b", copy: true }], left: [] };
  const folders = /\/mnt\/usb\/Marvel Champions Media, \/mnt\/b/;

  it("has a game that knows about folders delete them", () => {
    game(appimage);
    write(path.join(data, "media-folder.json"), "{}");
    const result = uninstall();
    assert.equal(result.status, 0, result.stderr);
    assert.equal(called(), `--remove-media as ${home}`);
    assert.ok(!fs.existsSync(folder));
    assert.ok(fs.existsSync(path.join(data, "save.json")));
    assert.doesNotMatch(result.stdout, /not all of them/);
  });

  it("says which folder still has files when a drive is away", () => {
    game(appimage, "/mnt/usb/Marvel Champions Media", 3);
    write(path.join(data, "media-folder.json"), "{}");
    const result = uninstall();
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /not all of them: there may still be files in \/mnt\/usb\/Marvel Champions Media/);
  });

  it("runs the game without libfuse2 too", () => {
    fuseless();
    write(path.join(data, "media-folder.json"), JSON.stringify(chosen));
    const result = uninstall();
    assert.equal(result.status, 0, result.stderr);
    assert.equal(called(), "--remove-media");
    assert.doesNotMatch(result.stdout, /not all of them/);
  });

  it("keeps a game that could not be run, and names the folders", () => {
    for (const code of [1, 127]) {
      fuseless("", code);
      write(path.join(data, "media-folder.json"), JSON.stringify(chosen));
      const result = uninstall();
      assert.notEqual(result.status, 0);
      assert.match(result.stderr + result.stdout, folders);
      assert.ok(fs.existsSync(appimage) && fs.existsSync(path.join(data, "media", "a.mp3")));
    }
  });

  it("starts no game when no folder was ever chosen", () => {
    game(appimage);
    assert.equal(uninstall().status, 0);
    assert.equal(called(), "");
    assert.ok(!fs.existsSync(path.join(data, "media")));
    assert.ok(fs.existsSync(path.join(data, "save.json")));
  });

  it("never starts an older game, which would open instead, and names the folders a newer one used", () => {
    for (const version of ["1.12.0", "1.9.0", ""]) {
      game(appimage);
      record({ game: appimage, kept: false, version });
      write(path.join(data, "media-folder.json"), JSON.stringify(chosen));
      const result = uninstall();
      assert.equal(result.status, 0, result.stderr);
      assert.equal(called(), "");
      assert.match(result.stdout, folders);
      assert.ok(!fs.existsSync(folder));
    }
  });

  it("names no folder when the record has none, and says it can't tell when that can't be read", () => {
    const back = JSON.stringify({ folder: null, leftovers: [], left: [] });
    const old = (text) => {
      game(appimage);
      record({ game: appimage, kept: false, version: "1.12.0" });
      write(path.join(data, "media-folder.json"), text);
      return uninstall();
    };
    assert.doesNotMatch(old(back).stdout, /not all of them/);
    assert.match(old("not json").stdout, /not all of them: there may still be files in the folder you chose/);
    // Where the game can't be run, the default folder is the one with the files.
    fuseless("", 1);
    record({ game: appimage, kept: false, version: "1.13.0" });
    write(path.join(data, "media-folder.json"), back);
    const kept = uninstall();
    assert.ok((kept.stderr + kept.stdout).includes(`downloaded to ${path.join(data, "media")}, so it stays`));
  });

  it("leaves a game the player keeps elsewhere, and its files, alone", () => {
    const theirs = path.join(home, "Games", "Mine.AppImage");
    game(theirs);
    record({ game: theirs, kept: true });
    write(path.join(data, "media-folder.json"), "{}");
    assert.equal(uninstall().status, 0);
    assert.equal(called(), "");
    assert.ok(fs.existsSync(theirs) && fs.existsSync(path.join(data, "media", "a.mp3")));
  });
});
