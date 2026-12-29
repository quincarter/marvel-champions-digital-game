/**
 * The music player (#191): the songs the player has earned, the shuffle order they play in, and where the music
 * button, its "Now playing" announcement and the player panel are drawn.
 *
 * A song is earned where Extras' Music tab opens it (`progression/extras.ts`): the title and battle themes from the
 * start, a villain's themes by playing, beating or losing to them. Shuffle plays every earned song once, in a random
 * order, before any repeats, and never the same song twice in a row.
 *
 * Pure: no Phaser, no storage. `scenes/music-button.ts` and `scenes/music-player.ts` draw from it, and
 * `audio/music-controller.ts` plays from it.
 */
import type { Track } from "../audio/music-catalog.js";
import { EXTRAS_ENTRIES, trackTitleOf, type Extras, type ExtrasEntry } from "../progression/extras.js";
import type { Rect } from "./layout.js";
import { MUSIC_VOLUME_MAX, clampMusicVolume } from "../settings.js";

export interface PlayerSong {
  readonly id: string;
  readonly title: string;
  /** Where the song plays in the game: "Battle · Rhino · Victory · Core Set". */
  readonly where: string;
  readonly track: Track;
}

/** The earned songs, in the jukebox's own order. */
export function earnedSongsOf(
  extras: Pick<Extras, "isOpen">,
  entries: readonly ExtrasEntry[] = EXTRAS_ENTRIES.music,
): PlayerSong[] {
  const songs: PlayerSong[] = [];
  for (const entry of entries) {
    if (entry.content.kind !== "track" || !extras.isOpen(entry.unlock)) continue;
    songs.push({ id: entry.id, title: entry.title, where: entry.subtitle, track: entry.content.track });
  }
  return songs;
}

/** How many songs are still to earn. */
export function lockedSongCount(
  extras: Pick<Extras, "isOpen">,
  entries: readonly ExtrasEntry[] = EXTRAS_ENTRIES.music,
): number {
  return entries.filter((entry) => entry.content.kind === "track" && !extras.isOpen(entry.unlock)).length;
}

/** The song title a track plays as, for "Now playing". */
export function nowPlayingTitleOf(track: Track): string {
  return trackTitleOf(track);
}

/**
 * `pool` in a random order (Fisher-Yates), never starting with `avoidKey` (the song playing now) when there is any
 * other song to start with.
 */
export function shuffledQueue(
  pool: readonly Track[],
  avoidKey: string | null = null,
  random: () => number = Math.random,
): Track[] {
  const queue = [...pool];
  for (let index = queue.length - 1; index > 0; index -= 1) {
    const other = Math.min(index, Math.floor(random() * (index + 1)));
    [queue[index], queue[other]] = [queue[other]!, queue[index]!];
  }
  if (queue.length > 1 && queue[0]!.key === avoidKey) [queue[0], queue[queue.length - 1]] = [queue.at(-1)!, queue[0]!];
  return queue;
}

/**
 * The next song to shuffle to, and the queue left after it. Songs no longer in `pool` drop out of the queue, and an
 * empty queue is dealt again from `pool`, avoiding `playingKey` so a new round never repeats the song just heard.
 */
export function nextShuffled(
  queue: readonly Track[],
  pool: readonly Track[],
  playingKey: string | null,
  random: () => number = Math.random,
): { readonly track: Track | null; readonly queue: Track[] } {
  const keys = new Set(pool.map((track) => track.key));
  let left = queue.filter((track) => keys.has(track.key) && (pool.length < 2 || track.key !== playingKey));
  if (left.length === 0) left = shuffledQueue(pool, playingKey, random);
  const [track = null, ...rest] = left;
  return { track, queue: rest };
}

/** A song's clock, `m:ss`: "1:05". */
export function clockOf(seconds: number): string {
  const whole = Math.max(0, Math.floor(seconds));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
}

/** How long "Now playing" stays open before it folds back into the music button. */
export const NOW_PLAYING_HOLD_MS = 3200;
/** How long the button takes to open out into "Now playing", and to fold back. */
export const NOW_PLAYING_OPEN_MS = 280;
/** A song that starts while no screen shows the button is still announced if the button turns up this soon after. */
export const NOW_PLAYING_LATE_MS = 2500;

