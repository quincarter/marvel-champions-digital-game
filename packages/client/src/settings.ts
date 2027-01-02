/**
 * In-game settings that change how the client draws, not what the game does.
 *
 * Reduced motion is an in-game setting that defaults from the OS preference
 * (PLAN.md Phase 4, accessibility). Nothing here reaches the engine: a setting
 * that could change an outcome would belong in the rules, not in the client.
 */

import type { FormPicker } from "./view/form-picker.js";
import type { MinionLayout } from "./view/minion-layout.js";
import type { StackFront } from "./view/stack-front.js";
import type { VillainLabels } from "./view/villain-labels.js";
import type { TableDensity } from "./view/table-density.js";
import type { CustomPlacement } from "./packs/custom-content-prefs.js";
import { type TableRules, tableRulesOn } from "@mc/engine";
import { preferredCardLanguage, type CardLanguage } from "./art/card-language.js";
import type { CardArtStyle } from "./art/v2-scans.js";
import type { CardCorners } from "./art/card-corners.js";
import type { KeyboardHand } from "./view/input-shortcuts.js";
import type { GlyphSource } from "./view/input-mode.js";
import type { PadFamilySetting } from "./view/pad-family.js";

/** The sharp, device-pixel-ratio-matched text resolution `defaultSettings` starts from. Also what "off" restores. */
export const SHARP_TEXT_RESOLUTION_CEILING = 2;

/** The music volume slider's top, as a percent of the music's full level (`Settings.musicVolume`). */
export const MUSIC_VOLUME_MAX = 100;

/** The most characters an online name has (the room's own cap, `MAX_NAME_LENGTH`, 24). */
export const MAX_ONLINE_NAME_LENGTH = 24;

/** An online name as it is kept: control characters and runs of spaces collapsed, trimmed, cut to the cap. */
export function cleanOnlineName(name: string): string {
  const spaced = Array.from(name, (ch) => (ch.charCodeAt(0) < 32 || ch.charCodeAt(0) === 127 ? " " : ch)).join("");
  return spaced.replace(/\s+/g, " ").trim().slice(0, MAX_ONLINE_NAME_LENGTH).trim();
}

/** A stored or dragged music volume brought into range and to a whole percent. */
export function clampMusicVolume(volume: number): number {
  if (!Number.isFinite(volume)) return MUSIC_VOLUME_MAX;
  return Math.round(Math.min(MUSIC_VOLUME_MAX, Math.max(0, volume)));
}

/** The key and button hints' size, as a percent of their base size (`Settings.glyphSize`): range, step and default. */
export const GLYPH_SIZE_MIN = 75;
export const GLYPH_SIZE_MAX = 200;
export const GLYPH_SIZE_STEP = 5;
export const GLYPH_SIZE_DEFAULT = 130;

/** A stored or dragged hint size brought into range and to a step of 5. */
export function clampGlyphSize(percent: number): number {
  if (!Number.isFinite(percent)) return GLYPH_SIZE_DEFAULT;
  const stepped = Math.round(percent / GLYPH_SIZE_STEP) * GLYPH_SIZE_STEP;
  return Math.min(GLYPH_SIZE_MAX, Math.max(GLYPH_SIZE_MIN, stepped));
}

/**
 * How far Undo reaches (issue #791, the owner 2026-11-17): past the start of your turn, a draw, a reveal or a random pick
 * without asking ("allow"), only after the "This game won't count" warning ("warn"), or never ("off": Undo keeps to
 * your own moves this turn that revealed nothing). Either way past that line marks the game adjusted. Defaults to off
 * (BluefireF5ran and the owner, 2026-11-19): a player who never asked for it should never find a game stopped counting;
 * turning it on asks first (`cheatUnlockWarningOf`).
 */
export const UNDO_PAST_TURN_VALUES = ["allow", "warn", "off"] as const;
export type UndoPastTurn = (typeof UNDO_PAST_TURN_VALUES)[number];

export const DECK_SIGNATURE_CARDS_VALUES = ["free", "standard", "hidden"] as const;
export type DeckSignatureCards = (typeof DECK_SIGNATURE_CARDS_VALUES)[number];

/** Which deck list the Decks screen opens on (#755): every list at once (as it has always opened), one of the three, or the one left open last. */
export const DECK_LIST_ON_OPEN_VALUES = ["all", "precon", "build", "community", "last"] as const;
export type DeckListOnOpen = (typeof DECK_LIST_ON_OPEN_VALUES)[number];
/** Which decks Take your seats' Random hero draws from (#1135): any deck the roster shows (the default), preconstructed decks only, or decks that are not preconstructed (built, imported, community), or only the decks the Decks screen's Your decks (Build) list shows (built and imported, no community). Tinkerer (#1558) rolls a hero and an aspect combination, deck or not (`view/hero-random.ts` `tinkererRoll`). */
export const RANDOM_HERO_FROM_VALUES = ["any", "precon", "built", "build", "tinkerer"] as const;
export type RandomHeroFrom = (typeof RANDOM_HERO_FROM_VALUES)[number];

/** One table layout's own options, as stored: the layout checks every value it reads. */
export type LayoutOptionValues = Readonly<Record<string, unknown>>;

const NO_LAYOUT_OPTIONS: LayoutOptionValues = {};

/** What is stored for one layout; empty when the player has set nothing on it. */
export const layoutOptionsOf = (settings: Pick<Settings, "layoutOptions">, layoutId: string): LayoutOptionValues =>
  (Object.hasOwn(settings.layoutOptions, layoutId) ? settings.layoutOptions[layoutId] : undefined) ?? NO_LAYOUT_OPTIONS;

