// src/art/grayscale.ts
/**
* A picture's gray copy, baked once (issue #716). A live grayscale filter re-renders its picture through a framebuffer
* on every frame the screen draws, which on Extras' shelf of locked tiles made each frame of the fade-in 60 to 190 ms.
* Baked into its own texture, a gray picture draws like any other. It is baked at the size it is drawn at (to a
* power-of-two bucket), not the picture's own: some are 2400 x 3600, and uploading those for a 180-pixel tile held the
* screen for a fifth of a second.
*
* The same mix as Phaser's `ColorMatrix.grayscale(1)` (`saturate(-1)`: every channel the mean of the three), so a
* baked picture looks as the filtered one did. Alpha is left as it is. Plain TypeScript, for the worker and the tests.
*/
function grayscalePixels(data) {
	for (let index = 0; index + 3 < data.length; index += 4) {
		const gray = (data[index] + data[index + 1] + data[index + 2]) / 3;
		data[index] = gray;
		data[index + 1] = gray;
		data[index + 2] = gray;
	}
}
/**
* The size to bake a `source` picture at so it still covers `slot` (a cover crop's scale), never larger than the
* picture itself.
*/
function bakedSizeOf(source, slot) {
	if (source.width <= 0 || source.height <= 0) return {
		width: 1,
		height: 1
	};
	const scale = Math.min(1, Math.max(slot.width / source.width, slot.height / source.height));
	return {
		width: Math.max(1, Math.round(source.width * scale)),
		height: Math.max(1, Math.round(source.height * scale))
	};
}
// src/art/pixelate.ts
/** The size of a pixelated bake: `cells` wide, the crop's aspect tall (at least one cell). */
function pixelatedSizeOf(pixelate) {
	const { crop, cells } = pixelate;
	return {
		width: cells,
		height: Math.max(1, Math.round(cells * crop.h / Math.max(1, crop.w)))
	};
}
// src/workers/picture-bake.worker.ts
/**
* Bakes a picture off the main thread: fetches and decodes it, scales it to the slot it is drawn in (issue #722), mixes
* its pixels to gray when asked (issue #716, `art/grayscale.ts`) on an `OffscreenCanvas`, and hands the bitmap back.
* The main thread only uploads it.
*/
const worker = self;
async function bakedBitmapOf(url, slot, gray, pixelate) {
	const response = await fetch(url);
	if (!response.ok) return null;
	const source = await createImageBitmap(await response.blob());
	if (pixelate) {
		const tiny = pixelatedSizeOf(pixelate);
		const small = new OffscreenCanvas(tiny.width, tiny.height);
		const draw = small.getContext("2d");
		if (!draw) {
			source.close();
			throw new Error("No 2D context on an OffscreenCanvas here");
		}
		const { x, y, w, h } = pixelate.crop;
		draw.drawImage(source, x, y, w, h, 0, 0, tiny.width, tiny.height);
		source.close();
		return small.transferToImageBitmap();
	}
	const size = bakedSizeOf(source, slot);
	const canvas = new OffscreenCanvas(size.width, size.height);
	const context = canvas.getContext("2d", { willReadFrequently: true });
	if (!context) {
		source.close();
		throw new Error("No 2D context on an OffscreenCanvas here");
	}
	context.imageSmoothingQuality = "high";
	context.drawImage(source, 0, 0, size.width, size.height);
	source.close();
	if (gray) {
		const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
		grayscalePixels(pixels.data);
		context.putImageData(pixels, 0, 0);
	}
	return canvas.transferToImageBitmap();
}
worker.addEventListener("message", (event) => {
	const { id, url, slot, gray, pixelate } = event.data;
	bakedBitmapOf(url, slot, gray, pixelate).then((bitmap) => worker.postMessage({
		id,
		bitmap
	}, bitmap ? [bitmap] : []), () => worker.postMessage({
		id,
		bitmap: null,
		failed: true
	}));
});
