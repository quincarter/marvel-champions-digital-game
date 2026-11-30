const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["assets/window-BDVan9_o.js","assets/window-DmRFw-Zq.js","assets/core-BmCth7or.js","assets/event-B6i5xKse.js"])))=>i.map(i=>d[i]);
import "./700-DpIz48hr.js";
import { n as en, t as es } from "./es-BWBBODjg.js";
import { a as parseRoomToPopout, n as POPOUT_BEAT_MS, o as popoutChannelName, r as isPopoutToken, t as Heartbeat } from "./chat-popout-protocol-DevHZq_g.js";
import { n as detectPlatform } from "./platform-gHsC5gzk.js";
import { t as __vitePreload } from "./preload-helper-BhofnfyO.js";
// src/live/chat-popout-view.ts
function popoutStatusOf(facts) {
	if (facts.left) return "left";
	if (facts.silent) return "lost";
	if (!facts.snapshot) return "connecting";
	if (facts.snapshot.ended) return "ended";
	return facts.snapshot.chatOn ? "live" : "off";
}
/** A line can be sent only while chat is flowing. */
var popoutCanSay = (status) => status === "live";
/** Whether the window offers to close itself: whenever the room is no longer there to talk to. */
var popoutOffersClose = (status) => status === "ended" || status === "left" || status === "lost";
// src/chat-popout/page.ts
var params = new URLSearchParams(location.search);
var catalog = params.get("lang") === "es" ? es : {};
var text = (key) => catalog[key] ?? en[key];
document.documentElement.lang = params.get("lang") === "es" ? "es" : "en";
document.title = text("popout.title");
var INK = "#14110e";
var PAPER = "#f2ece0";
var PARCHMENT = "#e9e1d0";
var RED = "#c8102e";
var css = document.createElement("style");
css.textContent = `
  #chat { display: flex; flex-direction: column; box-sizing: border-box; height: 100%; padding: 12px; gap: 10px;
    background: ${INK}; color: ${PAPER}; font: 14px/1.35 "Public Sans", system-ui, sans-serif; }
  #chat header { display: flex; align-items: baseline; justify-content: space-between; border: 2px solid ${PAPER}; padding: 8px 12px; }
  #chat header small { letter-spacing: .12em; text-transform: uppercase; opacity: .7; font-weight: 700; }
  #chat header b { font: 34px/1 Bangers, Impact, sans-serif; letter-spacing: .12em; font-style: italic; }
  #lines { flex: 1; overflow-y: auto; background: ${PARCHMENT}; color: ${INK}; border: 3px solid ${PAPER}; padding: 8px;
    display: flex; flex-direction: column; gap: 4px; }
  .line { border: 1px solid rgba(20,17,14,.35); padding: 4px 8px; overflow-wrap: anywhere; }
  .line.mine { border: 2px solid ${INK}; font-weight: 700; }
  .note { opacity: .75; padding: 4px; }
  #notice { border: 2px solid ${PAPER}; padding: 8px 12px; display: none; gap: 10px; align-items: center; justify-content: space-between; }
  form { display: flex; gap: 8px; }
  input { flex: 1; min-width: 0; padding: 10px 12px; font: inherit; background: ${PAPER}; color: ${INK}; border: 3px solid ${PAPER}; }
  input:focus { outline: 3px solid ${RED}; }
  button { font: 700 13px "Public Sans", system-ui, sans-serif; letter-spacing: .1em; text-transform: uppercase; padding: 10px 16px;
    cursor: pointer; border: 3px solid ${PAPER}; background: ${INK}; color: ${PAPER}; }
  button.send { background: ${RED}; }
  button:disabled, input:disabled { opacity: .5; cursor: default; }
`;
document.head.append(css);
var root = document.getElementById("chat");
root.innerHTML = `
  <header><div><small></small></div><b></b></header>
  <div id="lines" role="log" aria-live="polite"></div>
  <div id="notice"><span></span><button type="button"></button></div>
  <form><input type="text" maxlength="280" autocomplete="off" /><button class="send" type="submit"></button></form>`;
