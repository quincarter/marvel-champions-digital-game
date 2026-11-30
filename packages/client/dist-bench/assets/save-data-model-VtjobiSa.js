import { a as saveFileSummaryOf, n as describeSaveFileSummary } from "./save-file-DTKmYj8o.js";
import { i as t } from "./translate-7QrPtBxA.js";
// src/view/save-data-model.ts
/**
* Settings ▸ Save data: the pure decisions behind `scenes/save-data.ts` — which step is showing, the status line
* after each outcome, and the wording of the replace confirm. The scene draws these and does the I/O.
*/
/** Settings' Save data row, read when drawn so a language switch shows at once. */
var saveDataRowTitle = () => t("settings.saveData.title");
var saveDataRowDetail = () => t("settings.saveData.detail");
var exportRowTitle = () => t("saveData.exportRowTitle");
var exportRowDetail = () => t("saveData.exportRowDetail");
var importRowTitle = () => t("saveData.importRowTitle");
var importRowDetail = () => t("saveData.importRowDetail");
var NO_STATUS = {
	tone: "none",
	text: ""
};
/** A rejected share named "AbortError" is the player closing the share sheet, not a failure. */
function isCancelledShare(error) {
	return typeof error === "object" && error !== null && error.name === "AbortError";
}
var messageOf = (error) => error instanceof Error && error.message ? error.message : String(error);
/** Status after an export attempt; `undefined` error means it went out. */
function exportStatusOf(error) {
	if (error === void 0) return {
		tone: "ok",
		text: t("saveData.exported")
	};
	if (isCancelledShare(error)) return NO_STATUS;
	return {
		tone: "error",
		text: t("saveData.exportFailed", { detail: messageOf(error) })
	};
}
function importFailedStatusOf(error) {
	return {
		tone: "error",
		text: t("saveData.importFailed", { detail: messageOf(error) })
	};
}
/** A picked file that didn't parse: its own error text, as written by the parser. */
function badFileStatusOf(error) {
	return {
		tone: "error",
		text: error
	};
}
/** `syncOn`: this device is linked for device sync, whose other devices are not touched by a replace. */
function replaceConfirmOf(file, syncOn = false) {
	return {
		title: t("saveData.replace.title"),
		body: t("saveData.replace.fileHas", { what: describeSaveFileSummary(saveFileSummaryOf(file)) }) + " " + t("saveData.replace.overwritten") + (syncOn ? " " + t("saveData.replace.syncOn") : ""),
		confirmLabel: t("saveData.replace.confirm"),
		cancelLabel: t("saveData.cancel")
	};
}
export { exportStatusOf as a, importRowTitle as c, saveDataRowTitle as d, exportRowTitle as i, replaceConfirmOf as l, badFileStatusOf as n, importFailedStatusOf as o, exportRowDetail as r, importRowDetail as s, NO_STATUS as t, saveDataRowDetail as u };