/** `settings` with `patch` laid over one layout's options; an `undefined` value goes back to that layout's default. */
export function withLayoutOptions(settings: Settings, layoutId: string, patch: LayoutOptionValues): Settings {
  const options = Object.fromEntries(
    Object.entries({ ...layoutOptionsOf(settings, layoutId), ...patch }).filter(([, value]) => value !== undefined),
  );
  return { ...settings, layoutOptions: { ...settings.layoutOptions, [layoutId]: options } };
}

export interface Settings {
  readonly reducedMotion: boolean;
  /** Text resolution multiplier; set from the device pixel ratio so text stays sharp. */
  readonly textResolution: number;
  /**
   * Card rules/flavor text rendered larger (docs/phase4-screen-gaps.md §3 "W4"
   * Settings: "large card text"). Read today only by `scenes/inspect.ts`'s rules-text
   * panel — the one screen whose whole job is "read this card's full text" — rather
   * than every text object app-wide; a future pass can widen where it applies.
   */
  readonly largeCardText: boolean;
  /**
   * Dark mode (#459): the light paper grounds of every screen draw in warm charcoal, with cream text and borders. Card
   * art is never recolored (`view/color-scheme.ts`). Defaults off.
   */
  readonly darkMode: boolean;
  /**
   * The table layout picked in Table view, by its id in `table-layouts/index.ts`; null while none has been. An id this
   * build does not have is kept and shows as the default table.
   */
  readonly tableLayout: string | null;
  /** How the engaged minions lie on a table that offers the choice (`view/minion-layout.ts`). Defaults to "auto". */
  readonly minionLayout: MinionLayout;
  /** The front card of a closed stack, on the same tables: its art or the full card (`view/stack-front.ts`). Defaults to "auto". */
  readonly stackFront: StackFront;
  /**
   * How "Which form?" shows a hero's forms on a table that offers the choice (`view/form-picker.ts`). Defaults to
   * "panels".
   */
  readonly formPicker: FormPicker;
  /**
   * Where the villain's labels ("Can't be hurt", his boost cards) stand on a table that offers the choice
   * (`view/villain-labels.ts`): with his health, or above or below his card. Defaults to "health". A table that draws
   * him as a side of it keeps "Active" and his turn order in the row of pills by his name, with his statuses.
   */
  readonly villainLabels: VillainLabels;
  /** Whole cards, or a tablet's larger pictures, on a wide table (`view/table-density.ts`). Defaults to "desktop". */
  readonly tableDensity: TableDensity;
  /** What the player set on a table layout, by layout id. Each layout reads its own (`layoutOptionsOf`). */
  readonly layoutOptions: Readonly<Record<string, LayoutOptionValues>>;
  /**
   * Where installed custom packs' heroes and scenarios sit (issue #734, `packs/custom-content-prefs.ts`): on a shelf of
   * their own after the official ones ("bottom", the default), before them ("top"), or beside the wave each names.
   */
  readonly customPlacement: CustomPlacement;
  /**
   * Custom content starts unlocked (issue #734). Defaults on; off, each pack unlocks the way its creator chose
   * (always, with champion points, or by winning games).
   */
  readonly customUnlocked: boolean;
  /**
   * Background music and audio across menus and games.
   */
  readonly sound: boolean;
  /**
   * Shuffle the songs earned in Extras (#191) in place of each screen's own music: menus, Setup and every game. A
   * story moment (a campaign opener's villain theme, Game over, the Finale) still plays its own song. Defaults off.
   */
  readonly musicShuffle: boolean;
  /**
   * The music's loudness, 0 to `MUSIC_VOLUME_MAX` percent of its full level, set from the music player's slider (#243)
   * and kept between launches. Sound effects keep their own levels. Defaults to full.
   */
  readonly musicVolume: number;
  /** The sound effects' loudness, 0 to `MUSIC_VOLUME_MAX` percent of each effect's own level (#243). Defaults to full. */
  readonly effectsVolume: number;
  /**
   * Ask before an End turn that would still leave a basic attack, thwart or recover open
   * (`view/end-turn-confirm.ts`). Defaults on: ending a turn with something meaningful left is
   * usually a misclick, not a choice. Off restores the old immediate-end behavior.
   */
  readonly confirmBeforeEndTurn: boolean;
  /**
   * The deck builder's signature cards (issue #531, `view/deck-builder-model.ts`'s `DeckBuildingRules`): "free" lets a
   * player change the identity's own set like any card, "standard" keeps each at its set count, "hidden" also leaves
   * the set out of the pool list. Defaults to free, as the builder has always been; the deck's legality line still
   * reports a changed set either way.
   */
  readonly deckSignatureCards: DeckSignatureCards;
  /** The deck builder refuses an add that would break a copy limit (issue #531). Defaults off. */
  readonly deckCopyLimits: boolean;
  /**
   * House rule (#761): Table setup lets a scenario take more modular sets than it calls for. Defaults off, and a game
   * played with it on is not the scenario as printed.
   */
  readonly allowExtraModularSets: boolean;
  /**
   * Table setup's Random sometimes adds one modular set beyond the scenario's number (with `allowExtraModularSets` on),
   * and now and then a set that never counts (Longshot), #1559. Defaults off.
   */
  readonly randomExtraModularSet: boolean;
  /** Table setup offers "Random (thematic)", a draw that favours sets sharing something with the scenario (#1559). */
  readonly thematicRandomModular: boolean;
  /**
   * House option (#1559): Random may take the nemesis set of a hero not at the table as a modular set, rarely. RRG v1.8
   * only plays a nemesis set with its own hero, so this defaults off, and such a game leaves the global stats.
   */
  readonly nemesisModularSets: boolean;
  /** How far Undo reaches (`UNDO_PAST_TURN_VALUES`, issue #791). Defaults to off. */
  readonly undoPastTurn: UndoPastTurn;
  /**
   * Pause offers Manual adjust (#791), which fixes the table by hand and stops the game counting. Defaults off and lives
   * under Settings > More > Cheats (the owner, 2026-11-19); turning it on asks first (`cheatUnlockWarningOf`).
   */
  readonly allowManualAdjust: boolean;
  /** The list the Decks screen opens on (#755). Defaults to all, the list of everything it has always opened to. */
  readonly deckListOnOpen: DeckListOnOpen;
  /** Which decks Random hero draws from (`RANDOM_HERO_FROM_VALUES`, #1135). Defaults to any, as Random has always been. */
  readonly randomHeroFrom: RandomHeroFrom;
  /**
   * Show the preconstructed decks on the Decks screen (#755). Defaults on. Only that screen's browse list: Take your
   * seats still offers every precon, so a table can always be filled.
   */
  readonly showPreconDecks: boolean;
  /**
   * Open a notice the first time in a game that one of your cards' interrupts or responses answered what happened but
   * could not be used: no valid target, or a cost you cannot pay (#431, Iron Lad with no other ready Avenger ally). The
   * notice's "Don't show again" turns it off. The game log and Inspect say it either way. Defaults on.
   */
  readonly notOfferedNotices: boolean;
  /**
   * The note over a hand card that says why it can't be played now ("Wrong form", "Not an action", #659). Off, the card
   * is still darker and Inspect still says why. The villain phase's own notes, and those on a card that is not in your hand, always show.
   * Defaults on.
   */
  readonly handCardNotes: boolean;
  /**
   * Dragging a hero or an ally onto an enemy or a scheme to attack or thwart, on a table of loose cards (#1341). On a
   * phone it is off until the player turns it on, everywhere else on until they turn it off (the owner, 2026-12-29).
   */
  readonly dragToTarget: boolean;
  /** Dragging a card out of the hand to play it, on every table (#1800). Starts as `dragToTarget` does. */
  readonly dragFromHand: boolean;
  /**
   * Issue #1343: a callout when cards go toward a loss a card's own text sets (the allies under Operation Zero
   * Tolerance, the cards in The Collection): the cards that went, the card that loses the game, and how many are left,
   * in red one or two cards from the loss. Defaults on; for players who know their scenario.
   */
  readonly lossCallouts: boolean;
  /**
   * Issue #1681: the villain and the heroes remark on a fight as it turns (`view/battle-reactions-model.ts`), in any
   * game. Campaign story lines are not part of it. Defaults on.
   */
  readonly battleBanter: boolean;
  /**
   * Issue #1681: a campaign battle opens with a card saying what the mission does that a normal game does not
   * (`scenes/board/mission-card-mount.ts`). Pause's Mission guide has the same points either way. Defaults on.
   */
  readonly missionCard: boolean;
  /** Tap your deck for the cards left in it, with counts and never in order (`scenes/deck-left.ts`). Defaults on: you built it. */
  readonly deckCountsHero: boolean;
  /** The same for the encounter deck. Defaults off: it can name cards of a scenario you have not met yet. */
  readonly deckCountsEncounter: boolean;
  /** Boost icons per card left in the encounter deck, on the same view. Defaults off: an aid some players would rather not have. */
  readonly deckBoostAverage: boolean;
  /**
   * The table rule "a hero and an ally with the same name can't both be in play" (`TableRules.sameNameHeroAllyConflict`,
   * owner decision 2026-10-03). Unlike the rest of this file it reaches the engine, as the rule set a NEW game is created
   * with (`tableRulesOf`); a game already started or saved keeps the rules it was created with. Defaults on.
   */
  readonly sameNameHeroAllyConflict: boolean;
  /**
   * The table rule "a cost's damage first, then its encounter card" (`TableRules.damageCostBeforeEncounterCard`; owner
   * decision 2026-12-23, #1655), carried into a new game as the one above is. Defaults off.
   */
  readonly damageCostBeforeEncounterCard: boolean;
  /** What happens once the villain phase has nothing left for the player to answer: wait on the recap, close it after `VILLAIN_RECAP_PAUSE_MS`, or go straight to the player phase. Defaults off. */
  readonly villainAutoAdvance: VillainAutoAdvance;
  /** Keep every revealed encounter card on screen until the player taps past it, even one with no answer to give. Defaults on. */
  readonly holdEncounterCards: boolean;
  /**
   * The boost card spotlight (issue #1388): each boost card the villain or a minion is dealt opens in the middle of the
   * screen, says what its icons add, and sends that number to the enemy's ATK or the scheme before the card settles in
   * the boost row. "click" waits there for a tap, a click, Enter or A (the default); "auto" goes on its own after
   * `boostSpotlightTime`; "off" shows none.
   */
  readonly boostSpotlight: BoostSpotlightMode;
  /** How long a spotlight lasts under `boostSpotlight: "auto"`, from coming up to its number landing. Defaults 3s. */
  readonly boostSpotlightTime: BoostSpotlightTime;
  /**
   * The encounter card spotlight (issue #1531): each encounter card revealed opens in the middle of the screen, turns
   * over and says who revealed it, before the phase goes on with what it does. The same choices as `boostSpotlight`:
   * "click" waits for a tap, a click, Enter or A (the default); "auto" goes on its own after `encounterSpotlightTime`;
   * "off" shows none.
   */
  readonly encounterSpotlight: BoostSpotlightMode;
  /** How long an encounter card spotlight lasts under `encounterSpotlight: "auto"`. Defaults 3s. */
  readonly encounterSpotlightTime: BoostSpotlightTime;
  /** Desktop app only: show what you are playing on your Discord profile while Discord is open (`platform/discord-presence.ts`). Defaults on. */
  readonly discordPresence: boolean;
  /** "Always allow people to watch my games" (issue #876): pre-ticks "Let people watch this game" in setup (`liveWatchDefault()`). A game streams to a live room only when its setup is `watchable`. Defaults off. */
  readonly liveWatch: boolean;
  /** "Online name" (issue #880): the display name shown on your seats and in chat when you host or join a live room, at most `MAX_ONLINE_NAME_LENGTH` characters. Empty until asked (`platform/room.ts` reads it). */
  readonly onlineName: string;
  /**
   * "Room server" (issue #1395): the address of a self-hosted room server (docs/self-hosted-room-server.md) that
   * hosting, joining, watching rooms and Live now use, or "" for the official server. Stored normalized
   * (`normalizeRoomServer`); `platform/room-server.ts` reads it.
   */
  readonly roomServer: string;
  /** A self-hosted room server's own logo, name and background in its rooms' lobby (#1454, `live/room-branding.ts`). Defaults on. */
  readonly serverBranding: boolean;
  /** On a self-hosted room server, Live now also lists the official server's rooms (#1456, `platform/live-servers.ts`). Defaults off. */
  readonly liveBothServers: boolean;
  /** Stop on each encounter card dealt facedown and show its back until the player presses Flip Encounter Card (#287). Defaults on. */
  readonly flipEncounterCards: boolean;
  /** How long Flip Encounter Card takes to turn the card over: 1 s, 0.5 s, or instantly (`flipDurationMs`). Defaults normal. */
  readonly flipEncounterSpeed: FlipEncounterSpeed;
  /** How long each step stays up while the villain phase runs on its own (`villainBeatIntervalMs`). */
  readonly villainBeatSpeed: VillainBeatSpeed;
  /** How the villain phase's recap is shown on the tables that offer both (`TableLayoutEntry.recapViews`). */
  readonly villainRecapView: VillainRecapView;
  /** Desktop and tablet dock the villain phase on the right with the table beside it; off draws it full screen. Defaults on. */
  readonly villainDockTable: boolean;
  /**
   * While a Peril decision is open, the other heroes' hands are face down when viewed (RRG Peril, no table talk; #1237).
   * A game on this device only: one person plays every seat, so it defaults off. A room game follows its host's
   * `LobbySettings.perilHidesHands` instead.
   */
  readonly perilHidesHands: boolean;
  /**
   * How much larger than its on-table size a card is drawn in the hover popover (`scenes/board/hover-preview.ts`), or
   * "off". Desktop with a mouse only: a phone or tablet has long-press Inspect instead, and ignores this. Defaults 2.5x.
   */
  readonly cardHoverScale: CardHoverScale;
  /**
   * How large cards are drawn everywhere they are shown: the table (which then scrolls), the villain phase, and the
   * deck and collection screens (whose grids take fewer columns and scroll). A player asked for the cards closer, to
   * read them (2026-10-14). Defaults to standard, the size every screen was designed at.
   */
  readonly cardSize: CardSize;
  /**
   * Large schemes: the main scheme and every side scheme drawn as a large card on the table, the way the hover popover
   * shows one, without hovering (a player's request, the owner 2026-11-17). Only the schemes panel scrolls when they do
   * not all fit; the table keeps its layout. Defaults off.
   */
  readonly largeSchemes: boolean;
  /**
   * Stack schemes: the schemes as one large card with the rest stacked behind it like a deck, their name bands showing.
   * Swipe, the arrows or a band bring another to the front; the front card fans them all out (`scenes/scheme-fan.ts`).
   * Draws the cards large whether or not Large schemes is on (Quin, 2026-11-18). Defaults off.
   */
  readonly schemeStack: boolean;
  /**
   * How solid the paper behind the scheme fan's cards is, in percent (`scenes/scheme-fan.ts`): 0 leaves the cards over
   * the dimmed table with nothing behind them, 100 is a solid sheet (Quin, 2026-11-18). Defaults to 0.
   */
  readonly schemeFanBackground: SchemeFanBackground;
  /**
   * How a scheme's threat meter shows its count (`ui/widgets.ts` `paintThreatMeter`): "box" is a parchment box across
   * the bar, "tall" the same box on a taller bar so the fill shows above and below it, "beside" the count in its own box
   * to the right of the bar, and "outline" an outlined count straight on the bar with no box. A Discord request
   * (2026-11-27): the box hid where the fill stopped. Defaults to "box".
   */
  readonly threatMeterStyle: ThreatMeterStyle;
  /** The order the cards in each play area are drawn in (`view/play-area-order.ts`); the game's own order never changes. Defaults to as played. */
  readonly playAreaOrder: PlayAreaOrder;
  /** "Play a card to put it here" in an empty play area; the × beside it turns it off. Defaults on. */
  readonly playAreaHint: boolean;
  /**
   * On a table of loose cards: the names along the edges of attached cards, and the form and aspects on your hero's card.
   * What a player has to know now (counters, damage, an ability to use) shows either way. Defaults on.
   */
  readonly cardLabels: boolean;
  /**
   * The order the cards in your hand are drawn in, by the same orders (#1584): "played" keeps the order they were drawn
   * in. The game's own order never changes. Defaults to as drawn.
   */
  readonly handOrder: PlayAreaOrder;
  /**
   * Inspect on a phone held upright: "large" stacks a full-width scan over the text (issue #358), "sideBySide" is the
   * older small scan beside the text. Phone portrait only; every other form factor keeps its own layout. Defaults large.
   */
  readonly inspectCard: InspectCard;
  /**
   * What holding a finger on a table card does (issue #1117): "inspect" opens Inspect, "peek" shows the card enlarged
   * above the finger until it lifts (`view/long-press-peek.ts`). Touch only: a mouse's right-click and long press
   * still open Inspect. Defaults to Inspect, what a long press has always done.
   */
  readonly longPressCard: LongPressCard;
  /** The hover popover over a hero (or alter-ego) identity card. Defaults on (the owner, 2026-10-14). */
  readonly hoverHeroCard: boolean;
  /** The hover popover over a villain card. Defaults on. */
  readonly hoverVillainCard: boolean;
  /**
   * Ultron's facedown Drones drawn with Hall of Heroes' Drone card art, once earned (Settings ▸ More ▸ Earned items,
   * `progression/earned-items.ts`; issue #291). Defaults on: earning it is what turns it on.
   */
  readonly ultronDroneArt: boolean;
  /** Draw the campaign box art, faded, behind the side pane of campaign pages (the Balanced prompt, issue #609). Off leaves the pane a plain colour. Defaults on. */
  readonly fadedCampaignArt: boolean;
  /** The colour the side pane of campaign pages fades into, with the art on or off (issue #609). Defaults to grey. */
  readonly campaignFadeColor: CampaignFadeColor;
  /**
   * "House rules on by default" (the owner, 2026-12-02): the installed house rules (pack ids) every new game's setup
   * starts with switched on (`view/house-rules.ts` `seedHouseRules`). The player can still change them per game, and a
   * campaign is asked at its start. Defaults off (none).
   */
  readonly houseRulesDefault: readonly string[];
  /** The promo cards the player picked in Extras ▸ Promos (`art/promo-art.ts`; issue #192), by set id. */
  readonly promoArt: readonly string[];
  /** Whether picked promo cards are drawn at all (Settings ▸ More ▸ Earned items). Defaults on. */
  readonly promoArtOn: boolean;
  /** Which picture the hero tiles on Take Your Seats show (`view/hero-art-choice.ts`). Defaults to the game art. */
  readonly heroArt: HeroArt;
  /**
   * Which scans cards show (issue #1539, `art/v2-scans.ts`): the official ones, or, for the sets that have them,
   * bluefireF5ran's V2-style scans in the new Core Set's frame. Defaults to the official scans.
   */
  readonly coreArt: CardArtStyle;
  /**
   * Every card drawn with square corners, as the scans come, or rounded like a printed card (`art/card-corners.ts`; a
   * Discord request, 2026-12-17). Defaults to rounded (the owner, 2026-12-17); square is how the scans come.
   */
  readonly cardCorners: CardCorners;
  /**
   * How the first player token travels to a new first player, on the Set the table screen and around the table
   * (`view/first-player-token-motion.ts`). Defaults to a toss (the owner, 2026-10-16). Reduced motion places it instead.
   */
  readonly firstPlayerTokenMotion: FirstPlayerTokenMotion;
  /**
   * The desktop app's window: a normal window, an undecorated window over the whole monitor, or the OS's own
   * fullscreen (`platform/desktop-window.ts`). Desktop (Tauri) only; the web and the phone apps ignore it.
   */
  readonly displayMode: DisplayMode;
  /**
   * The resolution the desktop app draws at, in the monitor's own pixels, or "native" for the monitor's own. In
   * Borderless and Fullscreen a lower one is drawn at that size and scaled to fill the screen, black bars where the
   * shapes differ; in Windowed it is the window's size (native: a maximized window). The OS's own display resolution
   * is never changed, so closing the game has nothing to put back. Desktop (Tauri) only.
   */
  readonly resolution: Resolution;
  /**
   * Lighten the game while the device is in power saving mode (`platform/power-saving.ts`): reduced motion, 1x text and
   * a 30 fps cap. Off plays as usual whatever the device says (the owner, 2026-10-18). Defaults on.
   */
  readonly powerSavingAdjust: boolean;
  /**
   * How many device pixels the game draws per CSS pixel (`platform/screen-settings.ts`): "native" for the screen's own
   * density (1080p on a 1080 x 2400 phone, 1.5x under Windows' 150% scaling), or a lower multiplier that is lighter on
   * the GPU, memory and battery. Defaults to what this device's hardware is recommended (`platform/device-tier.ts`):
   * native on a high-end one.
   */
  readonly renderScale: RenderScale;
  /**
   * Couch mode: everything drawn bigger, for a TV across the room. The game lays out at the window's size divided by
   * the factor and scales it up to fill (`ui/render-resolution.ts`). Defaults to off.
   */
  readonly couchMode: CouchMode;
  /**
   * The frame rate the game holds to: the screen's own refresh rate (120 Hz on a 120 Hz phone), or a 60 or 30 fps cap.
   * On Android the app also asks the OS for a matching refresh rate. Defaults to the screen's own, or 60 on a phone the
   * hardware check rates below high-end; power saving mode defaults it to 30 (`POWER_SAVING_FPS`).
   */
  readonly frameRate: FrameRate;
  /**
   * Draw with the graphics card (WebGL). Off, the game starts with Phaser's Canvas renderer, for a device whose
   * graphics driver draws it wrong. Read at boot, so a change takes effect the next time the game opens. The Linux app
   * keeps its own choice instead (`platform/graphics-mode.ts`). Defaults to on.
   */
  readonly hardwareAcceleration: boolean;
  /**
   * How long the "Achievement unlocked" popup stays up (`scenes/achievement-toast.ts`), or "off" for none. Defaults to
   * 5 s (the owner, 2026-10-20).
   */
  readonly achievementPopupTime: AchievementPopupTime;
  /** Where the "Achievement unlocked" popup shows. Defaults to the title bar (the owner, 2026-10-20: keep it out of the way). */
  readonly achievementPopupPlace: AchievementPopupPlace;
  /** How large the "Achievement unlocked" popup is drawn. Defaults to small (the owner, 2026-10-20). Its opened list keeps one size. */
  readonly achievementPopupSize: AchievementPopupSize;
  /**
   * The language card faces are drawn in (issue #337), among the ones this bundle carries (`availableCardLanguages`):
   * the web carries every language, a native installer only its own, so there this follows the build. Defaults to the
   * browser's language when the bundle has it.
   */
  readonly cardLanguage: CardLanguage;
  /**
   * Which button labels the controller glyphs show (`view/pad-family.ts`): follow the detected pad, or a family the
   * player picks when detection is wrong. Defaults to auto.
   */
  readonly padGlyphFamily: PadFamilySetting;
  /**
   * On a Nintendo-layout pad, buttons act by their printed label: A (right) confirms, B (bottom) backs out, as on a
   * Switch. Ignored for other pads and under Steam Input, which swaps for itself (the owner, 2026-10-24). Defaults on.
   */
  readonly nintendoLayout: boolean;
  /**
   * Which hand the one-handed keyboard map sits under (`view/input-shortcuts.ts`): left (WASD) by default, right (IJKL)
   * for a mouse in the left hand (the owner, 2026-10-24).
   */
  readonly keyboardHand: KeyboardHand;
  /** Key and button glyphs beside the controls they trigger, while a keyboard or controller is in use. Defaults on. */
  readonly inputGlyphs: boolean;
  /**
   * Which hints to show: follow the last input (auto), or pin the controller's or the keyboard's. Pin the controller on
   * a Steam Deck in Desktop Mode, where Steam turns the buttons into keys. Defaults to auto.
   */
  readonly glyphSource: GlyphSource;
  /** How big those hints draw, in percent of the base size: 75 to 200 in steps of 5 (`clampGlyphSize`). Defaults to 130. */
  readonly glyphSize: number;
}

