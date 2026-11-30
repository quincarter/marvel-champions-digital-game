import { n as detectPlatform } from "./platform-gHsC5gzk.js";
// src/platform/linux-desktop.ts
/** True for the desktop app on Linux: a Tauri shell whose user agent names Linux and not Android. */
function isLinuxDesktopApp(isTauri, userAgent) {
	return isTauri && /Linux/i.test(userAgent) && !/Android/i.test(userAgent);
}
/** `isLinuxDesktopApp` for the page this code is running in (false outside a browser, as in unit tests). */
function runningInLinuxDesktopApp() {
	if (typeof navigator === "undefined") return false;
	return isLinuxDesktopApp(detectPlatform() === "tauri", navigator.userAgent);
}
// src/art/bitmap-canvas.ts
/**
* The bitmap as a canvas, which is what Phaser is handed. Not the `ImageBitmap` itself: WebGL ignores
* `UNPACK_FLIP_Y_WEBGL` for an `ImageBitmap`, and Phaser flips every texture it uploads, so a bitmap came out upside
* down. A `bitmaprenderer` canvas takes the bitmap over without copying it and uploads like any other canvas.
*
* Except in the Linux desktop app (WebKitGTK; Bazzite, the Steam Deck): there a `bitmaprenderer` canvas keeps its pixels
* in a GPU buffer that texImage2D read back wrongly, so baked tiles came out as blocky noise or blank frames, a
* different set each run (the owner, 2026-10-24). That build copies the bitmap into a plain 2D canvas instead, a
* software one (`willReadFrequently`), which uploads from ordinary memory, and closes the bitmap.
*/
function canvasOf(bitmap, copyIntoPlainCanvas = runningInLinuxDesktopApp()) {
	const canvas = document.createElement("canvas");
	canvas.width = bitmap.width;
	canvas.height = bitmap.height;
	if (!copyIntoPlainCanvas) {
		const renderer = canvas.getContext("bitmaprenderer");
		if (renderer) {
			renderer.transferFromImageBitmap(bitmap);
			return canvas;
		}
	}
	canvas.getContext("2d", { willReadFrequently: true })?.drawImage(bitmap, 0, 0);
	bitmap.close();
	return canvas;
}
/**
* The bitmap as a canvas that can be uploaded again and again: a plain software 2D canvas, always, whatever the
* platform. For pixels more than one texture is made from, such as a painted label kept for reuse
* (`ui/label-bitmap-cache.ts`) and shared by every label with the same text and style.
*
* A `bitmaprenderer` canvas uploads right the first time but not always after: on some Windows players' GPUs every
* label reused from the cache came back blank (the title menu after the Mod Store, Settings after changing a setting),
* while a label painted fresh, a hovered or selected one, showed (v0.46.0).
*/
function reusableCanvasOf(bitmap) {
	return canvasOf(bitmap, true);
}
export { runningInLinuxDesktopApp as i, reusableCanvasOf as n, isLinuxDesktopApp as r, canvasOf as t };
