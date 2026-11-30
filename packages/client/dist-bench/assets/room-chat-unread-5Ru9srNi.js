// src/view/room-chat-unread.ts
var readAt = 0;
/** Lines from other people newer than the last one read. */
var unreadChatCount = (chat, since = readAt) => chat.filter((line) => !line.mine && line.at > since).length;
/** The chat sheet showed these lines: everything so far is read. */
function markChatRead(chat) {
	readAt = chat.reduce((latest, line) => Math.max(latest, line.at), readAt);
}
/** A new room game starts with nothing read. */
function resetChatRead() {
	readAt = 0;
}
/** The newest `count` lines, oldest first (what a sheet with room for `count` lines shows). */
var lastChatLines = (chat, count) => count <= 0 ? [] : chat.slice(-count);
export { unreadChatCount as i, markChatRead as n, resetChatRead as r, lastChatLines as t };
