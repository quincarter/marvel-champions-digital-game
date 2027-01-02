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

describe("linux/preremove-media.sh", () => {
  const script = path.join(repo, "packages/client/src-tauri/linux/preremove-media.sh");
  const theGame = path.join(bin, "the-game");
  const shell = windows ? "C:\\Program Files\\Git\\bin\\sh.exe" : "sh";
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
    record({ game: appimage, kept: false });
  });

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

  it("never starts an older game, which would open instead", () => {
    game(appimage);
    assert.equal(uninstall().status, 0);
    assert.equal(called(), "");
    assert.ok(!fs.existsSync(path.join(data, "media")));
    assert.ok(fs.existsSync(path.join(data, "save.json")));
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