export type AchievementPopupTime = "off" | "3s" | "5s" | "8s" | "10s";
export const ACHIEVEMENT_POPUP_TIME_VALUES: readonly AchievementPopupTime[] = ["off", "3s", "5s", "8s", "10s"];

/** Milliseconds an achievement popup holds for a `achievementPopupTime`; 0 for "off". */
export function achievementPopupHoldMs(time: AchievementPopupTime): number {
  return time === "off" ? 0 : Number.parseInt(time, 10) * 1000;
}

export type HeroArt = "game" | "card" | "promo";
export const HERO_ART_VALUES: readonly HeroArt[] = ["game", "card", "promo"];

/** "titleBar" sits in the screens' top bar strip; the rest are centered across the screen at that height. */
export type AchievementPopupPlace = "titleBar" | "top" | "middle" | "bottom";
export type AchievementPopupSize = "small" | "medium" | "large";
export const ACHIEVEMENT_POPUP_SIZE_VALUES: readonly AchievementPopupSize[] = ["small", "medium", "large"];

/** The scale an `achievementPopupSize` draws the popup at: medium is the size it was designed at. */
export function achievementPopupScale(size: AchievementPopupSize): number {
  return size === "small" ? 0.8 : size === "large" ? 1.3 : 1;
}

export const ACHIEVEMENT_POPUP_PLACE_VALUES: readonly AchievementPopupPlace[] = ["titleBar", "top", "middle", "bottom"];

