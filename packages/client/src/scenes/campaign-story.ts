/**
 * A campaign's story pages (#1682): a full-page picture at a story moment, read in the guided comic reader between two
 * screens, then on to `returnTo`. What is due is decided before this scene starts (`campaign/story-route.ts`); it only
 * reads the pages it is given and remembers them as read on the way out.
 */
import Phaser from "phaser";
import { CAMPAIGN_ART, campaignStoryArtFor } from "../art/campaign-art.js";
import { artLanguageNow } from "../art/art-source.js";
import { ensurePictureLoaded } from "../art/pictures.js";
import { issueTitleIn } from "../campaign/campaign-text.js";
import { storyPagesOf } from "../campaign/story-pages/index.js";
import type { StoryPicture } from "../campaign/story-pages/types.js";
import { issueStoryFor } from "../campaign/story.js";
import { campaignCardsById } from "../content/campaign-pool.js";
import { t } from "../i18n/translate.js";
import { rememberStoryPagesSeen } from "../platform/story-pages-seen.js";
import { appSession } from "../session.js";
import { border, ink, surface, typeRole } from "../tokens.js";
import { captionBox, speechBubble } from "../ui/campaign-chrome.js";
import { textStyle } from "../ui/theme.js";
import { goToScreen } from "../ui/transitions.js";
import { fitText, label } from "../ui/widgets.js";
import { cardDisplayName } from "../view/hero-names.js";
import type { Rect } from "../view/layout.js";
import {
  BLEED_MAX_SCALE,
  storyAnchor,
  storyBleed,
  storyChrome,
  storyFrame,
  storyPanelOf,
  storyPicturesOf,
  storyWords,
  type StoryCast,
  type StoryChrome,
  type StoryWords,
} from "../view/story-page-model.js";
import type { CampaignStoryData } from "./campaign/routes.js";
import { GuidedComicScene } from "./guided-comic.js";
import { SCENES } from "./keys.js";

/** The one tween of a new picture: it fades in, then a full-bleed one drifts closer for a while and stops. */
const DRIFT_MS = 8000;
const FADE_MS = 400;
const DRIFT_ZOOM = 0.04;
/** How dark the picture behind a frame is. */
const BACKDROP_SHADE = 0.78;

interface StoryBeat {
  readonly picture: StoryPicture;
  readonly scenarioId: string;
}

export class CampaignStoryScene extends GuidedComicScene {
  #data!: CampaignStoryData;
  #beats: readonly StoryBeat[] = [];
  /** The beat the tween belongs to, and how far along it is (1 once still). */
  #shown = -1;
  #progress = 1;
  #tween: Phaser.Tweens.Tween | null = null;
  /** Puts the drawn picture where the tween has it. */
  #settle: (() => void) | null = null;

  constructor() {
    super(SCENES.campaignStory);
  }

