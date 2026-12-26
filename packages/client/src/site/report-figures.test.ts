import { describe, expect, it } from "vitest";
import { reportFigures } from "./report-figures.js";

describe("reportFigures", () => {
  it("reads each figure's picture, a video's by its poster, in page order", () => {
    const html = `
      <figure class="a">
        <video width="1280" poster="img/scene.webp" autoplay aria-label="Headpool &amp; a card"
          ><source src="img/scene.mp4" type="video/mp4"
        /></video>
        <figcaption>Watch it</figcaption>
      </figure>
      <figure>
        <img src="img/table.webp" width="1280" alt="Settings > Table" />
        <figcaption>The <b>table</b></figcaption>
      </figure>`;
    expect(reportFigures(html)).toEqual([
      { src: "img/scene.webp", alt: "Headpool & a card", caption: "Watch it" },
      { src: "img/table.webp", alt: "Settings > Table", caption: "The table" },
    ]);
  });

  it("skips a video without a poster and a picture from another host", () => {
    const html = `
      <figure><video controls><source src="img/scene.mp4" /></video></figure>
      <figure><img src="https://example.com/a.webp" alt="" /></figure>`;
    expect(reportFigures(html)).toEqual([]);
  });
});
