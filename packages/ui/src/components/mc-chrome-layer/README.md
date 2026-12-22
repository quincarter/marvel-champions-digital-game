# mc-chrome-layer

The dark mode tab and the music, language and report buttons, mounted once above every screen's page in the panel layer. No
panel is cut away for them. A button is null in `input` while the screen that is up hides it.

```ts
layer.input = {
  theme: { slot, press, icon: "moon", name: "Dark mode" },
  language: { slot, name: "Card language", label: "EN", lit: false },
  music: { slot, name: "Music", lit: false },
  report: null,
};
layer.addEventListener("mc-pressed", (e) => open(e.detail.action)); // "theme" | "language" | "music" | "report"
```

Each button is a focus stop, `chrome:<key>`.

A theme tab with no other button up floats at the top of the page: it moves down by `--mc-media-strip-reserve` (the height
the client's download strip takes above its pages, 0 without it).