/** "native": the screen's own pixel density. A multiplier is capped at the screen's own (`renderScaleFactorOf`). */
export type RenderScale = "native" | "2x" | "1.5x" | "1x";
export const RENDER_SCALE_VALUES: readonly RenderScale[] = ["native", "2x", "1.5x", "1x"];

/** No phone is denser than this; above it the buffer would cost more than any screen can show. */
export const MAX_RENDER_SCALE = 4;

/** The device pixels per CSS pixel a `renderScale` draws at on a screen of this density. */
export function renderScaleFactorOf(choice: RenderScale, devicePixelRatio: number): number {
  const native = Math.min(MAX_RENDER_SCALE, Math.max(1, devicePixelRatio || 1));
  return choice === "native" ? native : Math.min(native, Number.parseFloat(choice));
}

/** Couch mode: "off", or how much bigger everything is drawn (`ui/render-resolution.ts`). */
export type CouchMode = "off" | "125%" | "150%" | "175%" | "200%" | "250%" | "300%";
export const COUCH_MODE_VALUES: readonly CouchMode[] = ["off", "125%", "150%", "175%", "200%", "250%", "300%"];

/** The factor a `couchMode` stands for: 1 for "off", 1.5 for "150%". */
export function couchModeFactor(mode: CouchMode): number {
  return mode === "off" ? 1 : Number.parseInt(mode, 10) / 100;
}

