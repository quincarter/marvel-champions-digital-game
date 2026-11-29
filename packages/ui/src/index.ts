/**
 * `@mc/ui`: the Lit components the client draws its panel screens with, over the Phaser table. Each component is
 * presentational: the client passes in every value (already translated) and listens for its events; nothing here
 * imports Phaser, the engine or the client. Importing a component's registration file defines its element once.
 */
export { ThemeStyles } from "./shared/theme.styles.js";
export {
  BaseStyles,
  BlockStyles,
  GroundStyles,
  InkTextStyles,
  PressHostStyles,
  PressSurfaceStyles,
  ScrollerStyles,
  TextClipStyles,
  TileTypeStyles,
  TypographyStyles,
} from "./shared/styles/index.js";
export { McCreditsList } from "./components/mc-credits-list/mc-credits-list.js";
export { McAspectChip } from "./components/mc-aspect-chip/mc-aspect-chip.js";
export { McButton } from "./components/mc-button/mc-button.js";
export { McHintButton } from "./components/mc-hint-button/mc-hint-button.js";
export { McTopBar } from "./components/mc-top-bar/mc-top-bar.js";
export { TOP_BAR_CLOSE_ACTION } from "./components/mc-top-bar/mc-top-bar.types.js";
export { onThemeTabChange, setThemeTab, themeTab } from "./shared/theme-tab.js";
export type { ThemeTabBox } from "./shared/theme-tab.js";
export { NARROW_BAR, TAB_GAP, titleClearance } from "./shared/title-clearance.js";
export type { TitleClearance, TitleClearanceInput } from "./shared/title-clearance.js";
export { McSearchToggle } from "./components/mc-search-toggle/mc-search-toggle.js";
export type { HintGlyph } from "./components/mc-hint-button/mc-hint-button.types.js";
export { cancelPressesWithin, onHold, onTap, HOLD_MS, HOLD_SLOP_PX, TAP_SLOP_PX } from "./shared/tap.js";
export { watchCard } from "./shared/card-events.js";
export { CardWatchController, HostCardWatch } from "./shared/card-watch.controller.js";
export type { CardHoverDetail, CardHoverEndDetail, CardRef } from "./shared/card-events.js";
export {
  McGlyph,
  GLYPH_ART_OUTLINE,
  GLYPH_ART_UNIT,
  GLYPH_CHORD_GAP,
  GLYPH_COLLAPSE_MS,
  GLYPH_EXPAND_MS,
  GLYPH_FONT_FAMILY,
  GLYPH_TAB_WIDTH,
  artDrawSize,
  artMarkup,
  layoutGlyph,
  measureGlyphText,
  parseArt,
} from "./components/mc-glyph/mc-glyph.js";
export { McGameLog } from "./components/mc-game-log/mc-game-log.js";
export { McSectionHeader } from "./components/mc-section-header/mc-section-header.js";
export { McTabRail } from "./components/mc-tab-rail/mc-tab-rail.js";
export { McPictureTile } from "./components/mc-picture-tile/mc-picture-tile.js";
export { McPictureCard } from "./components/mc-picture-card/mc-picture-card.js";
export { McListRow } from "./components/mc-list-row/mc-list-row.js";
export { McDeckRow } from "./components/mc-deck-row/mc-deck-row.js";
export { McEmptyState } from "./components/mc-empty-state/mc-empty-state.js";
export { McFirstPlayerToken } from "./components/mc-first-player-token/mc-first-player-token.js";
export type {
  TokenFlight,
  TokenFrame,
  TokenPoint,
  TokenRect,
} from "./components/mc-first-player-token/mc-first-player-token.types.js";
export { flipOffset } from "./components/mc-first-player-token/token-motion.js";
export { McSearchField } from "./components/mc-search-field/mc-search-field.js";
export { McFact } from "./components/mc-fact/mc-fact.js";
export { McButtonRow } from "./components/mc-button-row/mc-button-row.js";
export { McSearchBar } from "./components/mc-search-bar/mc-search-bar.js";
export { McArticle } from "./components/mc-article/mc-article.js";
export { McFilterChip } from "./components/mc-filter-chip/mc-filter-chip.js";
export { McTipChip } from "./components/mc-tip-chip/mc-tip-chip.js";
export { McTipPlate } from "./components/mc-tip-plate/mc-tip-plate.js";
export { McTextField } from "./components/mc-text-field/mc-text-field.js";
export type {
  McFieldFocusDetail,
  McInputDetail,
  McTextSubmitDetail,
} from "./components/mc-text-field/mc-text-field.types.js";
export type { McMediaRowModel, McMediaRowStamp } from "./components/mc-media-row/mc-media-row.types.js";
export { McMediaRow } from "./components/mc-media-row/mc-media-row.js";
export { McActionBar } from "./components/mc-action-bar/mc-action-bar.js";
export { McBarChart } from "./components/mc-bar-chart/mc-bar-chart.js";
export { McStatTiles } from "./components/mc-stat-tiles/mc-stat-tiles.js";
export { McLineList } from "./components/mc-line-list/mc-line-list.js";
export { McDeckGrid } from "./components/mc-deck-grid/mc-deck-grid.js";
export { McCardSections } from "./components/mc-card-sections/mc-card-sections.js";
export { McShelfRoster } from "./components/mc-shelf-roster/mc-shelf-roster.js";
export { McDeckDetails } from "./components/mc-deck-details/mc-deck-details.js";
export { McPress } from "./shared/press/McPress.js";
export { McSelectable } from "./shared/press/McSelectable.js";
export { bindActivation } from "./shared/press/activation.js";
export type { Activation, ActivationOptions, ActivationSource } from "./shared/press/activation.js";
export { PressController } from "./shared/press/press.controller.js";
export type { PressControllerOptions } from "./shared/press/press.controller.js";
export { newOwnership, syncSemantics } from "./shared/press/press-semantics.js";
export type { PressSemantics, SemanticsOwnership } from "./shared/press/press-semantics.js";
export { AnchoredPlateController, samePlacement } from "./shared/anchored-plate.controller.js";
export type { AnchoredPlateOptions } from "./shared/anchored-plate.controller.js";
export { PressBaseStyles } from "./shared/press/press.styles.js";
export { McKeywordCard } from "./components/mc-keyword-card/mc-keyword-card.js";
export type { KeywordCardInput, KeywordCardTone } from "./components/mc-keyword-card/mc-keyword-card.types.js";
export { McLogLine } from "./components/mc-log-line/mc-log-line.js";
export type { McLogLineLook } from "./components/mc-log-line/mc-log-line.types.js";
export { McAnswerRow } from "./components/mc-answer-row/mc-answer-row.js";
export type { McAnswerChip, McAnswerRowLook, McAnswerRowTone } from "./components/mc-answer-row/mc-answer-row.types.js";
export { McAspectStamps } from "./components/mc-aspect-stamps/mc-aspect-stamps.js";
export type { McAspectStamp, McAspectStampsLook } from "./components/mc-aspect-stamps/mc-aspect-stamps.types.js";
export { McGlyphHint } from "./components/controls/mc-glyph-hint/mc-glyph-hint.js";
export { glyphLabelShift } from "./components/controls/mc-glyph-hint/mc-glyph-hint.types.js";
export { McChip } from "./components/controls/mc-chip/mc-chip.js";
export { McCardArt } from "./components/mc-card-art/mc-card-art.js";
export { McPoolCard } from "./components/mc-pool-card/mc-pool-card.js";
export type { CardArtProps } from "./components/mc-card-art/mc-card-art.types.js";
export { McWindowedList } from "./components/mc-windowed-list/mc-windowed-list.js";
export { clampScroll, windowOf } from "./components/mc-windowed-list/McWindowedList.js";
export { McMeasuredList } from "./components/mc-measured-list/mc-measured-list.js";
export { MEASURED_FALLBACK_WIDTH } from "./components/mc-measured-list/McMeasuredList.js";
export type {
  MeasuredItem,
  MeasuredItemAt,
  MeasuredLayout,
  MeasuredLayoutFor,
} from "./components/mc-measured-list/mc-measured-list.types.js";
export type {
  SizeDetail,
  ViewportBox,
  WindowDetail,
  WindowedItem,
} from "./components/mc-windowed-list/mc-windowed-list.types.js";
export { McIconButton } from "./components/controls/mc-icon-button/mc-icon-button.js";
export { McThemeTab } from "./components/controls/mc-theme-tab/mc-theme-tab.js";
export type {
  AchievementListToast,
  AchievementMotionToast,
  AchievementToast,
  BackfillToast,
  ChromeToast,
  LineToast,
  NoticeToast,
  NowPlayingToast,
  PadToast,
  RoomToast,
  ToastActionDetail,
  ToastAnchor,
} from "./components/mc-toast/mc-toast.types.js";
export { McChromeLayer } from "./components/mc-chrome-layer/mc-chrome-layer.js";
export type {
  ChromeBox,
  ChromeButtonInput,
  ChromeKey,
  ChromeThemeInput,
  McChromeLayerInput,
} from "./components/mc-chrome-layer/mc-chrome-layer.types.js";
export type { McIconName } from "./components/controls/mc-icon-button/mc-icon-button.types.js";
export { McCheckRow } from "./components/controls/mc-check-row/mc-check-row.js";
export { McPressCard } from "./components/controls/mc-press-card/mc-press-card.js";
export { McHitArea } from "./components/controls/mc-hit-area/mc-hit-area.js";
export { McOptionCard } from "./components/controls/mc-option-card/mc-option-card.js";
export { McSwitchRow } from "./components/controls/mc-switch-row/mc-switch-row.js";
export { McSegmentCell } from "./components/controls/mc-segment-cell/mc-segment-cell.js";
export { McSegments } from "./components/controls/mc-segments/mc-segments.js";
export { McSettingsList } from "./components/controls/mc-settings-list/mc-settings-list.js";
export type {
  McSettingsRow,
  McSettingsChoice,
  McSettingsSwitch,
} from "./components/controls/mc-settings-list/mc-settings-list.types.js";
export type { McSegmentOption } from "./components/controls/mc-segments/mc-segments.types.js";
export type {
  McOptionChip,
  McOptionControl,
  McOptionGroup,
  McOptionRow,
} from "./components/controls/mc-option-card/mc-option-card.types.js";
export { McSectionHeading } from "./components/layout/mc-section-heading/mc-section-heading.js";
export { McStepTicks } from "./components/layout/mc-step-ticks/mc-step-ticks.js";
export { McQrCode } from "./components/mc-qr-code/mc-qr-code.js";
export { svgOpTemplate } from "./shared/svg-op.js";
export { McStamp } from "./components/layout/mc-stamp/mc-stamp.js";
export type { McStampTone } from "./components/layout/mc-stamp/mc-stamp.types.js";
export { McLinkRow } from "./components/controls/mc-link-row/mc-link-row.js";
export { McDottedTerm } from "./components/controls/mc-dotted-term/mc-dotted-term.js";
export { McTermTip } from "./components/layout/mc-term-tip/mc-term-tip.js";
export { McTermText } from "./components/layout/mc-term-text/mc-term-text.js";
export type {
  McTermRun,
  McTermTipContent,
  TermGlossaryDetail,
  TermTipChangeDetail,
} from "./components/layout/mc-term-text/mc-term-text.types.js";
export { PRESS_EVENT } from "./shared/press/press.types.js";
export type { PressDetail, PressEvent } from "./shared/press/press.types.js";
export { fitTextWithin } from "./shared/fit-text.js";
export { lineOf, sizeCss } from "./shared/text-line.js";
export { McFilterBar } from "./components/mc-filter-bar/mc-filter-bar.js";
export { fitBlock, fitOneLine } from "./shared/fit.js";
export type { McButtonKind } from "./shared/button.types.js";
export type {
  GlyphKeySpec,
  GlyphLayout,
  GlyphPadArt,
  GlyphPadSpec,
  GlyphSpec,
  GlyphSymbol,
  GlyphTextMeasure,
  LaidCell,
  McGlyphGround,
} from "./shared/glyph.types.js";
export type { SvgOp, SvgStyle } from "./shared/svg-op.types.js";
export type { TapOptions } from "./shared/tap.types.js";
export type { TabRailTab } from "./shared/tab-rail.types.js";
export type { FilterBarModel, FilterChip, FilterSort } from "./shared/filter.types.js";
export type { PictureFit, PictureFocus, PictureGround, PictureSource } from "./shared/picture.types.js";
export type { SectionHeaderLevel } from "./components/mc-section-header/mc-section-header.types.js";
export type { PictureErrorDetail } from "./components/mc-picture-tile/mc-picture-tile.types.js";
export type { McPictureCardModel, PictureCardStamp } from "./components/mc-picture-card/mc-picture-card.types.js";
export type { McListRowModel } from "./components/mc-list-row/mc-list-row.types.js";
export type {
  DeckPickDetail,
  DeckRowStamp,
  DeckRowStatus,
  McDeckRowModel,
} from "./components/mc-deck-row/mc-deck-row.types.js";
export type {
  McSearchDetail,
  McSearchFocusDetail,
  McSubmitDetail,
} from "./components/mc-search-field/mc-search-field.types.js";
export type { McArticleBlock, McArticleModel } from "./components/mc-article/mc-article.types.js";
export type { CreditsListRow } from "./components/mc-credits-list/mc-credits-list.types.js";
export type { GameLogLine, GameLogTag, GameLogVoice } from "./components/mc-game-log/mc-game-log.types.js";
export type { TextLine } from "./shared/text-line.types.js";
export type { BarChartBar } from "./components/mc-bar-chart/mc-bar-chart.types.js";
export type { StatTile } from "./components/mc-stat-tiles/mc-stat-tiles.types.js";
export type { LineListEntry, LineListGroup } from "./components/mc-line-list/mc-line-list.types.js";
export type { DeckGridItem, DeckGridModel } from "./components/mc-deck-grid/mc-deck-grid.types.js";
export type {
  CardCellModel,
  CardFaceTileModel,
  CardSection,
  CardSectionsModel,
} from "./components/mc-card-sections/mc-card-sections.types.js";
export type {
  ShelfRosterHint,
  ShelfRosterItem,
  ShelfRosterModel,
  ShelfRosterShelf,
} from "./components/mc-shelf-roster/mc-shelf-roster.types.js";
export type { DeckDetailsAction, DeckDetailsModel } from "./components/mc-deck-details/mc-deck-details.types.js";
export { McStatTile } from "./components/mc-stat-tile/mc-stat-tile.js";
export type {
  McStatTileProps,
  StatTileFigure,
  StatTileLayout,
  StatTileVariant,
} from "./components/mc-stat-tile/mc-stat-tile.types.js";
export { McChartBar } from "./components/mc-chart-bar/mc-chart-bar.js";
export { McPopupButton } from "./components/mc-popup-button/mc-popup-button.js";
export { McLanguageOption } from "./components/mc-language-option/mc-language-option.js";
export { McLanguageMenu } from "./components/mc-language-menu/mc-language-menu.js";
export { McReportIssue } from "./components/mc-report-issue/mc-report-issue.js";
export { McTrackRow } from "./components/mc-track-row/mc-track-row.js";
export { McVolumeSlider } from "./components/mc-volume-slider/mc-volume-slider.js";
export type { LanguageMenuModel, LanguageNote } from "./components/mc-language-menu/mc-language-menu.types.js";
export type { ReportIssueModel } from "./components/mc-report-issue/mc-report-issue.types.js";
export type { ReportStep } from "./components/mc-report-step/mc-report-step.types.js";
export type { McTrackRowProps } from "./components/mc-track-row/mc-track-row.types.js";
export type { VolumeSliderProps } from "./components/mc-volume-slider/mc-volume-slider.types.js";
export type {
  ActivateDetail,
  ControlGlyph,
  ControlGlyphs,
  PopupButton,
  SlideDetail,
  StepDetail,
} from "./shared/popup.types.js";
export { McReader } from "./components/reader/mc-reader/mc-reader.js";
export type { McReaderPane } from "./components/reader/mc-reader/mc-reader.types.js";
export { McToc } from "./components/reader/mc-toc/mc-toc.js";
export type { McTocRow } from "./components/reader/mc-toc/mc-toc.types.js";
export { McSearchHits } from "./components/reader/mc-search-hits/mc-search-hits.js";
export { tapped } from "./shared/tapped.js";
export type { TappedOptions } from "./shared/tapped.js";
export { watchedCard } from "./shared/watched-card.js";
export { McProgressBar } from "./components/mc-progress-bar/mc-progress-bar.js";
export { McToast } from "./components/mc-toast/mc-toast.js";
export { McSegmentBar } from "./components/mc-segment-bar/mc-segment-bar.js";
export { McDonutChart } from "./components/mc-donut-chart/mc-donut-chart.js";
export { McStepper } from "./components/controls/mc-stepper/mc-stepper.js";
export type { McStepperVariant, StepperPart } from "./components/controls/mc-stepper/mc-stepper.types.js";
export type { SegmentBarPart } from "./components/mc-segment-bar/mc-segment-bar.types.js";
export type { DonutSlice } from "./components/mc-donut-chart/mc-donut-chart.types.js";
export { McDialog } from "./components/mc-dialog/mc-dialog.js";
export { McOverlayPanel } from "./components/mc-overlay-panel/mc-overlay-panel.js";
export type { McDialogProps } from "./components/mc-dialog/mc-dialog.types.js";
export { McConfirmPrompt } from "./components/mc-confirm-prompt/mc-confirm-prompt.js";
export type { McConfirmPromptProps } from "./components/mc-confirm-prompt/mc-confirm-prompt.types.js";

