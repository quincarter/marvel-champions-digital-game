import type { AdminRoomLimit } from "../api/admin-api.types.js";

const KEYS: readonly AdminRoomLimit[] = ["maxRoomParticipants", "roomsPerIpPerDay", "roomLookupsPerIpPerHour"];

/** The numbers in a `change-room-rules` log target ("maxRoomParticipants=30 roomsPerIpPerDay=50"), in the panel's order. */
export function limitsIn(target: string): readonly (readonly [AdminRoomLimit, number])[] {
  const found = new Map<string, number>();
  for (const pair of target.split(" ")) {
    const [key, value] = pair.split("=");
    if (key && /^\d+$/.test(value ?? "")) found.set(key, Number(value));
  }
  return KEYS.flatMap((key) => (found.has(key) ? [[key, found.get(key)!] as const] : []));
}