/** "screen": no cap, the screen's own refresh rate. */
export type FrameRate = "screen" | "60" | "30";
export const FRAME_RATE_VALUES: readonly FrameRate[] = ["screen", "60", "30"];

/** The game loop's fps limit for a `frameRate`: 0 for none. */
export function fpsLimitOf(rate: FrameRate): number {
  return rate === "screen" ? 0 : Number(rate);
}

export type DisplayMode = "windowed" | "borderless" | "fullscreen";
export const DISPLAY_MODE_VALUES: readonly DisplayMode[] = ["windowed", "borderless", "fullscreen"];

/** "native", or a width and height in physical pixels such as "1920x1080". */
export type Resolution = "native" | `${number}x${number}`;

/** The width and height a `Resolution` names; null for "native" or anything malformed. */
export function resolutionPixelsOf(
  size: Resolution | string,
): { readonly width: number; readonly height: number } | null {
  const match = /^(\d{3,5})x(\d{3,5})$/.exec(size);
  if (match === null) return null;
  return { width: Number(match[1]), height: Number(match[2]) };
}

export type CampaignFadeColor = "grey" | "blue" | "red" | "purple" | "green";
export const CAMPAIGN_FADE_COLOR_VALUES: readonly CampaignFadeColor[] = ["grey", "blue", "red", "purple", "green"];

