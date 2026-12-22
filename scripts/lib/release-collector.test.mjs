import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, it } from "node:test";
import {
  androidApkName,
  clearDesktopBundles,
  collectDesktopBundles,
  collectSteamInstaller,
  desktopAssetName,
  getProjectVersion,
  iosIpaName,
  legacyAssetNames,
  repoRoot,
  steamInstallerName,
} from "./release-collector.mjs";

describe("installer names without a language (#1486)", () => {
  let saved;
  beforeEach(() => {
    saved = process.env.MC_ASSET_LANG;
    process.env.MC_ASSET_LANG = "none";
  });
  afterEach(() => {
    if (saved === undefined) delete process.env.MC_ASSET_LANG;
    else process.env.MC_ASSET_LANG = saved;
  });

  it("leaves the language out of every installer's name", () => {
    assert.equal(androidApkName("2.0.0", "es"), "MarvelChampions-2.0.0-Android.apk");
    assert.equal(iosIpaName("2.0.0"), "MarvelChampions-2.0.0-iOS-unsigned.ipa");
    assert.equal(
      desktopAssetName("Marvel Champions_2.0.0_x64-setup.exe", "target/release/bundle/nsis/x.exe", "2.0.0"),
      "MarvelChampions-2.0.0-Windows-x64-Setup.exe",
    );
  });

  it("still tags the language when MC_ASSET_LANG is unset, as the previews and local builds do", () => {
    delete process.env.MC_ASSET_LANG;
    assert.equal(androidApkName("2.0.0", "es"), "MarvelChampions-2.0.0-ES-Android.apk");
  });

  it("copies an installer under the -EN- and -ES- names older updaters look for", () => {
    assert.deepEqual(legacyAssetNames("MarvelChampions-2.0.0-Windows-x64-Setup.exe"), [
      "MarvelChampions-2.0.0-EN-Windows-x64-Setup.exe",
      "MarvelChampions-2.0.0-ES-Windows-x64-Setup.exe",
    ]);
    assert.deepEqual(legacyAssetNames("MarvelChampions-2.0.0-Android.apk"), [
      "MarvelChampions-2.0.0-EN-Android.apk",
      "MarvelChampions-2.0.0-ES-Android.apk",
    ]);
    assert.deepEqual(legacyAssetNames("MarvelChampions-2.0.0-macOS-AppleSilicon-arm64.app.tar.gz"), [
      "MarvelChampions-2.0.0-EN-macOS-AppleSilicon-arm64.app.tar.gz",
      "MarvelChampions-2.0.0-ES-macOS-AppleSilicon-arm64.app.tar.gz",
    ]);
  });

  it("makes no copies of a tagged name, a Steam script or anything else", () => {
    assert.deepEqual(legacyAssetNames("MarvelChampions-2.0.0-EN-Android.apk"), []);
    assert.deepEqual(legacyAssetNames("MarvelChampions-Linux-Install-for-Steam.sh"), []);
    assert.deepEqual(legacyAssetNames("SHA256SUMS.txt"), []);
    assert.deepEqual(legacyAssetNames("MarvelChampions-2.0.0-iOS-Simulator.zip"), []);
  });
});

describe("the Install for Steam release assets", () => {
  let dir;
  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "mc-release-"));
  });
  afterEach(() => {
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it("names the script without a version, so its releases/latest/download link never changes", () => {
    assert.equal(steamInstallerName("linux"), "MarvelChampions-Linux-Install-for-Steam.sh");
    assert.equal(steamInstallerName("darwin"), "MarvelChampions-macOS-Install-for-Steam.sh");
    assert.equal(steamInstallerName("win32"), "MarvelChampions-Windows-Install-for-Steam.cmd");
    assert.equal(steamInstallerName("aix"), null);
  });

  it("stages the same bytes as the repo's script: nothing about a release is stamped in", () => {
    const [script] = collectSteamInstaller("darwin", dir);
    assert.equal(
      fs.readFileSync(script.path, "utf8"),
      fs.readFileSync(path.join(repoRoot, "scripts", "macos", "install-for-steam.sh"), "utf8"),
    );
  });

  it("gives Windows one .cmd with CRLF line ends", () => {
    const [script] = collectSteamInstaller("win32", dir);
    const text = fs.readFileSync(script.path, "utf8");
    assert.ok(text.startsWith("<# : Install for Steam launcher."));
    assert.match(text, /\.SYNOPSIS/);
    assert.doesNotMatch(text, /[^\r]\n/);
  });

  // Windows' tar has no Unix modes to keep; the release is staged on Linux.
  it("keeps the Linux script executable in its archive, beside its art", { skip: process.platform === "win32" }, () => {
    const staged = collectSteamInstaller("linux", dir);
    assert.deepEqual(
      staged.map((asset) => asset.name),
      ["MarvelChampions-Linux-Install-for-Steam.sh", "MarvelChampions-Linux-Install-for-Steam.tar.gz"],
    );
    const listing = execFileSync("tar", ["-tvzf", staged[1].path], { encoding: "utf8" });
    assert.match(listing, /^-rwxr-xr-x .*MarvelChampions-Install-for-Steam\/install-for-steam\.sh$/m);
    assert.match(listing, /steam-art\/hero\.jpg$/m);
  });
});

