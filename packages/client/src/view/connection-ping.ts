/**
 * A ping in words (#1419): "42 ms · Good". Quality always comes as a word (Good, Fair, Poor), never colour alone; the
 * bands are the protocol's (`pingQuality`), so every device words the same number the same way.
 */
import { pingQuality, type PingQuality } from "@mc/sync-worker/room-protocol";
import { t } from "../i18n/translate.js";

export type { PingQuality };

/** "42 ms". */
export const pingValue = (ms: number): string => t("room.ping.value", { ms: Math.round(ms) });

/** "Good", "Fair" or "Poor". */
export const pingQualityWord = (ms: number): string => t(`room.ping.${pingQuality(ms)}`);

/** "42 ms · Good": a person's ping in the lobby. */
export const pingShort = (ms: number): string => `${pingValue(ms)} · ${pingQualityWord(ms)}`;

/** "Ping 42 ms · Good": this device's own, where nothing else says what the number is. */
export const pingLine = (ms: number): string =>
  t("room.ping.line", { value: pingValue(ms), quality: pingQualityWord(ms) });

export { pingQuality };

/** "Ping to the server 35 ms · Good": the Live now list's own line. */
export const livePingText = (ms: number): string =>
  t("online.livePing", { value: pingValue(ms), quality: pingQualityWord(ms) });
