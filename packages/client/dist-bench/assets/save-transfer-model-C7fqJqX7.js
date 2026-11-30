import { i as t } from "./translate-7QrPtBxA.js";
import { d as formatTransferCode, h as receiveFragmentOf, m as parseTransferCode } from "./transfer-crypto-CDXswlv2.js";
// src/view/save-transfer-model.ts
/**
* Settings ▸ Save data ▸ Send to / Receive from another device: the pure decisions behind the two screens in
* `scenes/save-data.ts` — the wording of every failure, the code's countdown, the link a QR code carries and what a
* typed code is checked against. The requests themselves are `save-data/transfer-client.ts`.
*/
var sendRowTitle = () => t("saveData.sendRowTitle");
var sendRowDetail = () => t("saveData.sendRowDetail");
var receiveRowTitle = () => t("saveData.receiveRowTitle");
var receiveRowDetail = () => t("saveData.receiveRowDetail");
var unavailableText = () => t("saveData.transfer.unavailableText");
/** The sentence for a failed send or receive; always read with the word "Problem:" in front by the scene. */
function transferFailureStatusOf(failure) {
	switch (failure.kind) {
		case "unavailable": return {
			tone: "error",
			text: unavailableText(),
			offerExport: true
		};
		case "unsupported": return {
			tone: "error",
			text: t("saveData.transfer.unsupported"),
			offerExport: true
		};
		case "not-found": return {
			tone: "error",
			text: t("saveData.transfer.notFound"),
			offerExport: false
		};
		case "rate-limited": return {
			tone: "error",
			text: t("saveData.transfer.rateLimited"),
			offerExport: false
		};
		case "blocked": return {
			tone: "error",
			text: t("saveData.transfer.blocked"),
			offerExport: false
		};
		case "too-large": return {
			tone: "error",
			text: t("saveData.transfer.tooLarge"),
			offerExport: true
		};
		case "damaged": return {
			tone: "error",
			text: t("saveData.transfer.damaged", { detail: failure.detail }),
			offerExport: false
		};
	}
}
var INVALID_CODE_STATUS = {
	tone: "error",
	get text() {
		return t("saveData.transfer.invalid");
	},
	offerExport: false
};
/** What a typed code means: the parsed code, or the status to show instead of asking the service. */
function typedCodeOf(input) {
	const code = parseTransferCode(input);
	return code ? { code } : { status: INVALID_CODE_STATUS };
}
/** The code as shown, read aloud and copied. */
var codeTextOf = formatTransferCode;
/** The link a QR code carries; the fragment never reaches a server. */
function receiveLinkOf(code, location) {
	return `${location.origin}${location.pathname}#${receiveFragmentOf(code)}`;
}
/** "Expires in 14:32" while the code is good, then "This code has expired". Rounds up, so 0:00 is never shown live. */
function countdownOf(expiresAt, now) {
	const left = expiresAt - now;
	if (left <= 0) return {
		text: t("saveData.transfer.expired"),
		expired: true
	};
	const seconds = Math.ceil(left / 1e3);
	const mm = Math.floor(seconds / 60);
	const ss = String(seconds % 60).padStart(2, "0");
	return {
		text: t("saveData.transfer.expires", { time: `${mm}:${ss}` }),
		expired: false
	};
}
var COPIED_STATUS = {
	tone: "ok",
	get text() {
		return t("saveData.transfer.copied");
	},
	offerExport: false
};
var COPY_FAILED_STATUS = {
	tone: "error",
	get text() {
		return t("saveData.transfer.copyFailed");
	},
	offerExport: false
};
/** The save couldn't even be read off this device to send. */
function sendFailedStatusOf(error) {
	const detail = error instanceof Error && error.message ? error.message : String(error);
	return {
		tone: "error",
		text: t("saveData.transfer.sendFailed", { detail }),
		offerExport: false
	};
}
export { receiveLinkOf as a, sendFailedStatusOf as c, transferFailureStatusOf as d, typedCodeOf as f, countdownOf as i, sendRowDetail as l, COPY_FAILED_STATUS as n, receiveRowDetail as o, codeTextOf as r, receiveRowTitle as s, COPIED_STATUS as t, sendRowTitle as u };
