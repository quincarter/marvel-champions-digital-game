/**
 * "Room closed", or "You're out of the room" when it goes on without them: why the room the player was in is gone, in the shared notice sheet (OK, Esc and pad B dismiss it), over
 * Play online. With a saved game of the room kept on this device, the notice also offers to continue it in single player.
 */
import { t } from "../../i18n/translate.js";
import { isShutOut, type RoomProblem } from "../../live/room-state.js";
import type { ScreenHost } from "../../services/screen-host.js";
import { problemWords, wordsText } from "../../view/room-lobby-model.js";
import { SCENES } from "../keys.js";
import type { OptionNoticeData, OptionNoticeOverlay } from "../option-notice.js";
import { sceneLoader } from "../scene-loader.js";

export function showClosedNotice(
  host: ScreenHost,
  alive: () => boolean,
  problem: RoomProblem,
  continueGameId: string | undefined,
  onContinue: (gameId: string) => void,
): void {
  const words = wordsText(problemWords(problem));
  const data: OptionNoticeData = {
    notices: [
      {
        title: t(isShutOut(problem) ? "room.closedNotice.outTitle" : "room.closedNotice.title"),
        lead: continueGameId ? `${words}\n\n${t("room.closedNotice.continueLead")}` : words,
        okLabel: t("room.closedNotice.ok"),
        ...(continueGameId
          ? { action: { label: t("room.closedNotice.continue"), run: () => onContinue(continueGameId) } }
          : {}),
        rows: [],
      },
    ],
  };
  const start = (): void => {
    if (!alive()) return;
    // One already up (or playing its exit) takes these as it takes Board's: a launch would restart it.
    if (host.isActive(SCENES.optionNotice))
      (host.getScene(SCENES.optionNotice) as OptionNoticeOverlay | null)?.queueNotices(data.notices);
    else host.launch(SCENES.optionNotice, data);
  };
  const loader = sceneLoader();
  if (loader) void loader.load(SCENES.optionNotice).then(start);
  else start();
}
