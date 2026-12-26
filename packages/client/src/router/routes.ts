/**
 * The app's route table and the pure rules for reading and writing an address (layer 1 of the Lit routing rewrite).
 *
 * A route is a screen: one path, one Phaser scene host (until a later layer replaces the host with a Lit page).
 * Overlays (Settings, Pause, sheets) are not routes; they open over whichever screen is up.
 *
 * Address rules, kept in one place and tested in `routes.test.ts`:
 *  - The table is `/table`; a game on it is named by the query exactly as before (`?game=<saveId>`, `?room=<CODE>`,
 *    `?watching=<roomId>`, `platform/address-params.ts` owns those). Moving between routes keeps the whole query string
 *    (those three, `?lang=`, a dev `?screen=`, `?unlock=`, `?powersave=` ...) and the hash (`#join=`, `#watch=`,
 *    `#replay=` link tokens that Boot reads).
 *  - A route change is a `replaceState`, never a push: Back stays the app's own Escape (`platform/back-gesture.ts`),
 *    which every screen already answers with its own parent, a closing sheet or a confirm.
 *  - A cold load of a path starts that screen only when it can start with no hand-off data (`standalone`); any other
 *    path opens Title and the address is rewritten to `/`. A sign-in provider's return (`?mc-account=return`) opens
 *    Account.
 */
import { SCENES } from "../scenes/keys.js";
import { appCodeOfHash, isClerkCallbackSearch } from "../sync/account/callback-url.js";

/** What a route shows. `table` keeps the canvas up and the loop awake; `panel` is a screen the loop may sleep on. */
export type RouteKind = "table" | "panel";

export interface RouteDef {
  /** Stable name, also the route's key in tests and logs. */
  readonly id: string;
  /** Absolute path, no trailing slash except `/`. Layer 1 has no path parameters. */
  readonly path: string;
  /** The scene host that draws it (`scenes/keys.ts`). */
  readonly scene: string;
  readonly kind: RouteKind;
  /** True when the screen can start from a bare address: it needs no data from the screen before it. */
  readonly standalone: boolean;
}

const panel = (id: string, path: string, scene: string, standalone = false): RouteDef => ({
  id,
  path,
  scene,
  kind: "panel",
  standalone,
});

export const ROUTES: readonly RouteDef[] = [
  panel("title", "/", SCENES.title, true),
  panel("scenario", "/scenario", SCENES.scenarioSelect),
  panel("seats", "/seats", SCENES.seats),
  panel("setup", "/setup", SCENES.setup),
  // The table: the board itself, and the setup deal and intro that hand off to it.
  { id: "table", path: "/table", scene: SCENES.board, kind: "table", standalone: false },
  { id: "table-deal", path: "/table/deal", scene: SCENES.setupDeal, kind: "table", standalone: false },
  { id: "table-intro", path: "/table/intro", scene: SCENES.scenarioIntro, kind: "table", standalone: false },
  panel("replay", "/replay", SCENES.replayVersus),
  panel("decks", "/decks", SCENES.decks, true),
  panel("deck-builder", "/decks/builder", SCENES.deckBuilder, true),
  panel("deck-check", "/decks/check", SCENES.deckCheck),
  panel("campaign", "/campaign", SCENES.campaignSaga, true),
  panel("campaign-cover", "/campaign/cover", SCENES.campaignCover),
  panel("campaign-balanced", "/campaign/balanced", SCENES.campaignBalanced),
  panel("campaign-roster", "/campaign/roster", SCENES.campaignRoster),
  panel("campaign-opener", "/campaign/opener", SCENES.campaignOpener),
  panel("campaign-story", "/campaign/story", SCENES.campaignStory),
  panel("campaign-briefing", "/campaign/briefing", SCENES.campaignBriefing),
  panel("campaign-market", "/campaign/market", SCENES.campaignMarket),
  panel("campaign-aftermath", "/campaign/aftermath", SCENES.campaignAftermath),
  panel("campaign-rewind", "/campaign/rewind", SCENES.campaignRewind),
  panel("campaign-run", "/campaign/run", SCENES.campaignRun),
  panel("campaign-issue", "/campaign/issue", SCENES.campaignIssue),
  panel("campaign-dossier", "/campaign/dossier", SCENES.campaignDossier),
  panel("campaign-finale", "/campaign/finale", SCENES.campaignFinale),
  panel("campaign-unlocks", "/campaign/unlocks", SCENES.campaignUnlocks),
  panel("campaign-deck", "/campaign/deck", SCENES.campaignDeckEdit),
  panel("campaign-frozen-deck", "/campaign/frozen-deck", SCENES.campaignFrozenDeck),
  panel("extras", "/extras", SCENES.extras, true),
  // The installed app's first launch (#1486): the boot sends a player whose cards are not downloaded here, then back to Title.
  panel("media-setup", "/welcome", SCENES.mediaSetup, true),
  panel("extras-reader", "/extras/read", SCENES.extrasReader),
  panel("side-story", "/extras/story", SCENES.sideStoryReader),
  panel("trophies", "/trophies", SCENES.trophyRoom, true),
  panel("stats", "/stats", SCENES.playerStats, true),
  // Account (#1159): opened from Cloud sync, the Title's profile button or a provider's return. It needs no hand-off
  // data (Back goes to Title), so a cold load of /account (a reload, a bookmark, a return that lost its marker) opens it.
  panel("account", "/account", SCENES.account, true),
  panel("games", "/games", SCENES.pastGames, true),
  panel("online", "/online", SCENES.online, true),
  panel("room-lobby", "/online/lobby", SCENES.roomLobby),
  panel("room-decks", "/online/decks", SCENES.roomDeckPicker),
  panel("room-between", "/online/between", SCENES.campaignBetween),
  panel("credits", "/credits", SCENES.credits, true),
  panel("mods", "/mods", SCENES.modStore, true),
  panel("guide", "/guide", SCENES.guideChooser, true),
  panel("guide-win", "/guide/win", SCENES.howToWin, true),
  panel("guide-play", "/guide/play", SCENES.howToPlay, true),
  panel("guide-aspect", "/guide/aspect", SCENES.aspectLesson),
  panel("new-in-box", "/new", SCENES.newInBox),
  panel("civil-war", "/civil-war", SCENES.civilWarBuilder),
];

