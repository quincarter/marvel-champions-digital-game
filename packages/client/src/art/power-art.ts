/** The sheets of the characters' powers in `art/powers/`, by name (`view/power-clips.ts`). */
import type { Picture } from "./pictures.js";

const files = import.meta.glob("../../../../art/powers/*.webp", {
  eager: true,
  query: "?url",
  import: "default",
}) as Record<string, string>;

export const POWER_ART: ReadonlyMap<string, Picture> = new Map(
  Object.entries(files).map(([path, url]) => {
    const name = path.slice(path.lastIndexOf("/") + 1, -".webp".length);
    return [name, { key: `art/powers/${name}`, url }];
  }),
);
