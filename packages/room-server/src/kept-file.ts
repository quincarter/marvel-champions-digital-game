/** Small JSON files in the data folder. */
import { closeSync, fsyncSync, openSync, readFileSync, renameSync, writeFileSync } from "node:fs";

/** What `file` holds: undefined when there is no such file, null when it is damaged (cut short by a power loss, say). */
export function readKept(file: string): unknown {
  let text: string;
  try {
    text = readFileSync(file, "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return undefined;
    throw error;
  }
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

/** Written beside the file, down to the disk, and only then moved over it: a power loss leaves the old one or the new. */
export function writeKept(file: string, value: unknown): void {
  const written = openSync(`${file}.new`, "w", 0o600);
  try {
    writeFileSync(written, JSON.stringify(value));
    fsyncSync(written);
  } finally {
    closeSync(written);
  }
  renameSync(`${file}.new`, file);
}
