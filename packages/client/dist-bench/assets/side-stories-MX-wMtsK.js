// ../../art/side-stories/thor-she-hulk-badlands-date/page-06.jpg?url
var page_06_default = "/assets/page-06-CYke94VJ.jpg";
// ../../art/side-stories/thor-she-hulk-badlands-date/page-11.jpg?url
var page_11_default = "/assets/page-11-D-tAllZU.jpg";
// ../../art/side-stories/thor-she-hulk-badlands-date/page-16.jpg?url
var page_16_default = "/assets/page-16-XQjwTF2H.jpg";
// ../../art/side-stories/thor-she-hulk-badlands-date/page-17.jpg?url
var page_17_default = "/assets/page-17-w56vuWtJ.jpg";
// src/art/side-stories-art.ts
function parseSideStoryArt(files) {
	const stories = /* @__PURE__ */ new Map();
	for (const fullPath of Object.keys(files).sort()) {
		const underArt = fullPath.slice(fullPath.lastIndexOf("art/side-stories/") + 17);
		const parts = underArt.split("/");
		if (parts.length !== 2 || parts[0].startsWith("_")) continue;
		const pages = stories.get(parts[0]) ?? [];
		pages.push({
			key: `side-story-art:${underArt}`,
			url: files[fullPath]
		});
		stories.set(parts[0], pages);
	}
	return stories;
}
/** A page's picture: the file in the story's folder named for the page (`page-06` → `page-06.jpg`). */
function sideStoryPageArt(art, storyId, file) {
	return (art.get(storyId) ?? []).find((picture) => picture.key.replace(/\.[^.]+$/, "").endsWith(`/${file}`)) ?? null;
}
var SIDE_STORY_ART = parseSideStoryArt(/* @__PURE__ */ Object.assign({
	"../../../../art/side-stories/thor-she-hulk-badlands-date/page-06.jpg": page_06_default,
	"../../../../art/side-stories/thor-she-hulk-badlands-date/page-11.jpg": page_11_default,
	"../../../../art/side-stories/thor-she-hulk-badlands-date/page-16.jpg": page_16_default,
	"../../../../art/side-stories/thor-she-hulk-badlands-date/page-17.jpg": page_17_default
}));
// src/content/side-stories.ts
/** A page read panel by panel, then whole. */
function letteredPage(file, width, height, panels) {
	return {
		file,
		width,
		height,
		lettered: true,
		beats: [...panels, {
			x: 0,
			y: 0,
			w: width,
			h: height
		}].map((panel) => ({
			panel,
			lines: []
		}))
	};
}
/** Two columns by three tiers, read left to right, top to bottom: pages 11 and 16 share the grid. */
function sixPanelGrid(rows, columns) {
	return rows.flatMap(([y0, y1]) => columns.map(([x0, x1]) => ({
		x: x0,
		y: y0,
		w: x1 - x0,
		h: y1 - y0
	})));
}
var SIDE_STORIES = [{
	id: "thor-she-hulk-badlands-date",
	title: "Worthy of a Second Date?",
	subtitle: "Thor and She-Hulk · Avengers (2018) #11",
	achievementId: "worthy-of-a-second-date",
	credit: "Avengers (2018) #11 · Jason Aaron, Cory Smith, Ed McGuinness, Karl Kesel · © Marvel",
	pages: [
		letteredPage("page-06", 1987, 3056, [
			{
				x: 0,
				y: 0,
				w: 540,
				h: 1060
			},
			{
				x: 540,
				y: 55,
				w: 1447,
				h: 1045
			},
			{
				x: 0,
				y: 1100,
				w: 1987,
				h: 760
			},
			{
				x: 0,
				y: 1770,
				w: 1987,
				h: 1286
			}
		]),
		letteredPage("page-11", 1987, 3056, sixPanelGrid([
			[127, 1023],
			[1048, 1943],
			[1970, 2930]
		], [[58, 983], [1002, 1929]])),
		letteredPage("page-16", 1987, 3056, sixPanelGrid([
			[140, 1105],
			[1131, 2020],
			[2047, 2927]
		], [[60, 985], [1011, 1930]])),
		letteredPage("page-17", 1292, 2615, [{
			x: 0,
			y: 0,
			w: 1292,
			h: 1180
		}])
	]
}];
/** A side story by id, or null. */
function sideStoryFor(id) {
	return SIDE_STORIES.find((story) => story.id === id) ?? null;
}
export { sideStoryPageArt as i, sideStoryFor as n, SIDE_STORY_ART as r, SIDE_STORIES as t };