  init(data: CampaignStoryData): void {
    this.#data = data;
    const has = (name: string): boolean => campaignStoryArtFor(CAMPAIGN_ART, data.campaignId, name) !== null;
    const pages = storyPagesOf(data.campaignId);
    this.#beats = data.pageIds.flatMap((id) => {
      const page = pages.find((candidate) => candidate.id === id);
      if (!page) return [];
      const only = data.only ? page.pictures.filter((picture) => picture.name === data.only && has(picture.name)) : [];
      const pictures = only.length > 0 ? only : storyPicturesOf(page, data.seed, has);
      return pictures.map((picture) => ({ picture, scenarioId: page.moment.scenarioId }));
    });
    this.#shown = -1;
    this.#progress = 1;
    this.#tween = null;
    this.#settle = null;
    this.resetReading();
  }

  protected override opened(): void {
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.#tween?.stop();
      this.#tween = null;
      this.#settle = null;
    });
  }

  protected beatCount(): number {
    return this.#beats.length;
  }

  protected readable(): boolean {
    return this.#beats.length > 0;
  }

  /** Words are read at draw time, so there is nothing to keep. */
  protected relettered(): void {}

  protected heading(): { readonly kicker: string; readonly title: string } {
    const { scenarioId } = this.#beats[this.current]!;
    const english = issueStoryFor(this.#data.campaignId, scenarioId)?.title ?? "";
    return { kicker: t("story.page.kicker"), title: issueTitleIn(this.#data.campaignId, scenarioId, english) };
  }

  protected ctaLabel(isLast: boolean): string {
    return t(isLast ? "story.page.continue" : "scenario.introNext");
  }

  protected leave(): void {
    this.scale.off("resize", this.redraw, this);
    this.#tween?.stop();
    // Read, or skipped, once: never again in this run. With no picture to show it stays unread.
    if (!this.#data.preview && this.#beats.length > 0) rememberStoryPagesSeen(this.#data.seed, this.#data.pageIds);
    goToScreen(this, this.#data.returnTo.key, this.#data.returnTo.data);
  }

  #cast(): StoryCast {
    const name = (id: string | undefined): string | undefined => {
      const card = id === undefined ? undefined : campaignCardsById().get(id);
      return card ? cardDisplayName(card) : undefined;
    };
    const [you, friend] = this.#data.heroIds;
    const second = name(friend);
    const holder = name(this.#data.holderId);
    return { you: name(you) ?? "", ...(second ? { friend: second } : {}), ...(holder ? { holder } : {}) };
  }

  /** Unused: a story page lays out the whole screen itself (`drawScreen`). */
  protected drawBeat(): void {}

  /** The picture over the whole screen, the header and buttons on it, and the lettering at its anchors. */
  protected override drawScreen(): void {
    const { width, height } = this.scale.gameSize;
    const screen = { width, height };
    const chrome = storyChrome(screen);
    const pad = width < 600 ? 12 : 16;
    this.add.rectangle(0, 0, width, height, surface.ink.hex).setOrigin(0, 0);
    this.#drawPicture(chrome);
    this.#shade(0, chrome.header + 20, width, "top");
    this.#shade(height - chrome.bar - 28, chrome.bar + 28, width, "bottom");

    const skipWidth = width < 600 ? 78 : 96;
    const skipY = (chrome.header - 30) / 2;
    this.addSkip({ x: width - pad - skipWidth, y: skipY, width: skipWidth, height: 30 });
    const heading = this.heading();
    label(this, pad, chrome.short ? 6 : 12, heading.kicker, typeRole.label, surface.paper.hex, ink.label);
    const size = chrome.short || width < 600 ? 22 : 30;
    const title = this.add
      .text(
        pad,
        chrome.short ? 18 : 24,
        heading.title.toUpperCase(),
        textStyle({ ...typeRole.barTitle, size }, surface.paper.hex),
      )
      .setOrigin(0, 0);
    fitText(title, width - pad * 3 - skipWidth, size);

    // A tall screen gives the button its width; a wide or short one puts it at the right.
    const buttonHeight = chrome.short ? 42 : width < 600 ? 52 : 62;
    const buttonY = height - chrome.bar + (chrome.bar - buttonHeight) / 2;
    const backWidth = this.current > 0 ? (width < 600 || chrome.short ? 72 : 110) : 0;
    const room = width - pad * 2 - (backWidth ? backWidth + 10 : 0);
    const ctaWidth = chrome.tall && width < 600 ? room : Math.min(chrome.short ? 240 : 425, room);
    this.addCta({ x: width - pad - ctaWidth, y: buttonY, width: ctaWidth, height: buttonHeight });
    this.addBack({ x: pad, y: buttonY, width: backWidth, height: buttonHeight });
    this.drawDots(width / 2, height - chrome.bar - 6);
    this.addPageTap(height - chrome.bar);
  }

  /** A dark gradient in strips, which the canvas renderer draws as the WebGL one does. */
  #shade(y: number, height: number, width: number, edge: "top" | "bottom"): void {
    const strips = 16;
    const g = this.add.graphics();
    for (let i = 0; i < strips; i += 1) {
      const depth = edge === "top" ? 1 - (i + 0.5) / strips : (i + 0.5) / strips;
      g.fillStyle(surface.ink.hex, 0.85 * depth);
      g.fillRect(0, y + (height * i) / strips, width, height / strips);
    }
  }

  #drawPicture(chrome: StoryChrome): void {
    this.#settle = null;
    const { picture } = this.#beats[this.current]!;
    const art = campaignStoryArtFor(CAMPAIGN_ART, this.#data.campaignId, picture.name);
    const key = art ? ensurePictureLoaded(this, art, () => this.redraw()) : null;
    if (__MC_TEST_HOOKS__) {
      (window as unknown as { __mcCampaignStoryDebug?: unknown }).__mcCampaignStoryDebug = {
        beat: () => this.current,
        beats: () => this.#beats.length,
        picture: () => picture.name,
        drawn: () => key !== null,
      };
    }
    if (!key) return;

    const { width, height } = this.scale.gameSize;
    const screen = { width, height };
    const source = this.textures.get(key).getSourceImage() as { width: number; height: number };
    const crop = chrome.tall ? picture.focus.tall : picture.focus.wide;
    const framed = picture.framed === true || storyBleed(screen, source, crop).scale > BLEED_MAX_SCALE;
    const image = this.add.image(0, 0, key).setOrigin(0, 0);
    const faded: (Phaser.GameObjects.Image | Phaser.GameObjects.Rectangle)[] = [image];
    const place = (zoom: number): void => {
      const at = storyBleed(screen, source, crop, zoom);
      image.setScale(at.scale).setPosition(at.x, at.y);
    };
    place(1);

    if (framed) {
      this.add.rectangle(0, 0, width, height, surface.ink.hex, BACKDROP_SHADE).setOrigin(0, 0);
      const panel = storyPanelOf(crop, source);
      // A comic panel: a paper gutter around the picture.
      const matte = 6;
      const frame = storyFrame(
        {
          x: matte + 4,
          y: chrome.header + matte,
          width: width - (matte + 4) * 2,
          height: Math.max(1, height - chrome.header - chrome.bar - matte * 2 - 14),
        },
        panel,
      );
      const paper = this.add
        .rectangle(frame.x - matte, frame.y - matte, frame.width + matte * 2, frame.height + matte * 2)
        .setOrigin(0, 0)
        .setFillStyle(surface.paper.hex)
        .setStrokeStyle(border.object, surface.inkOnHue.hex);
      const scale = frame.width / panel.w;
      const inner = this.add
        .image(frame.x - panel.x * scale, frame.y - panel.y * scale, key)
        .setOrigin(0, 0)
        .setScale(scale)
        .setCrop(panel.x, panel.y, panel.w, panel.h);
      faded.push(paper, inner);
    }

    this.#settle = () => {
      const alpha = Math.min(1, (this.#progress * DRIFT_MS) / FADE_MS);
      for (const object of faded) object.setAlpha(alpha);
      // Eased out, so the drift comes to rest rather than stopping dead.
      if (!framed) place(1 + DRIFT_ZOOM * (appSession().settings.reducedMotion ? 0 : 1 - (1 - this.#progress) ** 2));
    };
    this.#animate();
    this.#settle();
    this.#letter(chrome, picture);
  }

  /** Starts the tween when a picture comes up; a resize or a language switch carries on where it was. */
  #animate(): void {
    if (this.#shown === this.current) return;
    this.#shown = this.current;
    this.#tween?.stop();
    this.#tween = null;
    this.#progress = 1;
    if (appSession().settings.reducedMotion) return;
    this.#progress = 0;
    const state = { t: 0 };
    this.#tween = this.tweens.add({
      targets: state,
      t: 1,
      duration: DRIFT_MS,
      onUpdate: () => {
        this.#progress = state.t;
        this.#settle?.();
      },
    });
  }

  #letter(chrome: StoryChrome, picture: StoryPicture): void {
    const words: StoryWords = storyWords(picture, this.#cast(), artLanguageNow());
    const { width, height } = this.scale.gameSize;
    const pad = width < 600 ? 12 : 16;
    const safe: Rect = {
      x: pad,
      y: chrome.header + 8,
      width: width - pad * 2,
      height: height - chrome.header - chrome.bar - 24,
    };
    const widest = chrome.tall ? Math.min(safe.width, 380) : Math.min(360, safe.width * 0.34);
    const shape = chrome.tall ? "tall" : "wide";
    const size = chrome.short || width < 600 ? 13 : 15;

    const captionAt = picture.at?.[shape] ?? "bottom-left";
    // Measured off-screen first: a right or bottom anchor needs the box's own size.
    const measure = (made: { objects: readonly Phaser.GameObjects.GameObject[]; rect: Rect }): Rect => {
      for (const object of made.objects) object.destroy();
      return made.rect;
    };
    const caption = measure(captionBox(this, -10000, -10000, widest, words.caption, { size }));
    const captionPlace = storyAnchor(captionAt, safe, caption);
    captionBox(this, captionPlace.x, captionPlace.y, widest, words.caption, { size });

    const speech = words.speech;
    if (!speech) return;
    const options = { speaker: speech.name, tail: "none" as const, size: size + 1 };
    const bubble = measure(speechBubble(this, -10000, -10000, widest, speech.text, options));
    const speechAt = picture.speech?.at?.[shape] ?? "bottom-right";
    let { x, y } = storyAnchor(speechAt, safe, { width: bubble.width + 5, height: bubble.height + 5 });
    // Where the two would meet (one anchor, or a narrow screen), the bubble stacks clear of the caption.
    const meets =
      x < captionPlace.x + caption.width &&
      x + bubble.width > captionPlace.x &&
      y < captionPlace.y + caption.height &&
      y + bubble.height > captionPlace.y;
    if (meets) {
      y = speechAt.startsWith("top") ? captionPlace.y + caption.height + 10 : captionPlace.y - bubble.height - 12;
    }
    speechBubble(this, x, y, widest, speech.text, options);
  }
}
