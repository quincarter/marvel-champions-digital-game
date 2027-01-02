/**
 * A setup as it may leave this machine (a live game, a shared replay file, an issue report): without the seats'
 * `deckName`, which a player types, and the deck's own list and printing where the game was dealt another (`ownList`).
 * They are only for the player's own Past games, Decks and stats, and setup reads none of them. The `deckId` stays.
 * So a guest's own row of a room's game goes by the list the game dealt its seat.
 * Anything that is not a setup with a `players` list comes back unchanged.
 */
export function withoutDeckNames<T>(config: T): T {
  if (typeof config !== "object" || config === null) return config;
  const players = (config as { players?: unknown }).players;
  if (!Array.isArray(players)) return config;
  const cleaned = players.map((player: unknown) => {
    if (typeof player !== "object" || player === null) return player;
    const { deckName: _name, ownList: _list, ownPrinting: _printing, ...rest } = player as Record<string, unknown>;
    return rest;
  });
  return { ...config, players: cleaned };
}
