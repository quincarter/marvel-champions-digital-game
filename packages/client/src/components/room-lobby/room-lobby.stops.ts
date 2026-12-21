/**
 * The lobby's focus-stop keys (`data-stop`). The names are the ones the specs and the pad route already use; build them here so
 * a typo cannot make a stop that nothing finds. A scrolling list's element is `list:<key>` (`data-key`).
 */
export const LOBBY_STOP = {
  back: "back",
  copy: "copy",
  listed: "listed",
  /** A LAN room's "QR code" button, after Copy link (#956). */
  lanQr: "lan-qr",
  /** A self-hosted server's Hide / Show server branding, in the header (#1454). */
  branding: "branding",
  tab: (id: string): string => `tab:${id}`,
  setup: "setup",
  seatsLess: "seats:less",
  seatsMore: "seats:more",
  resultDismiss: "start-result-dismiss",
  seat: (seat: string): string => `seat:${seat}`,
  play: (seat: string): string => `play:${seat}`,
  give: (seat: string): string => `give:${seat}`,
  giveTo: (seat: string, participant: string): string => `give:${seat}:${participant}`,
  seatModStore: (seat: string, mod: string): string => `modstore:${seat}:${mod}`,
  deck: (seat: string): string => `deck:${seat}`,
  approve: (seat: string, participant: string): string => `approve:${seat}:${participant}`,
  /** The host's Remove on a person of the People list (`participant` is the roster id). */
  remove: (participant: string): string => `remove-person:${participant}`,
  /** The host's "Let removed players back in" in Settings. */
  unblock: "unblock",
  deny: (seat: string, participant: string): string => `deny:${seat}:${participant}`,
  /** The settings' Mod Store link for a pack a guest lacks. */
  modStore: (mod: string): string => `modstore:${mod}`,
  modeChange: "epicmode:change",
  /** A campaign room's banner: read the campaign log, stop the campaign. */
  campaignLog: "campaign-log",
  campaignStop: "campaign-stop",
  /** A guest's conflict prompt: replace the diverged copy with the table's, or keep it and leave. */
  campaignReplace: "campaign-replace",
  campaignKeep: "campaign-keep",
  chatPill: "chat-pill",
  chatClose: "chat-close",
  chatPopout: "chat-popout",
  chatBringBack: "chat-bring-back",
  chatField: "chat-field",
  chatSend: "chat-send",
  start: "start",
  /** The host's Ready check / Ask again, beside Start (#1490). */
  readyCheck: "ready-check",
  stay: "stay",
  close: "close",
  backTitle: "back-title",
  enterPassword: "enter-password",
  list: (key: "seats" | "settings" | "chat"): string => `list:${key}`,
  /** The footer's line of words (`data-key`, read by the specs). */
  footerWords: "footer-words",
} as const;

/**
 * Whether a stop key belongs to a seat card (its Take / Leave, take over, Give to and the people it lists, Set deck, a
 * request's Approve and Deny, a missing pack's Mod Store link), by the builders above, so the lobby's Down steering and the
 * seat model cannot drift apart. Not seat stops, by design: the seat count's `seats:*` buttons, the settings' own Mod Store
 * link (`modstore:<mod>`, one segment after the prefix, where a seat's is `modstore:<seat>:<mod>`), the tabs, header and chat.
 */
export function isSeatStop(key: string): boolean {
  const families = [LOBBY_STOP.seat, LOBBY_STOP.play, LOBBY_STOP.give, LOBBY_STOP.deck].map((family) => family(""));
  if (families.some((prefix) => key.startsWith(prefix))) return true;
  const request = [LOBBY_STOP.approve, LOBBY_STOP.deny].map((family) => family("", ""));
  if (request.some((prefix) => key.startsWith(prefix.slice(0, prefix.indexOf(":") + 1)))) return true;
  const modPrefix = LOBBY_STOP.seatModStore("", "").slice(0, LOBBY_STOP.seatModStore("", "").indexOf(":") + 1);
  return key.startsWith(modPrefix) && key.split(":").length === 3;
}
