/** The player's words for a saved game Continue left untouched (`engine/resume-refusal.ts`, #1523). */
import { t, type MessageKey } from "../i18n/translate.js";
import type { ResumeRefusal } from "../engine/resume-refusal.js";

const KEYS: Readonly<Record<ResumeRefusal["kind"], readonly [plain: MessageKey, withVersion: MessageKey]>> = {
  newer: ["title.resume.newer", "title.resume.newerOn"],
  older: ["title.resume.older", "title.resume.olderOn"],
  otherBuild: ["title.resume.otherBuild", "title.resume.otherBuildOn"],
  // Never carries a version: the save format, not the app, is what tells it apart.
  olderFormat: ["title.resume.olderFormat", "title.resume.olderFormat"],
};

/** `refusal` in the player's language, naming the version that saved the game when the save says. */
export function resumeRefusalText(refusal: ResumeRefusal): string {
  const [plain, withVersion] = KEYS[refusal.kind];
  return refusal.savedOn ? t(withVersion, { version: `v${refusal.savedOn.replace(/^v/, "")}` }) : t(plain);
}
