// ../../art/teamups/angel-psylocke/badge.jpg?url
var badge_default$18 = "/assets/badge-BToswiAv.jpg";
// ../../art/teamups/angel-psylocke/splash.jpg?url
var splash_default$21 = "/assets/splash-D34vUtjj.jpg";
// ../../art/teamups/ant-man-wasp/badge.jpg?url
var badge_default$17 = "/assets/badge-Vsw8uBZf.jpg";
// ../../art/teamups/ant-man-wasp/splash.jpg?url
var splash_default$20 = "/assets/splash-BfZuYr1p.jpg";
// ../../art/teamups/black-panther-shuri-black-panther-t-challa/splash.webp?url
var splash_default$19 = "/assets/splash-DlbSvWFw.webp";
// ../../art/teamups/black-widow-winter-soldier/badge.webp?url
var badge_default$16 = "/assets/badge-Y3E5rigX.webp";
// ../../art/teamups/black-widow-winter-soldier/splash.webp?url
var splash_default$18 = "/assets/splash-CW9MaPWO.webp";
// ../../art/teamups/cable-deadpool/badge.jpg?url
var badge_default$15 = "/assets/badge-6lQv7IVQ.jpg";
// ../../art/teamups/cable-deadpool/splash.jpg?url
var splash_default$17 = "/assets/splash-DNX60e9d.jpg";
// ../../art/teamups/captain-america-winter-soldier/badge.webp?url
var badge_default$14 = "/assets/badge-D428ABAc.webp";
// ../../art/teamups/captain-america-winter-soldier/splash.webp?url
var splash_default$16 = "/assets/splash-CSD0Hqae.webp";
// ../../art/teamups/cindy-moon-peter-parker/splash.webp?url
var splash_default$15 = "/assets/splash-B3RqeORK.webp";
// ../../art/teamups/colossus-shadowcat/badge.png?url
var badge_default$13 = "/assets/badge-B2WiF98u.png";
// ../../art/teamups/colossus-shadowcat/splash.jpg?url
var splash_default$14 = "/assets/splash-_sK2i_AA.jpg";
// ../../art/teamups/colossus-wolverine/badge.webp?url
var badge_default$12 = "/assets/badge-FhXX9sbp.webp";
// ../../art/teamups/colossus-wolverine/splash.jpg?url
var splash_default$13 = "/assets/splash-DEY_VOK6.jpg";
// ../../art/teamups/cyclops-phoenix/badge.webp?url
var badge_default$11 = "/assets/badge-jW9Hyf5X.webp";
// ../../art/teamups/cyclops-phoenix/splash.jpg?url
var splash_default$12 = "/assets/splash-DqaDTDoO.jpg";
// ../../art/teamups/daredevil-echo/badge.jpg?url
var badge_default$10 = "/assets/badge-BY53n5dz.jpg";
// ../../art/teamups/daredevil-echo/splash.jpg?url
var splash_default$11 = "/assets/splash-D0enkG0f.jpg";
// ../../art/teamups/gambit-rogue/badge.webp?url
var badge_default$9 = "/assets/badge-BUHiE_6v.webp";
// ../../art/teamups/gambit-rogue/splash.jpg?url
var splash_default$10 = "/assets/splash-BDJ-W0oo.jpg";
// ../../art/teamups/gamora-nebula/badge.png?url
var badge_default$8 = "/assets/badge-DgdnXuhL.png";
// ../../art/teamups/gamora-nebula/splash.jpg?url
var splash_default$9 = "/assets/splash-YQh2DrvO.jpg";
// ../../art/teamups/groot-rocket-raccoon/badge.webp?url
var badge_default$7 = "/assets/badge-DQnPOMnf.webp";
// ../../art/teamups/groot-rocket-raccoon/splash.jpg?url
var splash_default$8 = "/assets/splash-B43kjmeH.jpg";
// ../../art/teamups/gwen-stacy-miles-morales/badge.png?url
var badge_default$6 = "/assets/badge-DX4LFS-B.png";
// ../../art/teamups/gwen-stacy-miles-morales/splash.png?url
var splash_default$7 = "/assets/splash-DQlafaLI.png";
// ../../art/teamups/hercules-thor/badge.jpg?url
var badge_default$5 = "/assets/badge-DDTKyF-L.jpg";
// ../../art/teamups/hercules-thor/splash.jpg?url
var splash_default$6 = "/assets/splash-CNWYM_Ap.jpg";
// ../../art/teamups/iron-fist-luke-cage/splash.webp?url
var splash_default$5 = "/assets/splash-BeZ7MUNc.webp";
// ../../art/teamups/iron-man-war-machine/badge.png?url
var badge_default$4 = "/assets/badge-ng81Jy2e.png";
// ../../art/teamups/iron-man-war-machine/splash.jpg?url
var splash_default$4 = "/assets/splash-C8bFQrMn.jpg";
// ../../art/teamups/jubilee-wolverine/badge.png?url
var badge_default$3 = "/assets/badge-KxZhmduR.png";
// ../../art/teamups/jubilee-wolverine/splash.png?url
var splash_default$3 = "/assets/splash-66QgYggN.png";
// ../../art/teamups/maria-hill-nick-fury/badge.webp?url
var badge_default$2 = "/assets/badge-DSj__FSu.webp";
// ../../art/teamups/maria-hill-nick-fury/splash.webp?url
var splash_default$2 = "/assets/splash-Dm3eHc2T.webp";
// ../../art/teamups/phoenix-storm/badge.webp?url
var badge_default$1 = "/assets/badge-DiYA0M4f.webp";
// ../../art/teamups/phoenix-storm/splash.jpg?url
var splash_default$1 = "/assets/splash-DNGte0ny.jpg";
// ../../art/teamups/quicksilver-scarlet-witch/badge.png?url
var badge_default = "/assets/badge-BMccEx_w.png";
// ../../art/teamups/quicksilver-scarlet-witch/splash.jpg?url
var splash_default = "/assets/splash-dO6sJtJH.jpg";
// src/view/badge-crop.ts
var DEFAULT_BADGE_FOCUS = {
	x: .5,
	y: .5,
	zoom: 1
};
/**
* The square to cut from a picture of this size: centered on the focus, then slid back inside the picture, so the
* rect never leaves the source image (a focus near an edge gives the nearest square that fits).
*/
function badgeCropRect(source, focus) {
	const side = Math.min(source.width, source.height) / Math.max(1, focus.zoom);
	return {
		x: Math.max(0, Math.min(source.width - side, source.width * focus.x - side / 2)),
		y: Math.max(0, Math.min(source.height - side, source.height * focus.y - side / 2)),
		width: side,
		height: side
	};
}
// src/art/team-up-art.ts
var SLOTS = ["splash", "badge"];
var slugOfName = (name) => name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
/** The folder name for a pair of names: lowercased, sorted, `gambit-rogue`. Order-independent. */
function teamUpSlug(names) {
	return names.map(slugOfName).sort().join("-");
}
/** Builds the catalog from a path → URL map. Only the part of each path from `art/` on is read. */
function parseTeamUpArt(files) {
	const found = /* @__PURE__ */ new Map();
	const unrecognized = [];
	for (const fullPath of Object.keys(files).sort()) {
		const underArt = fullPath.slice(fullPath.lastIndexOf("art/") + 4);
		const parts = underArt.split("/");
		if (parts[0] !== "teamups" || parts.length !== 3) {
			unrecognized.push(underArt);
			continue;
		}
		const folder = parts[1];
		if (folder.startsWith("_")) continue;
		const file = parts[2];
		const stem = file.slice(0, file.lastIndexOf("."));
		const slot = SLOTS.find((candidate) => candidate === stem);
		if (!slot) {
			unrecognized.push(underArt);
			continue;
		}
		const entry = found.get(folder) ?? {
			splash: null,
			badge: null
		};
		entry[slot] = {
			key: `team-up-art:${underArt}`,
			url: files[fullPath]
		};
		found.set(folder, entry);
	}
	return {
		pairs: found,
		unrecognized
	};
}
/** The pictures for a pair, or null when it has none at all. A pair with only one of the two gets just that one. */
function teamUpArtFor(catalog, names) {
	const slug = teamUpSlug(names);
	const art = catalog.pairs.get(slug) ?? null;
	if (art?.splash && BADGE_FOCUS[slug]?.source === "splash") return {
		splash: art.splash,
		badge: art.splash
	};
	return art;
}
/**
* The crop spec per pair, by slug (see `view/badge-crop.ts`): where the circle's square is centered, how far it is
* zoomed in, and which picture it is cut from. A pair without an entry shows its whole closeup, centered. Values are
* chosen by eye against the circle in the popup and the 64 and 48 px rings, so that both characters' heads sit inside
* the circle with a margin; the commented reason says what the default got wrong.
*/
var BADGE_FOCUS = {
	"iron-man-war-machine": {
		source: "splash",
		x: .444,
		y: .374,
		zoom: 1.335
	},
	"ant-man-wasp": {
		x: .57,
		y: .5,
		zoom: 1
	},
	"cyclops-phoenix": {
		source: "splash",
		x: .485,
		y: .22,
		zoom: 1.224
	},
	"gamora-nebula": {
		x: .42,
		y: .5,
		zoom: 1
	},
	"groot-rocket-raccoon": {
		x: .48,
		y: .5,
		zoom: 1
	},
	"quicksilver-scarlet-witch": {
		x: .47,
		y: .5,
		zoom: 1
	},
	"black-panther-shuri-black-panther-t-challa": {
		source: "splash",
		x: .5,
		y: .3,
		zoom: 1
	},
	"cindy-moon-peter-parker": {
		source: "splash",
		x: .5,
		y: .3,
		zoom: 1
	},
	"iron-fist-luke-cage": {
		source: "splash",
		x: .48,
		y: .47,
		zoom: 1.3
	}
};
/** The full picture standing in for a missing closeup is portrait, so its square looks at the faces (upper middle). */
var SPLASH_FALLBACK_FOCUS = {
	x: .5,
	y: .4,
	zoom: 1.3
};
/** The crop focus for a picture, by its catalog key (`team-up-art:teamups/<slug>/<slot>.<ext>`). */
function badgeFocusFor(pictureKey) {
	const [folder, file] = pictureKey.replace(/^team-up-art:teamups\//, "").split("/");
	const spec = folder ? BADGE_FOCUS[folder] : void 0;
	if (file?.startsWith("splash.")) return spec?.source === "splash" ? spec : SPLASH_FALLBACK_FOCUS;
	return spec?.source === "splash" ? DEFAULT_BADGE_FOCUS : spec ?? DEFAULT_BADGE_FOCUS;
}
/** Everything in `art/teamups/`. */
var TEAM_UP_ART = parseTeamUpArt(/* @__PURE__ */ Object.assign({
	"../../../../art/teamups/angel-psylocke/badge.jpg": badge_default$18,
	"../../../../art/teamups/angel-psylocke/splash.jpg": splash_default$21,
	"../../../../art/teamups/ant-man-wasp/badge.jpg": badge_default$17,
	"../../../../art/teamups/ant-man-wasp/splash.jpg": splash_default$20,
	"../../../../art/teamups/black-panther-shuri-black-panther-t-challa/splash.webp": splash_default$19,
	"../../../../art/teamups/black-widow-winter-soldier/badge.webp": badge_default$16,
	"../../../../art/teamups/black-widow-winter-soldier/splash.webp": splash_default$18,
	"../../../../art/teamups/cable-deadpool/badge.jpg": badge_default$15,
	"../../../../art/teamups/cable-deadpool/splash.jpg": splash_default$17,
	"../../../../art/teamups/captain-america-winter-soldier/badge.webp": badge_default$14,
	"../../../../art/teamups/captain-america-winter-soldier/splash.webp": splash_default$16,
	"../../../../art/teamups/cindy-moon-peter-parker/splash.webp": splash_default$15,
	"../../../../art/teamups/colossus-shadowcat/badge.png": badge_default$13,
	"../../../../art/teamups/colossus-shadowcat/splash.jpg": splash_default$14,
	"../../../../art/teamups/colossus-wolverine/badge.webp": badge_default$12,
	"../../../../art/teamups/colossus-wolverine/splash.jpg": splash_default$13,
	"../../../../art/teamups/cyclops-phoenix/badge.webp": badge_default$11,
	"../../../../art/teamups/cyclops-phoenix/splash.jpg": splash_default$12,
	"../../../../art/teamups/daredevil-echo/badge.jpg": badge_default$10,
	"../../../../art/teamups/daredevil-echo/splash.jpg": splash_default$11,
	"../../../../art/teamups/gambit-rogue/badge.webp": badge_default$9,
	"../../../../art/teamups/gambit-rogue/splash.jpg": splash_default$10,
	"../../../../art/teamups/gamora-nebula/badge.png": badge_default$8,
	"../../../../art/teamups/gamora-nebula/splash.jpg": splash_default$9,
	"../../../../art/teamups/groot-rocket-raccoon/badge.webp": badge_default$7,
	"../../../../art/teamups/groot-rocket-raccoon/splash.jpg": splash_default$8,
	"../../../../art/teamups/gwen-stacy-miles-morales/badge.png": badge_default$6,
	"../../../../art/teamups/gwen-stacy-miles-morales/splash.png": splash_default$7,
	"../../../../art/teamups/hercules-thor/badge.jpg": badge_default$5,
	"../../../../art/teamups/hercules-thor/splash.jpg": splash_default$6,
	"../../../../art/teamups/iron-fist-luke-cage/splash.webp": splash_default$5,
	"../../../../art/teamups/iron-man-war-machine/badge.png": badge_default$4,
	"../../../../art/teamups/iron-man-war-machine/splash.jpg": splash_default$4,
	"../../../../art/teamups/jubilee-wolverine/badge.png": badge_default$3,
	"../../../../art/teamups/jubilee-wolverine/splash.png": splash_default$3,
	"../../../../art/teamups/maria-hill-nick-fury/badge.webp": badge_default$2,
	"../../../../art/teamups/maria-hill-nick-fury/splash.webp": splash_default$2,
	"../../../../art/teamups/phoenix-storm/badge.webp": badge_default$1,
	"../../../../art/teamups/phoenix-storm/splash.jpg": splash_default$1,
	"../../../../art/teamups/quicksilver-scarlet-witch/badge.png": badge_default,
	"../../../../art/teamups/quicksilver-scarlet-witch/splash.jpg": splash_default
}));
export { parseTeamUpArt as a, DEFAULT_BADGE_FOCUS as c, badgeFocusFor as i, badgeCropRect as l, SPLASH_FALLBACK_FOCUS as n, teamUpArtFor as o, TEAM_UP_ART as r, teamUpSlug as s, BADGE_FOCUS as t };