const BY_PATH: ReadonlyMap<string, RouteDef> = new Map(ROUTES.map((route) => [route.path, route]));
const BY_SCENE: ReadonlyMap<string, RouteDef> = new Map(ROUTES.map((route) => [route.scene, route]));

export const TITLE_ROUTE: RouteDef = BY_PATH.get("/")!;
export const TABLE_ROUTE: RouteDef = BY_PATH.get("/table")!;
const ACCOUNT_ROUTE: RouteDef = BY_PATH.get("/account")!;

/** The route a screen scene draws, or undefined for an overlay, chrome or a dev-only demo scene. */
export const routeForScene = (sceneKey: string): RouteDef | undefined => BY_SCENE.get(sceneKey);

/**
 * `/Decks/`, `//decks` and `/decks/` all name `/decks`: case and repeated or trailing slashes do not matter, and a path
 * that does not start with a slash is read as if it did. An empty path is `/`.
 */
export function normalizePath(pathname: string): string {
  const parts = pathname.toLowerCase().split("/").filter(Boolean);
  return `/${parts.join("/")}`;
}

/** The route a path names, or undefined for a path the table does not know (served the app, opened as Title). */
export const routeForPath = (pathname: string): RouteDef | undefined => BY_PATH.get(normalizePath(pathname));

/** The address's parts a route change reads. */
export interface AddressParts {
  readonly pathname: string;
  readonly search: string;
  readonly hash: string;
}

/**
 * The address for `route`, carrying `from`'s query string and hash as they are: every place parameter, language, dev
 * jump and link token survives a screen change.
 */
export function addressFor(route: RouteDef, from: Pick<AddressParts, "search" | "hash">): string {
  return `${route.path}${from.search}${from.hash}`;
}

/**
 * The screen a cold load of `pathname` should start, or null for Title (the path is unknown or needs hand-off data).
 * The exception is the return from a sign-in provider (`search` carries its marker, see
 * `sync/account/callback-url.ts`): the sign-in finishes on the Account page, so that load opens it. A normal start
 * never matches and loads nothing of accounts. An installed app's way back from the website is the same exception: its
 * `hash` carries the sign-in's code.
 */
export function coldStartRoute(pathname: string, search = "", hash = ""): RouteDef | null {
  if (isClerkCallbackSearch(search) || appCodeOfHash(hash) !== null) return ACCOUNT_ROUTE;
  const route = routeForPath(pathname);
  return route && route.standalone && route.id !== TITLE_ROUTE.id ? route : null;
}
