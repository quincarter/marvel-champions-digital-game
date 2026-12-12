/**
 * Names each feed this page opens on the room worker (a watch, a seat): closing one by its name never closes the feed that
 * replaced it. One counter for both kinds, as a board goes from one to the other (#886).
 */
let last = 0;

export const nextFeedId = (): number => ++last;
