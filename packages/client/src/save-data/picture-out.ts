/**
 * Handing a picture out (Deck check's Showcase, #1443). On a phone, the share sheet (Discord, Messages, Photos); on a
 * computer, a copy on the clipboard to paste straight into a chat, and the file saved (the desktop app's Save dialog,
 * a browser's download). A phone with no share sheet for files (the Android app's WebView) saves it instead.
 *
 * The share sheet only opens in the press that asks for it (Safari's window is short), and the picture takes a moment
 * to make, so on a phone the picture is made first and the share is a second press (`sharePicture`). The clipboard
 * takes the picture's promise instead, so its copy can start in the first press (`copyPicture`).
 */
import { detectPlatform, type Platform } from "../platform/platform.js";
import { deliverBinaryFile, type SaveDialogWording } from "./file-transfer.js";

const errorNamed = (error: unknown, name: string): boolean => error instanceof DOMException && error.name === name;

export const isAbort = (error: unknown): boolean => errorNamed(error, "AbortError");

/**
 * Whether this device hands a picture out as a phone does (the share sheet first): the phone apps, and a browser whose
 * main pointer is a finger. Not the window's width: a narrow desktop window still saves and copies.
 */
export function sharesLikeAPhone(
  platform: Platform = detectPlatform(),
  coarsePointer: boolean = primaryPointerIsCoarse(),
): boolean {
  if (platform === "tauri") return false;
  return platform === "capacitor" || coarsePointer;
}

function primaryPointerIsCoarse(): boolean {
  return typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches;
}

/** True when this device's share sheet takes `file`. */
export function canShareFile(file: File): boolean {
  const nav = globalThis.navigator;
  return typeof nav?.share === "function" && nav.canShare?.({ files: [file] }) === true;
}

/**
 * Puts the picture on the clipboard. Takes the picture's promise rather than the picture, and is called in the press:
 * Safari only lets a page write the clipboard in the press that asked, and the picture takes a moment to make.
 */
export async function copyPicture(picture: Promise<Blob | null>): Promise<boolean> {
  const clipboard = globalThis.navigator?.clipboard;
  if (typeof clipboard?.write !== "function" || typeof ClipboardItem === "undefined") return false;
  try {
    const png = picture.then((blob) => {
      if (!blob) throw new Error("No picture was made");
      return blob;
    });
    await clipboard.write([new ClipboardItem({ "image/png": png })]);
    return true;
  } catch {
    return false;
  }
}

export type ShareResult = "shared" | "closed" | "refused";

/**
 * Opens the share sheet with `file`; call it straight from a press. "closed": the player closed the sheet. "refused":
 * the device would not open it (no press it counts, or no sheet), so the caller saves the picture instead.
 */
export async function sharePicture(file: File): Promise<ShareResult> {
  if (!canShareFile(file)) return "refused";
  try {
    await globalThis.navigator.share({ files: [file] });
    return "shared";
  } catch (error) {
    if (isAbort(error)) return "closed";
    if (errorNamed(error, "NotAllowedError")) return "refused";
    throw error;
  }
}

export type SaveResult = "saved" | "closed" | "failed";

/** `SaveResult`, and "unmade" when there was no picture to save (it failed, or took too long). */
export type HandOutSave = SaveResult | "unmade";

/** Saves the picture by this shell's route (`deliverBinaryFile`): the Save dialog, Android's picker or a download. */
export async function savePicture(
  name: string,
  blob: Blob,
  dialog?: SaveDialogWording,
  /** False when the share sheet just refused: the save must not go back to it (the iOS app's only route). */
  share = true,
): Promise<SaveResult> {
  try {
    await deliverBinaryFile(name, blob, dialog, share);
    return "saved";
  } catch (error) {
    return isAbort(error) ? "closed" : "failed";
  }
}

export interface SaveAndCopyResult {
  readonly save: HandOutSave;
  readonly copied: boolean;
}

/** A computer's hand-out: the picture saved, and the clipboard copy (`copying`, started in the press) awaited. */
export async function saveAndCopy(
  name: string,
  picture: Promise<Blob | null>,
  copying: Promise<boolean>,
  dialog?: SaveDialogWording,
): Promise<SaveAndCopyResult> {
  const blob = await picture;
  const save = blob ? await savePicture(name, blob, dialog) : "unmade";
  return { save, copied: await copying };
}

/** What a computer's hand-out says under the buttons: a message key and its tone, or nothing (the player closed it). */
export function saveAndCopyMessage(
  result: SaveAndCopyResult,
): { readonly key: ShowcaseMessageKey; readonly tone: "success" | "error" } | null {
  const { save, copied } = result;
  if (save === "unmade") return { key: "failed", tone: "error" };
  if (save === "saved") return { key: copied ? "savedCopied" : "saved", tone: "success" };
  if (save === "closed") return copied ? { key: "copied", tone: "success" } : null;
  return { key: copied ? "copiedNotSaved" : "saveFailed", tone: "error" };
}

export type ShowcaseMessageKey =
  | "savedCopied"
  | "saved"
  | "copied"
  | "copiedNotSaved"
  | "saveFailed"
  | "shared"
  | "ready"
  | "failed";