var q = (selector) => root.querySelector(selector);
var roomLabel = q("header small");
var codeEl = q("header b");
var linesEl = q("#lines");
var notice = q("#notice");
var noticeText = q("#notice span");
var noticeButton = q("#notice button");
var input = q("input");
var send = q("button.send");
roomLabel.textContent = text("room.title");
send.textContent = text("room.chat.send");
input.placeholder = text("room.chat.placeholder");
noticeButton.textContent = text("popout.closeWindow");
/**
* Closes this window. A script-opened browser window closes itself; a Tauri window needs the window API's own close
* (`platform/desktop-window.ts` does the same for the game window), and `window.close()` may do nothing there.
*/
async function closeThisWindow() {
	if (detectPlatform() === "tauri") try {
		const { getCurrentWindow } = await __vitePreload(async () => {
			const { getCurrentWindow } = await import("./window-BDVan9_o.js");
			return { getCurrentWindow };
		}, __vite__mapDeps([0,1,2,3]));
		await getCurrentWindow().close();
		return;
	} catch {}
	window.close();
}
noticeButton.addEventListener("click", () => void closeThisWindow());
var snapshot = null;
var left = false;
var silent = false;
var heartbeat = new Heartbeat();
var roomId = params.get("room") ?? "";
var token = params.get("token");
var channel = roomId && isPopoutToken(token) ? new BroadcastChannel(popoutChannelName(roomId, token)) : null;
var post = (message) => channel?.postMessage(message);
function statusWords(status) {
	switch (status) {
		case "connecting": return text("popout.connecting");
		case "off": return text("room.chat.off");
		case "ended": return text("popout.ended");
		case "left": return text("popout.left");
		case "lost": return text("popout.lost");
		case "live": return "";
	}
}
/** The lines on screen are out of date: a snapshot arrived, or nothing has been drawn yet. */
var dirty = true;
function render() {
	const status = popoutStatusOf({
		snapshot,
		left,
		silent
	});
	codeEl.textContent = snapshot?.code ?? "";
	const words = statusWords(status);
	notice.style.display = words ? "flex" : "none";
	noticeText.textContent = words;
	noticeButton.style.display = popoutOffersClose(status) ? "" : "none";
	const can = popoutCanSay(status);
	input.disabled = !can;
	send.disabled = !can;
	const lines = snapshot?.lines ?? [];
	if (!dirty) return;
	const first = linesEl.childElementCount === 0;
	dirty = false;
	const nearEnd = linesEl.scrollHeight - linesEl.scrollTop - linesEl.clientHeight < 40;
	linesEl.replaceChildren(...lines.length === 0 && can ? [Object.assign(document.createElement("div"), {
		className: "note",
		textContent: text("room.chat.empty")
	})] : lines.map((line) => {
		const row = document.createElement("div");
		row.className = line.mine ? "line mine" : "line";
		row.textContent = `${line.name}: ${line.text}`;
		return row;
	}));
	if (first || nearEnd) linesEl.scrollTop = linesEl.scrollHeight;
}
function hear(raw) {
	const message = parseRoomToPopout(raw);
	if (!message) return;
	heartbeat.beat(Date.now());
	silent = false;
	if (message.kind === "snapshot") {
		snapshot = message.snapshot;
		dirty = true;
	} else if (message.kind === "recall") {
		closeThisWindow();
		return;
	} else if (message.kind === "left") left = true;
	render();
}
document.querySelector("form")?.addEventListener("submit", (event) => {
	event.preventDefault();
	const value = input.value.trim();
	if (value === "" || input.disabled) return;
	post({
		kind: "say",
		text: value
	});
	input.value = "";
});
if (channel) {
	channel.onmessage = (event) => hear(event.data);
	heartbeat.beat(Date.now());
	post({ kind: "hello" });
	setInterval(() => {
		if (left) return;
		const quiet = !heartbeat.alive(Date.now());
		post(snapshot && !quiet ? { kind: "beat" } : { kind: "hello" });
		if (quiet !== silent) {
			silent = quiet;
			render();
		}
	}, POPOUT_BEAT_MS);
	addEventListener("pagehide", () => post({ kind: "bye" }));
} else if (params.get("demo") === "1") snapshot = {
	code: "8F2CH9",
	live: 0,
	chatOn: true,
	ended: false,
	lines: Array.from({ length: 12 }, (_, i) => ({
		name: [
			"Ava",
			"Ben",
			"Cleo"
		][i % 3] ?? "Ava",
		text: `Message number ${i + 1}: who takes which hero, and are we playing the standard Rhino set?`,
		mine: i % 3 === 0
	}))
};
render();
input.focus();
