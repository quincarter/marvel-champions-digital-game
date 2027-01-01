/**
 * How the standalone Settings screen (`scenes/settings.ts`) groups its rows into labeled sections (issue #169): one
 * place that says which setting sits under which heading, in draw order, so the scene only draws and a test can check
 * that every setting shows up exactly once. Pure data: the scene still owns each row's control.
 */
import { t, type MessageKey } from "../i18n/translate.js";
import { EARNED_ITEMS } from "../progression/earned-items.js";
import type { GuideSettingsRowId, SettingsRowId } from "./settings-rows.js";

/** Every row the Settings screen can draw, by the id its focus stop is keyed on. */
export type SettingsItemId =
  | SettingsRowId
  | "table-layout"
  | "minion-layout"
  | "form-picker"
  | "villain-labels"
  | "table-density"
  | "card-size"
  | "play-area-order"
  | "hand-order"
  | "scheme-fan-background"
  | "threat-meter-style"
  | "card-hover"
  | "card-language"
  | "media"
  | "inspect-card"
  | "long-press-card"
  | "game-volume"
  | "music-volume"
  | "effects-volume"
  | "token-motion"
  | "fade-color"
  | "deck-signature"
  | "undo-past-turn"
  | "deck-list-on-open"
  | "random-hero-from"
  | "display-mode"
  | "resolution"
  | "couch-mode"
  | "render-scale"
  | "frame-rate"
  | "hardware-acceleration"
  | "performance-test"
  | "steam-deck"
  | "power-saving"
  | "villain-auto"
  | "villain-hold"
  | "villain-spotlight"
  | "villain-spotlight-time"
  | "villain-encounter-spotlight"
  | "villain-encounter-spotlight-time"
  | "villain-flip"
  | "villain-flip-speed"
  | "villain-speed"
  | "villain-dock"
  | "villain-recap-view"
  | "villain-peril"
  | GuideSettingsRowId
  | "unlocks"
  | "save-data"
  | "steam-install"
  | "steam-add"
  | "stats"
  | "rules"
  | "controls"
  | "achievement-popup-time"
  | "achievement-popup-place"
  | "hero-art"
  | "core-art"
  | "card-corners"
  | "online-name"
  | "room-server"
  | "server-branding"
  | "custom-placement"
  | "achievement-popup-size";

export type SettingsSectionId =
  | "gameplay"
  | "cards-left"
  | "villain"
  | "cards"
  | "table-view"
  | "window"
  | "screen"
  | "motion"
  | "sound"
  | "guide"
  | "more"
  | "media"
  | "cheats"
  | "custom"
  | "achievements"
  | "earned";

export interface SettingsSection {
  readonly id: SettingsSectionId;
  readonly title: string;
  readonly items: readonly SettingsItemId[];
}

/**
 * The sections, top to bottom. `guideRowIds` is the Guide group's rows in draw order (`guideRowInfoOf`), which grows
 * with the hint warnings. `cardHover` is false without a mouse, where there is no popover to size. `gameVolume` is
 * true in the Windows desktop app, whose own entry in the Windows volume mixer it sets (#243). The Music and Effects
 * volumes show everywhere: a device's own volume moves both together, never one against the other. `desktopWindow` is
 * true only in the desktop app, the one build that can change its own window; the Window section is left out elsewhere.
 */
