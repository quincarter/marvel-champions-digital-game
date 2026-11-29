/**
 * Screens that draw the top-bar chrome buttons themselves, in the DOM (the Title's icon row). The chrome scenes (Report,
 * music, language, theme) still follow the screen's slot, so the pop-ups anchor to it and the focus route and the tap
 * handlers keep working, but the chrome layer (`dom/chrome-layer.ts`) draws none of the four buttons while the screen
 * under it draws its own.
 */
const screens = new Set<string>();

/** Says that the screen `sceneKey` draws the chrome buttons in its own DOM (or stops saying so). */
export function setChromeDrawnByDom(sceneKey: string, on: boolean): void {
  if (on) screens.add(sceneKey);
  else screens.delete(sceneKey);
}

/** Whether the screen that owns the chrome slot (`sceneKey`) draws the buttons itself. */
export function chromeDrawnByDom(sceneKey: string | undefined): boolean {
  return sceneKey !== undefined && screens.has(sceneKey);
}