export type SchemeFanBackground = "0" | "25" | "50" | "75" | "100";
export const SCHEME_FAN_BACKGROUND_VALUES: readonly SchemeFanBackground[] = ["0", "25", "50", "75", "100"];

/** The scheme fan's paper as an alpha, 0 to 1. */
export function schemeFanBackgroundAlpha(value: SchemeFanBackground): number {
  return Number(value) / 100;
}

/** How a threat meter shows its count; see `Settings.threatMeterStyle`. */
export type ThreatMeterStyle = "box" | "tall" | "beside" | "outline";
export const THREAT_METER_STYLE_VALUES: readonly ThreatMeterStyle[] = ["box", "tall", "beside", "outline"];

/** How your play area is drawn on the table (a view preference only; the engine keeps the order cards entered play). */
export type PlayAreaOrder = "played" | "type" | "cost" | "aspect" | "name";
export const PLAY_AREA_ORDER_VALUES: readonly PlayAreaOrder[] = ["played", "type", "cost", "aspect", "name"];

export type FirstPlayerTokenMotion = "toss" | "slide" | "bounce" | "spin" | "instant";
export const FIRST_PLAYER_TOKEN_MOTION_VALUES: readonly FirstPlayerTokenMotion[] = [
  "toss",
  "slide",
  "bounce",
  "spin",
  "instant",
];

