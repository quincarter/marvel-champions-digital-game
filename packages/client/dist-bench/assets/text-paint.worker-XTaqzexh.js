// src/workers/text-paint.worker.ts
const worker = self;
let ready = null;
async function loadFonts(fonts) {
	const set = worker.fonts;
	if (!set || typeof FontFace === "undefined") throw new Error("no FontFaceSet in workers");
	await Promise.all(fonts.map(async (source) => {
		const face = new FontFace(source.family, source.src, source.descriptors);
		set.add(face);
		await face.load();
	}));
}
function capable() {
	if (typeof OffscreenCanvas === "undefined") return "no OffscreenCanvas";
	if (!new OffscreenCanvas(1, 1).getContext("2d")) return "no OffscreenCanvas 2D context";
	return null;
}
function syncShadow(context, job, enabled) {
	if (enabled) {
		context.shadowOffsetX = job.shadow.offsetX;
		context.shadowOffsetY = job.shadow.offsetY;
		context.shadowColor = job.shadow.color;
		context.shadowBlur = job.shadow.blur;
	} else {
		context.shadowOffsetX = 0;
		context.shadowOffsetY = 0;
		context.shadowBlur = 0;
	}
}
/** `Text.updateText`'s drawing, line for line. */
function paint(job) {
	const canvas = new OffscreenCanvas(job.width, job.height);
	const context = canvas.getContext("2d");
	context.font = job.font;
	context.save();
	context.scale(job.resolution, job.resolution);
	if (job.background) {
		context.fillStyle = job.background;
		context.fillRect(0, 0, job.width, job.height);
	}
	context.textBaseline = "alphabetic";
	context.fillStyle = job.fill;
	context.strokeStyle = job.stroke;
	context.lineWidth = job.strokeThickness;
	context.lineCap = "round";
	context.lineJoin = "round";
	context.translate(job.paddingLeft, job.paddingTop);
	for (const line of job.lines) {
		if (job.strokeThickness && job.letterSpacing === 0) {
			syncShadow(context, job, job.shadow.stroke);
			context.strokeText(line.text, line.x, line.y);
		}
		if (!job.fill) continue;
		syncShadow(context, job, job.shadow.fill);
		if (job.letterSpacing !== 0) {
			let charX = 0;
			for (const char of line.text.split("")) {
				if (job.strokeThickness) {
					syncShadow(context, job, job.shadow.stroke);
					context.strokeText(char, line.x + charX, line.y);
					syncShadow(context, job, job.shadow.fill);
				}
				context.fillText(char, line.x + charX, line.y);
				charX += context.measureText(char).width + job.letterSpacing;
			}
		} else context.fillText(line.text, line.x, line.y);
	}
	context.restore();
	return canvas.transferToImageBitmap();
}
function post(message, transfer = []) {
	worker.postMessage(message, transfer);
}
worker.onmessage = (event) => {
	const message = event.data;
	if (message.type === "init") {
		const problem = capable();
		if (problem) {
			post({
				type: "ready",
				ok: false,
				reason: problem
			});
			return;
		}
		ready = loadFonts(message.fonts);
		ready.then(() => post({
			type: "ready",
			ok: true
		}), (error) => post({
			type: "ready",
			ok: false,
			reason: String(error)
		}));
		return;
	}
	(ready ?? Promise.reject(/* @__PURE__ */ new Error("not initialised"))).then(() => {
		const results = [];
		const failed = [];
		for (const job of message.jobs) try {
			results.push({
				id: job.id,
				bitmap: paint(job)
			});
		} catch {
			failed.push(job.id);
		}
		if (results.length > 0) post({
			type: "painted",
			results
		}, results.map((result) => result.bitmap));
		if (failed.length > 0) post({
			type: "failed",
			ids: failed,
			reason: "paint threw"
		});
	}, () => post({
		type: "failed",
		ids: message.jobs.map((job) => job.id),
		reason: "no fonts"
	}));
};
