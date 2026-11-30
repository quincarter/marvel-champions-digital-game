// src/view/pause-log-window.ts
function logLineWords(line) {
	const words = line.tags.map((tag) => tag.status.toUpperCase());
	return words.length === 0 ? line.text : `${line.text} ${words.join(" ")}`;
}
export { logLineWords as t };
