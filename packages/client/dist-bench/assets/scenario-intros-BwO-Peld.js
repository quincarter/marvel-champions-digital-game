// src/campaign/scenario-intros.ts
var SPIDER_MAN = {
	kind: "hero",
	identityId: "01001a",
	name: "Spider-Man (Peter Parker)"
};
var RHINO_INTRO = {
	scenarioId: "rhino",
	title: "Rhino",
	art: { kind: "scenario" },
	page: {
		file: "intro",
		width: 1600,
		height: 1069,
		lettered: true,
		beats: [
			{
				panel: {
					x: 100,
					y: 50,
					w: 800,
					h: 660
				},
				caption: "Midtown. Lunch hour. Something big is coming up the avenue — fast.",
				lines: [{
					speaker: SPIDER_MAN,
					text: "Is that a garbage truck? Please be a garbage truck. Please be a…",
					fallback: "A hero turns toward the rumble just as the cars start flying.",
					placement: {
						bubble: {
							x: 960,
							y: 200
						},
						speaker: {
							x: 675,
							y: 322
						}
					}
				}]
			},
			{
				panel: {
					x: 610,
					y: 60,
					w: 840,
					h: 700
				},
				sfx: "THOOM! THOOM!",
				lines: [{
					speaker: {
						kind: "npc",
						name: "Rhino"
					},
					text: "OUTTA MY WAY! NOBODY STOPS THE RHINO!",
					placement: {
						bubble: {
							x: 1100,
							y: 100
						},
						speaker: {
							x: 975,
							y: 330
						}
					}
				}]
			},
			{
				panel: {
					x: 0,
					y: 0,
					w: 1600,
					h: 1069
				},
				lines: [{
					speaker: SPIDER_MAN,
					text: "Nope. Not a truck. Okay, big guy — let's find out if that horn's as thick as your head.",
					fallback: "One very large Rhino. No brakes. Someone has to stop him.",
					placement: {
						bubble: {
							x: 230,
							y: 120
						},
						speaker: {
							x: 662,
							y: 318
						}
					}
				}]
			}
		]
	}
};
var WOLVERINE = {
	kind: "hero",
	identityId: "35001a",
	name: "Wolverine (Logan)"
};
var SABRETOOTH = {
	kind: "npc",
	name: "Sabretooth"
};
var SABRETOOTH_INTRO = {
	scenarioId: "sabretooth",
	title: "Sabretooth",
	art: { kind: "scenario" },
	page: {
		file: "intro",
		width: 1024,
		height: 711,
		lettered: true,
		beats: [
			{
				panel: {
					x: 20,
					y: 20,
					w: 580,
					h: 480
				},
				caption: "The north woods. Fresh snow. An old scent on the wind.",
				lines: [{
					speaker: SABRETOOTH,
					text: "Smelled ya a mile off, runt. Ya didn't think I'd miss our little get-together?",
					placement: {
						bubble: {
							x: 125,
							y: 95
						},
						speaker: {
							x: 385,
							y: 265
						}
					}
				}]
			},
			{
				panel: {
					x: 430,
					y: 110,
					w: 580,
					h: 480
				},
				sfx: "SNIKT!",
				lines: [{
					speaker: WOLVERINE,
					text: "Every time, Creed. And every time, you crawl home in pieces.",
					fallback: "Someone steps out of the treeline to meet him. This hunt ends here.",
					placement: {
						bubble: {
							x: 850,
							y: 185
						},
						speaker: {
							x: 640,
							y: 262
						}
					}
				}]
			},
			{
				panel: {
					x: 20,
					y: 20,
					w: 580,
					h: 480
				},
				lines: [{
					speaker: SABRETOOTH,
					text: "Not today. Today I take my time, and then I go find the senator.",
					placement: {
						bubble: {
							x: 125,
							y: 95
						},
						speaker: {
							x: 385,
							y: 265
						}
					}
				}]
			},
			{
				panel: {
					x: 0,
					y: 0,
					w: 1024,
					h: 711
				},
				lines: [{
					speaker: WOLVERINE,
					text: "I'm the best there is at what I do, bub. And what I'm about to do to you ain't pretty.",
					fallback: "Claws out. Snow flying. Only one of them walks out of these woods.",
					placement: {
						bubble: {
							x: 830,
							y: 105
						},
						speaker: {
							x: 625,
							y: 248
						}
					}
				}]
			}
		]
	}
};
/**
* A one-off intro built from the box's own official rulebook page: two beats over the same 1800×1800 square every
* `extract-artboards` render is (a closer crop, then the whole page) rather than hand-placed panels, since the
* page's own printed lettering is the story already — no captions/lines of ours to place beat by beat.
* `campaignId`/`page` must resolve through `campaignRulebookPageFor` (`art/campaign-art.ts`) or the scene shows
* nothing; `scenarioIntroFor`'s own pool test below guards that.
*/
function rulebookIntro(scenarioId, title, campaignId, page) {
	return {
		scenarioId,
		title,
		art: {
			kind: "rulebook",
			campaignId,
			page
		},
		page: {
			file: `${campaignId}/page_${String(page).padStart(3, "0")}`,
			width: 1800,
			height: 1800,
			lettered: true,
			beats: [{
				panel: {
					x: 0,
					y: 0,
					w: 1800,
					h: 1800
				},
				lines: []
			}]
		}
	};
}
var INTROS = [
	RHINO_INTRO,
	SABRETOOTH_INTRO,
	...[
		rulebookIntro("sandman", "Sandman", "sm", 8),
		rulebookIntro("venom", "Venom", "sm", 10),
		rulebookIntro("mysterio", "Mysterio", "sm", 12),
		rulebookIntro("sinister-six", "The Sinister Six", "sm", 14),
		rulebookIntro("venom-goblin", "Venom Goblin", "sm", 16),
		rulebookIntro("project-wideawake", "Project Wideawake", "mut_gen", 8),
		rulebookIntro("master-mold", "Master Mold", "mut_gen", 11),
		rulebookIntro("mansion-attack", "Mansion Attack", "mut_gen", 14),
		rulebookIntro("magneto", "Magneto", "mut_gen", 17),
		rulebookIntro("morlock-siege", "Morlock Siege", "next_evol", 8),
		rulebookIntro("on-the-run", "On the Run", "next_evol", 10),
		rulebookIntro("juggernaut", "Juggernaut", "next_evol", 13),
		rulebookIntro("mister-sinister", "Mister Sinister", "next_evol", 15),
		rulebookIntro("stryfe", "Stryfe", "next_evol", 17),
		rulebookIntro("unus", "Unus", "aoa", 7),
		rulebookIntro("four-horsemen", "Four Horsemen", "aoa", 10),
		rulebookIntro("apocalypse", "Apocalypse", "aoa", 13),
		rulebookIntro("dark-beast", "Dark Beast", "aoa", 15),
		rulebookIntro("en-sabah-nur", "En Sabah Nur", "aoa", 18),
		rulebookIntro("black-widow", "Black Widow", "aos", 8),
		rulebookIntro("batroc", "Batroc", "aos", 10),
		rulebookIntro("modok", "M.O.D.O.K.", "aos", 12),
		rulebookIntro("thunderbolts", "Thunderbolts", "aos", 14),
		rulebookIntro("baron-zemo", "Baron Zemo", "aos", 17),
		rulebookIntro("brotherhood-of-badoon", "Brotherhood of Badoon", "gmw", 7),
		rulebookIntro("infiltrate-the-museum", "Infiltrate the Museum", "gmw", 9),
		rulebookIntro("escape-the-museum", "Escape the Museum", "gmw", 11),
		rulebookIntro("nebula", "Nebula", "gmw", 13),
		rulebookIntro("ebony-maw", "Ebony Maw", "mts", 5),
		rulebookIntro("tower-defense", "Tower Defense", "mts", 9),
		rulebookIntro("thanos", "Thanos", "mts", 15),
		rulebookIntro("hela", "Hela", "mts", 19),
		rulebookIntro("loki", "Loki", "mts", 23),
		rulebookIntro("crossbones", "Crossbones", "trors", 4),
		rulebookIntro("absorbing-man", "Absorbing Man", "trors", 6),
		rulebookIntro("taskmaster", "Taskmaster", "trors", 9),
		rulebookIntro("zola", "Zola", "trors", 11),
		rulebookIntro("red-skull", "Red Skull", "trors", 14)
	]
];
/** The intro for a scenario, or null when it has none. */
function scenarioIntroFor(scenarioId) {
	return INTROS.find((intro) => intro.scenarioId === scenarioId) ?? null;
}
export { scenarioIntroFor as t };