// Still used by screens a later PR in this stack replaces (layer 2 removes these).
export { McMenuButton } from "./components/mc-menu-button/mc-menu-button.js";
export { McMenuGrid } from "./components/mc-menu-grid/mc-menu-grid.js";
export { McRankBar } from "./components/mc-rank-bar/mc-rank-bar.js";
export { McNewsBar } from "./components/mc-news-bar/mc-news-bar.js";
export { McAlertBanner } from "./components/mc-alert-banner/mc-alert-banner.js";
export { McPromoPanel } from "./components/mc-promo-panel/mc-promo-panel.js";
export { McFooterBar } from "./components/mc-footer-bar/mc-footer-bar.js";
export { McTitlePanel } from "./components/mc-title-panel/mc-title-panel.js";
export type { MenuButton, MenuButtonGlyph, MenuButtonIcon } from "./components/mc-menu-button/mc-menu-button.types.js";
export type { RankBarModel } from "./components/mc-rank-bar/mc-rank-bar.types.js";
export type { NewsBarGlyph, NewsBarModel } from "./components/mc-news-bar/mc-news-bar.types.js";
export type { AlertBannerModel } from "./components/mc-alert-banner/mc-alert-banner.types.js";
export type { PromoPanelModel } from "./components/mc-promo-panel/mc-promo-panel.types.js";
export type { FooterBarLink, FooterBarModel } from "./components/mc-footer-bar/mc-footer-bar.types.js";
export type { Placed, TitlePanelModel } from "./components/mc-title-panel/mc-title-panel.types.js";