/** The music button's slot: the Report button's size, just left of it. */
export function musicSlotBeside(report: Rect, gap = 8): Rect {
  return { x: report.x - gap - report.width, y: report.y, width: report.width, height: report.height };
}

/**
 * Desktop and tablet: the music button opens out to its left into a pill reading "Now playing" and the song, sized to
 * the text and never past `minX` (what else is on the bar).
 */
export function nowPlayingPill(icon: Rect, textWidth: number, minX: number): Rect {
  const right = icon.x + icon.width;
  const width = Math.max(icon.width, Math.min(icon.width + textWidth + 18, right - minX));
  return { x: right - width, y: icon.y, width, height: icon.height };
}

/**
 * Phone, on a screen that draws its own bar (the Title): the bar's row is full (the eyebrow runs along its left, the icons
 * sit at its right), so the pill opens out under the icons, flush to the right gutter, over the art and clear of the logo.
 * `icon` is the music button; the result is the pill at full width.
 */
export function nowPlayingPhonePill(icon: Rect, screenWidth: number, textWidth: number): Rect {
  const gutter = 8;
  const width = Math.min(screenWidth - gutter * 2, icon.width + textWidth + 18);
  return { x: screenWidth - gutter - width, y: icon.y + icon.height + 6, width, height: icon.height };
}

/** Phone: a notification that slides down from the top of the screen, just under the top bar. */
export function nowPlayingBanner(icon: Rect, screenWidth: number): Rect {
  const gutter = 8;
  return { x: gutter, y: icon.y + icon.height + 10, width: screenWidth - gutter * 2, height: 56 };
}

/** `strip` reaching down over every one of `buttons`, which stand taller than it when its words take more lines. */
export function coveringRect(strip: Rect, buttons: readonly Rect[]): Rect {
  const bottom = Math.max(strip.y + strip.height, ...buttons.map((button) => button.y + button.height));
  return { ...strip, height: bottom - strip.y };
}

/** `notice` moved below a bar question it would cover, so the question's buttons stay in view; as it is otherwise. */
export function clearOfAsking(notice: Rect, asking: Rect | null, gap = 6): Rect {
  const covers =
    asking !== null &&
    notice.x < asking.x + asking.width &&
    asking.x < notice.x + notice.width &&
    notice.y < asking.y + asking.height &&
    asking.y < notice.y + notice.height;
  return covers ? { ...notice, y: asking.y + asking.height + gap } : notice;
}

/**
 * The marks the volume slider's − and + (or an arrow key) land on, in percent: every 5 up to 50, where most of the
 * useful range is (#1424), then every 10.
 */
export const MUSIC_VOLUME_MARKS: readonly number[] = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 60, 70, 80, 90, 100];

/** The music's playback gain for a volume setting (`Settings.musicVolume`, 0–100 percent of `full`). */
export function musicGainOf(volume: number, full: number): number {
  return (full * clampMusicVolume(volume)) / MUSIC_VOLUME_MAX;
}

/** The volume a press or drag at `x` along the slider's track sets: the share of the track left of it, in percent. */
export function volumeAtTrack(x: number, track: { readonly x: number; readonly width: number }): number {
  if (track.width <= 0) return MUSIC_VOLUME_MAX;
  return clampMusicVolume(((x - track.x) / track.width) * MUSIC_VOLUME_MAX);
}

/**
 * One step of the volume down (`-1`) or up (`1`), landing on the next mark (`MUSIC_VOLUME_MARKS`): 47 steps up to 50,
 * not 52. A stored volume between marks is never changed until a step moves it.
 */
export function steppedVolume(volume: number, direction: -1 | 1): number {
  const current = clampMusicVolume(volume);
  if (direction > 0) return MUSIC_VOLUME_MARKS.find((mark) => mark > current) ?? MUSIC_VOLUME_MAX;
  return [...MUSIC_VOLUME_MARKS].reverse().find((mark) => mark < current) ?? 0;
}
