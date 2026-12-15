/**
 * Android's own Save dialog, for the files the game hands out (the save-data export, the report log).
 *
 * The Android app's WebView has no Web Share API and drops blob downloads, so a `<a download>` link does nothing
 * there (#534). The app's `SaveFile` plugin (`android/.../SaveFilePlugin.java`) opens the system's create-document
 * picker in Downloads with the name filled in, and writes the text to the file the player picks.
 */
import type { Platform } from "./platform.js";

interface SaveFilePlugin {
  save(options: {
    fileName: string;
    contents: string;
    mimeType: string;
    base64?: boolean;
  }): Promise<{ saved: boolean }>;
}

/** True in the Android app, where a file goes out through `saveTextOnAndroid` rather than a download link. */
export function savesThroughAndroidPicker(platform: Platform, userAgent: string): boolean {
  return platform === "capacitor" && /android/i.test(userAgent);
}

// Made once, as `openExternal` does, and boxed: the proxy answers every property, `then` included.
let saveFile: Promise<{ readonly plugin: SaveFilePlugin }> | null = null;

/** Resolves false when the player closes the picker without saving; rejects when the file couldn't be written. */
export function saveTextOnAndroid(fileName: string, contents: string, mimeType: string): Promise<boolean> {
  return saveOnAndroid({ fileName, contents, mimeType });
}

/** The same for a binary file (Deck check's Showcase picture): its bytes go as base64, since a plugin call is JSON. */
export async function saveBytesOnAndroid(fileName: string, bytes: Uint8Array, mimeType: string): Promise<boolean> {
  return saveOnAndroid({ fileName, contents: base64Of(bytes), mimeType, base64: true });
}

/** Base64 of `bytes`, a chunk at a time: one `String.fromCharCode(...bytes)` of a picture overflows the stack. */
export function base64Of(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
}

async function saveOnAndroid(options: Parameters<SaveFilePlugin["save"]>[0]): Promise<boolean> {
  saveFile ??= import("@capacitor/core").then(
    ({ registerPlugin }) => ({ plugin: registerPlugin<SaveFilePlugin>("SaveFile") }),
    (error: unknown) => {
      // A failed chunk load is tried again on the next save rather than kept.
      saveFile = null;
      throw error;
    },
  );
  const { plugin } = await saveFile;
  const { saved } = await plugin.save(options);
  return saved;
}