export function settingsSectionsOf(input: {
  readonly guideRowIds: readonly GuideSettingsRowId[];
  readonly cardHover: boolean;
  /** A phone: the "Inspect card" row, which picks the portrait Inspect layout (#358). */
  readonly inspectCard?: boolean;
  /** A touch screen (a phone, a tablet, a touch laptop): the "Long press on a card" row (#1117). */
  readonly longPress?: boolean;
  /** A bundle that carries more than one card language (the web): the "Card art language" row. */
  readonly cardLanguage?: boolean;
  readonly gameVolume?: boolean;
  /** More than one table layout to pick from: the Table view section, where a layout's own options go too. */
  readonly tableView?: boolean;
  /** The chosen layout lays the minions as the player picks: the "Minions" row beside the layout's. */
  readonly minionLayouts?: boolean;
  /** The chosen layout asks "Which form?" in a yellow box: the "Forms" row beside the layout's. */
  readonly formPickers?: boolean;
  /** The chosen layout places the villain's labels as the player picks: the "Villain's labels" row. */
  readonly villainLabels?: boolean;
  readonly desktopWindow?: boolean;
  /** The Couch mode row, first under Animation and display: shown where a choice besides Off fits, or while on. */
  readonly couchMode?: boolean;
  /** SteamOS or Bazzite: a Steam Deck row in the Window section. */
  readonly steamDeck?: boolean;
  /** The Android app, which can read power saving mode, or a forced `?powersave=`: a "Lighter play" row under motion. */
  readonly powerSaving?: boolean;
  /** A build that draws at the screen's own density (every one, unless `?renderscale=off`): a Screen section. */
  readonly screenSettings?: boolean;
  /** A game of this player's own is on the table under Settings: the Performance test, at the end of the Screen section. */
  readonly performanceTest?: boolean;
  /**
   * The Controls row. False in the phone apps until a controller is connected (the owner, 2026-10-24): a touch-only
   * player has no controller settings to change. Defaults to shown.
   */
  readonly controls?: boolean;
  /** The desktop app: the "Show my game on Discord" row under More. */
  readonly discord?: boolean;
  /** A game the Install for Steam script can update: a row under More that opens its update. */
  readonly steamInstall?: boolean;
  /** The desktop app with Steam installed and the game not in it yet: an Add to Steam row under More (#844). */
  readonly steamAdd?: boolean;
  /** The installed app, which downloads its card pictures and music: a Downloaded media section under More. */
  readonly media?: boolean;
  /** False for a seated guest in a room game (#904): the Cheats section is left out. Defaults to shown. */
  readonly cheats?: boolean;
}): readonly SettingsSection[] {
  return [
    {
      id: "gameplay",
      title: t("settings.section.gameplay"),
      items: [
        "confirm-end-turn",
        "not-offered-notices",
        "loss-callouts",
        "battle-banter",
        "mission-card",
        "same-name-conflict",
        "damage-cost-first",
        "deck-signature",
        "deck-copy-limits",
        "deck-list-on-open",
        "show-precon-decks",
        "random-hero-from",
        "extra-modular-sets",
        "random-extra-modular",
        "random-thematic-modular",
        "nemesis-modular-sets",
      ],
    },
    {
      id: "cards-left",
      title: t("settings.section.cardsLeft"),
      items: ["deck-counts-hero", "deck-counts-encounter", "deck-boost-average"],
    },
    {
      id: "villain",
      title: t("settings.section.villain"),
      items: [
        "villain-auto",
        "villain-hold",
        "villain-spotlight",
        "villain-spotlight-time",
        "villain-encounter-spotlight",
        "villain-encounter-spotlight-time",
        "villain-flip",
        "villain-flip-speed",
        "villain-speed",
        "villain-recap-view",
        "villain-dock",
        "villain-peril",
      ],
    },
    {
      id: "cards",
      title: t("settings.section.cards"),
      items: [
        "card-size",
        "large-schemes",
        "scheme-stack",
        "scheme-fan-background",
        "threat-meter-style",
        "play-area-order",
        "play-area-hint",
        "hand-order",
        "hand-card-notes",
        "drag-from-hand",
        "drag-to-target",
        "hero-art",
        "core-art",
        "card-corners",
        ...(input.cardLanguage ? (["card-language"] as const) : []),
        ...(input.cardHover ? (["card-hover"] as const) : []),
        ...(input.inspectCard ? (["inspect-card"] as const) : []),
        ...(input.longPress ? (["long-press-card"] as const) : []),
        "hover-hero",
        "hover-villain",
        "large-card-text",
      ],
    },
    ...(input.tableView
      ? [
          {
            id: "table-view",
            title: t("tableView.title"),
            items: [
              "table-layout",
              "table-density",
              ...(input.minionLayouts ? (["minion-layout"] as const) : []),
              ...(input.formPickers ? (["form-picker"] as const) : []),
              "card-labels",
              ...(input.villainLabels ? (["villain-labels"] as const) : []),
            ],
          } satisfies SettingsSection,
        ]
      : []),
    ...(input.desktopWindow
      ? [
          {
            id: "window",
            title: t("settings.section.window"),
            items: ["display-mode", "resolution", ...(input.steamDeck ? (["steam-deck"] as const) : [])],
          } satisfies SettingsSection,
        ]
      : []),
    ...(input.screenSettings
      ? [
          {
            id: "screen",
            title: t("settings.section.screen"),
            items: [
              "render-scale",
              "frame-rate",
              "hardware-acceleration",
              ...(input.performanceTest ? (["performance-test"] as const) : []),
            ],
          } satisfies SettingsSection,
        ]
      : []),
    {
      id: "motion",
      title: t("settings.section.motion"),
      items: [
        ...(input.couchMode ? (["couch-mode"] as const) : []),
        ...(input.powerSaving ? (["power-saving"] as const) : []),
        "dark-mode",
        "reduced-motion",
        "token-motion",
        "sharper-text",
        "faded-campaign-art",
        "fade-color",
      ],
    },
    {
      id: "sound",
      title: t("settings.section.sound"),
      items: [
        "sound",
        ...(input.gameVolume ? (["game-volume"] as const) : []),
        "music-volume",
        "effects-volume",
        "music-shuffle",
      ],
    },
    { id: "guide", title: t("settings.section.guide"), items: input.guideRowIds },
    {
      id: "more",
      title: t("settings.section.more"),
      items: [
        "unlocks",
        "stats",
        "save-data",
        ...(input.controls === false ? [] : (["controls"] as const)),
        ...(input.discord ? (["discord-presence"] as const) : []),
        "live-watch",
        "online-name",
        "room-server",
        "server-branding",
        ...(input.steamInstall ? (["steam-install"] as const) : []),
        ...(input.steamAdd ? (["steam-add"] as const) : []),
        "rules",
      ],
    },
    ...(input.media
      ? [
          {
            id: "media",
            title: t("settings.section.media"),
            items: ["media"],
          } satisfies SettingsSection,
        ]
      : []),
    {
      id: "achievements",
      title: t("settings.section.achievements"),
      items: ["achievement-popup-time", "achievement-popup-place", "achievement-popup-size"],
    },
    {
      id: "custom",
      title: t("settings.section.custom"),
      items: ["custom-placement", "custom-unlocked"],
    },
    // Every setting that can stop a game counting toward stats, achievements and champion points, in one place (#899,
    // the owner, 2026-11-20): off by default, each with a warning before it turns on. A new setting that marks a game
    // Adjusted (`isAdjustedSave`) belongs here.
    ...(input.cheats === false
      ? []
      : [
          {
            id: "cheats" as const,
            title: t("settings.section.cheats"),
            items: ["undo-past-turn", "manual-adjust"] as const,
          },
        ]),
    { id: "earned", title: t("settings.section.earned"), items: EARNED_ITEMS.map((item) => item.id) },
  ];
}