describe("the desktop release assets", () => {
  let dir;
  let target;
  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "mc-release-"));
    target = path.join(dir, "target");
  });
  afterEach(() => {
    fs.rmSync(dir, { recursive: true, force: true });
  });

  const bundle = (file, text, triple = "") => {
    const full = path.join(target, triple, "release", "bundle", file);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, text);
  };

  it("takes the game's AppImage, not the build tools Tauri leaves in bundle/appimage/tools", () => {
    bundle("appimage/Marvel Champions_1.7.0_amd64.AppImage", "the game");
    bundle("appimage/tools/linuxdeploy-07333c6-x86_64.AppImage", "linuxdeploy");
    bundle("appimage/tools/linuxdeploy-plugin-appimage.AppImage", "its plugin");
    const staged = collectDesktopBundles(path.join(dir, "release"), target);
    assert.equal(staged.length, 1);
    assert.match(staged[0].name, new RegExp(`^MarvelChampions-${getProjectVersion()}-E[NS]-Linux-x64\\.AppImage$`));
    assert.equal(fs.readFileSync(staged[0].path, "utf8"), "the game");
  });

  it("refuses two bundles with one release name, such as an older version's left in the folder", () => {
    bundle("appimage/Marvel Champions_1.6.0_amd64.AppImage", "old");
    bundle("appimage/Marvel Champions_1.7.0_amd64.AppImage", "new");
    assert.throws(() => collectDesktopBundles(path.join(dir, "release"), target), /Two bundles would both be/);
  });

  it("clears an older version's installers, and only those", () => {
    bundle("appimage/Marvel Champions_1.6.0_amd64.AppImage", "old");
    bundle("appimage/tools/linuxdeploy-07333c6-x86_64.AppImage", "linuxdeploy");
    clearDesktopBundles(target);
    const appimage = path.join(target, "release", "bundle", "appimage");
    assert.deepEqual(fs.readdirSync(appimage), ["tools"]);
    assert.equal(fs.readdirSync(path.join(appimage, "tools")).length, 1);
  });

  const extensions = () =>
    collectDesktopBundles(path.join(dir, "release"), target)
      .map((asset) => path.extname(asset.name))
      .sort();

  it("stages each kind of Linux installer", () => {
    bundle("appimage/Marvel Champions_1.7.0_amd64.AppImage", "a");
    bundle("deb/Marvel Champions_1.7.0_amd64.deb", "b");
    bundle("rpm/Marvel Champions-1.7.0-1.x86_64.rpm", "c");
    assert.deepEqual(extensions(), [".AppImage", ".deb", ".rpm"]);
  });

  it("stages the Windows installers", () => {
    bundle("msi/Marvel Champions_1.7.0_x64_en-US.msi", "a");
    bundle("nsis/Marvel Champions_1.7.0_x64-setup.exe", "b");
    assert.deepEqual(extensions(), [".exe", ".msi"]);
  });

  it("stages the macOS ones, built for a named target", () => {
    bundle("dmg/Marvel Champions_1.7.0_aarch64.dmg", "a", "aarch64-apple-darwin");
    bundle("macos/Marvel Champions.app.tar.gz", "b", "aarch64-apple-darwin");
    assert.deepEqual(extensions(), [".dmg", ".gz"]);
  });
});
