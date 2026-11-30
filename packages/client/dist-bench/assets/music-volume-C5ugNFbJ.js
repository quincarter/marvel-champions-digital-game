import { J as b, V as ThemeStyles, X as i } from "./dom-ring-DIjOu6gq.js";
import { t as appSession } from "./session-DZB5jeGQ.js";
import { z as clampMusicVolume } from "./input-shortcuts-BDd0Axu9.js";
import { i as oneOfAt, n as defineFeature } from "./feature-relay-DTyu1jQK.js";
import { m as volumeAtTrack, p as steppedVolume } from "./music-player-B0w8UwS4.js";
import { i as readMixerVolume, n as knownMixerVolume, r as onMixerChange, s as writeMixerVolume, t as followsWindowsMixer } from "./app-volume-s-6nvkwl.js";
import { t as FeatureElement } from "./feature-element-Cv7aVlLH.js";
// src/components/music/shared/music-events.feature.ts
/** The feature event name and the payload each of its types carries (the compiler checks it against MusicEventDetail). */
var MUSIC_FEATURE = defineFeature("mc-music", {
	press: { key: ["string"] },
	slide: {
		share: ["number"],
		commit: ["boolean"]
	},
	step: { direction: oneOfAt()([1, -1]) }
});
// src/components/music/shared/MusicElement.ts
/** The base of the music player's elements: one typed way to speak to the scene (`mc-music`). */
var MusicElement = class extends FeatureElement {
	feature = MUSIC_FEATURE;
	press(key) {
		this.emit({
			type: "press",
			key
		});
	}
};
// src/components/music/mc-player-controls/mc-player-controls.styles.ts
var McPlayerControlsStyles = i`
  :host {
    display: block;
  }
  .row {
    display: flex;
    gap: 8px;
    height: 40px;
  }
  .row + .row {
    margin-top: 8px;
  }
  mc-popup-button {
    flex: 1;
  }
  :host([slider]) .pause mc-popup-button {
    /* Room for the key glyph and the word (SPACE, PAUSE) with air to the button's right edge. */
    flex: 0 0 156px;
  }
  slot {
    display: none;
  }
  :host([slider]) slot {
    display: block;
    flex: 1;
    min-width: 0;
  }
`;
// src/components/music/mc-player-controls/McPlayerControls.ts
/**
* # Player controls
* Shuffle and Next on one row, Pause (Play while paused) under them, and the slotted volume slider beside Pause. A
* control with a `reason` is dimmed and presses nothing (no song earned yet).
*
* @element mc-player-controls
* @attr slider - A slider is slotted beside Pause (reflected from `withSlider`).
* @slot volume - The volume slider, beside Pause.
* @fires mc-music - `{ type: "press", key }` with `shuffle`, `next` or `pause`.
*/
var McPlayerControls = class extends MusicElement {
	static styles = [ThemeStyles, McPlayerControlsStyles];
	static properties = {
		shuffleLabel: {
			type: String,
			attribute: "shuffle-label"
		},
		nextLabel: {
			type: String,
			attribute: "next-label"
		},
		pauseLabel: {
			type: String,
			attribute: "pause-label"
		},
		shuffleOn: {
			type: Boolean,
			attribute: "shuffle-on"
		},
		paused: { type: Boolean },
		reason: { type: String },
		withSlider: {
			type: Boolean,
			reflect: true,
			attribute: "slider"
		},
		glyphs: { attribute: false }
	};
	constructor() {
		super();
		this.shuffleLabel = "";
		this.nextLabel = "";
		this.pauseLabel = "";
		this.shuffleOn = false;
		this.paused = false;
		this.reason = "";
		this.withSlider = false;
		this.glyphs = {};
	}
	#button(key, label, selected, reason) {
		return b`<mc-popup-button
      .button=${{
			key,
			kind: "secondary",
			label,
			selected,
			...reason === "" ? {} : { disabled: reason }
		}}
      .glyph=${this.glyphs[key] ?? null}
      @mc-activate=${(event) => {
			event.stopPropagation();
			this.press(key);
		}}
    ></mc-popup-button>`;
	}
	render() {
		return b`<div class="row">
        ${this.#button("shuffle", this.shuffleLabel, this.shuffleOn, this.reason)}
        ${this.#button("next", this.nextLabel, false, this.reason)}
      </div>
      <div class="row pause">
        ${this.#button("pause", this.pauseLabel, this.paused, "")}<slot name="volume"></slot>
      </div>`;
	}
};
// src/components/music/mc-player-controls/mc-player-controls.ts
if (!customElements.get("mc-player-controls")) customElements.define("mc-player-controls", McPlayerControls);
// src/audio/music-volume.ts
/**
* The one music volume every slider shows and moves (the music player, the Extras Music tab): a store with a single source of
* truth, so two surfaces on screen at once cannot drift. In the Windows app the volume is the game's own entry in the Windows
* volume mixer (read now, then followed through the shell's change events, except while a slider is in the hand or its last
* change is still on its way); elsewhere it is the `musicVolume` setting, heard as the slider moves and saved when it is let go.
*
* A surface `subscribe`s for as long as it shows a slider and gets its own `VolumeSurface` handle (the mixer is followed while
* any handle is open). A drag belongs to the handle that started it: `begin()` / `change(volume)` claim the store and are
* refused (return false) while another handle holds it, and only the owner's `commit()` (saved on release) or `cancel()`
* (what was heard goes back to what was saved) end it. Closing the owner's handle mid-drag cancels the drag even while other
* surfaces stay subscribed, so a screen closing never leaves an unsaved volume playing or the store stuck dragging. A step or
* a tap-to-set (`step`, `slide(share, true)`) is a one-shot commit and is refused only while another handle is mid-drag.
*
* In the Windows app a drag writes the mixer on every move, so the volume from when the drag began is kept and a cancel (or
* the owner closing) writes it back through the same write queue. A mixer change from outside during a drag is ignored, and
* the cancel puts the begin volume back over it. Every asynchronous mixer read is fenced by a version that a write, a mixer
* event, a drag claim and the last surface closing all bump, so a read that resolves after any of them is dropped.
*/
/** How long after the player's own write the mixer's echo of it can still be expected, ms. */
var MIXER_ECHO_MS = 1e3;
/** One surface's handle on the shared volume. */
var VolumeSurface = class {
	#store;
	#open = true;
	/** @internal Made by `MusicVolumeStore.subscribe`. */
	constructor(store) {
		this.#store = store;
	}
	/** The volume shown, 0 to 100. */
	get value() {
		return this.#store.value;
	}
	/** This surface has the slider in the hand. */
	get dragging() {
		return this.#store.ownedBy(this);
	}
	/** The slider was taken. False when another surface holds it (or this handle is closed). */
	begin() {
		return this.#open && this.#store.claim(this);
	}
	/** The slider moved: heard now, not saved. False when another surface holds the drag. */
	change(volume) {
		return this.#open && this.#store.move(this, volume);
	}
	/** The slider was let go (at `volume`, else where it is): saved. False when another surface holds the drag. */
	commit(volume) {
		return this.#open && this.#store.save(this, volume);
	}
	/** This surface's drag is dropped: what was heard goes back to what was saved. A no-op for a non-owner. */
	cancel() {
		this.#store.drop(this);
	}
	/** The slider's minus (-1) or plus (1): saved. */
	step(direction) {
		return this.commit(steppedVolume(this.#store.value, direction));
	}
	/** A press or drag along a track `share` (0 to 1) of the way; `commit` is the release. */
	slide(share, commit) {
		const volume = volumeAtTrack(share, {
			x: 0,
			width: 1
		});
		return commit ? this.commit(volume) : this.change(volume);
	}
	/** Stops listening (idempotent); an owner's drag is cancelled first. */
	close() {
		if (!this.#open) return;
		this.#open = false;
		this.#store.release(this);
	}
};
var MusicVolumeStore = class {
	#surfaces = /* @__PURE__ */ new Map();
	#volume = 100;
	/** The values this store wrote to the mixer that its echo has not yet confirmed, with when each was written. */
	#echoes = [];
	#owner = null;
	/** The volume when the current drag was claimed: what a cancel goes back to in the Windows app. */
	#beginVolume = 100;
	/** Bumped by anything that makes a pending mixer read stale. */
	#version = 0;
	#off = null;
	/** The volume shown, 0 to 100. */
	get value() {
		return this.#volume;
	}
	/** Some surface has the slider in the hand. */
	get dragging() {
		return this.#owner !== null;
	}
	/** Opens a surface: `listener` is called whenever the shown volume changes. The first one reads the volume and follows the mixer. */
	subscribe(listener) {
		const surface = new VolumeSurface(this);
		this.#surfaces.set(surface, listener);
		if (this.#surfaces.size === 1) this.#start();
		return surface;
	}
	/** @internal */
	ownedBy(surface) {
		return this.#owner === surface;
	}
	/** @internal */
	claim(surface) {
		if (!this.#surfaces.has(surface)) return false;
		if (this.#owner !== null && this.#owner !== surface) return false;
		if (this.#owner === null) {
			this.#owner = surface;
			this.#beginVolume = this.#volume;
			this.#version++;
		}
		return true;
	}
	/** @internal */
	move(surface, volume) {
		if (!this.claim(surface)) return false;
		this.#apply(volume, false);
		return true;
	}
	/** @internal */
	save(surface, volume = this.#volume) {
		if (!this.#surfaces.has(surface)) return false;
		if (this.#owner !== null && this.#owner !== surface) return false;
		this.#owner = null;
		this.#apply(volume, true);
		return true;
	}
	/** @internal */
	drop(surface) {
		if (this.#owner !== surface) return;
		this.#owner = null;
		const session = appSession();
		if (followsWindowsMixer()) {
			this.#volume = this.#beginVolume;
			this.#wrote(this.#volume);
			writeMixerVolume(this.#volume);
		} else {
			this.#volume = clampMusicVolume(session.settings.musicVolume);
			session.music?.syncSettings(session.settings);
		}
		this.#notify();
	}
	/** @internal */
	release(surface) {
		this.drop(surface);
		this.#surfaces.delete(surface);
		if (this.#surfaces.size === 0) {
			this.#off?.();
			this.#off = null;
			this.#version++;
		}
	}
	#start() {
		const mixer = followsWindowsMixer();
		this.#volume = clampMusicVolume(mixer ? knownMixerVolume() ?? 100 : appSession().settings.musicVolume);
		if (!mixer) return;
		const show = (read) => {
			if (this.#surfaces.size === 0 || read === null || this.#owner !== null) return;
			if (this.#isEcho(read) || read === this.#volume) return;
			this.#volume = read;
			this.#notify();
		};
		const token = ++this.#version;
		readMixerVolume().then((read) => {
			if (token === this.#version) show(read);
		});
		this.#off = onMixerChange(({ volume }) => {
			this.#version++;
			show(volume);
		});
	}
	/** Notes a write to the mixer: its echo is expected, and any read still on its way is now stale. */
	#wrote(volume) {
		this.#version++;
		this.#echoes = this.#echoes.filter((echo) => echo.volume !== volume);
		this.#echoes.push({
			volume,
			at: Date.now()
		});
	}
	/**
	* Whether a mixer notification is the echo of one of this store's own recent writes: only the exact value written, within
	* the window, and a match clears that expectation and every older one. Any other value is a genuine change from outside
	* and is shown, even a moment after a write (the watcher sends only on a change, so dropping it would leave the slider
	* wrong until the next one).
	*/
	#isEcho(volume) {
		const now = Date.now();
		this.#echoes = this.#echoes.filter((echo) => now - echo.at < MIXER_ECHO_MS);
		const at = this.#echoes.findIndex((echo) => echo.volume === volume);
		if (at < 0) return false;
		this.#echoes.splice(0, at + 1);
		return true;
	}
	/** Heard now; saved only when `save`. The mixer is the Windows app's own slider. */
	#apply(volume, save) {
		const session = appSession();
		this.#volume = clampMusicVolume(volume);
		if (followsWindowsMixer()) {
			this.#wrote(this.#volume);
			writeMixerVolume(this.#volume);
		} else {
			const next = {
				...session.settings,
				musicVolume: this.#volume
			};
			session.music?.syncSettings(next);
			if (save) session.settings = next;
		}
		this.#notify();
	}
	#notify() {
		for (const listener of [...this.#surfaces.values()]) listener();
	}
};
/** The one store the app's sliders share. */
var musicVolume = new MusicVolumeStore();
export { MusicElement as n, musicVolume as t };