export type SettingsTabId = "gameplay" | "cards" | "display" | "sound" | "guide" | "more";

export interface SettingsTab {
  readonly id: SettingsTabId;
  readonly label: string;
  readonly sections: readonly SettingsSection[];
}

/**
 * Which sections each tab shows, left to right. Labels stay short ("Game", not "Gameplay"). The same six on every
 * screen, phones included (#659). A tab with two sections heads each one; a tab with one doesn't repeat its own name.
 */
const TAB_SECTIONS: readonly {
  readonly id: SettingsTabId;
  readonly label: MessageKey;
  readonly sections: readonly SettingsSectionId[];
}[] = [
  { id: "gameplay", label: "settings.tab.gameplay", sections: ["gameplay", "cards-left", "villain"] },
  { id: "cards", label: "settings.tab.cards", sections: ["cards"] },
  { id: "display", label: "settings.tab.display", sections: ["table-view", "window", "screen", "motion"] },
  { id: "sound", label: "settings.tab.sound", sections: ["sound"] },
  { id: "guide", label: "settings.tab.guide", sections: ["guide"] },
  { id: "more", label: "settings.tab.more", sections: ["more", "media", "achievements", "custom", "cheats", "earned"] },
];

/** The Settings panel's tabs (owner, 2026-10-16: one tab at a time instead of one long scroll), built from `settingsSectionsOf`'s sections. */
export function settingsTabsOf(input: Parameters<typeof settingsSectionsOf>[0]): readonly SettingsTab[] {
  const sections = settingsSectionsOf(input);
  return TAB_SECTIONS.map((tab) => ({
    id: tab.id,
    label: t(tab.label),
    sections: tab.sections.flatMap((id) => sections.filter((s) => s.id === id)),
  }));
}