// Still used by screens a later PR in this stack replaces (layer 3 removes these).
export type { DeckGridPick } from "./components/mc-deck-grid/mc-deck-grid.types.js";

// Still used by screens a later PR in this stack replaces (layer 6 removes these).
export { McSettingsBody } from "./components/mc-settings-body/mc-settings-body.js";
export { McSheet } from "./components/mc-sheet/mc-sheet.js";
export type {
  SheetArticle,
  SheetBox,
  SheetButton,
  SheetChip,
  SheetDots,
  SheetEmptyState,
  SheetFilterBar,
  SheetGlyph,
  SheetHalftone,
  SheetImage,
  SheetListRow,
  SheetMediaRow,
  SheetTextField,
  SheetNode,
  SheetPictureCard,
  SheetPictureTile,
  SheetPoly,
  SheetQr,
  SheetRect,
  SheetScroll,
  SheetSearch,
  SheetSectionHeader,
  SheetSlider,
  SheetSvg,
  SheetTap,
  SheetText,
} from "./shared/sheet.types.js";
export type { GameLogClose } from "./components/mc-game-log/mc-game-log.types.js";
export type {
  BodyButton,
  BodyCell,
  BodyControl,
  BodyField,
  BodyHeading,
  BodyList,
  BodyRect,
  BodyRow,
  SettingsBodyModel,
} from "./components/mc-settings-body/mc-settings-body.types.js";
