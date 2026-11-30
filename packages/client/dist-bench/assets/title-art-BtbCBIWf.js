import { i as pickPicture, t as coverFit } from "./pictures-WLbUCBA8.js";
// ../../art/title/back-to-basics-back-cover.jpg?url
var back_to_basics_back_cover_default$1 = "/assets/back-to-basics-back-cover-B3K9tXwo.jpg";
// ../../art/title/box-core-set.jpeg?url
var box_core_set_default$1 = "/assets/box-core-set-BAQkdJJh.jpeg";
// ../../art/title/hercules.jpeg?url
var hercules_default$1 = "/assets/hercules-Cr51LMW0.jpeg";
// ../../art/title/mutant-genesis-x-men.webp?url
var mutant_genesis_x_men_default$1 = "/assets/mutant-genesis-x-men-B8VoCFH5.webp";
// ../../art/title/rise-of-apocalypse.jpeg?url
var rise_of_apocalypse_default$1 = "/assets/rise-of-apocalypse-rxcKJqwX.jpeg";
// ../../art/title/spider-verse-team.webp?url
var spider_verse_team_default$1 = "/assets/spider-verse-team-CpW0FvAJ.webp";
// ../../art/title/wallpaper-1.jpg?url
var wallpaper_1_default$1 = "/assets/wallpaper-1-RbXkycjB.jpg";
// ../../art/title/wallpaper-2.jpg?url
var wallpaper_2_default$1 = "/assets/wallpaper-2-B3_nBBgp.jpg";
// ../../art/title/wallpaper-4-wide.webp?url
var wallpaper_4_wide_default$1 = "/assets/wallpaper-4-wide-CP3mwcJe.webp";
// ../../art/title/wallpaper-4.webp?url
var wallpaper_4_default$1 = "/assets/wallpaper-4-BdqgwxOv.webp";
// ../../art/title/wallpaper-5.jpg?url
var wallpaper_5_default$1 = "/assets/wallpaper-5-BunbmqF3.jpg";
// ../../art/title/wallpaper-portrait.jpg?url
var wallpaper_portrait_default$1 = "/assets/wallpaper-portrait-yMiZLuzY.jpg";
// ../../art/title/back-to-basics-back-cover.jpg?display
var back_to_basics_back_cover_default = "/assets/title-back-to-basics-back-cover-DpC_eD-3.webp";
// ../../art/title/box-core-set.jpeg?display
var box_core_set_default = "/assets/title-box-core-set-5rikWj2B.webp";
// ../../art/title/hercules.jpeg?display
var hercules_default = "/assets/title-hercules-Dh00r0wz.webp";
// ../../art/title/mutant-genesis-x-men.webp?display
var mutant_genesis_x_men_default = "/assets/title-mutant-genesis-x-men-DHDRy7El.webp";
// ../../art/title/rise-of-apocalypse.jpeg?display
var rise_of_apocalypse_default = "/assets/title-rise-of-apocalypse-DdE4JdwB.webp";
// ../../art/title/spider-verse-team.webp?display
var spider_verse_team_default = "/assets/title-spider-verse-team-byKfqZjI.webp";
// ../../art/title/wallpaper-1.jpg?display
var wallpaper_1_default = "/assets/title-wallpaper-1-D32mzfFL.webp";
// ../../art/title/wallpaper-2.jpg?display
var wallpaper_2_default = "/assets/title-wallpaper-2-hM67Rbvw.webp";
// ../../art/title/wallpaper-4-wide.webp?display
var wallpaper_4_wide_default = "/assets/title-wallpaper-4-wide-BAzP5BzX.webp";
// ../../art/title/wallpaper-4.webp?display
var wallpaper_4_default = "/assets/title-wallpaper-4-DCQj3mnS.webp";
// ../../art/title/wallpaper-5.jpg?display
var wallpaper_5_default = "/assets/title-wallpaper-5-WI_57psD.webp";
// ../../art/title/wallpaper-portrait.jpg?display
var wallpaper_portrait_default = "/assets/title-wallpaper-portrait-qPhPFEQX.webp";
// src/art/title-art.ts
var files = /* #__PURE__ */ Object.assign({
	"../../../../art/title/back-to-basics-back-cover.jpg": back_to_basics_back_cover_default$1,
	"../../../../art/title/box-core-set.jpeg": box_core_set_default$1,
	"../../../../art/title/hercules.jpeg": hercules_default$1,
	"../../../../art/title/mutant-genesis-x-men.webp": mutant_genesis_x_men_default$1,
	"../../../../art/title/rise-of-apocalypse.jpeg": rise_of_apocalypse_default$1,
	"../../../../art/title/spider-verse-team.webp": spider_verse_team_default$1,
	"../../../../art/title/wallpaper-1.jpg": wallpaper_1_default$1,
	"../../../../art/title/wallpaper-2.jpg": wallpaper_2_default$1,
	"../../../../art/title/wallpaper-4-wide.webp": wallpaper_4_wide_default$1,
	"../../../../art/title/wallpaper-4.webp": wallpaper_4_default$1,
	"../../../../art/title/wallpaper-5.jpg": wallpaper_5_default$1,
	"../../../../art/title/wallpaper-portrait.jpg": wallpaper_portrait_default$1
});
var displayFiles = /* #__PURE__ */ Object.assign({
	"../../../../art/title/back-to-basics-back-cover.jpg": back_to_basics_back_cover_default,
	"../../../../art/title/box-core-set.jpeg": box_core_set_default,
	"../../../../art/title/hercules.jpeg": hercules_default,
	"../../../../art/title/mutant-genesis-x-men.webp": mutant_genesis_x_men_default,
	"../../../../art/title/rise-of-apocalypse.jpeg": rise_of_apocalypse_default,
	"../../../../art/title/spider-verse-team.webp": spider_verse_team_default,
	"../../../../art/title/wallpaper-1.jpg": wallpaper_1_default,
	"../../../../art/title/wallpaper-2.jpg": wallpaper_2_default,
	"../../../../art/title/wallpaper-4-wide.webp": wallpaper_4_wide_default,
	"../../../../art/title/wallpaper-4.webp": wallpaper_4_default,
	"../../../../art/title/wallpaper-5.jpg": wallpaper_5_default,
	"../../../../art/title/wallpaper-portrait.jpg": wallpaper_portrait_default
});
/** Every picture in `art/title/`, in a stable (path-sorted) order. */
var TITLE_ART = Object.keys(files).sort().map((path) => ({
	key: `title-art:${path.slice(path.lastIndexOf("/") + 1)}`,
	url: files[path]
}));
/**
* `art` as its panel-size copy, under its own texture key (the full-size one may be loaded too, and a key holds one
* image). For a picture drawn in a panel rather than across the screen, so a phone does not fetch a 3.5 MB cover.
*/
function displayCopyOf(art) {
	const file = art.key.slice(art.key.indexOf(":") + 1);
	const path = Object.keys(displayFiles).find((p) => p.slice(p.lastIndexOf("/") + 1) === file);
	return path ? {
		...art,
		key: `${art.key}:display`,
		url: displayFiles[path]
	} : art;
}
/** One title picture at random, never the one shown last time when there is a choice. */
var pickTitleArt = pickPicture;
/**
* Every title picture's size in pixels, by file name. Sizes are only known after a picture loads, and the choice is
* made before, so they are recorded here (`title-art.test.ts` fails when a file in `art/title/` has no entry, or an
* entry has no file). A new picture: add its `width, height` here.
*/
var TITLE_ART_SIZES = {
	"back-to-basics-back-cover.jpg": {
		width: 3975,
		height: 3056
	},
	"box-core-set.jpeg": {
		width: 418,
		height: 478
	},
	"hercules.jpeg": {
		width: 815,
		height: 1295
	},
	"mutant-genesis-x-men.webp": {
		width: 875,
		height: 1350
	},
	"rise-of-apocalypse.jpeg": {
		width: 1080,
		height: 1350
	},
	"spider-verse-team.webp": {
		width: 1027,
		height: 1609
	},
	"wallpaper-1.jpg": {
		width: 2560,
		height: 1600
	},
	"wallpaper-2.jpg": {
		width: 8e3,
		height: 4456
	},
	"wallpaper-4-wide.webp": {
		width: 1800,
		height: 790
	},
	"wallpaper-4.webp": {
		width: 1999,
		height: 1499
	},
	"wallpaper-5.jpg": {
		width: 1500,
		height: 1003
	},
	"wallpaper-portrait.jpg": {
		width: 600,
		height: 927
	}
};
/** The most a title picture may be enlarged, in device pixels per picture pixel, before it looks soft or blocky. */
var TITLE_ART_MAX_UPSCALE = 1.5;
/** A picture's size by its texture key (`title-art:<file name>`), or null for one not in the table. */
function titleArtSizeOf(picture) {
	return TITLE_ART_SIZES[picture.key.slice(picture.key.indexOf(":") + 1).replace(/:display$/, "")] ?? null;
}
/**
* How far `size` is enlarged to cover `panel` (game units) drawn at `density` device pixels per unit: `coverFit`'s scale
* (which crops the overflowing side, so a tall picture in a wide panel is judged by its width) times the density.
*/
function upscaleOf(size, panel, density) {
	return coverFit(size, panel).scale * density;
}
/**
* One title picture for a panel, at random: only those that cover it enlarged by no more than `maxUpscale` (issue #760,
* low-resolution pictures looking pixelated on a high-density screen). When none do, the best-resolution picture (the
* least enlarged). Never `avoidKey` (the one shown last time) while there is another choice. A picture of unknown size
* counts as good enough; no panel (a phone draws no picture) is no filter.
*/
function pickTitleArtFor(pool, sizeOf, panel, density, avoidKey = null, random = Math.random, maxUpscale = TITLE_ART_MAX_UPSCALE) {
	if (!panel) return pickPicture(pool, avoidKey, random);
	const upscales = /* @__PURE__ */ new Map();
	for (const picture of pool) {
		const size = sizeOf(picture);
		upscales.set(picture, size ? upscaleOf(size, panel, density) : 0);
	}
	const choices = pool.length > 1 ? pool.filter((picture) => picture.key !== avoidKey) : pool;
	const good = choices.filter((picture) => upscales.get(picture) <= maxUpscale);
	if (good.length > 0) return pickPicture(good, null, random);
	let best = null;
	for (const picture of choices) if (best === null || upscales.get(picture) < upscales.get(best)) best = picture;
	return best;
}
export { titleArtSizeOf as a, pickTitleArtFor as i, displayCopyOf as n, pickTitleArt as r, TITLE_ART as t };
