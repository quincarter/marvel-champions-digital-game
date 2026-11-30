// src/engine/app-version.ts
var SEMVER = /^v?(\d+)(?:\.(\d+))?(?:\.(\d+))?(?:-([0-9A-Za-z.-]+))?(?:\+[0-9A-Za-z.-]+)?$/;
function parse(version) {
	const match = SEMVER.exec(version.trim());
	if (!match) return null;
	const pre = (match[4] ?? "").split(".").filter((part) => part !== "");
	return {
		core: [
			Number(match[1]),
			Number(match[2] ?? 0),
			Number(match[3] ?? 0)
		],
		pre: pre.map((part) => /^\d+$/.test(part) ? Number(part) : part)
	};
}
/** -1, 0 or 1 as `a` is older than, the same as or newer than `b`; null when either does not parse. */
function compareVersions(a, b) {
	const left = parse(a);
	const right = parse(b);
	if (!left || !right) return null;
	for (let i = 0; i < 3; i++) if (left.core[i] !== right.core[i]) return left.core[i] < right.core[i] ? -1 : 1;
	if (left.pre.length === 0 || right.pre.length === 0) return left.pre.length === right.pre.length ? 0 : left.pre.length === 0 ? 1 : -1;
	for (let i = 0; i < Math.max(left.pre.length, right.pre.length); i++) {
		const x = left.pre[i];
		const y = right.pre[i];
		if (x === void 0) return -1;
		if (y === void 0) return 1;
		if (x === y) continue;
		if (typeof x === "number" && typeof y === "number") return x < y ? -1 : 1;
		if (typeof x === "number") return -1;
		if (typeof y === "number") return 1;
		return x < y ? -1 : 1;
	}
	return 0;
}
/** Whether `version` is strictly newer than `than`; false when either is missing or does not parse. */
function isNewerVersion(version, than) {
	return typeof version === "string" && compareVersions(version, than) === 1;
}
export { isNewerVersion as n, compareVersions as t };
