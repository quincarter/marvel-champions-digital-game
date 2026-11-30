import { F as p, K as A, M as e, N as i$1 } from "./dom-ring-DIjOu6gq.js";
// ../../node_modules/.pnpm/lit-html@3.3.3/node_modules/lit-html/directives/keyed.js
/**
* @license
* Copyright 2021 Google LLC
* SPDX-License-Identifier: BSD-3-Clause
*/ var i = e(class extends i$1 {
	constructor() {
		super(...arguments), this.key = A;
	}
	render(r, t) {
		return this.key = r, t;
	}
	update(r, [t, e]) {
		return t !== this.key && (p(r), this.key = t), e;
	}
});
export { i as t };