/**
 * "standard" is Fit to screen (each screen's own sizing). "same" is Same size everywhere: a card comes out about the
 * size a desktop draws it on every device, so a phone and a tablet scale up and scroll (the owner, 2026-10-14).
 */
export type CardSize = "standard" | "same" | "large" | "xlarge";
export const CARD_SIZE_VALUES: readonly CardSize[] = ["standard", "same", "large", "xlarge"];

/**
 * How much larger than a desktop a screen of this size already draws nothing: the factor that brings its cards up to
 * a desktop card's size. A phone's slots run about two thirds of a desktop's, a tablet's about four fifths.
 */
export function sameSizeFactor(width: number, height: number): number {
  const short = Math.min(width, height);
  const long = Math.max(width, height);
  if (short < 500) return 1.5;
  if (long < 1280) return 1.25;
  return 1;
}

/**
 * The multiplier a `cardSize` stands for on a screen of this size (CSS px, the game's own size): 1 for Fit to screen,
 * the screen's own `sameSizeFactor` for Same size everywhere, 1.25 and 1.5 for Large and Extra large.
 */
export function cardSizeFactor(
  size: CardSize,
  width: number = globalThis.innerWidth ?? 1440,
  height: number = globalThis.innerHeight ?? 900,
): number {
  switch (size) {
    case "xlarge":
      return 1.5;
    case "large":
      return 1.25;
    case "same":
      return sameSizeFactor(width, height);
    default:
      return 1;
  }
}

/** Up to 4x: anything larger got in the way (the owner, 2026-10-14). */
export type CardHoverScale = "off" | "1.5x" | "2x" | "2.5x" | "3x" | "4x";
export const CARD_HOVER_SCALE_VALUES: readonly CardHoverScale[] = ["off", "1.5x", "2x", "2.5x", "3x", "4x"];

/** The size multiplier a `cardHoverScale` stands for; null for "off". */
export function cardHoverFactor(scale: CardHoverScale): number | null {
  return scale === "off" ? null : Number.parseFloat(scale);
}

export type InspectCard = "large" | "sideBySide";
export const INSPECT_CARD_VALUES: readonly InspectCard[] = ["large", "sideBySide"];

export type LongPressCard = "inspect" | "peek";
export const LONG_PRESS_CARD_VALUES: readonly LongPressCard[] = ["inspect", "peek"];

export type VillainAutoAdvance = "off" | "afterPause" | "on";
export const VILLAIN_AUTO_ADVANCE_VALUES: readonly VillainAutoAdvance[] = ["off", "afterPause", "on"];

export type VillainRecapView = "grid" | "list";
export const VILLAIN_RECAP_VIEW_VALUES: readonly VillainRecapView[] = ["grid", "list"];

export type VillainBeatSpeed = "slow" | "normal" | "fast";
export const VILLAIN_BEAT_SPEED_VALUES: readonly VillainBeatSpeed[] = ["slow", "normal", "fast"];

export type BoostSpotlightMode = "off" | "click" | "auto";
export const BOOST_SPOTLIGHT_MODE_VALUES: readonly BoostSpotlightMode[] = ["off", "click", "auto"];

export type BoostSpotlightTime = "1.5s" | "2s" | "2.5s" | "3s" | "4s" | "5s";
export const BOOST_SPOTLIGHT_TIME_VALUES: readonly BoostSpotlightTime[] = ["1.5s", "2s", "2.5s", "3s", "4s", "5s"];

/** Seconds a `boostSpotlightTime` stands for. */
export function boostSpotlightSeconds(time: BoostSpotlightTime): number {
  return Number.parseFloat(time);
}

export type FlipEncounterSpeed = "slow" | "normal" | "off";
export const FLIP_ENCOUNTER_SPEED_VALUES: readonly FlipEncounterSpeed[] = ["slow", "normal", "off"];

/** Milliseconds the facedown encounter card takes to turn over; 0 turns it at once (the press still stops on each card). */
export function flipDurationMs(speed: FlipEncounterSpeed): number {
  switch (speed) {
    case "slow":
      return 1000;
    case "normal":
      return 500;
    case "off":
      return 0;
  }
}

/** How long the villain-phase recap stays before closing itself under `villainAutoAdvance: "afterPause"`. */
export const VILLAIN_RECAP_PAUSE_MS = 6000;

