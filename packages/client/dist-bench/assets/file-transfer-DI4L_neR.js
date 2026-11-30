const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["assets/dist-BlgxlieR.js","assets/dist-Bun68IPf.js","assets/core-iIW_76d8.js","assets/core-BmCth7or.js"])))=>i.map(i=>d[i]);
import { t as __vitePreload } from "./preload-helper-BhofnfyO.js";
import { n as detectPlatform } from "./platform-gHsC5gzk.js";
import { i as saveFileNameOf, r as parseSaveFile } from "./save-file-DTKmYj8o.js";
// src/platform/android-save-file.ts
/** True in the Android app, where a file goes out through `saveTextOnAndroid` rather than a download link. */
function savesThroughAndroidPicker(platform, userAgent) {
	return platform === "capacitor" && /android/i.test(userAgent);
}
var saveFile = null;
/** Resolves false when the player closes the picker without saving; rejects when the file couldn't be written. */
async function saveTextOnAndroid(fileName, contents, mimeType) {
	saveFile ??= __vitePreload(async () => {
		const { registerPlugin } = await import("./dist-BlgxlieR.js");
		return { registerPlugin };
	}, __vite__mapDeps([0,1])).then(({ registerPlugin }) => ({ plugin: registerPlugin("SaveFile") }), (error) => {
		saveFile = null;
		throw error;
	});
	const { plugin } = await saveFile;
	const { saved } = await plugin.save({
		fileName,
		contents,
		mimeType
	});
	return saved;
}
// src/save-data/file-transfer.ts
/**
* Getting a save-data file out of the game and back in, through the DOM's own file plumbing (Phaser has none).
*
* Out: a browser downloads it through a throwaway `<a download>`. The desktop app (Tauri) asks the system's own Save
* dialog, opened in Downloads with the file name filled in (`src-tauri/src/save_file.rs`): a desktop webview doesn't
* download, and macOS's share sheet offers AirDrop and Mail rather than a folder. The phone apps (Capacitor) go to the
* share sheet (Files, AirDrop, Drive) when the webview can share files, and fall back to the same link otherwise. The
* Android app's WebView can do neither, so it opens Android's own Save dialog (`platform/android-save-file.ts`, #534).
* In: a throwaway `<input type="file">`, which every shell routes to its own picker.
*/
function exportRouteFor(platform, canShareFiles, userAgent = "") {
	if (platform === "tauri") return "save-dialog";
	if (savesThroughAndroidPicker(platform, userAgent)) return "android-save";
	if (platform === "capacitor" && canShareFiles) return "share";
	return "download";
}
/** Closing the Save dialog reads as closing the share sheet: an AbortError, which the overlay shows no status for. */
var cancelled = () => new DOMException("The save dialog was closed.", "AbortError");
function deliverSaveFile(file) {
	return deliverTextFile(saveFileNameOf(file.exportedAt), JSON.stringify(file), "application/json");
}
/**
* Hands a text file out by this shell's route (above): the save data, a replay (`replay/replay-files.ts`) or a game's
* log. Rejects with an AbortError when the player closes the dialog or sheet.
*/
async function deliverTextFile(name, text, type, dialog) {
	const blob = new Blob([text], { type });
	const shared = new File([blob], name, { type });
	const nav = globalThis.navigator;
	const canShareFiles = typeof nav?.share === "function" && nav.canShare?.({ files: [shared] }) === true;
	switch (exportRouteFor(detectPlatform(), canShareFiles, nav?.userAgent ?? "")) {
		case "save-dialog": {
			const { invoke } = await __vitePreload(async () => {
				const { invoke } = await import("./core-iIW_76d8.js");
				return { invoke };
			}, __vite__mapDeps([2,3]));
			if (await invoke("save_text_file", {
				fileName: name,
				contents: text,
				...dialog ? {
					title: dialog.title,
					filterName: dialog.filterName,
					extension: dialog.extension
				} : {}
			}) === null) throw cancelled();
			return;
		}
		case "android-save":
			if (!await saveTextOnAndroid(name, text, type)) throw cancelled();
			return;
		case "share":
			await nav.share({
				files: [shared],
				title: name
			});
			return;
	}
	const url = URL.createObjectURL(blob);
	const link = document.createElement("a");
	link.href = url;
	link.download = name;
	link.style.display = "none";
	document.body.append(link);
	link.click();
	link.remove();
	setTimeout(() => URL.revokeObjectURL(url), 0);
}
/**
* Opens the file picker and parses what comes back. Resolves `null` when the player closes the picker without
* choosing, so the caller can tell that apart from a bad file.
*/
async function pickSaveFile() {
	const picked = await pickFile("application/json,.json");
	if (picked === null) return null;
	if (picked === "unreadable") return {
		ok: false,
		error: "That file couldn't be read."
	};
	return parseSaveFile(new TextDecoder().decode(picked));
}
/**
* Opens the file picker for `accept` and reads the chosen file's bytes: null when the picker closes with nothing
* chosen, "unreadable" when the file can't be read or is over `maxBytes`.
*/
function pickFile(accept, maxBytes) {
	if (detectPlatform() === "tauri") return pickFileNatively(accept, maxBytes);
	return new Promise((resolve) => {
		const input = document.createElement("input");
		input.type = "file";
		input.accept = accept;
		input.style.display = "none";
		let settled = false;
		const finish = (result) => {
			if (settled) return;
			settled = true;
			input.remove();
			resolve(result);
		};
		input.addEventListener("change", () => {
			const chosen = input.files?.[0];
			if (!chosen) return finish(null);
			if (maxBytes !== void 0 && chosen.size > maxBytes) return finish("unreadable");
			chosen.arrayBuffer().then((buffer) => finish(new Uint8Array(buffer)), () => finish("unreadable"));
		});
		input.addEventListener("cancel", () => finish(null));
		document.body.append(input);
		input.click();
	});
}
/** The extensions an `accept` list names (".json" → "json"); its MIME types are for the browser's picker only. */
function extensionsOf(accept) {
	return accept.split(",").map((part) => part.trim()).filter((part) => part.startsWith(".") && part.length > 1).map((part) => part.slice(1).toLowerCase());
}
async function pickFileNatively(accept, maxBytes) {
	try {
		const { invoke } = await __vitePreload(async () => {
			const { invoke } = await import("./core-iIW_76d8.js");
			return { invoke };
		}, __vite__mapDeps([2,3]));
		const bytes = await invoke("open_file", {
			extensions: extensionsOf(accept),
			maxBytes: maxBytes ?? null
		});
		return bytes.byteLength === 0 ? null : new Uint8Array(bytes);
	} catch {
		return "unreadable";
	}
}
export { saveTextOnAndroid as a, pickSaveFile as i, deliverTextFile as n, savesThroughAndroidPicker as o, pickFile as r, deliverSaveFile as t };
