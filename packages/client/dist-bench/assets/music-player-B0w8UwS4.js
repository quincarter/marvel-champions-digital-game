import { S as trackTitleOf, _ as EXTRAS_ENTRIES } from "./progression-CQTdvYyC.js";
import { z as clampMusicVolume } from "./input-shortcuts-BDd0Axu9.js";
// src/view/music-player.ts
/** The earned songs, in the jukebox's own order. */
function earnedSongsOf(extras, entries = EXTRAS_ENTRIES.music) {
	const songs = [];
	for (const entry of entries) {
		if (entry.content.kind !== "track" || !extras.isOpen(entry.unlock)) continue;
		songs.push({
			id: entry.id,
			title: entry.title,
			where: entry.subtitle,
			track: entry.content.track
		});
	}
	return songs;
}
/** How many songs are still to earn. */
function lockedSongCount(extras, entries = EXTRAS_ENTRIES.music) {
	return entries.filter((entry) => entry.content.kind === "track" && !extras.isOpen(entry.unlock)).length;
}
/** The song title a track plays as, for "Now playing". */
function nowPlayingTitleOf(track) {
	return trackTitleOf(track);
}
/**
* `pool` in a random order (Fisher-Yates), never starting with `avoidKey` (the song playing now) when there is any
* other song to start with.
*/
function shuffledQueue(pool, avoidKey = null, random = Math.random) {
	const queue = [...pool];
	for (let index = queue.length - 1; index > 0; index -= 1) {
		const other = Math.min(index, Math.floor(random() * (index + 1)));
		[queue[index], queue[other]] = [queue[other], queue[index]];
	}
	if (queue.length > 1 && queue[0].key === avoidKey) [queue[0], queue[queue.length - 1]] = [queue.at(-1), queue[0]];
	return queue;
}
/**
* The next song to shuffle to, and the queue left after it. Songs no longer in `pool` drop out of the queue, and an
* empty queue is dealt again from `pool`, avoiding `playingKey` so a new round never repeats the song just heard.
*/
function nextShuffled(queue, pool, playingKey, random = Math.random) {
	const keys = new Set(pool.map((track) => track.key));
	let left = queue.filter((track) => keys.has(track.key) && (pool.length < 2 || track.key !== playingKey));
	if (left.length === 0) left = shuffledQueue(pool, playingKey, random);
	const [track = null, ...rest] = left;
	return {
		track,
		queue: rest
	};
}
/** A song's clock, `m:ss`: "1:05". */
function clockOf(seconds) {
	const whole = Math.max(0, Math.floor(seconds));
	return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
}
/** How long "Now playing" stays open before it folds back into the music button. */
var NOW_PLAYING_HOLD_MS = 3200;
/** A song that starts while no screen shows the button is still announced if the button turns up this soon after. */
var NOW_PLAYING_LATE_MS = 2500;
/** The music button's slot: the Report button's size, just left of it. */
function musicSlotBeside(report, gap = 8) {
	return {
		x: report.x - gap - report.width,
		y: report.y,
		width: report.width,
		height: report.height
	};
}
/**
* Desktop and tablet: the music button opens out to its left into a pill reading "Now playing" and the song, sized to
* the text and never past `minX` (what else is on the bar).
*/
function nowPlayingPill(icon, textWidth, minX) {
	const right = icon.x + icon.width;
	const width = Math.max(icon.width, Math.min(icon.width + textWidth + 18, right - minX));
	return {
		x: right - width,
		y: icon.y,
		width,
		height: icon.height
	};
}
/**
* Phone, on a screen that draws its own bar (the Title): the bar's row is full (the eyebrow runs along its left, the icons
* sit at its right), so the pill opens out under the icons, flush to the right gutter, over the art and clear of the logo.
* `icon` is the music button; the result is the pill at full width.
*/
function nowPlayingPhonePill(icon, screenWidth, textWidth) {
	const gutter = 8;
	const width = Math.min(screenWidth - 16, icon.width + textWidth + 18);
	return {
		x: screenWidth - gutter - width,
		y: icon.y + icon.height + 6,
		width,
		height: icon.height
	};
}
/** Phone: a notification that slides down from the top of the screen, just under the top bar. */
function nowPlayingBanner(icon, screenWidth) {
	return {
		x: 8,
		y: icon.y + icon.height + 10,
		width: screenWidth - 16,
		height: 56
	};
}
/** The music's playback gain for a volume setting (`Settings.musicVolume`, 0–100 percent of `full`). */
function musicGainOf(volume, full) {
	return full * clampMusicVolume(volume) / 100;
}
/** The volume a press or drag at `x` along the slider's track sets: the share of the track left of it, in percent. */
function volumeAtTrack(x, track) {
	if (track.width <= 0) return 100;
	return clampMusicVolume((x - track.x) / track.width * 100);
}
/** One step of the volume down (`-1`) or up (`1`), landing on the step marks: 47 steps up to 50, not 57. */
function steppedVolume(volume, direction) {
	const marks = clampMusicVolume(volume) / 10;
	const next = direction > 0 ? Math.floor(marks) + 1 : Math.ceil(marks) - 1;
	return clampMusicVolume(next * 10);
}
export { lockedSongCount as a, nextShuffled as c, nowPlayingPill as d, nowPlayingTitleOf as f, earnedSongsOf as i, nowPlayingBanner as l, volumeAtTrack as m, NOW_PLAYING_LATE_MS as n, musicGainOf as o, steppedVolume as p, clockOf as r, musicSlotBeside as s, NOW_PLAYING_HOLD_MS as t, nowPlayingPhonePill as u };