/** Milliseconds each villain-phase step stays up while the phase runs on its own, for a `villainBeatSpeed`. */
export function villainBeatIntervalMs(speed: VillainBeatSpeed): number {
  switch (speed) {
    case "slow":
      return 900;
    case "normal":
      return 550;
    case "fast":
      return 320;
  }
}

/** The engine's table rules a new game is created with, from these settings; undefined when none is on (a game's setup then reads exactly as before the option existed). */
export function tableRulesOf(settings: Pick<Settings, keyof TableRules>): TableRules | undefined {
  return tableRulesOn(settings);
}

/** What the device says right now that some defaults follow. */
export interface DeviceConditions {
  /**
   * The player's own couch mode choice. Everything is drawn that much bigger, so the text a player never set a
   * resolution for defaults to match (`defaultSettings`): sharp, not 1x stretched.
   */
  readonly couchMode?: CouchMode;
  /** The device is a phone (`platform/room-device.ts`): dragging cards starts off there. */
  readonly phone?: boolean;
  /** The device is in power saving mode (`platform/power-saving.ts`). */
  readonly powerSaving?: boolean;
  /**
   * The screen settings recommended for this device's hardware (`platform/device-tier.ts`): Render resolution and Frame
   * rate start there instead of Native and the screen's own rate.
   */
  readonly screen?: { readonly renderScale: RenderScale; readonly frameRate: FrameRate };
}

/**
 * The settings a player who changed nothing gets on this device. Power saving mode turns reduced motion on, text down
 * to 1x and the frame rate down to 30 fps while it lasts; a player who set either themselves keeps their own choice (`resolveSettings`).
 */
export function defaultSettings(device: DeviceConditions = {}): Settings {
  const prefersReduced =
    typeof globalThis.matchMedia === "function" && globalThis.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const powerSaving = device.powerSaving === true;
  return {
    reducedMotion: prefersReduced || powerSaving,
    // Capped at `SHARP_TEXT_RESOLUTION_CEILING`: beyond that the texture cost buys nothing visible.
    // Couch mode draws at that many more pixels per game pixel, so its factor counts as density (power saving stays 1x).
    textResolution: powerSaving
      ? 1
      : Math.min(
          SHARP_TEXT_RESOLUTION_CEILING,
          Math.max(1, globalThis.devicePixelRatio || 1, couchModeFactor(device.couchMode ?? "off")),
        ),
    largeCardText: false,
    darkMode: false,
    tableLayout: null,
    minionLayout: "auto",
    stackFront: "auto",
    formPicker: "panels",
    villainLabels: "health",
    tableDensity: "desktop",
    layoutOptions: {},
    customPlacement: "bottom",
    customUnlocked: true,
    sound: true,
    musicShuffle: false,
    musicVolume: MUSIC_VOLUME_MAX,
    effectsVolume: MUSIC_VOLUME_MAX,
    confirmBeforeEndTurn: true,
    deckSignatureCards: "free",
    deckCopyLimits: false,
    allowExtraModularSets: false,
    randomExtraModularSet: false,
    thematicRandomModular: false,
    nemesisModularSets: false,
    undoPastTurn: "off",
    allowManualAdjust: false,
    deckListOnOpen: "all",
    randomHeroFrom: "any",
    showPreconDecks: true,
    notOfferedNotices: true,
    handCardNotes: true,
    dragToTarget: device.phone !== true,
    dragFromHand: device.phone !== true,
    lossCallouts: true,
    battleBanter: true,
    missionCard: true,
    deckCountsHero: true,
    deckCountsEncounter: false,
    deckBoostAverage: false,
    sameNameHeroAllyConflict: true,
    damageCostBeforeEncounterCard: false,
    villainAutoAdvance: "off",
    holdEncounterCards: true,
    boostSpotlight: "click",
    boostSpotlightTime: "3s",
    encounterSpotlight: "click",
    encounterSpotlightTime: "3s",
    discordPresence: true,
    liveWatch: false,
    onlineName: "",
    roomServer: "",
    serverBranding: true,
    liveBothServers: false,
    flipEncounterCards: true,
    flipEncounterSpeed: "normal",
    villainBeatSpeed: "normal",
    villainDockTable: true,
    villainRecapView: "grid",
    perilHidesHands: false,
    cardHoverScale: "2.5x",
    cardSize: "standard",
    largeSchemes: false,
    schemeStack: false,
    schemeFanBackground: "0",
    threatMeterStyle: "box",
    playAreaOrder: "played",
    playAreaHint: true,
    cardLabels: true,
    handOrder: "played",
    inspectCard: "sideBySide",
    longPressCard: "inspect",
    hoverHeroCard: true,
    hoverVillainCard: true,
    ultronDroneArt: true,
    fadedCampaignArt: true,
    campaignFadeColor: "grey",
    houseRulesDefault: [],
    promoArt: [],
    promoArtOn: true,
    heroArt: "game",
    coreArt: "original",
    cardCorners: "rounded",
    firstPlayerTokenMotion: "toss",
    displayMode: "windowed",
    resolution: "native",
    powerSavingAdjust: true,
    renderScale: device.screen?.renderScale ?? "native",
    couchMode: "off",
    frameRate: powerSaving ? "30" : (device.screen?.frameRate ?? "screen"),
    hardwareAcceleration: true,
    achievementPopupTime: "5s",
    achievementPopupPlace: "titleBar",
    achievementPopupSize: "small",
    cardLanguage: preferredCardLanguage(globalThis.navigator?.languages ?? []),
    padGlyphFamily: "auto",
    nintendoLayout: true,
    keyboardHand: "left",
    inputGlyphs: true,
    glyphSource: "auto",
    glyphSize: GLYPH_SIZE_DEFAULT,
  };
}
