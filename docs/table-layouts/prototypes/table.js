const mountVP = (() => {
  const MAP = null;
  const SK = {};
  const OWN = { src: "" };
  const U = (n) => {
    n = SK[n] || n;
    if (n == "m-own") return OWN.src;
    return MAP ? MAP[n] : "img/" + n + ".webp";
  };
  const INK = "#14110e",
    PAPER = "#f4efe3",
    RED = "#c8102e",
    AMB = "#f2b01e",
    HEAL = "#2f9e63",
    FOE = "#d92a3f";
  const B = "font-family:BangersSeven,Bangers,Impact,sans-serif;font-weight:400;letter-spacing:.03em",
    P = "font-family:'Public Sans',Arial,sans-serif";
  const box = (x, y, w, h, css, inner = "", tag = "div", attr = "") =>
    `<${tag} ${attr} style="position:absolute;left:${r(x)}px;top:${r(y)}px;width:${r(w)}px;height:${r(h)}px;box-sizing:border-box;${css}">${inner}</${tag}>`;
  const r = (n) => Math.round(n * 10) / 10;
  const N = {
    "01104": "Hard to Keep Down",
    "01188": "Caught Off Guard",
    "01061": "Great Responsibility",
    "01001a": "Spider-Man",
    "01002": "Black Cat",
    "01059": "Jessica Jones",
    "01008": "Web-Shooter",
    "01006": "Aunt May",
    "01091": "Avengers Mansion",
    "01065": "Heroic Intuition",
    "01063": "Interrogation Room",
    "01003": "Backflip",
    "01005": "Swinging Web Kick",
    "01060": "For Justice!",
    "01088": "Energy",
    "01004": "Enhanced Spider-Sense",
    "01094": "Rhino",
    "01098": "Armored Suit",
    "01099": "Charge",
    "01101": "Hydra Mercenary",
    "01102": "Sandman",
    "01097": "The Break-In!",
    "01107": "Breakin' & Takin'",
    "01109": "Bomb Scare",
    "01010a": "Captain Marvel",
    "01019a": "She-Hulk",
    "01029a": "Iron Man",
    "01066": "Hawkeye",
    "01001b": "Peter Parker",
    "01007": "Spider-Tracer",
    "01009": "Webbed Up",
    "01058": "Daredevil",
    "01064": "Surveillance Team",
    "01084": "Nick Fury",
    "01092": "Helicarrier",
    "01093": "Tenacity",
    "01103": "Shocker",
    "01108": "Crowd Control",
    "01110": "Hydra Bomber",
    "01165": "Eviction Notice",
    "01166": "Highway Robbery",
    "01167": "Vulture",
    "01011": "Spider-Woman",
    "01015": "Alpha Flight Station",
    "01016": "Captain Marvel's Helmet",
    "01017": "Cosmic Flight",
    "01018": "Energy Channel",
    "01067": "Maria Hill",
    "01061": "Great Responsibility",
  };
  Object.assign(N, {
    "12001a": "Ant-Man",
    "12001b": "Scott Lang",
    "12001c": "Ant-Man",
    12002: "Wasp",
    12003: "Giant Stomp",
    12004: "Hive Mind",
    12005: "Resize",
    12006: "Pym Particles",
    12007: "Army of Ants",
    12010: "Wrist Gauntlets",
    "21001a": "Spectrum",
    "21001b": "Monica Rambeau",
    21002: "Gamma",
    21003: "Photon",
    21004: "Pulsar",
    21005: "Blue Marvel",
    21006: "Energy Duplication",
    21007: "Gamma Blast",
    21008: "Photon Speed",
    21009: "Pulsar Shield",
    "26001a": "Vision",
    "26001b": "Vision",
    26002: "Intangible",
    "26002b": "Dense",
    26003: "Vivian",
    26005: "Solar Gem",
    26006: "Vision's Cape",
    26008: "Solar Beam",
    26009: "Superdense Strike",
  });
  const LAND = new Set(["01097", "01107", "01109", "01108", "01166"]);
  const REG = {
    "01097": [0.5, 0.1, 1, 0.62],
    "01107": [0, 0.12, 0.46, 0.9],
    "01109": [0, 0.12, 0.46, 0.9],
    "01108": [0, 0.12, 0.46, 0.9],
    "01166": [0, 0.12, 0.46, 0.9],
    "01001b": [0.2, 0.13, 0.8, 0.55],
    "01010a": [0.16, 0.1, 1, 0.5],
    "01001a": [0.16, 0.1, 1, 0.5],
    "01094": [0.2, 0.12, 1, 0.52],
  };
  const FOC = {
    "01097": [0.72, 0.36],
    "01107": [0.23, 0.46],
    "01094": [0.62, 0.24],
    "01108": [0.2, 0.4],
    "01109": [0.25, 0.4],
    "01166": [0.2, 0.4],
  };
  Object.assign(FOC, {
    "01094": [0.45, 0.17],
    "01001a": [0.57, 0.19],
    "01001b": [0.47, 0.17],
    "01002": [0.38, 0.19],
    "01059": [0.58, 0.17],
    "01058": [0.42, 0.18],
    "01084": [0.52, 0.2],
    "01101": [0.53, 0.16],
    "01102": [0.68, 0.16],
    "01103": [0.6, 0.15],
    "01110": [0.52, 0.16],
    "01167": [0.6, 0.27],
    "01010a": [0.42, 0.16],
    "01011": [0.54, 0.15],
    "01066": [0.5, 0.17],
    "01065": [0.6, 0.15],
    "01006": [0.46, 0.17],
    "01098": [0.5, 0.15],
    "01099": [0.55, 0.2],
    "01019a": [0.5, 0.15],
    "01029a": [0.6, 0.17],
  });
  Object.assign(FOC, {
    12002: [0.32, 0.24],
    12007: [0.42, 0.24],
    12010: [0.25, 0.27],
    21002: [0.57, 0.3],
    21003: [0.65, 0.19],
    21004: [0.49, 0.28],
    21005: [0.47, 0.17],
    21006: [0.46, 0.18],
    26002: [0.49, 0.18],
    "26002b": [0.62, 0.23],
    26003: [0.6, 0.15],
    26005: [0.52, 0.16],
    26006: [0.6, 0.2],
  });
  // where the face is in each full picture: x, y, picture size
  const FACE = {
    "h-spider": [0.78, 0.37, 844, 1500],
    "v-rhino": [0.7, 0.41, 631, 960],
    "h-peter": [0.4, 0.16, 670, 764],
    "h-marvel": [0.55, 0.32, 399, 501],
    "h-ironman": [0.46, 0.19, 399, 501],
    "h-shehulk": [0.47, 0.2, 999, 1000],
    "f-tiny": [0.34, 0.15, 484, 396],
    "f-giant": [0.36, 0.13, 495, 396],
    "f-scott": [0.5, 0.19, 484, 396],
    "f-monica": [0.67, 0.35, 479, 396],
    "f-gamma": [0.49, 0.35, 506, 396],
    "f-photon": [0.59, 0.1, 508, 396],
    "f-pulsar": [0.39, 0.33, 506, 396],
    "f-spectrum": [0.32, 0.13, 479, 396],
    "f-vis": [0.41, 0.1, 483, 396],
    "f-ghost": [0.31, 0.18, 447, 435],
    "f-dense": [0.55, 0.19, 509, 396],
  };
  const faceImg = (im, w, h, tx = 0.5, ty = 0.36, zoom = 1, css = "") => {
    const [fx, fy, W, H] = FACE[im],
      k = Math.max(w / W, h / H) * zoom,
      iw = W * k,
      ih = H * k;
    return `<img src="${U(im)}" alt="" style="position:absolute;max-width:none;width:${r(iw)}px;height:${r(ih)}px;left:${r(Math.min(0, Math.max(w - iw, w * tx - fx * iw)))}px;top:${r(Math.min(0, Math.max(h - ih, h * ty - fy * ih)))}px;${css}">`;
  };
  let T4 = 0;
  const VIL = () => (T4 ? { v: 41, max: 56 } : { v: 9, max: 14 }),
    THR = () => (T4 ? { v: 16, max: 28 } : { v: 4, max: 7 }),
    SID = () => ({ v: T4 ? 6 : 3, max: -1 });
  const reg = (c) =>
    REG[c] ||
    ([
      "01002",
      "01059",
      "01066",
      "01101",
      "01102",
      "01058",
      "01084",
      "01103",
      "01110",
      "01167",
      "01011",
      "01067",
    ].includes(c)
      ? [0.2, 0.11, 1, 0.54]
      : [0.14, 0.12, 1, 0.5]);
  // art crop: the picture area of the real card, covering a box
  function art(c, x, y, w, h, css = "") {
    const [a, b, d, e] = reg(c),
      ar = LAND.has(c) ? 0.699 : 1 / 0.697;
    const rw = d - a,
      rh = (e - b) * ar;
    const iw = Math.max(w / rw, h / rh),
      ih = iw * ar;
    const f0 = FOC[c],
      ox = f0 ? -Math.max(a * iw, Math.min(d * iw - w, f0[0] * iw - w / 2)) : -(a * iw + (rw * iw - w) / 2),
      oy = f0
        ? LAND.has(c)
          ? Math.min(0, Math.max(h - ih, h * 0.36 - f0[1] * ih))
          : Math.min(-b * ih, Math.max(h - e * ih, h * 0.4 - f0[1] * ih))
        : -(b * ih + (rh * iw - h) * 0.3);
    return box(
      x,
      y,
      w,
      h,
      "overflow:hidden;" + css,
      `<img src="${U(c)}" alt="" style="position:absolute;width:${r(iw)}px;height:${r(ih)}px;left:${r(ox)}px;top:${r(oy)}px;max-width:none">`,
    );
  }
  const img = (n, x, y, w, h, css = "", alt = "") =>
    box(
      x,
      y,
      w,
      h,
      "overflow:hidden;" + css,
      `<img src="${U(n)}" alt="${alt}" style="width:100%;height:100%;object-fit:cover;display:block${css.includes("POS") ? "" : ""}">`,
    );
  const txt = (x, y, w, h, css, t) =>
    box(
      x,
      y,
      w,
      h,
      `display:flex;align-items:center;white-space:nowrap;overflow:hidden;${css}`,
      `<span style="min-width:0;overflow:hidden;text-overflow:ellipsis">${t}</span>`,
    );
  // slanted number bar: health or threat
  function bar(x, y, w, h, v, m, col, label = "", hit = 0, grow = 0) {
    const f = m < 0 ? 100 : Math.max(0.06, v / m) * 100;
    return box(
      x,
      y,
      w,
      h,
      `background:${INK};border:2px solid ${INK};transform:skewX(-8deg);overflow:hidden;box-shadow:0 2px 5px #0008`,
      `<div style="position:absolute;left:0;top:0;bottom:0;width:${r(f)}%;background:${col}"></div>${grow && m > 0 ? `<div style="position:absolute;top:0;bottom:0;left:${r((v / m) * 100)}%;width:${r((grow / m) * 100)}%;background:repeating-linear-gradient(115deg,${INK} 0 4px,${col} 4px 8px)"></div>` : ""}${hit ? `<div style="position:absolute;top:0;bottom:0;left:${r(((v - hit) / m) * 100)}%;width:${r((hit / m) * 100)}%;background:repeating-linear-gradient(115deg,#fff 0 4px,${col} 4px 9px)"></div>` : ""}<div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;gap:4px;transform:skewX(8deg);color:${col === AMB ? "#fff" : "#fff"};${B};font-size:${r(h * 0.82)}px;line-height:1;text-shadow:-1px -1px 0 ${INK},1px -1px 0 ${INK},-1px 1px 0 ${INK},1px 1px 0 ${INK},0 2px 0 ${INK}"><span>${v}${m < 0 ? "" : `<span style="font-size:.72em"> / ${m}</span>`}</span>${label ? `<span style="${P};font-weight:800;font-size:${Math.max(10, r(h * 0.46))}px;letter-spacing:.04em">${label}</span>` : ""}</div>`,
    );
  }
  const pill = (x, y, t, bg = "#d9741f", fg = INK, s = 11) =>
    `<div style="position:absolute;left:${r(x)}px;top:${r(y)}px;background:${bg};color:${fg};border:2px solid ${INK};padding:1px 6px;${P};font-weight:800;font-size:${s}px;line-height:1.3;white-space:nowrap;transform:skewX(-8deg)">${t}</div>`;
  const ring = `outline:3px solid ${AMB};outline-offset:2px;`;
  function card(c, x, y, w, o = {}) {
    const h = LAND.has(c) ? w * 0.699 : w / 0.697;
    const bh = Math.max(17, Math.min(26, w * 0.15));
    let s = `<div data-z="1" data-card="${c}" style="position:absolute;left:${r(x)}px;top:${r(y)}px;width:${r(w)}px;height:${r(h)}px;transform:rotate(${o.rot || (o.exh ? 7 : 0)}deg);${o.z ? `z-index:${o.z};` : ""}">`;
    s += `<img src="${U(c)}" alt="${N[c] || "Card"}" style="display:block;width:100%;height:100%;border-radius:${r((LAND.has(c) ? h : w) * 0.045)}px;box-shadow:0 1px 0 #0009,0 8px 18px #0009;${o.ring ? ring : ""}${o.dim ? `filter:brightness(${o.dim == 2 ? 0.62 : 0.42});` : o.exh ? "filter:brightness(.62) saturate(.6);" : ""}">`;
    if (o.max) s += bar(w * 0.05, h - bh * 0.62, w * 0.9, bh, o.v, o.max, o.col || HEAL, o.label, o.hit, o.grow);
    if (o.tag)
      s += pill(
        w * 0.5 - (o.tag.length * 4 + 8),
        h - bh * 0.62 - 25,
        o.tag,
        o.tagbg,
        o.tagfg || INK,
        w < 110 ? 10 : 12,
      );
    if (o.count)
      s += box(
        w - 26,
        -8,
        34,
        30,
        `background:${AMB};border:2px solid ${INK};border-radius:15px;display:flex;align-items:center;justify-content:center;${B};font-size:18px;color:${INK}`,
        o.count,
      );
    return s + "</div>";
  }
  // the player's own hero on a phone: a paper frame, their full picture and a lettered name plate, so it never reads as an ally
  function heroTile(c, im, nm, x, y, w, h, o = {}) {
    const X = x - 3,
      Y = y - 4,
      W = w + 4,
      HH = h + 5,
      iw = W - 6,
      ih = HH - 6,
      bh = Math.min(26, Math.max(21, h * 0.2)),
      nf = Math.min(ih > 120 ? 21 : 18, (iw - 10) / (nm.length * 0.44)),
      nh = nf + 5,
      exh = o.exh;
    return box(
      X,
      Y,
      W,
      HH,
      `background:#f4efe3;border-radius:3px;box-shadow:0 0 0 2px ${INK},0 5px 14px #000b;${o.ring ? `outline:3px solid ${AMB};outline-offset:3px;` : ""}${o.dim ? "filter:brightness(.42);" : ""}`,
      box(
        3,
        3,
        iw,
        ih,
        `overflow:hidden;background:${INK};${exh ? "filter:brightness(.6) saturate(.5);" : ""}`,
        faceImg(im, iw, ih, 0.5, ih < 110 ? 0.47 : 0.38, ih < 110 ? 1.02 : 1.05),
      ) +
        (o.atk
          ? box(
              5,
              6,
              W - 8,
              18,
              "display:flex;gap:2px",
              o.atk
                .map(
                  ([l, v, bg]) =>
                    `<div style="background:${bg};border:1.5px solid ${INK};border-radius:4px;color:#fff;padding:0 2px;display:flex;align-items:center;gap:1px;height:18px;box-sizing:border-box"><span style="${P};font-weight:800;font-size:8.5px">${l}</span><span style="${B};font-size:14px;line-height:1">${v}</span></div>`,
                )
                .join(""),
            )
          : "") +
        box(
          -4,
          HH - bh - nh - 5,
          Math.min(W + 2, nm.length * nf * 0.44 + 17),
          nh,
          `background:#f4efe3;border:2px solid ${INK};transform:skewX(-8deg);display:flex;align-items:center;justify-content:center;color:${INK};${B};font-size:${r(nf)}px;line-height:1;white-space:nowrap;letter-spacing:.01em`,
          nm,
        ) +
        (o.max ? bar(1, HH - bh - 4, W - 2, bh, o.v, o.max, HEAL, "", o.hit) : "") +
        (o.tag ? pill(W - 44 - (o.tag.length > 5 ? 14 : 0), 27, o.tag, o.tagbg || "#fff", INK, 9.5) : ""),
      "div",
      `data-card="t" data-zoom="${c}"`,
    );
  }
  // phone and rail tile: cropped card art with its live numbers
  function tile(c, x, y, w, h, o = {}) {
    const two = w < 80 && !o.max,
      none = h < 40;
    const nh = none ? 0 : two ? 26 : Math.min(20, Math.max(16, h * 0.2));
    let bh = o.max ? Math.min(24, Math.max(20, h * 0.24)) : 0;
    return box(
      x,
      y,
      w,
      h,
      `border-radius:7px;background:${INK};box-shadow:0 3px 9px #0009;${o.ring ? ring : ""}${o.dim ? "filter:brightness(.42);" : ""}`,
      art(c, 0, 0, w, h, "border-radius:7px;" + (o.exh ? "filter:brightness(.6) saturate(.5);" : "")) +
        box(
          0,
          h - bh - nh - (o.max ? 1 : 0),
          w,
          nh + (o.max ? bh + 1 : 0),
          `background:linear-gradient(transparent,${INK}e6 42%);border-radius:0 0 7px 7px`,
        ) +
        (none
          ? ""
          : two
            ? box(
                4,
                h - 28,
                w - 6,
                26,
                `display:flex;align-items:flex-end;font-weight:800;font-size:${w < 70 ? 9 : 10}px;line-height:1.12;color:#fff;text-shadow:0 1px 2px #000`,
                `<span>${N[c]}</span>`,
              )
            : txt(
                5,
                h - bh - nh - (o.max ? 1 : 0),
                w - 8,
                nh,
                `${P};font-weight:800;font-size:${o.fs || 11}px;color:#fff;text-shadow:0 1px 2px #000`,
                N[c],
              )) +
        (o.max
          ? w < 46
            ? bar(3, h - bh - 3, w - 6, bh, o.v, o.max, o.col || HEAL, "", o.hit, o.grow).replace(
                /<span style="font-size:.72em"> \/ \d+<\/span>/,
                "",
              )
            : bar(4, h - bh - 3, w - 8, bh, o.v, o.max, o.col || HEAL, o.label, o.hit, o.grow)
          : "") +
        (o.atk
          ? box(
              4,
              4,
              w - 8,
              20,
              `display:flex;gap:3px;justify-content:${o.right ? "flex-end" : "flex-start"}`,
              o.atk
                .map(
                  ([l, v, bg]) =>
                    `<div style="background:${bg};border:1.5px solid ${INK};border-radius:4px;color:#fff;padding:0 ${o.atk.length > 2 && w < 128 ? 2 : 4}px;display:flex;align-items:center;gap:${o.atk.length > 2 && w < 128 ? 1 : 3}px;height:18px;box-sizing:border-box">${w < 40 * o.atk.length + 2 && o.atk.length == 2 ? "" : `<span style="${P};font-weight:800;font-size:${o.atk.length > 2 && w < 128 ? 8.5 : 9.5}px">${l}</span>`}<span style="${B};font-size:14px;line-height:1">${v}</span></div>`,
                )
                .join(""),
            )
          : "") +
        (o.ord
          ? box(
              w - 23,
              3,
              20,
              20,
              `background:${AMB};border:2px solid ${INK};border-radius:50%;box-sizing:border-box;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:11px;color:${INK}`,
              o.ord,
            )
          : "") +
        (o.held ? box(0, 0, 0, 0, "", heldT(4, 4, h > 84 ? 22 : h > 60 ? 17 : 13, o.held)) : "") +
        (o.tag
          ? pill(
              Math.max(3, w - o.tag.length * 6.2 - 16),
              o.atk && h > 58 ? 26 : 4,
              o.tag,
              o.tagbg || "#d9741f",
              o.tagfg || INK,
              9.5,
            )
          : "") +
        (o.count
          ? box(
              w - 24,
              -6,
              28,
              24,
              `background:${AMB};border:2px solid ${INK};border-radius:12px;display:flex;align-items:center;justify-content:center;${B};font-size:14px;color:${INK}`,
              o.count,
            )
          : ""),
      "div",
      `data-card="t" data-zoom="${c}"`,
    );
  }
  const star = (n = 9, a = 50, b = 39) => {
    let p = [];
    for (let i = 0; i < n * 2; i++) {
      const t = (Math.PI * i) / n - Math.PI / 2,
        k = i % 2 ? b : a;
      p.push(r(50 + Math.cos(t) * k) + "% " + r(50 + Math.sin(t) * k) + "%");
    }
    return `clip-path:polygon(${p.join(",")})`;
  };
  const HUE = { Thwart: "#2471b8", Attack: "#c4302b", Defend: "#23875a", Scheme: "#5a4a86", Recover: "#8a6a1c" };
  // the stat burst IS the button
  function burst(x, y, s, l, v, o = {}) {
    return box(
      x,
      y,
      s,
      s + 18,
      `background:none;border:0;padding:0;cursor:pointer;color:#fff;${o.off ? "opacity:.5;" : ""}`,
      box(0, 0, s, s, `${star()};background:${INK}`) +
        box(
          3,
          3,
          s - 6,
          s - 6,
          `${star()};background:${HUE[l]};display:flex;align-items:center;justify-content:center;${B};font-size:${r(s * 0.5)}px;line-height:1;text-shadow:0 2px 0 ${INK}`,
          v,
        ) +
        box(
          -8,
          s - 5,
          s + 16,
          20,
          `display:flex;align-items:center;justify-content:center`,
          `<span style="background:${INK};color:#fff;padding:1px 7px;${P};font-weight:800;font-size:${s < 50 ? 11 : 12.5}px;transform:skewX(-8deg);white-space:nowrap">${o.name || l}</span>`,
        ),
      o.stat ? "div" : "button",
      o.stat ? "" : 'type="button"',
    );
  }
  const btn = (x, y, w, h, t, o = {}) =>
    box(
      x,
      y,
      w,
      h,
      `border:2px solid ${o.red ? INK : "#ffffff40"};background:${o.red ? RED : o.amb ? AMB : "#1f1b17"};color:${o.amb ? INK : "#fff"};transform:skewX(-8deg);cursor:pointer;padding:0;${o.red ? B + ";font-size:" + (o.fs || 28) + "px;box-shadow:0 4px 0 #0009" : P + ";font-weight:800;font-size:" + (o.fs || 13) + "px"}`,
      `<span style="display:block;transform:skewX(8deg);line-height:1.1">${t}</span>`,
      "button",
      'type="button"',
    );
  const icon = (x, y, s, name) => {
    const d = {
      menu: "M4 7h16M4 12h16M4 17h16",
      log: "M6 4h12v16H6zM9 9h6M9 13h6",
      mat: "M4 6h13v12H4zM17 6c4 0 4 12 0 12M17 6c-3 0-3 12 0 12",
      music: "M9 18V6l10-2v12M9 18a2.5 2.5 0 1 1-2.5-2.5M19 16a2.5 2.5 0 1 1-2.5-2.5",
      undo: "M9 7L4 12l5 5M4 12h10a5 5 0 0 1 0 10",
    }[name];
    return box(
      x,
      y,
      s,
      s,
      `background:#14110eb0;border:0;border-radius:8px;color:#fff;padding:0;cursor:pointer`,
      `<svg width="${s}" height="${s}" viewBox="${(-(44 - 24) / 2) * 1} ${-10} 44 44" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`,
      "button",
      `type="button" aria-label="${{ menu: "Menu", log: "Game log", mat: "Change playmat", music: "Music", undo: "Undo" }[name]}"`,
    );
  };
  function top(W, h, o = {}) {
    const ph = W < 600;
    return box(
      0,
      0,
      W,
      h,
      `background:linear-gradient(#000d,#0009 60%,transparent)`,
      box(
        10,
        (h - 26) / 2,
        ph ? 52 : 62,
        26,
        `background:${RED};color:#fff;${B};font-size:19px;display:flex;align-items:center;justify-content:center;transform:skewX(-8deg)`,
        "RD " + (o.rd || 3),
      ) +
        txt(
          ph ? 72 : 88,
          0,
          ph ? 74 : 210,
          h,
          `${P};font-weight:800;font-size:${ph ? 13 : 15}px;color:#fff`,
          o.phase || "Your turn",
        ) +
        (ph
          ? txt(142, 0, W - 142 - 96, h, `${P};font-size:12px;color:#e6dfd0`, o.log || "Black Cat thwarted for 1")
          : box(
              W < 700 ? 170 : W / 2 - 230,
              (h - 32) / 2,
              W < 700 ? 308 : 460,
              32,
              `background:#0007;border:0;border-radius:16px;color:#f4efe3;${P};font-size:14px;cursor:pointer`,
              "" + (W < 700 ? "" : "<b>Log</b>&nbsp; ") + (o.log || "Black Cat thwarted The Break-In! for 1"),
              "button",
              'type="button"',
            )) +
        (ph
          ? icon(W - 90, (h - 40) / 2, 40, "mat") + icon(W - 46, (h - 40) / 2, 40, "menu")
          : ["mat", "log", "music", "menu"].map((n, i) => icon(W - 14 - 44 * (4 - i), (h - 40) / 2, 40, n)).join("")),
    );
  }
  const mat = (n, x, y, w, h, pos = "50% 40%", a = "") =>
    `<div ${a} style="position:absolute;left:${r(x)}px;top:${r(y)}px;width:${r(w)}px;height:${r(h)}px;border-radius:${w < 500 ? 12 : 18}px;overflow:hidden;box-shadow:0 0 0 1px #ffffff22 inset,0 2px 0 #000,0 14px 34px #000b;background:#222"><img src="${U(n)}" alt="" style="width:100%;height:100%;object-fit:cover;object-position:${pos};display:block"></div>`;
  const mini = (b, x, yy, w, h, n, t, s = 17) =>
    box(
      x,
      yy,
      w,
      h,
      `border-radius:7px;overflow:hidden;background:${INK};box-shadow:0 3px 9px #0009`,
      `<img src="${U("back-" + b)}" alt="" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:.4"><div style="position:absolute;inset:0;display:flex;flex-direction:${w < 80 || t.includes(",") ? "column" : "row"};text-align:center;white-space:nowrap;align-items:center;justify-content:center;gap:${w < 80 ? 0 : 5}px;text-shadow:0 1px 3px #000;line-height:1.1"><span style="${B};font-size:${s}px">${n}</span><span style="font-weight:800;font-size:${s > 20 ? 13 : 10.5}px">${t}</span></div>`,
      "div",
      'data-card="p"',
    );
  const duo = (b, x, y, w, h, n, m) =>
    mini(b, x, y, w, h / 2 - 2, n, "deck") + mini(b, x, y + h / 2 + 2, w, h / 2 - 2, m, "used");
  const zone = (x, y, w, h, t) =>
    box(
      x,
      y,
      w,
      h,
      `border:1.5px solid #ffffff38;border-radius:9px`,
      t
        ? `<span style="position:absolute;left:10px;bottom:-8px;${P};font-weight:800;font-size:11px;line-height:16px;color:#fff;background:#0008;border-radius:4px;padding:0 6px">${t}</span>`
        : "",
    );
  const pile = (b, x, y, w, n, t, face) =>
    box(
      x,
      y,
      w,
      w / 0.697,
      `border-radius:${r(w * 0.06)}px;box-shadow:2px 2px 0 #0b0b0b,4px 4px 0 #2a2a2a,0 8px 16px #0009`,
      `<img src="${U(face || "back-" + b)}" alt="" style="width:100%;height:100%;object-fit:cover;border-radius:${r(w * 0.06)}px;display:block">` +
        box(
          0,
          w / 0.697 - Math.min(30, w * 0.42),
          w,
          Math.min(30, w * 0.42),
          `background:${INK}dd;color:#fff;display:flex;align-items:center;justify-content:center;gap:5px;border-radius:0 0 5px 5px`,
          `<span style="${B};font-size:${w < 60 ? 15 : 19}px">${n}</span>${w >= 60 ? `<span style="${P};font-weight:700;font-size:11px">${t}</span>` : ""}`,
        ),
      "div",
      'data-card="p"',
    );
  const HAND = ["01003", "01005", "01060", "01088", "01004"];
  function hand(cx, y, w, step, o = {}) {
    const L = o.list || HAND,
      n = L.length;
    return L.map((c, i) => {
      const k = i - (n - 1) / 2;
      return card(c, cx + k * step - w / 2, y + k * k * (o.arc ?? w * 0.03), w, { rot: k * (o.rot ?? 3), z: 20 + i });
    }).join("");
  }
  const wrap = (W, H, inner, bg) =>
    `<div style="position:relative;width:${W}px;height:${H}px;overflow:hidden;background:${bg || "#15110e"};${P};color:#fff">${inner}</div>`;
  const felt =
    '<div style="position:absolute;inset:0;background:radial-gradient(circle,#ffffff12 1px,transparent 1.6px) 0 0/9px 9px,radial-gradient(ellipse at 50% 45%,#3a2d24,#15110e 75%)"></div>';
  const TEAM = [
    ["m-marvel", "01010a", "Captain Marvel", 9, 12, "2 allies"],
    ["m-ironman", "01029a", "Iron Man", 6, 9, "4 upgrades"],
    ["m-shehulk", "01019a", "She-Hulk", 11, 15, "1 ally"],
  ];
  // a teammate's rolled-up mat
  const roll = (t, x, y, w, h, horiz) => {
    const [m, c, n, v, mx, sub] = t;
    return box(
      x,
      y,
      w,
      h,
      `border:0;padding:0;cursor:pointer;border-radius:${Math.min(w, h) / 2}px;overflow:hidden;box-shadow:0 10px 22px #000b;background:#222;color:#fff`,
      `<img src="${U(m)}" alt="" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover">` +
        box(
          0,
          0,
          w,
          h,
          `background:linear-gradient(${horiz ? 180 : 90}deg,#000b,transparent 30%,#ffffff2e 42%,transparent 55%,#000c)`,
        ) +
        (horiz
          ? art(c, h * 0.2, 5, h - 10, h - 10, "border-radius:50%;border:2px solid #fff;") +
            txt(h * 1.18, 3, w - h * 1.25, (h - 6) * 0.45, `font-weight:800;font-size:10.5px;${P}`, n) +
            bar(h * 1.2, h * 0.48, w - h * 2, h * 0.36, v, mx, HEAL)
          : art(c, 8, 16, w - 16, w - 16, "border-radius:50%;border:2px solid #fff;") +
            box(
              0,
              w + 8,
              w,
              h - w - 52,
              "display:flex;align-items:center;justify-content:center",
              `<span style="writing-mode:vertical-rl;${B};font-size:22px;text-shadow:0 2px 0 ${INK}">${n}</span>`,
            ) +
            bar(6, h - 44, w - 12, 24, v, mx, HEAL)),
      "button",
      `type="button" aria-label="Unroll ${n}'s playmat"`,
    );
  };

  const slab = (x, y, w, h, clip, im, tint, pos, op = 1) =>
    box(
      x,
      y,
      w,
      h,
      `clip-path:${clip};background:${tint}`,
      (FACE[im]
        ? faceImg(im, w, h, 0.5, h > w ? 0.38 : 0.33, h > w ? 1 : 1.2, "opacity:" + op)
        : `<img src="${U(im)}" alt="" style="width:100%;height:100%;object-fit:cover;object-position:${pos};display:block;opacity:${op}">`) +
        `<div style="position:absolute;inset:0;background:linear-gradient(transparent 45%,${INK}f0 88%)"></div>`,
    );
  const scene = (W, H) =>
    `<img src="${U("s-rhino")}" alt="" style="position:absolute;left:0;top:0;width:${W}px;height:${H}px;object-fit:cover;filter:grayscale(1) blur(3px) brightness(.34)"><div style="position:absolute;inset:0;background:linear-gradient(90deg,#7a1024 0,#2b1420 40%,#1d2230 62%,#3d4966 100%);mix-blend-mode:color"></div><div style="position:absolute;inset:0;background:radial-gradient(circle,#ffffff14 1.2px,transparent 1.8px) 0 0/9px 9px"></div>`;
  const name = (x, y, w, s, t, right) =>
    box(
      x,
      y,
      w,
      s * 1.1,
      `${B};font-size:${r(s)}px;line-height:1.05;text-align:${right ? "right" : "left"};white-space:nowrap;text-shadow:3px 3px 0 ${INK}`,
      t,
    );
  const flat = (p) => p.bg + p.cards + p.top;
  const G = { faceImg };
  const K = (pos, id, h, p) => {
    const e = pos._e || (pos._e = {});
    h = h.replace(/^<(\w+) /, `<$1 data-k="${id}" `);
    e[id] = h;
    if (p) pos[id] = p;
    return h;
  };
  const at = (a) => (a.c ? a : { c: a }),
    LG = (s, i) => {
      const p = String(s.log).split("|");
      return p[i] || p[0];
    };
  const S = "#5a4a86",
    A = "#c4302b",
    T = "#2471b8",
    D = "#23875a";
  const al = (c, v, max, t, a, o = {}) => ({
      c,
      v,
      max,
      col: HEAL,
      atk: [
        ["THW", t, T],
        ["ATK", a, A],
      ],
      ...o,
    }),
    mi = (c, v, max, a, o = {}) => ({ c, v, max, col: FOE, atk: [["ATK", a, A]], ...o });
  const base = () => ({
    hero: {
      c: "01001a",
      nm: "Spider-Man",
      v: 7,
      max: 10,
      im: "h-spider",
      st: [
        ["THW", 2, T],
        ["ATK", 2, A],
        ["DEF", 3, D],
      ],
    },
    mat: "m-spider",
    vil: { v: 9, max: 14 },
    thr: { v: 4, max: 7 },
    phase: "Your turn",
    log: "Black Cat thwarted The Break-In! for 1",
    allies: [al("01002", 2, 2, 1, 1), al("01059", 2, 3, 2, 2)],
    ups: [{ c: "01008", count: 2 }, { c: "01008", count: 3 }, { c: "01065" }, { c: "01006" }, { c: "01091" }],
    minions: [mi("01101", 3, 3, 1, { tag: "Guard", tagbg: "#fff" }), mi("01102", 4, 4, 3, { tag: "Tough" })],
    atts: ["01099", "01098"],
    sides: [{ c: "01107", v: 3 }],
    hand: ["01003", "01005", "01060", "01088", "01004"],
    dk: [24, 5, "01009"],
    ek: [21, 6, "01106"],
    acts: [
      ["Thwart", 2],
      ["Attack", 2],
      ["Defend", 3],
    ],
    flip: "Flip to<br>Peter",
    end: "End turn",
    note: "+1 threat each round",
  });
  const crowd = () => ({
    ...base(),
    phase: "Your turn",
    log: "You played Nick Fury",
    allies: [al("01002", 1, 2, 1, 1, { exh: 1 }), al("01059", 2, 3, 2, 2), al("01058", 3, 3, 2, 2)],
    ups: [
      { c: "01008", count: 2 },
      { c: "01008", count: 3, exh: 1 },
      { c: "01065" },
      { c: "01093" },
      { c: "01064", count: 2 },
      { c: "01006" },
      { c: "01091", exh: 1 },
      { c: "01063" },
      { c: "01092" },
    ],
    minions: [
      mi("01101", 3, 3, 1, { tag: "Guard", tagbg: "#fff" }),
      mi("01102", 3, 4, 3),
      mi("01103", 2, 3, 2),
      mi("01167", 4, 4, 3),
    ],
    sides: [
      { c: "01107", v: 3 },
      { c: "01108", v: 2 },
      { c: "01109", v: 2 },
    ],
    hand: ["01003", "01005", "01060", "01088", "01004", "01061", "01005"],
    note: "Crisis: clear Crowd Control first",
    log: "Vulture hit you for 3",
  });
  // what the main scheme gains next round, and a warning when it is close
  const thr = (s) => ({
    ...s.thr,
    grow: s.thr.max - s.thr.v > 0 && !(s.vp && s.f && s.f.step > 1) ? (s.thr.max > 20 ? 4 : 1) : 0,
    ...(s.thr.max - s.thr.v <= (s.thr.max > 20 ? 8 : 2) ? { tag: "Danger", tagbg: "#ff8a7a" } : {}),
  });
  const coming = (s) => 1 + s.minions.filter((m) => !m.gone).length;
  const VI6 = {
    "07002": "v-wrecker",
    "07017": "v-thunder",
    "07032": "v-pile",
    "07046": "v-bull",
    27094: "v-ock",
    27095: "v-electro",
    27096: "v-hob",
    27097: "v-kraven",
    27098: "v-scorp",
    27099: "v-vult",
    21092: "v-proxima",
    21095: "v-corvus",
  };
  const FI = (f, i) =>
    f.n != null ? { ...f, id: "fm" + i } : { c: f.c, id: "fm" + i, dim: f.up ? 0 : 1, tag: f.tag, tagbg: "#fff" };
  const VC = (s) => s.vc || "01094";
  // a small pile beside the hero or on the villain's mat: its picture (or back), how many, and what it is
  function pileT(o, x, y, w, h) {
    const bh = Math.max(15, Math.min(24, h * 0.3)),
      fs = Math.min(15, Math.max(9, w / (String(o.n + " " + o.t).length * 0.62)));
    return box(
      x,
      y,
      w,
      h,
      `border-radius:${r(Math.min(8, w * 0.07))}px;background:${INK};box-shadow:2px 2px 0 #0b0b0b,4px 4px 0 #2a2a2a,0 6px 12px #0009;overflow:hidden;${o.ring ? `outline:3px solid ${AMB};outline-offset:2px;` : ""}`,
      (o.face
        ? h >= w * 1.3
          ? `<img src="${U(o.face)}" alt="${N[o.face] || ""}" style="width:100%;height:100%;object-fit:cover;object-position:50% 0;display:block">`
          : art(o.face, 0, 0, w, h)
        : `<img src="${U("back-" + (o.back || "player"))}" alt="" style="width:100%;height:100%;object-fit:cover;display:block">`) +
        (w < 54
          ? box(
              0,
              h - 25,
              w,
              25,
              `background:${INK}e6;color:#fff;text-align:center;white-space:nowrap;font-weight:800;font-size:${o.t.length > 7 ? 8 : 9.5}px;line-height:1`,
              `<div style="${B};font-size:14px;line-height:1">${o.n}</div>${o.t}`,
            )
          : box(
              0,
              h - bh,
              w,
              bh,
              `background:${INK}e6;color:#fff;display:flex;align-items:center;justify-content:center;gap:4px;white-space:nowrap;font-weight:800;font-size:${r(fs)}px`,
              `<span style="${B};font-size:${r(fs * 1.3)}px;line-height:1">${o.n}</span>${o.t}`,
            )),
      "div",
      'data-card="p"',
    );
  }
  // card backs held under a scheme, out of how many lose the game
  const heldT = (x, y, h, [n, m]) =>
    box(
      x,
      y,
      m * (h * 0.7 + 3) + 5,
      h + 6,
      `background:${n >= m - 1 ? RED : INK};border:1.5px solid #fff;border-radius:4px;display:flex;gap:3px;align-items:center;justify-content:center;z-index:3`,
      Array.from(
        { length: m },
        (_, i) =>
          `<span style="width:${r(h * 0.7)}px;height:${h}px;border-radius:2px;box-sizing:border-box;${i < n ? `background:url(${U("back-player")}) center/cover` : "border:1.5px dashed #fff"}"></span>`,
      ).join(""),
      "div",
      `data-held="1" aria-label="${n} of ${m} captured"`,
    );
  // a card with something attached: its title shows above the card it is on (desktop), or a +1 on the small tiles
  const attTop = (a, x, y, w, h) =>
    box(
      x + 4,
      y,
      w - 8,
      h + 8,
      `border-radius:7px 7px 0 0;overflow:hidden;background:#ece3d2;color:${INK};box-shadow:0 0 0 2px ${INK},0 3px 8px #0009;font-weight:800;font-size:${w < 130 ? 10.5 : 12}px;line-height:${h}px;padding:0 8px;box-sizing:border-box;white-space:nowrap;text-overflow:ellipsis`,
      `${N[a]}`,
      "div",
      `data-card="t" data-zoom="${a}"`,
    );
  const withAtt = (o, x, y, w, h, draw) => {
    const q = h < 130 ? 0 : 24;
    if (!o.att || !q) return draw(o.att ? { ...o, count: "+1" } : o, x, y, w, h);
    const land = LAND.has(o.c),
      nw = o.flat ? w : (h - q) * (land ? 1 / 0.699 : 0.697),
      nh = h - q;
    return attTop(o.att, x + (w - nw) / 2, y, nw, q) + draw(o, x + (w - nw) / 2, y + q, nw, nh);
  };
  /* ---- a very full play area: groups, stacks, two rows, then scrolling ---- */
  const stk = (l) => {
    const m = new Map();
    l.forEach((u) => m.set(u.c, [...(m.get(u.c) || []), u]));
    return [...m].map(([c, v]) => {
      const rd = v.filter((u) => !u.exh).length;
      return {
        ...v[0],
        c,
        id: c,
        exh: !rd,
        ...(v.length > 1 ? { count: "&times;" + v.length } : {}),
        ...(v.length > 1 && rd && rd < v.length ? { tag: rd + " ready", tagbg: "#fff" } : {}),
      };
    });
  };
  const gHead = (k, t, l, x, y, w, h) => {
    const rd = l.filter((u) => !u.exh).length;
    return box(
      x,
      y,
      w,
      h,
      `background:${INK}d9;border:2px solid #ffffff40;border-radius:8px;color:#fff;padding:0;cursor:pointer;overflow:hidden;z-index:3`,
      `<span style="position:absolute;left:50%;top:50%;transform:translate(-50%,-50%) rotate(-90deg);white-space:nowrap;text-align:center;line-height:1.2"><span style="display:block;font-weight:800;font-size:${h < 115 ? 13 : 14.5}px">${t} ${l.length}</span><span style="display:block;font-weight:800;font-size:${h < 115 ? 12 : 13}px;color:${AMB}">${rd} ready</span></span>`,
      "button",
      `type="button" data-v="all:${k}" aria-label="${t}: ${l.length}, ${rd} ready. See them all"`,
    );
  };
  function lane2(pos, k, x, y, w, h, items, cw, tl) {
    const g = 8,
      full = items.length * (cw + g) - g,
      ov = full > w + 2;
    items.forEach((a, i) => (pos[a.id || a.c] = [Math.min(x + i * (cw + g), x + w - cw * 0.6), y + 4, cw, h - 8]));
    const it = (a, i) => {
      const X = i * (cw + g) + 3,
        q = tl ? tile(a.c, X, 4, cw, h - 8, { ...a, fs: 11.5 }) : card(a.c, X, 4, cw, { ...a, atk: 0 });
      return `<div data-k="${a.id || a.c}">${q}${a.go ? box(X - 3, 1, cw + 6, h - 2, `background:none;border:3px solid ${AMB};border-radius:9px;box-shadow:0 0 12px ${AMB};cursor:pointer;padding:0;z-index:4`, "", "button", `type="button" data-v="${a.go}" aria-label="${a.vl}"`) : ""}</div>`;
    };
    return box(
      x - 3,
      y,
      w + 6,
      h,
      "",
      `<div data-lane="1" data-pk="${k}" ${ov ? 'tabindex="0"' : ""} style="position:absolute;inset:0;overflow-x:${ov ? "auto" : "visible"};overflow-y:${ov ? "hidden" : "visible"};scrollbar-width:none"><div style="position:relative;width:${r(full + 6)}px;height:100%">${items.map(it).join("")}</div></div>` +
        (ov
          ? box(
              w - 52,
              0,
              58,
              h,
              `background:linear-gradient(90deg,transparent,${INK}c0 80%);pointer-events:none;z-index:5`,
              "",
              "div",
              'data-fade="r"',
            ) +
            box(
              0,
              0,
              58,
              h,
              `background:linear-gradient(270deg,transparent,${INK}c0 80%);pointer-events:none;z-index:5;display:none`,
              "",
              "div",
              'data-fade="l"',
            ) +
            `<button type="button" data-v="pgr:${k}" data-more="r" style="position:absolute;right:2px;top:50%;transform:translateY(-50%);z-index:6;background:${INK};border:2px solid ${AMB};color:#fff;border-radius:8px;min-width:58px;min-height:54px;padding:3px 7px;${P};font-weight:800;font-size:13px;line-height:1.25;cursor:pointer"></button><button type="button" data-v="pgl:${k}" data-more="l" style="display:none;position:absolute;left:2px;top:50%;transform:translateY(-50%);z-index:6;background:${INK};border:2px solid ${AMB};color:#fff;border-radius:8px;min-width:58px;min-height:54px;padding:3px 7px;${P};font-weight:800;font-size:13px;line-height:1.25;cursor:pointer"></button>`
          : ""),
    );
  }
  const GN = { al: "Allies", up: "Upgrades", su: "Supports" };
  // one row of groups: every group keeps its natural width, the last one takes what is left and scrolls
  function packRow(pos, ks, s, x0, x1, y, h, cw, tl) {
    let c = "",
      x = x0;
    const lw = 44;
    ks.forEach((k, i) => {
      const raw = s[k],
        L =
          k == "al"
            ? raw
            : stk(raw).map((u) => ({
                ...u,
                ...((s.use || {})[u.c] && !u.exh ? { go: "use:" + u.c, vl: "Use " + N[u.c] } : {}),
              }));
      if (!raw.length) return;
      const nat = L.length * (cw + 8) - 8,
        last = i == ks.length - 1,
        w = last ? Math.min(nat, x1 - x - lw - 9) : nat;
      c += gHead(k, GN[k], raw, x, y + 4, lw, h - 8) + lane2(pos, k, x + lw + 9, y, w, h, L, cw, tl);
      x += lw + 9 + w + 18;
    });
    return c;
  }
  // phones: a group is one tile that shows a small picture of every card in it, dark once exhausted
  function gTile(pos, k, s, x, y, w, h) {
    const raw = s[k],
      L = stk(raw),
      rd = raw.filter((u) => !u.exh).length,
      two = w < 150,
      bh = two ? 31 : 22,
      iw = w - 8,
      ih = h - bh - 7;
    pos[k] = [x, y, w, h];
    L.forEach((u) => (pos[u.c] = [x, y, w, h]));
    let best = [1, 0];
    for (let c = 1; c <= L.length; c++) {
      const rw = Math.ceil(L.length / c),
        a = Math.min((iw - (c - 1) * 3) / c, ((ih - (rw - 1) * 3) / rw) * 1.25);
      if (a > best[1]) best = [c, a];
    }
    const cols = best[0],
      rows = Math.ceil(L.length / cols),
      tw = (iw - (cols - 1) * 3) / cols,
      th = (ih - (rows - 1) * 3) / rows,
      us = L.some((u) => (s.use || {})[u.c] && !u.exh);
    return box(
      x,
      y,
      w,
      h,
      `background:${INK};border:0;border-radius:8px;color:#fff;padding:0;cursor:pointer;text-align:left;overflow:hidden;box-shadow:${us ? `0 0 0 2px ${AMB},` : ""}0 3px 9px #0009`,
      L.map((u, i) =>
        box(
          4 + (i % cols) * (tw + 3),
          4 + ((i / cols) | 0) * (th + 3),
          tw,
          th,
          "border-radius:4px;overflow:hidden",
          art(u.c, 0, 0, tw, th, u.exh ? "filter:brightness(.38) saturate(.5)" : "") +
            (u.count
              ? box(
                  tw - 17,
                  0,
                  17,
                  14,
                  `background:${AMB};color:${INK};${B};font-size:11.5px;line-height:14px;text-align:center;border-radius:0 0 0 5px`,
                  u.count,
                )
              : ""),
        ),
      ).join("") +
        box(
          6,
          h - bh - 1,
          w - 12,
          bh,
          `display:flex;${two ? "flex-direction:column;justify-content:center;line-height:1.15" : "align-items:center;justify-content:space-between"};font-weight:800;font-size:${two ? 11.5 : 12.5}px;white-space:nowrap`,
          `<span>${GN[k]} ${raw.length}</span><span style="color:${AMB}">${rd} ready</span>`,
        ),
      "button",
      `type="button" data-k="${k}" data-v="all:${k}" aria-label="${GN[k]}: ${raw.length}, ${rd} ready. See them all"`,
    );
  }
  // which side of the villain's mat the schemes lie on: the whole mat mirrors, lists keep their reading order
  const SIDE = { r: 0 };
  /* ---- desktop Playmat ---- */
  function AW(s) {
    const R = s.sd ?? SIDE.r,
      W = 1440,
      X = (x, w) => (R ? W - x - w : x),
      H = 900,
      g = 24,
      mh = 330,
      y1 = 52,
      y2 = 395,
      pos = {};
    let c = "";
    const put = (o, x, y, w, h, t) => {
      pos[o.id || o.c] = [x, y, w, h || (LAND.has(o.c) ? w * 0.699 : w / 0.697)];
      const hh = h || (LAND.has(o.c) ? w * 0.699 : w / 0.697);
      return o.gone
        ? ""
        : K(
            pos,
            o.id || o.c,
            o.n != null
              ? pileT(o, x, y, w, hh)
              : o.att
                ? box(
                    0,
                    0,
                    W,
                    H,
                    "pointer-events:none",
                    withAtt({ ...o, flat: t }, x, y, w, hh, (o, x, y, w, h) =>
                      t ? tile(o.c, x, y, w, h, o) : card(o.c, x, y, w, { ...o, atk: 0 }),
                    ),
                  )
                : t
                  ? tile(o.c, x, y, w, h, o)
                  : card(o.c, x, y, w, { ...o, atk: 0 }),
          );
    };
    let bg =
      felt +
      mat(s.vm || "m-rhino", g, y1, W - 2 * g, mh, "50% 45%") +
      mat(s.mat, g, y2, W - 2 * g - (s.rolled ? 78 : 0), mh, "50% 35%");
    const px = X(1314, 84);
    c +=
      K(pos, "ek", pile("encounter", px, y1 + 20, 84, s.ek[0], "deck"), [px, y1 + 20, 84, 120]) +
      K(pos, "ed", pile("encounter", px, y1 + 152, 84, s.ek[1], "used", s.ek[2]), [px, y1 + 152, 84, 120]);
    const many = s.minions.length > 2,
      cw = 198,
      mw = many ? 350 : s.minions.length * 174 - 16,
      mx0 = 1314 - 22 - mw,
      mx = X(mx0, mw);
    if (many)
      s.minions.forEach(
        (m, i) => (c += put({ ...m, fs: 13 }, mx + (i % 2) * 180, y1 + 14 + ((i / 2) | 0) * 154, 170, 146, 1)),
      );
    else s.minions.forEach((m, i) => (c += put(m, mx + i * 174, y1 + 28, 158)));
    const vx0 = mx0 - 26 - (s.boost ? 64 : 0) - cw,
      an = s.atts.length,
      vo = s.vils || [],
      vx = R ? W - mx0 + 26 + an * 43 : vx0;
    s.atts.forEach((a, i) => (c += put(at(a), vx - (an - i) * 43, y1 + 10 + (an - i) * 6, cw)));
    if (s.boost) c += put({ c: s.boost, id: "boost" }, vx + 64, y1 + 16, cw);
    c += put({ c: VC(s), ...s.vil, col: FOE }, vx, y1 + 12, cw);
    let x = 42;
    const av = vx0 - an * 43 - 26 - x - (vo.length ? (vo.length > 3 ? 252 : vo.length < 2 ? 182 : 126) : 0);
    const ns = s.sides.length;
    if (vo.length == 1) c += put({ ...vo[0], col: FOE }, X(vx0 - an * 43 - 182, 168), y1 + 34, 168);
    else {
      const nc = vo.length > 3 ? 2 : 1,
        rw = Math.ceil(vo.length / nc),
        vb = X(vx0 - an * 43 - nc * 126, nc * 126 - 8);
      vo.forEach((v, i) => {
        const h = (mh - 28 - (rw - 1) * 8) / rw,
          cl = (i / rw) | 0;
        c += put({ ...v, col: FOE, fs: 12 }, vb + cl * 126, y1 + 14 + (i % rw) * (h + 8), 118, h, 1);
      });
    }
    const ev = s.envs || [],
      mhh = ev.length ? mh - 92 : mh;
    if (ev.length) {
      const w = Math.min(ev.length < 2 ? 290 : 200, (av - (ev.length - 1) * 8) / ev.length);
      const eb = X(x, ev.length * (w + 8) - 8);
      ev.forEach((e, i) => (c += put({ ...e, fs: 12 }, eb + i * (w + 8), y1 + 238, w, 80, 1)));
    }
    if (ns > 1) {
      const m = Math.min(300, av - 190);
      c += put({ c: s.ms || "01097", ...thr(s), col: AMB, label: "threat", dim: s.dimMain }, X(x, m), y1 + 16, m);
      const w = av - m - 16,
        h = (mhh - 32 - (ns - 1) * 8) / ns;
      s.sides.forEach(
        (d, i) =>
          (c += put(
            { ...d, max: d.max || -1, col: AMB, label: "threat", fs: 13 },
            X(x + m + 16, w),
            y1 + 16 + i * (h + 8),
            w,
            h,
            1,
          )),
      );
      if (!ev.length) c += K(pos, "nt1", nt(X(x, m), y1 + 16 + m * 0.699 + 30, s.note));
    } else {
      const m = Math.min(290, av * 0.56),
        w = Math.min(330, av - m - 16);
      c +=
        put({ c: s.ms || "01097", ...thr(s), col: AMB, label: "threat" }, X(x, m), y1 + 16, m) +
        (ev.length ? "" : K(pos, "nt1", nt(X(x, m), y1 + m * 0.699 + 46, s.note)));
      s.sides.forEach(
        (d) =>
          (c +=
            put({ ...d, max: d.max || -1, col: AMB, label: "threat" }, X(x + m + 16, w), y1 + 16, w) +
            (s.nohaz || ev.length ? "" : K(pos, "nt2", nt(X(x + m + 16, w), y1 + w * 0.699 + 46, "Hazard +1 card")))),
      );
    }
    const end = W - g - 18 - 84 - (s.rolled ? 78 : 0);
    x = 42;
    c += put({ ...s.hero, atk: 0 }, x, y2 + 12, cw);
    x += cw + 26;
    if (s.forms) {
      const n = s.forms.length,
        w = n > 1 ? 70 : 122;
      s.forms.forEach((f, i) => (c += put(FI(f, i), x, n > 1 ? y2 + 10 + i * 105 : y2 + 40, w)));
      x += w + 24;
    }
    const aw = s.allies.length > 2 ? 148 : 155;
    if (s.pk) {
      c +=
        packRow(pos, ["al", "su"], s, x - 4, end - 18, y2 + 8, 155, 98) +
        packRow(pos, ["up"], s, x - 4, end - 18, y2 + 167, 155, 98);
    } else if (s.big) {
      c += laneRow(pos, "lane", x, y2 + 10, end - 24 - x, mh - 20, [...s.allies, ...uniq(s.ups)], 196);
    } else
      s.allies.forEach((a) => {
        c += put(a, x, y2 + 24, aw);
        x += aw + 14;
      });
    x += 12;
    const pm = s.perm || [];
    if (pm.length)
      pm.forEach((u, i) => {
        const w = Math.min(150, (end - 20 - x - (pm.length - 1) * 8) / pm.length);
        c += put({ fs: 12, tag: "Campaign", tagbg: "#fff", ...u }, x + i * (w + 8), y2 + 236, w, 80, 1);
      });
    if (s.big || s.pk);
    else if (s.ups.length > 5) {
      const h = (mh - 52) / 2,
        w = h * 0.697,
        n = Math.ceil(s.ups.length / 2);
      s.ups.forEach(
        (u, i) =>
          (c += put(
            { ...u, id: u.c + (s.ups.findIndex((x) => x.c == u.c) < i ? "b" : "") },
            x + (i % n) * (w + 12),
            y2 + 20 + ((i / n) | 0) * (h + 12),
            w,
          )),
      );
    } else {
      const w = Math.min(133, (end - 24 - x - 40) / 5);
      s.ups.forEach(
        (u, i) =>
          (c += put(
            { ...u, id: u.c + (s.ups.findIndex((x) => x.c == u.c) < i ? "b" : "") },
            x + i * (w + 10),
            y2 + 24,
            w,
          )),
      );
    }
    c +=
      K(pos, "pk", pile("player", end, y2 + 20, 84, s.dk[0], "deck"), [end, y2 + 20, 84, 120]) +
      K(pos, "pd", pile("player", end, y2 + 152, 84, s.dk[1], "used", s.dk[2]), [end, y2 + 152, 84, 120]);
    if (s.rolled && !s.mates) c += roll(s.rolled, W - g - 66, y2 + 4, 62, mh - 8);
    c += s.vp
      ? handW(s, 380, H - 160, 142, Math.min(118, 560 / Math.max(1, s.hand.length - 1)), pos)
      : s.talk
        ? handW(s, 652, H - 160, 142, Math.min(96, 384 / Math.max(1, s.hand.length - 1)), pos, { arc: 3 })
        : handW(
            s,
            W / 2 + (s.hand.length > 6 ? 34 : 0),
            H - 164,
            142,
            s.hand.length > 6 ? 96 : s.hand.length > 5 ? 104 : 122,
            pos,
          );
    c +=
      K(pos, "acts", box(0, 0, W, H, "z-index:19;pointer-events:none", acts(s, g, H - 92, 62, 18))) +
      (s.corner
        ? ""
        : K(
            pos,
            "end",
            box(
              0,
              0,
              W,
              H,
              "z-index:19;pointer-events:none",
              btn(W - g - 190, H - 70, 190, 56, s.end, { red: 1, fs: s.end.length > 9 ? 23 : 30 }) +
                btn(W - g - 282, H - 68, 78, 50, "Undo"),
            ),
          ));
    pos.vil = pos[VC(s)];
    pos.hero = pos[s.hero.c];
    return { bg, top: K(pos, "top", top(W, 48, { phase: s.phase, log: LG(s, 0), rd: s.rd })), cards: c, pos, W, H };
  }
  const nt = (x, y, t) =>
    `<span style="position:absolute;left:${r(x)}px;top:${r(y)}px;background:#000a;border-radius:6px;padding:5px 10px;font-weight:700;font-size:13px;white-space:nowrap">${t}</span>`;
  function acts(s, x, y, b, gap) {
    let c = "";
    s.acts.forEach(
      ([l, v], i) =>
        (c += burst(x + i * (b + gap), y, b, l, v, { off: l == "Defend" ? !s.defOn : s.actsOff, stat: l == "Defend" })),
    );
    return c + (s.flip ? btn(x + s.acts.length * (b + gap) + 4, y + 8, 98, 46, s.flip, { fs: 12.5 }) : "");
  }
  function handW(s, cx, y, w, step, pos, o = {}) {
    const L = s.hand,
      n = L.length,
      hs = s.hs || {};
    if (s.backs)
      return Array.from({ length: n }, (_, i) => {
        const k = i - (n - 1) / 2;
        return box(
          cx + k * step * 0.6 - w * 0.4,
          y + 20 + k * k * 3,
          w * 0.8,
          (w * 0.8) / 0.697,
          `transform:rotate(${k * 3}deg);border-radius:7px;overflow:hidden;box-shadow:0 6px 14px #0009`,
          `<img src="${U("back-player")}" alt="" style="width:100%;height:100%;display:block">`,
        );
      }).join("");
    return L.map((c, i) => {
      const k = i - (n - 1) / 2,
        h = hs[i] || {};
      const yy = y + k * k * (o.arc ?? 4) - (h.up || 0);
      const xx = cx + k * step - w / 2;
      pos["h" + i] = [xx, yy, w, w / 0.697];
      return h.gone
        ? ""
        : K(
            pos,
            "h" + i,
            card(c, xx, yy, w, {
              rot: k * (o.rot ?? 3) * (n > 5 ? 0.7 : 1) || 0.01,
              z: 20 + i,
              ring: h.ring,
              dim: h.dim,
            }),
          ) +
            (h.note
              ? box(
                  xx + 3,
                  yy + w * 0.42,
                  Math.min(step, w) - 6,
                  w < 90 ? 26 : 34,
                  `z-index:${20 + i};display:flex;align-items:center;justify-content:center;pointer-events:none;${k ? `transform:rotate(${k * (o.rot ?? 3) * (n > 5 ? 0.7 : 1)}deg)` : ""}`,
                  `<span data-note="1" style="background:${PAPER};color:${INK};border:2px solid ${INK};padding:${w < 90 ? "1px 3px" : "2px 7px"};font-weight:800;font-size:${w < 90 ? 10 : w < 110 ? 11.5 : 13}px;line-height:1.1;text-align:center">${h.note}</span>`,
                )
              : "") +
            (h.check
              ? box(
                  xx + w / 2 - 17,
                  yy - 15,
                  34,
                  34,
                  `z-index:60;border-radius:50%;background:${HEAL};border:3px solid #fff;display:flex;align-items:center;justify-content:center`,
                  '<svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="#fff" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9.5l4 4 8-9"/></svg>',
                )
              : "");
    }).join("");
  }
  /* ---- desktop Face-off ---- */
  const five = (s) => s.ups;
  function slabHero(s, L, W, H, clip, pos) {
    return s.hero.im == "h-peter" || s.hero.crop
      ? box(
          0,
          0,
          L,
          H,
          `clip-path:${clip};background:${INK}`,
          (H > 500
            ? s.hero.crop
              ? box(
                  0,
                  48,
                  L,
                  H * 0.63,
                  "overflow:hidden",
                  G.faceImg(s.hero.im, L, H * 0.63, 0.42, 0.2, 1),
                  "div",
                  'data-pic="1"',
                )
              : `<img src="${U("h-peter")}" alt="" style="position:absolute;left:0;top:0;width:100%;height:66%;object-fit:cover;object-position:46% 20%">`
            : s.hero.crop
              ? box(
                  0,
                  34,
                  L,
                  H - 34,
                  "overflow:hidden",
                  G.faceImg(s.hero.im, L, H - 34, 0.45, 0.34, 1.1),
                  "div",
                  'data-pic="1"',
                )
              : G.faceImg("h-peter", L, H, 0.45, 0.5, 1.55)) +
            `<div style="position:absolute;inset:0;background:linear-gradient(transparent ${H > 500 ? 38 : 45}%,${INK} ${H > 500 ? 64 : 90}%)"></div>`,
        )
      : slab(0, 0, L, H, clip, s.hero.im, INK, pos);
  }
  function BW(s) {
    const W = 1440,
      H = 900,
      L = 324,
      cut = 54,
      pos = {};
    let c = "",
      bg = scene(W, H);
    const full = `polygon(0 0,100% 0,calc(100% - ${cut}px) 100%,0 100%)`,
      rf = `polygon(${cut}px 0,100% 0,100% 100%,0 100%)`;
    const put = (o, x, y, w, h, t) => {
      pos[o.id || o.c] = [x, y, w, h || (LAND.has(o.c) ? w * 0.699 : w / 0.697)];
      const hh = h || (LAND.has(o.c) ? w * 0.699 : w / 0.697);
      return o.gone
        ? ""
        : K(
            pos,
            o.id || o.c,
            o.n != null
              ? pileT(o, x, y, w, hh)
              : o.att
                ? box(
                    0,
                    0,
                    W,
                    H,
                    "pointer-events:none",
                    withAtt({ ...o, flat: t }, x, y, w, hh, (o, x, y, w, h) =>
                      t ? tile(o.c, x, y, w, h, o) : card(o.c, x, y, w, { ...o, atk: 0 }),
                    ),
                  )
                : t
                  ? tile(o.c, x, y, w, h, o)
                  : card(o.c, x, y, w, { ...o, atk: 0 }),
          );
    };
    bg +=
      slabHero(s, L, W, H, full, "62% 30%") +
      ((s.vils || []).length == 1
        ? slab(W - L, 250, L, H - 250, `polygon(${r(cut * (1 - 250 / H))}px 0,100% 0,100% 100%,0 100%)`, s.vi, INK) +
          slab(
            W - L,
            48,
            L,
            250,
            `polygon(${r(cut * (1 - 48 / H))}px 0,100% 0,100% calc(100% - 46px),${r(cut * (1 - 298 / H))}px 100%)`,
            VI6[s.vils[0].c],
            INK,
          )
        : slab(W - L, 0, L, H, rf, s.vi || "v-rhino", INK, "62% 40%"));
    const y0 = H - 20,
      hr = s.hero;
    if (s.forms) s.forms.forEach((f, i) => (c += put(FI(f, i), 22 + i * 78, y0 - 352, 70)));
    const pm = s.perm || [];
    if (pm.length) {
      const w = Math.min(76, (252 - (pm.length - 1) * 6) / pm.length);
      pm.forEach((u, i) => (c += put({ ...u }, 22 + i * (w + 6), y0 - 250 - w / 0.697, w)));
    }
    c +=
      name(20, y0 - 232, L, hr.nm.length > 12 ? 40 : 52, hr.nm) +
      K(pos, "hbar", bar(22, y0 - 170, L * 0.7, 36, hr.v, hr.max, HEAL, "health", hr.hit), [
        22,
        y0 - 170,
        L * 0.7,
        36,
      ]) +
      (hr.tag
        ? box(
            0,
            0,
            0,
            0,
            "z-index:3",
            pill(L * 0.7 - hr.tag.length * 6, y0 - 186, hr.tag, hr.tagbg || "#fff", INK, 12.5),
          )
        : "") +
      (hr.exh
        ? K(pos, "hexh", box(20, y0 - 262, 120, 28, "", pill(0, 0, "Exhausted", "#fff", INK, 13)), [
            20,
            y0 - 262,
            120,
            28,
          ])
        : "");
    c += K(
      pos,
      "acts",
      box(
        0,
        0,
        W,
        H,
        "pointer-events:none",
        s.acts
          .map(([l, v], i) =>
            burst(20 + i * 80, y0 - 116, 66, l, v, { stat: l == "Defend", off: l == "Defend" ? !s.defOn : s.actsOff }),
          )
          .join(""),
      ),
    );
    if (s.flip) c += btn(22, y0 - 26, 214, 40, s.flip.replace("<br>Peter", " Peter Parker").replace("<br>", " "));
    const vx = W - L + cut + 6,
      vw = L - cut - 26,
      vy = H - 96 - (s.vp ? 46 : 0);
    c +=
      box(
        vx,
        62,
        vw,
        30,
        "display:flex;justify-content:flex-end",
        `<span style="background:${INK};padding:4px 12px;font-weight:800;font-size:13px;transform:skewX(-8deg)">Stage I</span>`,
      ) +
      name(
        vx - 26,
        vy - 250 + (N[VC(s)].length > 12 ? 14 : 0),
        vw + 26,
        Math.min(N[VC(s)].length > 6 ? 48 : 56, (vw + 26) / (N[VC(s)].length * 0.44)),
        N[VC(s)],
        1,
      ) +
      K(pos, "vbar", bar(vx, vy - 184, vw, 36, s.vil.v, s.vil.max, FOE, "health"), [vx, vy - 184, vw, 36]) +
      burst(W - 26 - 140, vy - 134, 62, "Scheme", s.vsch ?? 1, { stat: 1 }) +
      K(pos, "vatk", burst(W - 26 - 62, vy - 134, 62, "Attack", s.vatk || 5, { stat: 1 }), [W - 88, vy - 134, 62, 80]);
    pos.vil = [W - L + cut, 250, L - cut, 340];
    pos.hero = [0, 480, L - cut, 150];
    const fx = L + 4,
      fw = W - 2 * L - 8,
      q = 14;
    let y = 60;
    const sd = [...s.sides.map((d) => ({ ...d, max: d.max || -1, col: AMB, label: "threat" })), ...(s.envs || [])],
      ns = sd.length,
      m1 = ns > 1 ? fw * (ns > 3 ? 0.27 : 0.36) : fw * 0.56,
      sw = (fw - m1 - q * ns) / ns;
    c += put({ c: s.ms || "01097", ...thr(s), col: AMB, label: "threat", fs: 15, dim: s.dimMain }, fx, y, m1, 92, 1);
    sd.forEach(
      (d, i) =>
        (c += put(
          { ...d, label: ns > 3 ? "" : d.label, fs: ns > 1 ? 12 : 14 },
          fx + m1 + q + i * (sw + q),
          y,
          sw,
          92,
          1,
        )),
    );
    y = 170;
    const lane = 250,
      ch = 226,
      cwf = 157;
    const lb = (a, b, cl) =>
      box(
        fx - 20,
        y - 6,
        fw + 40,
        lane - 2,
        `background:linear-gradient(${a}deg,transparent,${b}3d 70%,${b}60);clip-path:${cl}`,
      );
    c += lb(90, "#d92a3f", "polygon(0 0,100% 0,97% 100%,3% 100%)");
    c +=
      K(pos, "ek", pile("encounter", fx + 2, y + 8, 68, s.ek[0], "deck"), [fx + 2, y + 8, 68, 98]) +
      K(pos, "ed", pile("encounter", fx + 2, y + 118, 68, s.ek[1], "used", s.ek[2]), [fx + 2, y + 118, 68, 98]);
    const nm = s.minions.length,
      vo = s.vils || [];
    if (vo.length == 1) {
      const v = vo[0];
      pos[v.c] = [W - L + 58, 192, vw + 14, 74];
      c += K(
        pos,
        v.c,
        box(
          W - L + 58,
          192,
          vw + 14,
          74,
          "",
          name(0, 2, vw + 8, Math.min(32, (vw + 8) / (N[v.c].length * 0.46)), N[v.c], 1) +
            bar(8, 38, vw, 26, v.v, v.max, FOE, "health"),
        ),
      );
    } else {
      const nc = vo.length > 3 ? 2 : 1,
        rw = Math.ceil(vo.length / nc);
      vo.forEach((v, i) => {
        const h = (226 - (rw - 1) * 8) / rw,
          cl = (i / rw) | 0;
        c += put({ ...v, col: FOE, fs: 12 }, fx + 88 + cl * 166, y + 6 + (i % rw) * (h + 8), 158, h, 1);
      });
    }
    if (nm > 2) {
      const aw = 90;
      s.atts.forEach((a, i) => (c += put({ ...at(a), fs: 10 }, fx + 88 + i * (aw + 8), y + 22, aw, 200, 1)));
      c += lab(fx + 88, y - 2, s);
      const mx = fx + 88 + 2 * 98 + 8,
        w = (fx + fw - 6 - mx - (nm - 1) * 8) / nm;
      s.minions.forEach((m, i) => (c += put({ ...m, fs: w < 128 ? 11 : 12.5 }, mx + i * (w + 8), y + 6, w, 226, 1)));
    } else {
      const ex = fx + fw - nm * (cwf + q) + 6;
      s.minions.forEach((m, i) => (c += put(m, ex + i * (cwf + q), y + 8, cwf)));
      if (s.boost) {
        [...s.atts, { c: s.boost, id: "boost" }].forEach(
          (a, i, l) =>
            (c += put(
              {
                ...at(a),
                ...(i == l.length - 1 && s.boost != "back-encounter" ? { tag: "Boost", tagbg: "#b9a6f2" } : {}),
              },
              ex - 346 + i * 114,
              y + 26,
              106,
            )),
        );
        c += K(pos, "lab", lab(ex - 346, y + 2, s));
      } else {
        s.atts.forEach((a, i) => (c += put(at(a), ex - 300 + i * 145, y + 26, 133)));
        c += K(pos, "lab", lab(ex - 300, y + 2, s));
      }
    }
    y += lane + 10;
    c += lb(270, "#2471b8", "polygon(3% 0,97% 0,100% 100%,0 100%)");
    const nu = s.ups.length;
    x = fx + 8;
    if (s.pk) {
      c +=
        packRow(pos, ["al", "su"], s, fx + 2, fx + fw - 84, y - 1, 118, 79, 1) +
        packRow(pos, ["up"], s, fx + 2, fx + fw - 84, y + 119, 118, 79, 1);
    } else if (s.big) {
      c += laneRow(pos, "lane", fx + 8, y, fw - 90, lane - 8, [...s.allies, ...uniq(s.ups)], 162);
    } else if (nu > 5) {
      const w = 112;
      s.allies.forEach((a) => {
        c += put({ ...a, fs: 11.5 }, x, y + 6, w, 226, 1);
        x += w + 8;
      });
      x += 8;
      const n = Math.ceil(nu / 2),
        end = fx + fw - 68 - 6,
        uw = (end - 14 - x - (n - 1) * 8) / n;
      s.ups.forEach(
        (u, i) =>
          (c += put(
            { ...u, id: u.c + (s.ups.findIndex((x) => x.c == u.c) < i ? "b" : "") },
            x + (i % n) * (uw + 8),
            y + 6 + ((i / n) | 0) * 117,
            uw,
            109,
            1,
          )),
      );
    } else {
      s.allies.forEach((a) => {
        c += put(a, x, y + 8, cwf);
        x += cwf + q;
      });
      x += 6;
      const w = 76;
      s.ups.forEach(
        (u, i) =>
          (c += put(
            { ...u, id: u.c + (s.ups.findIndex((x) => x.c == u.c) < i ? "b" : "") },
            x + (i % 3) * (w + 14),
            y + 8 + ((i / 3) | 0) * 117,
            w,
          )),
      );
    }
    c +=
      K(pos, "pk", pile("player", fx + fw - 74, y + 8, 68, s.dk[0], "deck"), [fx + fw - 74, y + 8, 68, 98]) +
      K(pos, "pd", pile("player", fx + fw - 74, y + 118, 68, s.dk[1], "used", s.dk[2]), [
        fx + fw - 74,
        y + 118,
        68,
        98,
      ]);
    c += s.vp
      ? handW(s, 578, H - 172, 138, Math.min(110, 470 / Math.max(1, s.hand.length - 1)), pos)
      : handW(s, W / 2, H - 180, 138, s.hand.length > 5 ? 100 : 122, pos);
    if (s.rolled && !s.mates) c += roll(s.rolled, L + 16, H - 72, 196, 48, 1);
    const ew = 250;
    c += s.corner
      ? ""
      : K(
          pos,
          "end",
          box(
            0,
            0,
            W,
            H,
            "z-index:30;pointer-events:none",
            btn(W - ew - 20, H - 74, ew, 58, s.end, { red: 1, fs: s.end.length > 9 ? 26 : 32 }) +
              btn(W - ew - 94, H - 70, 66, 50, "Undo"),
          ),
        );
    return {
      bg,
      top: K(pos, "top", top(W, 48, { phase: s.phase, log: LG(s, 0), rd: s.rd })),
      cards: c,
      pos,
      W,
      H,
      face: 1,
    };
  }
  let x = 0;
  const lab = (a, b, s = {}) =>
    !s.atts || !s.atts.length || N[VC(s)].length > 14
      ? ""
      : box(
          a,
          b,
          240,
          20,
          "font-weight:800;font-size:13px;color:#ffc9cf;line-height:20px;white-space:nowrap",
          "Attached to " + N[VC(s)],
        );
  /* ---- phones ---- */
  // phones: environments join the scheme row; campaign cards share one stack that fans out
  const phS = (s) => ({
    ...s,
    sides: [...s.sides, ...(s.envs || []).map((e) => ({ ...e, env: 1 }))],
    envs: null,
    ups: (s.perm || []).length
      ? [
          ...s.ups,
          {
            ...s.perm[0],
            ...(s.perm.length > 1 ? { tag: s.ptag || "", tagbg: "#fff" } : {}),
            id: "perm",
            ...(s.perm.length > 1 ? { count: s.perm.length } : {}),
          },
        ]
      : s.ups,
  });
  // a row that scrolls sideways, with a count of what is out of sight
  function laneRow(pos, id, x, y, w, h, items, cw, tl) {
    const g = 10,
      q = tl ? 6 : 12,
      ch = tl ? h - 4 : Math.min(h - 16, cw / 0.697),
      W = tl ? cw : ch * 0.697;
    pos[id] = [x, y, w, h];
    const vis = Math.floor((w + q) / (W + q)),
      left = items.slice(vis),
      rd = left.filter((a) => !a.exh).length;
    return K(
      pos,
      id,
      box(
        x,
        y,
        w,
        h,
        "",
        `<div data-lane="1" tabindex="0" style="position:absolute;inset:0;overflow-x:auto;overflow-y:hidden;scrollbar-width:none;-webkit-mask:linear-gradient(90deg,#000 calc(100% - 46px),#0003);mask:linear-gradient(90deg,#000 calc(100% - 46px),#0003)"><div style="position:relative;width:${r(items.length * (W + q) + 34)}px;height:100%">${items
          .map((a, i) => {
            const X = i * (W + q) + (tl ? 0 : 6);
            return tl ? tile(a.c, X, 2, W, ch, { ...a, fs: 11 }) : card(a.c, X, 8, W, { ...a, atk: 0 });
          })
          .join(
            "",
          )}</div></div>${left.length ? `<div data-more="1" style="position:absolute;right:0;${tl ? "bottom:3px" : "top:42%"};background:${INK};border:2px solid ${AMB};color:#fff;border-radius:8px;padding:${tl ? "1px 5px" : "5px 9px"};font-weight:800;font-size:${tl ? 10.5 : 13}px;line-height:1.25;text-align:center;pointer-events:none;z-index:4">${left.length} more${rd ? `<br><span style="color:${AMB}">${rd} ready</span>` : ""}</div>` : ""}`,
      ),
    );
  }
  const short = (t) => ({ "Black Cat thwarted The Break-In! for 1": "Black Cat thwarted for 1" })[t] || t;
  function fit(list, x, y, w, h, q, cols, put, o = {}) {
    let c = "";
    const rows = Math.ceil(list.length / cols),
      tw = (w - (cols - 1) * q) / cols,
      th = (h - (rows - 1) * q) / rows;
    list.forEach(
      (t, i) =>
        (c += put(
          { ...t, ...(o.fs ? { fs: o.fs } : {}) },
          x + (i % cols) * (tw + q),
          y + ((i / cols) | 0) * (th + q),
          tw,
          th,
          1,
        )),
    );
    return c;
  }
  const uniq = (l) => l.map((u, i) => ({ ...u, id: u.id || u.c + (l.findIndex((x) => x.c == u.c) < i ? "b" : "") }));
  function putter(pos) {
    return (o, x, y, w, h) => {
      pos[o.id || o.c] = [x, y, w, h];
      if (o.gone) return "";
      if (o.n != null) return K(pos, o.id, pileT(o, x, y, w, h));
      if (o.att) o = { ...o, count: "+1" };
      return K(
        pos,
        o.id || o.c,
        h >= w / 0.697 + 4 && w >= 74 && !o.crop
          ? (() => {
              const cw = Math.min(w, (h - 8) * 0.697);
              return card(o.c, x + (w - cw) / 2, y + (h - cw / 0.697) / 2 - 2, cw, { ...o, atk: 0 });
            })()
          : tile(o.c, x, y, w, h, o),
      );
    };
  }
  const duoK = (b, x, y, w, h, k, pos, l) =>
    K(pos, l + "k", mini(b, x, y, w, h / 2 - 2, k[0], "deck"), [x, y, w, h / 2 - 2]) +
    K(pos, l + "d", mini(b, x, y + h / 2 + 2, w, h / 2 - 2, k[1], "used"), [x, y + h / 2 + 2, w, h / 2 - 2]);
  function AP(s, W = 375, H = 667) {
    s = phS(s);
    const R = s.sd ?? SIDE.r,
      X = (x, w) => (R ? W - x - w : x);
    const g = 8,
      topH = s.mates ? 78 : 40,
      ft = s.vp || 58,
      hh = s.vp ? (H < 700 ? 58 : 112) : s.drawer ? 0 : H < 700 ? 92 : 140,
      p = 8,
      q = 6,
      pos = {};
    const put = putter(pos);
    const av = H - topH - ft - hh - 20 - (s.drawer || 0),
      m1 = av * 0.5,
      y1 = topH + 2,
      y2 = y1 + m1 + 6,
      iw = W - 16;
    let bg = felt + mat(s.vm || "m-rhino", g, y1, iw, m1, "52% 40%") + mat(s.mat, g, y2, iw, m1, "86% 40%"),
      c = "";
    const in_ = m1 - 2 * p - q,
      a1 = in_ * 0.58,
      a2 = in_ * 0.42,
      ix = g + p,
      w0 = iw - 2 * p;
    const vw = w0 * 0.29;
    const t = (o, ...a) => put({ ...o, crop: H < 700 }, ...a);
    c += t(
      {
        c: VC(s),
        ...s.vil,
        col: FOE,
        atk: [
          ["SCH", s.vsch ?? 1, S],
          ["ATK", s.vatk || 5, A],
        ],
        fs: 13,
        ...(s.vilo || {}),
      },
      X(ix + w0 - vw, vw),
      y1 + p,
      vw,
      a1,
    );
    let x = ix,
      rw = w0 - vw - q;
    const ns = s.sides.length,
      many = ns > 1;
    const h1 = (a1 - q) / 2;
    c += t(
      { c: s.ms || "01097", ...thr(s), col: AMB, label: "threat", fs: 12, crop: 1, dim: s.dimMain },
      X(x, rw),
      y1 + p,
      rw,
      h1,
    );
    const atw = 58;
    const sideW = many ? rw : rw - 2 * atw - 2 * q;
    c += fit(
      s.sides.map((d) => ({ ...(d.env ? d : { ...d, max: d.max || -1, col: AMB }), fs: many ? 10 : 11, crop: 1 })),
      X(x, sideW),
      y1 + p + h1 + q,
      sideW,
      h1,
      q,
      ns,
      t,
    );
    const dw = many ? 48 : 58;
    const yb = y1 + p + a1 + q;
    let mx = ix;
    if (!many)
      c += fit(s.atts.map(at), X(x + rw - 2 * atw - q, 2 * atw + q), y1 + p + h1 + q, 2 * atw + q, h1, q, 2, t);
    else {
      c += fit(s.atts.map(at), X(ix, 44), yb, 44, a2, 4, 1, t);
      mx += 44 + q;
    }
    {
      const ml = [...(s.vils || []).map((v) => ({ ...v, col: FOE, crop: 1 })), ...s.minions];
      c += fit(
        ml.map((m) => ({ ...m, fs: ml.length > 2 ? 9.5 : 11 })),
        X(mx, ix + w0 - dw - q - mx),
        yb,
        ix + w0 - dw - q - mx,
        a2,
        q,
        ml.length,
        t,
      );
    }
    c += "" + duoK("encounter", X(ix + w0 - dw, dw), yb, dw, a2, s.ek, pos, "e");
    x = ix + vw + q;
    const yh = y2 + p,
      yu = yh + a1 + q;
    const hvw = w0 * 0.33,
      hx = ix + hvw + q;
    pos[s.hero.c] = [ix, yh, hvw, a1];
    if (!s.hero.gone)
      c += K(pos, s.hero.c, heroTile(s.hero.c, s.hero.im, s.hero.nm, ix, yh, hvw, a1, { ...s.hero, atk: s.hero.st }));
    const fw = s.forms ? (s.forms.length > 1 ? 46 : 62) : 0;
    if (s.forms)
      c += fit(
        s.forms.map((f, i) => ({ ...FI(f, i), crop: 1 })),
        hx,
        yh,
        fw,
        a1,
        4,
        1,
        t,
      );
    const hx2 = hx + (fw ? fw + q : 0);
    c += fit(s.pk ? s.al : s.allies, hx2, yh, ix + w0 - hx2, a1, q, (s.pk ? s.al : s.allies).length, t, {
      fs: (s.pk ? s.al : s.allies).length > 2 ? 10 : 11,
    });
    const nu = s.ups.length;
    c +=
      (s.pk
        ? (() => {
            const gw = w0 - dw - 2 * q,
              a = gw * 0.58;
            return gTile(pos, "up", s, ix, yu, a, a2) + gTile(pos, "su", s, ix + a + q, yu, gw - a, a2);
          })()
        : s.big
          ? laneRow(pos, "lane", ix, yu, w0 - dw - q, a2, uniq(s.ups), a2 * (H < 700 ? 0.95 : 0.8), 1)
          : fit(uniq(s.ups), ix, yu, w0 - dw - q, a2, q, nu > 5 ? Math.ceil(nu / 2) : nu, t)) +
      duoK("player", ix + w0 - dw, yu, dw, a2, s.dk, pos, "p");
    pos.hero = pos[s.hero.c];
    pos.vil = pos[VC(s)];
    c += footP(s, W, H, ft, hh, y2 + m1 + 6, pos);
    return {
      bg,
      top: K(pos, "top", top(W, 40, { phase: s.phase, log: short(LG(s, 1)), rd: s.rd })),
      cards: c,
      pos,
      W,
      H,
      ph: 1,
    };
  }
  function BP(s, W = 375, H = 667) {
    s = phS(s);
    if (s.forms) s = { ...s, ups: [...s.forms.map(FI), ...s.ups] };
    if (s.pk) s = { ...s, allies: s.al, ups: [] };
    const g = 8,
      q = 6,
      topH = s.mates ? 78 : 40,
      ft = s.vp || 58,
      vh = s.vp ? (H < 700 ? 112 : 170) : H < 700 ? 136 : 176,
      hh = s.vp ? (H < 700 ? 58 : 112) : s.drawer ? 0 : H < 700 ? 92 : 140,
      HH = topH + vh,
      half = W / 2,
      sl = 22,
      pos = {};
    const put = putter(pos);
    let bg = scene(W, H),
      c = "";
    const cl = `polygon(0 0,100% 0,calc(100% - ${2 * sl}px) 100%,0 100%)`;
    bg +=
      (s.hero.im == "h-peter" || s.hero.crop
        ? slabHero(s, half + sl - 2, W, HH, cl)
        : slab(0, 0, half + sl - 2, HH, cl, s.hero.im, INK, s.hero.im == "h-marvel" ? "50% 12%" : "50% 21%")) +
      slab(
        half - sl + 2,
        0,
        half + sl - 2,
        HH,
        `polygon(${2 * sl}px 0,100% 0,100% 100%,0 100%)`,
        s.vi || "v-rhino",
        INK,
        "70% 40%",
      );
    const by = HH - 28,
      pw = half - 16 - sl * 0.7;
    const chips = (x, a, rt) =>
      box(
        x,
        by - 26 * 1.12 - 26,
        pw + 6,
        22,
        `display:flex;gap:4px;justify-content:${rt ? "flex-end" : "flex-start"}`,
        a
          .map(
            ([l, v, b]) =>
              `<div style="background:${b};border:1.5px solid ${INK};border-radius:4px;padding:0 5px;display:flex;align-items:center;gap:3px;height:22px;box-sizing:border-box"><span style="font-weight:800;font-size:10.5px">${l}</span><span style="${B};font-size:17px;line-height:1">${v}</span></div>`,
          )
          .join(""),
      );
    const hr = s.hero;
    c +=
      chips(g + 2, hr.st) +
      name(g + 2, by - 29, pw + 30, hr.nm.length > 12 ? 22 : 26, hr.nm) +
      K(pos, "hbar", bar(g + 4, by, pw, 21, hr.v, hr.max, HEAL, "", hr.hit), [g + 4, by, pw, 21]) +
      (hr.tag && !hr.exh
        ? box(0, 0, 0, 0, "z-index:3", pill(g + 2, topH + 8, hr.tag, hr.tagbg || "#fff", INK, 10.5))
        : "") +
      (hr.exh
        ? K(pos, "hexh", box(g + 2, topH + 8, 90, 24, "", pill(0, 0, "Exhausted", "#fff", INK, 11)), [
            g + 2,
            topH + 8,
            90,
            24,
          ])
        : "") +
      K(
        pos,
        "vchips",
        box(
          0,
          0,
          W,
          HH,
          "pointer-events:none",
          chips(
            half + sl * 0.7 + g - 6,
            [
              ["SCH", s.vsch ?? 1, S],
              ["ATK", s.vatk || 5, A],
            ],
            1,
          ),
        ),
      ) +
      name(
        half + sl * 0.7 + g,
        by - 29 + (N[VC(s)].length > 12 ? 5 : 0),
        pw,
        Math.min(26, pw / (N[VC(s)].length * 0.445)),
        N[VC(s)],
        1,
      ) +
      K(pos, "vbar", bar(half + sl * 0.7 + g, by, pw, 21, s.vil.v, s.vil.max, FOE), [half + sl * 0.7 + g, by, pw, 21]);
    pos.hero = [0, topH, half - 6, vh];
    pos.vil = [half + 6, topH, half - 6, vh];
    let y = HH + q;
    const th = H < 700 ? 52 : 64,
      ns = s.sides.length,
      iw = W - 16,
      m1 = ns > 1 ? iw * 0.37 : (iw - q) * 0.58;
    c +=
      put(
        { c: s.ms || "01097", ...thr(s), col: AMB, label: ns > 1 ? "" : "threat", fs: 12, crop: 1, dim: s.dimMain },
        g,
        y,
        m1,
        th,
      ) +
      fit(
        s.sides.map((d) => ({ ...(d.env ? d : { ...d, max: d.max || -1, col: AMB }), crop: 1 })),
        g + m1 + q,
        y,
        iw - m1 - q,
        th,
        q,
        ns,
        put,
        { fs: ns > 1 ? 9.5 : 11 },
      );
    y += th + q;
    const end = H - ft - hh - (s.drawer || 0) - 6,
      colH = end - y,
      cw = (iw - 10) / 2,
      rx = W - g - cw;
    bg +=
      box(0, y - 3, W / 2 - 3, colH + 4, "background:linear-gradient(90deg,#2471b85c,#2471b824)") +
      box(W / 2 + 3, y - 3, W / 2 - 3, colH + 4, "background:linear-gradient(270deg,#d92a3f5c,#d92a3f24)");
    const mn = [...(s.vils || []).map((v) => ({ ...v, col: FOE, crop: 1 })), ...s.minions],
      nm = mn.length,
      na = s.allies.length,
      nu = s.ups.length;
    const r1 = nm > 2 ? colH * 0.66 : Math.min((colH - q) * 0.58, (cw - q) / 2 / 0.697 + 18),
      r2 = colH - r1 - q;
    const l1 = s.pk && na > 3 ? colH * 0.48 : na > 2 ? colH * 0.46 : r1,
      l2 = colH - l1 - q;
    c +=
      fit(
        s.allies.map((a) => ({ ...a, crop: na > 2 })),
        g,
        y,
        cw,
        l1,
        q,
        s.pk && na > 3 ? 2 : Math.max(2, na),
        put,
        { fs: na > 2 ? 9.5 : 11 },
      ) +
      fit(
        mn.map((m) => ({ ...m, crop: nm > 2 })),
        rx,
        y,
        cw,
        r1,
        q,
        2,
        put,
        { fs: nm > 2 ? 10.5 : 11 },
      );
    const cols = nu > 5 ? 4 : 3,
      tot = nu + 1,
      rows = Math.ceil(tot / cols),
      uw = (cw - (cols - 1) * q) / cols,
      uh = (l2 - (rows - 1) * q) / rows;
    if (s.pk) {
      const dh = Math.max(34, l2 * 0.24),
        gw = (cw - q) / 2;
      c +=
        gTile(pos, "up", s, g, y + l1 + q, gw, l2 - dh - q) +
        gTile(pos, "su", s, g + gw + q, y + l1 + q, gw, l2 - dh - q);
    } else if (s.big)
      c += laneRow(
        pos,
        "lane",
        g,
        y + l1 + q,
        cw,
        uh * (rows - 1) + q * (rows - 2),
        uniq(s.ups),
        (uh * (rows - 1) + q * (rows - 2)) * 0.8,
        1,
      );
    else
      uniq(s.ups).forEach(
        (u, i) =>
          (c += put({ ...u, crop: 1 }, g + (i % cols) * (uw + q), y + l1 + q + ((i / cols) | 0) * (uh + q), uw, uh)),
      );
    {
      const i = cols * rows - 1,
        left = cols * rows - nu;
      const xx = g + (nu % cols) * (uw + q);
      const pp = s.pk
        ? [g, y + l1 + q + l2 - Math.max(34, l2 * 0.24), cw, Math.max(34, l2 * 0.24)]
        : [xx, y + l1 + q + (rows - 1) * (uh + q), uw * left + q * (left - 1), uh];
      c += K(pos, "pk", mini("player", ...pp, s.dk[0] + " / " + s.dk[1], "deck, used", 16), pp);
      pos.pd = pp;
    }
    if (nm > 2)
      c +=
        fit(
          s.atts.map((a) => ({ ...at(a), crop: 1 })),
          rx,
          y + r1 + q,
          (cw - q) / 2,
          r2,
          q,
          2,
          put,
        ) + duo2(rx + (cw + q) / 2, y + r1 + q, (cw - q) / 2, r2, s.ek);
    else {
      const u = (r2 - q) / 2,
        a = (cw - q) / 2;
      s.atts.forEach((t, i) => (c += put({ ...at(t), fs: 11, crop: 1 }, rx + i * (a + q), y + r1 + q, a, u)));
      const ey = y + r1 + q + u + q;
      c +=
        K(pos, "ek", mini("encounter", rx, ey, a, u, s.ek[0], "deck"), [rx, ey, a, u]) +
        K(pos, "ed", mini("encounter", rx + a + q, ey, a, u, s.ek[1], "used"), [rx + a + q, ey, a, u]);
    }
    c += footP(s, W, H, ft, hh, end + 6, pos);
    return {
      bg,
      top: K(pos, "top", top(W, 40, { phase: s.phase, log: short(LG(s, 1)), rd: s.rd })),
      cards: c,
      pos,
      W,
      H,
      ph: 1,
      face: 1,
    };
  }
  const duo2 = (x, y, w, h, k) =>
    mini("encounter", x, y, (w - 6) / 2, h, k[0], "deck") +
    mini("encounter", x + (w + 6) / 2, y, (w - 6) / 2, h, k[1], "used");
  function footP(s, W, H, ft, hh, yy, pos) {
    let c = "";
    if (s.drawer) return "";
    const cor = s.corner;
    const n = s.hand.length,
      hw = H < 700 ? 76 : 98;
    c += handW(s, W / 2, yy + (H < 700 ? 4 : 8), hw, Math.min(hw * 0.95, (W - hw - 20) / (n - 1)), pos, {
      rot: 2.5,
      arc: n > 5 ? 1.2 : 2,
    });
    if (cor) return c;
    const y = H - ft;
    c += box(0, y, W, ft, `background:linear-gradient(transparent,#0e0c0a 12px);z-index:30`);
    let b = "",
      bx = 8;
    const by = y + 8,
      bh = 46,
      u = Math.floor((W - 40) * 0.158);
    const sb = (l, v, h, off) => {
      b += box(
        bx,
        by,
        u,
        bh,
        `background:${h};border:2px solid ${INK};box-shadow:0 0 0 1px #ffffff30;border-radius:7px;color:#fff;padding:0;cursor:pointer;${off ? "opacity:.45" : ""}`,
        `<span style="display:block;${B};font-size:21px;line-height:1">${v}</span><span style="display:block;font-weight:800;font-size:${l.length > 6 ? 10 : 11}px;line-height:1.1;${P}">${l}</span>`,
        "button",
        'type="button"',
      );
      bx += u + 6;
    };
    if (s.foot) s.foot.forEach((a) => sb(...a));
    else s.acts.filter((a) => a[0] != "Defend").forEach(([l, v]) => sb(l, v, HUE[l], s.actsOff));
    if (s.flip && !s.foot) sb("Flip", "&#8635;", "#3a332b");
    sb("Undo", "&#8630;", "#3a332b");
    bx += 4;
    b += btn(
      bx,
      by,
      W - bx - 12,
      bh,
      s.end == "End turn" && s.hero.c != "01001b"
        ? `End turn<span style="display:block;${P};letter-spacing:0;font-weight:800;font-size:11px">${coming(s)} attack${coming(s) == 1 ? "" : "s"} coming</span>`
        : s.end,
      { red: 1, fs: s.end.length > 9 ? 17 : 20 },
    );
    return c + K(pos, "end", box(0, 0, W, H, "z-index:31;pointer-events:none", b));
  }
  /* ---- overlays ---- */
  const L_ = (x, y, w, h, css, t, tag = "div", at = "") => box(x, y, w, h, `z-index:70;${css}`, t, tag, at);
  const veil = (o, a = 0.62) => L_(0, 0, o.W, o.H, `background:rgba(12,9,8,${a});z-index:60`, "");
  const kw = (k, t) =>
    `<div style="margin-bottom:9px;font-size:14px;line-height:1.4"><b style="font-weight:800">${k}.</b> ${t}</div>`;
  const flatbtn = (t, red) =>
    `<button type="button" style="min-height:46px;padding:0 18px;border:2px solid ${INK};background:${red ? RED : PAPER};color:${red ? "#fff" : INK};${red ? B + ";font-size:23px" : P + ";font-weight:800;font-size:14px"};cursor:pointer;flex:1 1 auto">${t}</button>`;
  function banner(o, title, sub, right, y, h = 64) {
    const { W } = o;
    return o.ph
      ? ""
      : L_(
          W / 2 - 370,
          y,
          740,
          h,
          `background:${AMB};color:${INK};border:3px solid ${INK};box-shadow:0 10px 26px #000a;display:flex;align-items:center;gap:18px;padding:0 16px 0 20px`,
          `<div style="flex:1;min-width:0"><div style="${B};font-size:27px;line-height:1.05">${title}</div><div style="font-size:14px;font-weight:600;line-height:1.3">${sub}</div></div>${right || ""}`,
        );
  }
  function sheet(o, h, title, sub, right) {
    return L_(
      0,
      o.H - h,
      o.W,
      h,
      `background:${AMB};color:${INK};box-shadow:0 -4px 0 ${INK};padding:11px 14px 12px;display:flex;flex-direction:column;gap:9px`,
      `<div><div style="${B};font-size:24px;line-height:1.05">${title}</div><div style="font-size:13px;font-weight:600;line-height:1.35;margin-top:3px">${sub}</div></div>${right}`,
    );
  }
  const pips = (n, m) =>
    `<div style="display:flex;gap:6px;align-items:center" aria-label="${n} of ${m} paid">${Array.from({ length: m }, (_, i) => `<span style="width:26px;height:26px;border-radius:50%;border:3px solid ${INK};box-sizing:border-box;background:${i < n ? INK : "transparent"}"></span>`).join("")}</div>`;
  const pop = (o, k, t, bg, fg = "#fff", dx = 0, dy = 0) => {
    const p = o.pos[k];
    const s = o.ph ? 26 : 46,
      w = o.ph ? 64 : 120;
    return L_(
      p[0] + p[2] / 2 - w / 2 + dx,
      p[1] + p[3] * 0.3 - s / 2 + dy,
      w,
      s * 1.35,
      `display:flex;align-items:center;justify-content:center;background:${bg};${star(12, 50, 40)};color:${fg};${B};font-size:${s}px;pointer-events:none`,
      t,
    );
  };
  // on the Face-off panels, marks sit above the name and the health bar glows, so faces stay clear
  const panelMark = (o, k, inner) => {
    const h = k == "hero",
      b = o.pos[h ? "hbar" : "vbar"];
    return (
      L_(
        b[0] - 3,
        b[1] - 3,
        b[2] + 6,
        b[3] + 6,
        `border:3px solid ${AMB};transform:skewX(-8deg);pointer-events:none`,
        "",
      ) +
      (o.ph
        ? L_(
            h ? 10 : o.W / 2 + 30,
            48,
            o.W / 2 - 40,
            28,
            `display:flex;justify-content:${h ? "flex-start" : "flex-end"};pointer-events:none`,
            inner,
          )
        : L_(
            h ? 20 : o.W - 250,
            b[1] - (h ? 96 : 104),
            230,
            34,
            `display:flex;justify-content:${h ? "flex-start" : "flex-end"};pointer-events:none`,
            inner,
          ))
    );
  };
  const chip = (o, k, t, bg = "#fff") => {
    if (o.face && (k == "hero" || k == "vil"))
      return panelMark(
        o,
        k,
        `<span style="background:${bg};color:${INK};border:2px solid ${INK};padding:1px 8px;font-weight:800;font-size:${o.ph ? 11 : 14}px;line-height:1.5;white-space:nowrap;transform:skewX(-8deg);align-self:center">${t}</span>`,
      );
    const p = o.pos[k];
    return L_(
      p[0],
      p[1] + p[3] * (o.ph && p[3] < 112 ? 0.27 : 0.42),
      p[2],
      24,
      "display:flex;justify-content:center;pointer-events:none",
      `<span style="background:${bg};color:${INK};border:2px solid ${INK};padding:1px 8px;font-weight:800;font-size:${o.ph ? 11 : 13}px;line-height:1.35;white-space:nowrap;transform:skewX(-8deg)">${t}</span>`,
    );
  };
  const small = (t) =>
    `<button type="button" style="height:44px;padding:0 18px;border:2px solid ${INK};background:transparent;color:${INK};${P};font-weight:800;font-size:14px;cursor:pointer">${t}</button>`;
  // prompts never sit on the cards: bottom-right corner on desktop, in place of the action bar on phones
  const corner = (o, t, sub, inner) =>
    L_(
      o.face ? 1066 : 1050,
      o.face ? 752 : 735,
      o.face ? 358 : 366,
      o.face ? 144 : 158,
      `background:${AMB};color:${INK};border:3px solid ${INK};box-shadow:0 10px 26px #000a;padding:${o.face ? 7 : 11}px 14px;display:flex;flex-direction:column;justify-content:space-between`,
      `<div><div style="${B};font-size:25px;line-height:1.05;white-space:nowrap">${t}</div>${sub ? `<div style="font-size:13.5px;font-weight:600;line-height:1.3;margin-top:4px">${sub}</div>` : ""}</div>${inner}`,
    );
  const strip = (o, pre, pad, t, sub, right) =>
    L_(
      0,
      o.H - 74,
      o.W,
      74,
      `background:${AMB};color:${INK};box-shadow:0 -3px 0 ${INK}`,
      pre +
        box(
          pad,
          0,
          o.W - pad - 10,
          74,
          "display:flex;align-items:center;gap:10px",
          `<div style="flex:1;min-width:0"><div style="${B};font-size:21px;line-height:1.05;white-space:nowrap">${t}</div><div style="font-size:12px;font-weight:600;line-height:1.25">${sub}</div></div>${right}<button type="button" style="height:46px;padding:0 12px;border:2px solid ${INK};background:transparent;color:${INK};${P};font-weight:800;font-size:13px;cursor:pointer">Cancel</button>`,
        ),
    );
  const F = { A: { w: AW, p: AP }, B: { w: BW, p: BP } };
  const C = JSON.parse(JSON.stringify([0])) && ((o) => JSON.parse(JSON.stringify(o)));
  const cp = (p) => [p[0] + p[2] / 2, p[1] + p[3] / 2],
    hOf = (c, w) => (LAND.has(c) ? w * 0.699 : w / 0.697);
  class Seq {
    constructor(L, ph, W, H, st, R) {
      this.R = R || (ph ? (s) => F[L].p(s, W, H) : (s) => F[L].w(s));
      Object.assign(this, { L, ph, W, H, face: L == "B", n: 0, t: 500, an: [], html: "" });
      this.s = st;
      this.o = this.R(st);
      this.cur = { ...this.o.pos._e };
      this.first = this.o;
      this.pos = this.o.pos;
    }
    id() {
      return this.px + ++this.n;
    }
    a(k, kf, d, t, ez, fill) {
      this.an.push([k, kf, Math.round(d), Math.round(t), ez || "", fill || ""]);
    }
    show(k, t) {
      this.a(k, [{ opacity: 1 }, { opacity: 1 }], 1, t, "", "forwards");
    }
    hide(k, t) {
      this.a(k, [{ opacity: 0 }, { opacity: 0 }], 1, t, "", "forwards");
    }
    // a layer sits exactly over the element it replaces and answers to the same name plus its own
    layer(own, x, y, w, h, z, inner, extra = "") {
      this.html += `<div data-k="${own}" style="position:absolute;left:${r(x)}px;top:${r(y)}px;width:${r(w)}px;height:${r(h)}px;opacity:0;pointer-events:none;${z ? `z-index:${z};` : ""}${extra}">${inner}</div>`;
      return own;
    }
    vis = {};
    set(fn, t = this.t, o = {}) {
      const s = C(this.s);
      fn(s);
      const n = this.R(s),
        e = n.pos._e,
        old = this.pos;
      for (const k of new Set([...Object.keys(this.cur), ...Object.keys(e)])) {
        if (o.keep && o.keep.includes(k)) {
          continue;
        }
        if (e[k] === this.cur[k]) continue;
        const prev = this.vis[k] || k;
        if (this.cur[k] && !(o.left || []).includes(k)) this.hide(prev, t + (e[k] ? 40 : 0));
        if (!e[k]) {
          delete this.cur[k];
          this.vis[k] = null;
          continue;
        }
        const p = n.pos[k] || [0, 0, this.W, this.H],
          id = this.id();
        const z = k[0] == "h" && k.length == 2 ? 20 + +k[1] : k == "end" ? 31 : 0;
        const inner = e[k].replace(` data-k="${k}"`, "");
        this.layer(
          id,
          ...p,
          z,
          `<div style="position:absolute;left:${r(-p[0])}px;top:${r(-p[1])}px;width:${this.W}px;height:${this.H}px">${inner}</div>`,
        );
        const q = old[k];
        if (this.cur[k] && q && (Math.abs(q[0] - p[0]) > 1 || Math.abs(q[1] - p[1]) > 1 || Math.abs(q[2] - p[2]) > 1)) {
          this.a(
            id,
            [
              {
                transform: `translate(${r(q[0] + q[2] / 2 - p[0] - p[2] / 2)}px,${r(q[1] + q[3] / 2 - p[1] - p[3] / 2)}px) scale(${r((q[2] / p[2]) * 100) / 100})`,
              },
              { transform: "none" },
            ],
            320,
            t,
            "cubic-bezier(.3,.8,.3,1)",
            "backwards",
          );
        }
        this.show(id, t);
        this.vis[k] = id;
        this.cur[k] = e[k];
      }
      this.s = s;
      this.pos = n.pos;
      return this;
    }
    cu(k) {
      k = this.al(k);
      return this.vis[k] || k;
    }
    al(k) {
      return this.face ? k : k == "hero" ? "01001a" : k == "vil" ? "01094" : k;
    }
    say(log, phase, t) {
      this.set((s) => {
        s.log = log;
        if (phase) s.phase = phase;
      }, t);
      return this;
    }
    P(k) {
      if (Array.isArray(k)) return k;
      if (this.face && (k == "hero" || k == "vil")) {
        const W = this.W;
        if (this.pos.sL) {
          const a = this.pos[k == "hero" ? "sL" : "sR"];
          return [a[0] + a[2] * 0.2, a[1] + a[3] * 0.3, a[2] * 0.55, a[2] * 0.65];
        }
        return this.ph
          ? [k == "hero" ? W * 0.13 : W * 0.63, 50, W * 0.24, 80]
          : k == "hero"
            ? [70, 250, 170, 200]
            : [W - 240, 250, 170, 200];
      }
      return this.pos[k];
    }
    wait(ms) {
      this.t += ms;
      return this;
    }
    // an aiming line from the source to its target
    aim(a, b, t, col = AMB, len = 620) {
      const p = cp(this.P(a)),
        q = cp(this.P(b)),
        dx = q[0] - p[0],
        dy = q[1] - p[1],
        l = Math.hypot(dx, dy) - (this.ph ? 14 : 26),
        h = this.ph ? 16 : 26;
      const k = this.id();
      this.layer(
        k,
        p[0],
        p[1] - h / 2,
        l,
        h,
        72,
        `<div style="position:absolute;left:0;top:${h * 0.32}px;right:${h * 0.8}px;height:${h * 0.36}px;background:repeating-linear-gradient(100deg,${col} 0 ${h * 0.7}px,transparent ${h * 0.7}px ${h}px);filter:drop-shadow(0 0 2px #000)"></div><div style="position:absolute;right:0;top:0;width:${h}px;height:${h}px;background:${col};clip-path:polygon(0 0,100% 50%,0 100%,25% 50%)"></div>`,
        `transform-origin:0 50%;transform:rotate(${r((Math.atan2(dy, dx) * 180) / Math.PI)}deg);`,
      );
      this.a(
        k,
        [
          { opacity: 1, clipPath: "inset(-10px 100% -10px 0)" },
          { opacity: 1, clipPath: "inset(-10px 0 -10px 0)", offset: 0.45 },
          { opacity: 1, clipPath: "inset(-10px 0 -10px 0)", offset: 0.85 },
          { opacity: 0, clipPath: "inset(-10px 0 -10px 100%)" },
        ],
        len,
        t,
        "ease-out",
      );
      return this;
    }
    mover(k, t, dur) {
      if (!(this.face && (k == "hero" || k == "vil"))) return this.cu(k);
      const p = this.P(k),
        id = this.id(),
        h = k == "hero";
      this.layer(
        id,
        ...p,
        76,
        `<div style="position:absolute;inset:0;transform:skewX(-8deg);overflow:hidden;border:${this.ph ? 3 : 5}px solid #fff;box-shadow:0 0 0 ${this.ph ? 2 : 3}px ${INK},0 16px 34px #000;box-sizing:border-box"><div style="position:absolute;inset:0 -12%;transform:skewX(8deg)">${G.faceImg(h ? "h-spider" : "v-rhino", p[2] * 1.24, p[3], 0.5, 0.42, h ? (this.ph ? 1.5 : 1.7) : 1.25)}</div></div>`,
      );
      this.a(id, [{ opacity: 0 }, { opacity: 1, offset: 0.12 }, { opacity: 1, offset: 0.86 }, { opacity: 0 }], dur, t);
      return id;
    }
    // wind up, dash to the target, hold on the hit, glide home. Returns the moment of the hit.
    lunge(k, target, t = this.t, o = {}) {
      const p = cp(this.P(k)),
        b = this.P(target),
        q = cp(b),
        dx = q[0] - p[0],
        dy = q[1] - p[1],
        l = Math.hypot(dx, dy) || 1,
        stop = Math.min(b[2], b[3]) * (o.near ?? 0.5),
        ex = dx - (dx / l) * stop,
        ey = dy - (dy / l) * stop,
        d = o.soft ? 1250 : 1050,
        m = this.mover(k, t - 120, d + 240);
      const wind = this.ph ? 10 : 26,
        rot = o.soft ? 0 : Math.max(-9, Math.min(9, dx / 60));
      const T = (x, y, s, g) => `translate(${r(x)}px,${r(y)}px) rotate(${r(g)}deg) scale(${s})`;
      this.a(
        m,
        [
          { transform: T(0, 0, 1, 0), zIndex: 76 },
          {
            transform: T((-dx / l) * wind, (-dy / l) * wind, 1.06, -rot),
            zIndex: 76,
            offset: 0.2,
            easing: o.soft ? "ease-in-out" : "cubic-bezier(.7,0,.9,.5)",
          },
          { transform: T(ex, ey, 1.02, rot), zIndex: 76, offset: o.soft ? 0.5 : 0.38 },
          { transform: T(ex, ey, 1.02, rot), zIndex: 76, offset: 0.6, easing: "cubic-bezier(.4,0,.2,1)" },
          { transform: T(0, 0, 1, 0), zIndex: 76 },
        ],
        d,
        t,
        "ease-out",
      );
      return t + d * (o.soft ? 0.5 : 0.38);
    }
    hit(k, t, txt, bg, o = {}) {
      const p = this.P(k),
        panel = this.face && (k == "hero" || k == "vil");
      const c = cp(p),
        w = o.w || (this.ph ? 74 : 150),
        id = this.id();
      this.layer(
        id,
        c[0] - w / 2,
        c[1] - w * 0.36 - (o.up || 0),
        w,
        w * 0.72,
        82,
        `<div style="position:absolute;inset:0;background:${INK};${star(12, 50, 39)}"></div><div style="position:absolute;inset:4%;background:${bg};${star(12, 50, 39)};display:flex;align-items:center;justify-content:center;color:${o.fg || "#fff"};${B};font-size:${o.fs || (this.ph ? 28 : 56)}px;white-space:nowrap">${txt}</div>`,
      );
      this.a(
        id,
        [
          { opacity: 1, transform: "scale(.2) rotate(-14deg)" },
          { opacity: 1, transform: "scale(1.18) rotate(4deg)", offset: 0.14 },
          { opacity: 1, transform: "scale(1)", offset: 0.24 },
          { opacity: 1, transform: "scale(1)", offset: 0.8 },
          { opacity: 0, transform: "translateY(-22px) scale(1)" },
        ],
        o.len || 1050,
        t,
        "ease-out",
      );
      if (!o.calm) {
        const f = this.id();
        this.layer(f, ...p, 78, "", "background:#fff;border-radius:8px;");
        this.a(f, [{ opacity: 0.75 }, { opacity: 0 }], 220, t);
        if (!panel) {
          const z = this.ph ? 4 : 8;
          this.a(
            this.cu(k),
            [0, -z, z, -z * 0.6, z * 0.6, 0].map((x) => ({ transform: `translateX(${x}px)` })),
            300,
            t,
          );
        } else
          this.a(
            "board",
            [0, -6, 6, -3, 3, 0].map((x) => ({ transform: `translateX(${this.ph ? x / 2 : x}px)` })),
            260,
            t,
          );
      }
      return this;
    }
    // a loose card flying through stops: [x,y,w,ms to get there, hold]
    fly(c, stops, t = this.t, o = {}) {
      const big = Math.max(...stops.map((s) => s[2])),
        h = hOf(c, big),
        id = this.id(),
        [x0, y0] = stops[0];
      const img = (n, k, op = "") =>
        `<img data-k="${k}" src="${U(n)}" alt="" style="position:absolute;inset:0;width:100%;height:100%;border-radius:${r(Math.min(big, h) * 0.045)}px;box-shadow:0 0 0 2px ${INK},0 14px 30px #000a;${op}">`;
      const f1 = this.id(),
        f2 = this.id();
      const inner = o.back ? img(c, f2, "transform:scaleX(0)") + img("back-" + o.back, f1) : img(c, f2);
      this.layer(id, -big / 2, -h / 2, big, h, o.z || 80, inner);
      let tot = stops.reduce((a, s, i) => a + (i ? s[3] : 0) + (s[4] || 0), 0) || 1,
        at = 0;
      const kf = [];
      stops.forEach((s, i) => {
        if (i) at += s[3];
        const f = {
          transform: `translate(${r(s[0])}px,${r(s[1])}px) rotate(${s[5] || 0}deg) scale(${Math.round((s[2] / big) * 1000) / 1000})`,
          opacity: s[6] ?? 1,
          offset: Math.min(1, at / tot),
          easing: s[7] || "cubic-bezier(.4,0,.3,1)",
        };
        kf.push(f);
        if (s[4]) {
          at += s[4];
          kf.push({ ...f, offset: Math.min(1, at / tot) });
        }
      });
      kf[kf.length - 1].offset = 1;
      this.a(id, kf, tot, t, "", "forwards");
      if (!o.stay) this.hide(id, t + tot);
      if (o.flipAt != null) {
        this.a(f1, [{ transform: "scaleX(1)" }, { transform: "scaleX(0)" }], 150, t + o.flipAt, "ease-in", "forwards");
        this.a(
          f2,
          [{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }],
          190,
          t + o.flipAt + 150,
          "ease-out",
          "forwards",
        );
      }
      return { id, end: t + tot };
    }
    at(k, w) {
      const p = this.pos[k];
      return [...cp(p), w || Math.min(p[2], p[3] * 0.697)];
    }
    panel(t, title, sub, step, o = {}) {
      const id = this.id(),
        c = o.calm ? INK : AMB,
        f = o.calm ? "#fff" : INK;
      const dots = step
        ? `<div style="display:flex;gap:${this.ph ? 4 : 5}px;${this.ph ? "width:118px;flex-wrap:wrap;justify-content:flex-end" : ""}">${(this.ph ? ["1", "2", "3", "4"] : ["Threat", "Attacks", "Deal", "Reveal"]).map((n, i) => `<span style="${this.ph ? `width:24px;height:24px;${B};font-size:17px` : `flex:1;height:26px;font-weight:800;font-size:13px`};display:flex;align-items:center;justify-content:center;border:2px solid ${f};background:${i + 1 == step ? RED : i + 1 < step ? f : "transparent"};color:${i + 1 == step ? "#fff" : i + 1 < step ? c : f};box-sizing:border-box;transform:skewX(-8deg)">${n}</span>`).join("")}</div>`
        : "";
      const p = this.ph
        ? [0, this.H - (o.h || 74), this.W, o.h || 74]
        : this.face
          ? [1066, 752, 358, 144]
          : [1050, 735, 366, 158];
      const head = `<div style="flex:1;min-width:0"><div style="${B};font-size:${this.ph ? 22 : 26}px;line-height:1.05;white-space:nowrap">${title}</div><div style="font-size:${this.ph ? 12.5 : 14}px;font-weight:600;line-height:1.3;margin-top:3px">${sub}</div></div>`;
      this.layer(
        id,
        ...p,
        64,
        `<div style="position:absolute;inset:0;box-sizing:border-box;background:${c};color:${f};${this.ph ? `border-top:3px solid ${INK};padding:0 12px;display:flex;align-items:center;gap:10px` : `border:3px solid ${INK};box-shadow:0 10px 26px #000a;padding:10px 14px 12px;display:flex;flex-direction:column;justify-content:space-between`};text-align:left">${o.html || head + ((this.ph && o.right) || "") + (this.ph ? dots : `<div>${o.right || ""}${dots}</div>`)}</div>`,
      );
      if (this.pn) this.hide(this.pn, t + 60);
      else
        this.a(
          id,
          [{ transform: `translateY(${p[3] + 14}px)` }, { transform: "none" }],
          260,
          t,
          "cubic-bezier(.2,.9,.3,1)",
          "backwards",
        );
      this.show(id, t);
      this.pn = id;
      return this;
    }
    unpanel(t) {
      if (this.pn) {
        this.a(this.pn, [{ transform: "none" }, { transform: "translateY(190px)" }], 240, t, "ease-in", "forwards");
        this.hide(this.pn, t + 240);
        this.pn = null;
      }
      return this;
    }
    out(k, pile, t, c) {
      const p = this.pos[k],
        [x, y] = cp(p);
      const w = this.ph ? Math.min(p[2], 62) : p[2];
      const q = this.at(pile);
      this.fly(
        c || k,
        [
          [x, y, w, 0, 0],
          [x, y - (this.ph ? 8 : 24), w * 1.06, 170, 60, -5],
          [q[0], q[1], q[2], 420, 0, 0],
        ],
        t,
        { z: 77 },
      );
      return t + 650;
    }
    banner(t, txt, len = 1300) {
      const id = this.id(),
        h = this.ph ? 84 : 150;
      this.layer(
        id,
        0,
        this.H * 0.4,
        this.W,
        h,
        90,
        `<div style="position:absolute;inset:0 -30px;background:${RED};border:solid ${INK};border-width:5px 0;transform:skewY(-3deg);display:flex;align-items:center;justify-content:center;color:#fff;${B};font-size:${this.ph ? 46 : 94}px;text-shadow:4px 4px 0 ${INK}">${txt}</div>`,
      );
      this.a(
        id,
        [
          { opacity: 1, transform: `translateX(-105%)` },
          { opacity: 1, transform: "none", offset: 0.2 },
          { opacity: 1, transform: "none", offset: 0.8 },
          { opacity: 1, transform: "translateX(105%)" },
        ],
        len,
        t,
        "cubic-bezier(.3,.7,.4,1)",
      );
      return this;
    }
  }
  const HP = (s, f) => {
      s.hero.v = f(s.hero.v);
    },
    big = (q) => (q.ph ? 150 : 230);
  const mid = (q) => (q.ph ? [q.W / 2, q.H * 0.56] : [q.W / 2, q.H * 0.72]);
  function playSeq(root, list) {
    (root._a || []).forEach((a) => a.cancel());
    root._a = [];
    if (!list) return;
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    for (const [k, kf, d, t, ez, fill] of list)
      for (const e of root.querySelectorAll('[data-k="' + k + '"]')) {
        const a = e.animate(kf, { duration: d, delay: t, easing: ez || "linear", fill: fill || "none" });
        root._a.push(a);
        if (calm) a.finish();
      }
  }

  // The villain phase as the player drives it: every beat waits, every choice is real.
  const RED_ = RED,
    ROWS = { Black: 0 };
  const nm = (k) =>
    ({
      hero: "Spider-Man",
      "01002": "Black Cat",
      "01059": "Jessica Jones",
      "01101": "Hydra Mercenary",
      "01102": "Sandman",
    })[k];
  const dockRect = (L, ph, W, H) =>
    ph ? [0, H - VPH, W, VPH] : L == "B" ? [866, 712, 558, 180] : [746, 731, 670, 162];
  const VPH = 158;
  const zc = (s, k) =>
    k == "hero" ? s.hero.c : k == "vil" ? "01094" : /^h\d$/.test(k) ? s.hand[+k[1]] : k.slice(0, 5);
  const STEPS = ["Threat", "Attacks", "Deal", "Reveal", "Round end"];
  const num = (t, c, f = "#fff") =>
    `<span style="background:${c};color:${f};border:2px solid ${INK};${B};font-size:19px;line-height:1;padding:3px 7px;transform:skewX(-8deg);flex:none">${t}</span>`;
  const row = (c, t, n = "") =>
    `<div style="padding:6px 0;border-bottom:1px solid #d9d0bb;display:flex;align-items:center;gap:11px;min-height:44px"><span style="position:relative;width:44px;height:44px;flex:none;box-shadow:0 0 0 2px ${INK};border-radius:5px;overflow:hidden">${art(c, 0, 0, 44, 44)}</span><span style="flex:1;min-width:0;font-size:14.5px;font-weight:600;line-height:1.3">${t}</span>${n}</div>`;
  class VP {
    constructor(el, L, ph, W, H, manual) {
      Object.assign(this, { el, L, ph, W, H, manual, auto: false, n: 0 });
      this.R = ph ? (s) => F[L].p(s, W, H) : (s) => F[L].w(s);
      el.innerHTML =
        '<div data-p="stage" style="position:absolute;inset:0"></div><div data-p="over" style="position:absolute;inset:0;z-index:71;pointer-events:none"></div>';
      this.stage = el.children[0];
      this.over = el.children[1];
      this.over.addEventListener("click", (e) => {
        const b = e.target.closest("[data-do]");
        if (b) this.press(b.dataset.do);
      });
      if (ph)
        el.addEventListener("click", (e) => {
          if (this.just) {
            this.just = 0;
            return;
          }
          if (e.target.closest("[data-do]") || this.z) return this.peek(null);
          const t = e.target.closest("[data-zoom],[data-card]"),
            c = t && (t.dataset.zoom || t.dataset.card);
          if (c && N[c] && !this.busy) IN[c] ? openInspect(this, c) : this.peek(c);
        });
      else
        el.addEventListener("click", (e) => {
          if (e.target.closest("[data-do]") || this.busy || this.ins) return;
          const t = e.target.closest("[data-zoom],[data-card]"),
            c = t && (t.dataset.zoom || t.dataset.card);
          if (c && IN[c] && SK["01094"] == null) {
            this.zoom(null);
            openInspect(this, c);
          }
        });
      if (!ph) {
        el.addEventListener("mouseover", (e) => this.hover(e));
        el.addEventListener("mouseleave", () => this.zoom(null));
      }
      this.reset();
    }
    reset() {
      clearTimeout(this.tm);
      clearTimeout(this.at);
      this.busy = null;
      const s = base();
      s.vp = this.ph ? VPH : 1;
      s.corner = 1;
      s.actsOff = 1;
      s.acts = [];
      s.flip = "";
      s.hero.exh = 0;
      s.phase = this.ph ? "Villain" : "Villain phase";
      s.log = "Waiting for you";
      s.hs = {};
      s.f = { step: 0, todo: ["01101", "01102"], dealt: [], rows: [] };
      this.s = s;
      this.hist = [];
      this.node = this.begin ? this.begin(s) : "gate";
      this.last = null;
      this.sheet = "";
      this.draw();
    }
    back() {
      if (this.busy) this.commit();
      const h = this.hist.pop();
      if (!h) return;
      clearTimeout(this.at);
      this.s = h.s;
      this.node = h.node;
      this.sheet = "";
      this.last = null;
      this.draw();
    }
    // run one beat: fn(q) adds its animations and returns the next stop
    go(fn) {
      clearTimeout(this.at);
      this.hist.push({ s: C(this.s), node: this.node });
      this.run(fn);
    }
    run(fn) {
      this.last = { s: C(this.s), fn, node: this.node };
      const s = C(this.s);
      if (!this.free) s.hs = Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map((i) => [i, { dim: 2 }]));
      [s.hero, ...s.allies, ...s.minions, ...s.ups].forEach((x) => (x.ring = 0));
      const q = new Seq(this.L, this.ph, this.W, this.H, s);
      q.px = "b" + ++this.n + "_";
      q.t = 60;
      q.dock = slot(this.L, this.ph, this.W, this.H);
      q.dk = this.ph;
      this.prep && this.prep(q);
      const next = fn(q);
      this.sheet = "";
      this.stage.innerHTML = fast(
        `<div data-k="board" style="position:absolute;inset:0">${flat(q.first)}${q.html}</div>`,
      );
      this.busy = { q, next };
      playSeq(this.stage, q.an);
      this.dock(true);
      if (!this.manual) this.tm = setTimeout(() => this.commit(), q.t + 80);
      return q.t + 80;
    }
    commit() {
      clearTimeout(this.tm);
      if (!this.busy) return;
      const { q, next } = this.busy;
      this.busy = null;
      this.s = q.s;
      this.node = next;
      if (this.s.hero.v <= 0) this.node = "lost";
      (this.stage._a || []).forEach((a) => a.cancel());
      this.stage._a = [];
      this.draw();
    }
    draw() {
      const nd = (this.nd = N_[this.node](this.s, this));
      this.tagHand(nd);
      this.o = this.R(this.s);
      this.stage.innerHTML = fast(`<div data-k="board" style="position:absolute;inset:0">${flat(this.o)}</div>`);
      this.dock();
      if (this.auto && !this.manual && nd.opts && nd.opts.length == 1 && !nd.hot && !nd.stop)
        this.at = setTimeout(() => this.press("o0"), 1700);
    }
    press(id) {
      if (id.startsWith("inspect:")) {
        this.just = 1;
        openInspect(this, id.slice(8));
        return;
      }
      if (id == "log") {
        this.sheet = this.sheet ? "" : "log";
        return this.dock(!!this.busy);
      }
      if (id == "auto") {
        this.auto = !this.auto;
        clearTimeout(this.at);
        if (this.busy) return this.dock(true);
        this.sheet = this.sheet;
        return this.draw();
      }
      if (id == "replay") {
        if (!this.last || this.busy) return;
        clearTimeout(this.at);
        this.s = this.last.s;
        this.node = this.last.node;
        this.nd = N_[this.node](this.s, this);
        if (this.ease) this.draw();
        return this.run(this.last.fn);
      }
      if (id == "skip") return this.commit();
      if (this.busy) return;
      const a = id[0] == "o" ? this.nd.opts[+id.slice(1)] : this.nd.hot[+id.slice(1)];
      if (!a) return;
      if (a.reset) return this.reset();
      if (a.back) return this.back();
      this.go(a.go);
    }
    tagHand(nd) {
      if (this.free) return;
      const tags = {
        "01003": "When hit",
        "01004": "On a treachery",
        "01061": "When threat lands",
        "01088": "Pays for cards",
        "01005": "Your turn",
        "01060": "Your turn",
      };
      const now = nd.now || [];
      this.s.hs = nd.free
        ? {}
        : Object.fromEntries(
            this.s.hand.map((c, i) => [
              i,
              now.includes("h" + i) ? { ring: 1, up: this.ph ? 0 : 18 } : { dim: 2, tag: tags[c] },
            ]),
          );
      const h = new Set((nd.hot || []).map((x) => x.k));
      const s = this.s;
      const g = (o, k) => {
        o.ring = h.has(k) ? 1 : 0;
      };
      g(s.hero, "hero");
      s.allies.forEach((a) => g(a, a.c));
      s.minions.forEach((a) => g(a, a.c));
      s.ups.forEach((u, i) => g(u, i == 1 ? u.c + "b" : u.c));
    }
    rect(k) {
      const o = this.o;
      if (o.face && (k == "hero" || k == "vil")) {
        return this.ph ? o.pos[k] : k == "hero" ? [0, 250, 270, 480] : o.pos[k];
      }
      return o.pos[k];
    }
    dock(run) {
      const nd = this.nd,
        { ph, L, W, H, s } = this,
        [x, y, w, h] = dockRect(L, ph, W, H);
      let c = "";
      const st = s.f.step;
      if (!run && nd.spot) c += this.spot(nd.spot);
      if (!run && this.sheet != "log" && nd.recap) c += this.recap();
      else if (this.node == "done" && !run) {
        this.over.innerHTML = fast(this.doneBar());
        return;
      } else {
        const info = run
          ? {
              title: this.busy.q.say_ || nd.title,
              text: this.busy.q.why || "",
              card: this.busy.q.dockCard || nd.card,
              cards: this.busy.q.dockCard ? null : nd.cards,
              opts: [],
            }
          : nd;
        const bt = (o, id, big, n) =>
          `<button type="button" data-do="${id}" style="pointer-events:auto;flex:${ph ? o.w || 1 : "1 1 " + (n > 2 ? "46%" : "100%")};min-width:0;min-height:${ph ? 48 : n > 1 ? 44 : 52}px;padding:2px ${ph || n > 2 ? 4 : 8}px;border:${big ? 3 : 2}px solid ${INK};background:${big ? RED : "#fff"};color:${big ? "#fff" : INK};cursor:pointer;line-height:1.12;text-align:center;${big ? `${B};font-size:${ph ? (o.t.length > 17 ? 18 : 22) : o.t.length > 16 ? 21 : 24}px` : `${P};font-weight:800;font-size:${ph ? (n > 3 ? 11.5 : 13.5) : 14}px`}">${o.t}${o.sub ? `<span style="display:block;${P};letter-spacing:0;font-weight:600;font-size:${ph ? (n > 3 ? 11 : 12) : 12.5}px;margin-top:1px">${o.sub}</span>` : ""}</button>`;
        const quiet = (t, id, ex = "") =>
          `<button type="button" data-do="${id}" style="pointer-events:auto;height:28px;padding:0 9px;border:2px solid ${INK};background:transparent;color:${INK};${P};font-weight:800;font-size:12.5px;cursor:pointer;white-space:nowrap;${ex}">${t}</button>`;
        const track = `<div style="display:flex;gap:4px;flex:1;min-width:0">${STEPS.map((n, i) => `<span style="${ph ? `flex:${i + 1 == st ? "3 1 0" : "1 1 0"};font-size:12.5px;height:22px` : `flex:1 1 auto;padding:0 6px;font-size:12.5px;height:28px`};box-sizing:border-box;display:flex;align-items:center;justify-content:center;border:2px solid ${INK};font-weight:800;white-space:nowrap;background:${i + 1 == st ? INK : i + 1 < st ? "#c98e0c" : "transparent"};color:${i + 1 == st ? "#fff" : INK}">${ph && i + 1 != st ? (i + 1 < st ? "&#10003;" : i + 1) : (i + 1 < st ? "&#10003; " : i + 1 + ". ") + n}</span>`).join("")}</div>`;
        const ch = ph ? 64 : h - 62,
          cw = ch * 0.697;
        const pics = (info.cards || [info.card]).filter(Boolean);
        const pic = pics.length
          ? `<div data-p="pics" style="flex:none;position:relative;width:${cw + (pics.length - 1) * (ph ? 12 : 20)}px;height:${ch}px">${pics
              .map(
                (p, i) =>
                  `<img ${p.startsWith("back") ? "" : `data-zoom="${p}"`} data-p="pic" src="${U(p)}" alt="${N[p] || "Facedown card"}" style="pointer-events:auto;position:absolute;left:${(pics.length - 1 - i) * (ph ? 12 : 20)}px;top:0;height:${ch}px;width:${r(cw)}px;object-fit:cover;border-radius:4px;box-shadow:0 0 0 2px ${INK}">`,
              )
              .reverse()
              .join("")}</div>`
          : "";
        const eq = info.eq ? this.eq(info.eq) : "";
        const words = `<div style="flex:1;min-width:0"><div style="${B};font-size:${ph ? (eq ? 20 : 21) : 25}px;line-height:1.05">${info.title}</div>${eq || `<div style="font-size:${ph ? 12.5 : 14}px;font-weight:600;line-height:1.3;margin-top:${ph ? 2 : 4}px">${(ph && info.short) || info.text}</div>`}</div>`;
        const n = info.opts.length,
          btns = run
            ? bt({ t: "Skip ahead" }, "skip", 0, 1)
            : info.opts.map((o, i) => bt(o, "o" + i, o.red, n)).join("");
        const rep = !run && this.last;
        c += ph
          ? `<div data-p="dock" style="pointer-events:auto;position:absolute;left:0;top:${y}px;width:${w}px;height:${h}px;box-sizing:border-box;background:${AMB};color:${INK};box-shadow:0 -4px 0 ${INK};padding:7px 10px 8px;display:flex;flex-direction:column;justify-content:space-between">${track}<div style="display:flex;gap:10px;align-items:center;height:64px">${pic}${words}</div><div style="display:flex;gap:6px">${btns}${rep && n < 4 ? `<button type="button" data-do="replay" aria-label="Show that again" style="pointer-events:auto;width:46px;height:48px;margin-left:auto;flex:none;border:2px solid ${INK};background:transparent;color:${INK};font-size:21px;font-weight:800;cursor:pointer;padding:0">&#8635;</button>` : ""}</div></div>`
          : `<div data-p="dock" style="pointer-events:auto;position:absolute;left:${x}px;top:${y}px;width:${w}px;height:${h}px;box-sizing:border-box;background:${AMB};color:${INK};border:3px solid ${INK};box-shadow:0 10px 26px #000a;padding:8px 10px 9px;display:flex;flex-direction:column;justify-content:space-between"><div style="display:flex;gap:6px">${track}${quiet("Again", "replay", rep ? "" : "opacity:.4")}${quiet("Auto: " + (this.auto ? "on" : "off"), "auto")}</div><div style="display:flex;gap:12px;align-items:stretch;height:${ch}px">${pic}${words}<div style="width:${L == "B" ? 196 : 262}px;flex:none;display:flex;flex-wrap:wrap;gap:6px;align-content:center;align-items:stretch">${btns}</div></div></div>`;
        if (ph)
          c += `<button type="button" data-do="log" aria-label="Game log" style="pointer-events:auto;position:absolute;left:${W - 90}px;top:0;width:42px;height:42px;border:0;background:transparent;cursor:pointer"></button>`;
        else
          c += `<button type="button" data-do="log" aria-label="Game log" style="pointer-events:auto;position:absolute;left:${W / 2 - 230}px;top:8px;width:460px;height:32px;border:0;background:transparent;cursor:pointer"></button>`;
        if (!run)
          (nd.hot || []).forEach((o, i) => {
            let p = this.rect(o.k);
            const hand = o.k[0] == "h" && o.k.length == 2;
            if (hand) p = [p[0], p[1], ph ? p[2] * 0.72 : p[2] * 0.75, Math.min(p[3], (ph ? y : H) - p[1])];
            c += `<button type="button" data-do="t${i}" data-zoom="${zc(this.s, o.k)}" aria-label="${o.a}" style="pointer-events:auto;position:absolute;left:${r(p[0])}px;top:${r(p[1])}px;width:${r(p[2])}px;height:${r(p[3])}px;border:0;background:transparent;cursor:pointer;padding:0"></button>`;
            if (o.chip) c += chip(this.o, o.k, o.chip).replace("z-index:70", "z-index:3");
          });
        if (!run && !nd.free && !nd.spot) c += this.tags(nd);
        if (this.sheet == "log") c += this.log();
      }
      this.over.innerHTML = fast(c);
      if (!run && nd.flip) {
        const e = [...this.over.querySelectorAll('[data-p="pic"]')].pop();
        if (e && e.animate)
          this.fl = e.animate([{ transform: "scaleX(0)" }, { transform: "none" }], {
            duration: 220,
            easing: "ease-out",
          });
      }
    }
    spot(x) {
      const q = { ph: this.ph, W: this.W, H: this.H },
        [cx, cy, w] = Seq.prototype.spotR.call(q);
      return this.spotHTML(x, cx, cy, w, [0, this.ph ? 42 : 48, this.W, this.H - (this.ph ? 42 + VPH : 48)]);
    }
    spotHTML(x, cx, cy, w, [wx, wy, ww, wh]) {
      const ph = this.ph,
        h = w / 0.697,
        hy = cy - h / 2 - (ph ? 42 : 62),
        fy = cy + h / 2 + (ph ? 10 : 16);
      return `<div style="pointer-events:auto;position:absolute;left:${wx}px;top:${wy}px;width:${ww}px;height:${wh}px;background:radial-gradient(ellipse at 50% 46%,#0b0807c4,#0b0807f2 70%)"></div><div style="position:absolute;left:${wx}px;width:${ww}px;top:${hy}px">${spotHead(x.h, ph, 1)}</div><button type="button" data-do="o0" aria-label="${x.i ? "Continue" : "Turn it over"}" style="pointer-events:auto;position:absolute;left:${r(cx - w / 2)}px;top:${r(cy - h / 2)}px;width:${r(w)}px;height:${r(h)}px;padding:0;border:0;background:none;cursor:pointer"><img src="${U(x.c)}" alt="${N[x.c] || "Facedown encounter card"}" style="width:100%;height:100%;display:block;border-radius:${r(w * 0.045)}px;box-shadow:0 0 0 2px ${INK},0 0 70px #f2b01e55,0 24px 60px #000"></button><div style="position:absolute;left:${wx}px;width:${ww}px;top:${fy}px;display:flex;flex-direction:column;align-items:center;gap:${ph ? 8 : 12}px">${spotFoot(x.f, ph, 1)}${x.i ? `<button type="button" data-do="inspect:${x.c}" style="pointer-events:auto;height:${ph ? 40 : 44}px;padding:0 20px;border:2px solid #fff;background:${INK};color:#fff;${P};font-weight:800;font-size:14px;cursor:pointer">Inspect</button>` : ""}</div>`;
    }
    tags(nd) {
      const hs = this.s.hs;
      return this.s.hand
        .map((c, i) => {
          const h = hs[i],
            p = this.o.pos["h" + i];
          if (!h) return "";
          const t = h.ring ? nd.nowTag || "Play now" : h.tag;
          if (this.ph && !h.ring) return "";
          return `<div style="position:absolute;left:${r(p[0] + (this.ph ? 2 : 0))}px;top:${r(p[1] - (this.ph ? 9 : 11))}px;display:flex"><span style="background:${h.ring ? AMB : INK};color:${h.ring ? INK : "#f4efe3"};border:2px solid ${h.ring ? INK : "#f4efe388"};padding:0 6px;font-weight:800;font-size:${this.ph ? 11 : 12}px;line-height:1.5;white-space:nowrap;transform:skewX(-8deg)">${t}</span></div>`;
        })
        .join("");
    }
    eq(list) {
      const ph = this.ph;
      return `<div style="display:flex;align-items:flex-start;gap:${ph ? 5 : this.L == "B" ? 3 : 6}px;margin-top:${ph ? 1 : 6}px">${list.map(([v, l, b, g], i) => `${g ? `<span style="font-weight:800;font-size:${ph ? 18 : 24}px;line-height:${ph ? 22 : 32}px">${g}</span>` : ""}<span style="text-align:center"><span style="display:inline-block;${B};font-size:${ph ? 18 : 25}px;line-height:1;color:#fff;background:${b};border:2px solid ${INK};padding:${ph ? 1 : 2}px ${ph ? 7 : 9}px;transform:skewX(-8deg)">${v}</span><span style="display:block;font-weight:800;font-size:${ph ? 10.5 : 11.5}px;line-height:1.2;margin-top:${ph ? 0 : 2}px;white-space:nowrap">${l}</span></span>`).join("")}</div>`;
    }
    panel(title, inner, foot) {
      const w = this.ph ? this.W : 420,
        t = this.ph ? 40 : 48;
      return `<div data-p="sheet" style="pointer-events:auto;position:absolute;left:${this.W - w}px;top:${t}px;width:${w}px;height:${this.H - t}px;box-sizing:border-box;background:${PAPER};color:${INK};padding:12px ${this.ph ? 14 : 20}px 14px;display:flex;flex-direction:column;z-index:9;${this.ph ? "" : `border-left:4px solid ${INK};box-shadow:-18px 0 40px #000a`}"><div style="${B};font-size:31px;line-height:1.1;margin-bottom:8px">${title}</div>${inner}<div style="margin-top:auto;padding-top:12px;display:flex;gap:10px">${foot}</div></div>`;
    }
    rows() {
      return `<div style="overflow:auto;flex:0 1 auto;min-height:0">${this.s.f.rows.map((x) => row(x[0], x[1], x[2] ? num(x[2], x[3], x[3] == AMB ? INK : "#fff") : "")).join("") || '<div style="font-size:15px;font-weight:600">Nothing has happened yet.</div>'}</div>`;
    }
    pb(t, id, red) {
      return `<button type="button" data-do="${id}" style="pointer-events:auto;height:50px;flex:${red ? 1.4 : 1};border:${red ? 3 : 2}px solid ${INK};background:${red ? RED : "transparent"};color:${red ? "#fff" : INK};${red ? B + ";font-size:24px" : P + ";font-weight:800;font-size:14px"};cursor:pointer;white-space:nowrap">${t}</button>`;
    }
    log() {
      return this.panel(
        "This villain phase",
        this.rows(),
        this.pb("Auto-play: " + (this.auto ? "on" : "off"), "auto") + this.pb("Back to it", "log", 1),
      );
    }
    recap() {
      const s = this.s;
      return this.panel(
        "Rhino's turn",
        `<div style="display:flex;gap:8px;padding-bottom:10px;border-bottom:3px solid ${INK}">${[
          ["You", s.hero.v + " / 10", HEAL],
          ["Threat", s.thr.v + " / 7", AMB],
          ["Rhino", s.vil.v + " / 14", FOE],
        ]
          .map(
            ([a, b, c]) =>
              `<div style="flex:1;background:${INK};color:#fff;padding:7px 10px;border-bottom:6px solid ${c}"><div style="font-weight:800;font-size:12.5px">${a}</div><div style="${B};font-size:23px;line-height:1.1">${b}</div></div>`,
          )
          .join("")}</div>` + this.rows(),
        this.pb("Start round 4", "o0", 1),
      );
    }
    doneBar() {
      return "";
    }
    hover(e) {
      const t = e.target.closest("[data-zoom],[data-card]");
      if (!t) return this.zoom(null);
      const c = t.dataset.zoom || t.dataset.card;
      if (!N[c] || this.busy) return this.zoom(null);
      this.zoom(c, t);
    }
    peek(c) {
      if (this.z) {
        this.z.remove();
        this.z = null;
      }
      if (!c) return;
      const land = LAND.has(c),
        w = land ? this.W - 28 : Math.min(300, this.W - 70),
        h = land ? w * 0.699 : w / 0.697,
        d = document.createElement("div");
      d.style.cssText = `position:absolute;inset:0;z-index:99;background:#0c0908d9;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px`;
      d.innerHTML = `<img src="${U(c)}" alt="${N[c]}" style="width:${w}px;height:${h}px;border-radius:13px;display:block"><button type="button" style="height:50px;padding:0 34px;border:3px solid ${INK};background:${RED};color:#fff;${B};font-size:24px;cursor:pointer">Close</button>`;
      this.el.appendChild(d);
      this.z = d;
    }
    zoom(c, t) {
      if (this.z) {
        this.z.remove();
        this.z = null;
      }
      if (!c) return;
      const R = this.el.getBoundingClientRect(),
        k = R.width / this.W,
        b = t.getBoundingClientRect(),
        land = LAND.has(c),
        w = land ? 420 : 300,
        h = land ? w * 0.699 : w / 0.697,
        x0 = (b.left - R.left) / k,
        x1 = (b.right - R.left) / k,
        y0 = (b.top - R.top) / k;
      if (x1 - x0 > w * 0.95) return;
      let x = x1 + 14;
      if (x + w > this.W - 8) x = x0 - w - 14;
      const y = Math.max(8, Math.min(this.H - h - 8, y0 - 40));
      const d = document.createElement("div");
      d.style.cssText = `position:absolute;left:${x}px;top:${y}px;width:${w}px;height:${h}px;z-index:99;pointer-events:none;border-radius:14px;overflow:hidden;box-shadow:0 0 0 3px ${INK},0 24px 60px #000`;
      d.innerHTML = `<img src="${U(c)}" alt="" style="width:100%;height:100%;display:block">`;
      this.el.appendChild(d);
      this.z = d;
    }
  }
  const slot = (L, ph, W, H) => {
    const [x, y, w, h] = dockRect(L, ph, W, H);
    const ch = ph ? 64 : h - 62,
      cw = ch * 0.697;
    return ph ? [10, y + 38, cw, ch] : [x + 13, y + h - 12 - ch, cw, ch];
  };
  const fast = (h) => h.replace(/<img /g, '<img decoding="sync" ');
  const note = (s, c, t, n, b) => {
    s.f.rows.push([c, t, n, b, s.f.step]);
  };
  const ready = (s) => [...(s.hero.exh ? [] : ["hero"]), ...s.allies.filter((a) => !a.gone && !a.exh).map((a) => a.c)];
  const hOf_ = (s, c) => s.hand.indexOf(c);
  const hpOf = (s, k) => s.allies.find((a) => a.c == k).v;
  // what an attack of n does if k defends: damage to the ally, damage to you
  const split = (s, k, n, over) =>
    k == "hero"
      ? [0, Math.max(0, n - 3)]
      : !k
        ? [0, n]
        : [Math.min(n, hpOf(s, k)), over ? Math.max(0, n - hpOf(s, k)) : 0];
  const shieldOpts = (s, atk, hi, over, pick) => {
    const rg = (a, b) => (a == b ? `${a}` : `${a} to ${b}`);
    return [...ready(s), null].map((k) => {
      const [a0, h0] = split(s, k, atk, over),
        [a1, h1] = split(s, k, atk + hi, over);
      const dead = k && k != "hero" && atk >= hpOf(s, k);
      return {
        k,
        name: k ? nm(k) : "No one",
        hurt: rg(h0, h1),
        h0,
        h1,
        dead,
        sub:
          k == "hero"
            ? h1
              ? `you take ${rg(h0, h1)}`
              : "no damage"
            : !k
              ? `you take ${rg(h0, h1)}`
              : dead
                ? h1
                  ? `you take ${rg(h0, h1)}`
                  : "defeated"
                : `takes ${rg(a0, a1)}`,
        go: (q) => pick(q, k),
      };
    });
  };
  const defNode = (list, ph, extra) => ({
    opts: list.map((o) => ({
      t: ph ? o.name.replace("Jessica Jones", "Jessica") : o.name,
      sub: ph
        ? o.k == "hero" || !o.k || o.h1
          ? o.h1
            ? `take ${o.hurt}`
            : "take 0"
          : o.dead
            ? "defeated"
            : o.sub
        : o.sub,
      go: o.go,
      full: o.name,
    })),
    pick: list.map((o) => o.k || ""),
    ask: "Pick who takes the hit",
    hot: list
      .filter((o) => o.k)
      .map((o) => ({
        k: o.k,
        a: `${o.name} defends`,
        chip:
          o.k == "hero"
            ? o.h1
              ? `Take ${o.hurt}`
              : "Take 0"
            : o.dead
              ? "Defeated"
              : o.sub[0].toUpperCase() + o.sub.slice(1),
        go: o.go,
      })),
    ...extra,
  });
  // an attack lands, whoever is in the way
  const land = (q, who, k, dmg, over, flip) => {
    const src = who;
    let t = q.t;
    const [a, h0] = split(q.s, k, dmg, over),
      h = flip ? 0 : h0;
    const target = k || "hero";
    if (flip) {
      const i = hOf_(q.s, "01003"),
        p = q.at("h" + i),
        m = mid(q),
        hr = q.P("hero"),
        g = cp(hr),
        d = q.at("pd");
      q.hide(q.cu("h" + i), t);
      const w = q.ph ? 120 : 200;
      q.fly(
        "01003",
        [
          [...p, 0, 0],
          [m[0], m[1], w, 300, 650],
          [g[0], g[1], q.ph ? 56 : 120, 240, 160],
          [d[0], d[1], d[2], 420, 0],
        ],
        t,
      );
      q.set((s) => {
        s.hand.splice(i, 1);
        s.dk = [s.dk[0], s.dk[1] + 1, "01003"];
        s.log = "Backflip: no damage to you|Backflip: 0 damage";
      }, t + 1000);
      note(q.s, "01003", "You played Backflip and took nothing");
      t += 1050;
    }
    q.aim(src, target, t, RED);
    const hit = q.lunge(src, target, t + 420, { near: 0.55 });
    const small_ = { w: q.ph ? 64 : 120 };
    if (k && k != "hero") {
      q.hit(k, hit, "-" + a, RED, small_);
      q.set((s) => {
        const x = s.allies.find((z) => z.c == k);
        x.v -= a;
        s.log = `${nm(k)} takes ${a}`;
      }, hit + 60);
      note(
        q.s,
        src == "vil" ? "01094" : src,
        `${src == "vil" ? "Rhino" : nm(src)} hit ${nm(k)}${q.s.allies.find((z) => z.c == k).v <= 0 ? ", who was defeated" : ""}`,
        "-" + a,
        RED,
      );
    }
    const at = k && k != "hero" ? hit + 650 : hit;
    if (h) {
      q.hit("hero", at, "-" + h, RED);
      q.set((s) => {
        s.hero.v = Math.max(0, s.hero.v - h);
        s.log = `You take ${h}`;
      }, at + 60);
      note(
        q.s,
        src == "vil" ? "01094" : src,
        k && k != "hero"
          ? `Overkill: the rest hit you`
          : `${src == "vil" ? "Rhino" : nm(src)} hit you${k ? ", you defended" : ""}`,
        "-" + h,
        RED,
      );
    } else if (!(k && k != "hero")) {
      q.hit("hero", at, flip ? "Dodged" : "Blocked", D, { calm: 1, fs: q.ph ? 17 : 32 });
      if (!flip) note(q.s, src == "vil" ? "01094" : src, `You blocked ${src == "vil" ? "Rhino" : nm(src)}`, "0", D);
    }
    let e = (h && k && k != "hero" ? at : hit) + 760;
    const x = k && k != "hero" && q.s.allies.find((z) => z.c == k);
    if (x && x.v <= 0) {
      q.out(k, "pd", e);
      q.set((s) => {
        s.allies.find((z) => z.c == k).gone = 1;
        s.dk = [s.dk[0], s.dk[1] + 1, k];
        s.log = `${nm(k)} is defeated`;
      }, e + 20);
      e += 750;
    }
    q.t = e;
    return e;
  };
  const guardUp = (q, k, src) => {
    const t = q.t;
    q.set((s) => {
      if (k == "hero") s.hero.exh = 1;
      else if (k) s.allies.find((a) => a.c == k).exh = 1;
      s.log = k ? `${nm(k)} defends` : "No one defends";
    }, t);
    if (k) q.hit(k, t, "Defends", D, { calm: 1, fs: q.ph ? 15 : 30, len: 1000 });
    q.aim(src, k || "hero", t + 300, RED, 800);
    q.t = t + 1150;
  };
  const afterRhino = (q) => {
    let t = q.t;
    const s = q.s;
    if (!q.dk && s.boost) q.out("boost", "ed", t, "01103");
    q.out("01099", "ed", t + (q.ph ? 0 : 140));
    q.set((s) => {
      s.boost = "";
      s.atts = [{ c: "01099", gone: 1 }, "01098"];
      s.vatk = 2;
      s.vilo = {
        atk: [
          ["SCH", 1, S],
          ["ATK", 2, A],
        ],
      };
      s.ek = [s.ek[0], s.ek[1] + 2, "01099"];
      s.log = "Charge is discarded|Charge discarded";
    }, t + 20);
    q.t = t + 900;
    return "order";
  };
  const drawCard = (q, c, t) => {
    const i = q.s.hand.length;
    q.set((s) => {
      s.hand = [...s.hand, c];
      s.dk = [s.dk[0] - 1, s.dk[1], s.dk[2]];
      s.log = "Spider-Sense: you draw 1|You draw 1";
    }, t);
    const k = "h" + i,
      p = q.at(k),
      d = q.at("pk");
    q.a(q.cu(k), [{ opacity: 0 }, { opacity: 0 }], 640, t, "", "forwards");
    q.show(q.cu(k), t + 642);
    q.fly(
      c,
      [
        [...d, 0, 0],
        [p[0], p[1] - (q.ph ? 30 : 70), p[2] * 1.05, 400, 90],
        [p[0], p[1], p[2], 180, 0],
      ],
      t,
      { back: "player", flipAt: 80 },
    );
    q.t = t + 800;
  };
  const dealBoost = (q) => {
    const t = q.t;
    if (q.dk) {
      const e = q.at("ek"),
        d = q.dock;
      q.fly(
        "back-encounter",
        [
          [...e, 0, 0],
          [d[0] + d[2] / 2, d[1] + d[3] / 2, d[2], 480, 120],
        ],
        t,
      );
      q.set((s) => {
        s.ek = [s.ek[0] - 1, s.ek[1], s.ek[2]];
        s.boost = "back-encounter";
        s.log = "A boost card is dealt facedown|Boost card dealt";
      }, t);
    } else {
      const e = q.at("ek");
      q.set((s) => {
        s.boost = "back-encounter";
        s.ek = [s.ek[0] - 1, s.ek[1], s.ek[2]];
        s.log = "A boost card is dealt facedown";
      }, t);
      const p = q.at("boost");
      q.a(q.cu("boost"), [{ opacity: 0 }, { opacity: 0 }], 560, t, "", "forwards");
      q.show(q.cu("boost"), t + 562);
      q.fly(
        "back-encounter",
        [
          [...e, 0, 0],
          [p[0], p[1], p[2], 560, 60],
        ],
        t,
      );
    }
    q.t = t + 760;
  };
  const minionTurn = (s, m) => "mdef";
  const nextMinion = (q) => {
    q.s.f.todo.shift();
    return q.s.f.todo.length ? "mdef" : "deal";
  };
  const cancelOpt = (s, go) => {
    const i = hOf_(s, "01004");
    return i < 0 || !payers(s, i).length
      ? null
      : {
          i,
          go: (q) => {
            q.t = 80;
            return "pay";
          },
        };
  };
  const payers = (s, skip) =>
    [
      ...s.ups.map((u, i) => (u.c == "01008" && u.count && !u.exh && !u.gone ? (i == 1 ? "01008b" : "01008") : 0)),
      ...s.hand.map((c, i) => (i != skip ? "h" + i : 0)),
    ].filter(Boolean);
  const doneCard = (q, c) => {
    const e = q.at("ed"),
      d = q.dock;
    q.fly(
      c,
      [
        [d[0] + d[2] / 2, d[1] + d[3] / 2, d[2], 0, 0],
        [...e, 480, 0],
      ],
      q.t,
    );
    q.s.f.dealt.shift();
    q.set((s) => {
      s.ek = [s.ek[0], s.ek[1] + 1, c];
    }, q.t + 460);
    q.t += 560;
    if (q.s.f.dealt.length) {
      q.toSpot();
      return "rev";
    }
    return "end";
  };
  const SAY = { "01104": "Rhino is about to heal", "01188": "You are about to lose an upgrade or support" };
  Object.assign(Seq.prototype, {
    // the spotlight: where a card is held up in the middle of the table [middle x, middle y, width]
    spotR() {
      const W = this.W,
        t = this.ph ? 42 : 48 / (this.k || 1),
        b = this.ph ? VPH : 0,
        h = this.H - t - b;
      const w = this.ph ? Math.min(250, (h - 150) * 0.697) : 310 / (this.k || 1);
      return [W / 2, t + h * (this.ph ? 0.47 : 0.48), w];
    },
    wash(t, len, on, off) {
      const id = this.id(),
        y = this.ph ? 42 : 48 / (this.k || 1);
      this.layer(
        id,
        0,
        y,
        this.W,
        this.H - y - (this.ph ? VPH : 0),
        83,
        "",
        "background:radial-gradient(ellipse at 50% 46%,#0b0807c4,#0b0807f2 70%);",
      );
      const e = Math.min(0.45, 320 / len);
      this.a(
        id,
        [{ opacity: on ? 1 : 0 }, { opacity: 1, offset: e }, { opacity: 1, offset: 1 - e }, { opacity: off ? 1 : 0 }],
        len,
        t,
        "",
        "forwards",
      );
    },
    word(t, len, y, html, on) {
      const id = this.id();
      this.layer(id, 0, y, this.W, 60, 85, html);
      this.a(
        id,
        [
          { opacity: on ? 1 : 0, transform: on ? "none" : "translateY(8px)" },
          { opacity: 1, transform: "none", offset: Math.min(0.4, 200 / len) },
          { opacity: 1, transform: "none" },
        ],
        len,
        t,
        "ease-out",
      );
    },
    head(t, len, txt, on) {
      const [, cy, w] = this.spotR();
      this.word(t, len, cy - w / 1.394 - (this.ph ? 42 : 62 / (this.k || 1)), spotHead(txt, this.ph, this.k || 1), on);
    },
    foot(t, len, txt, on) {
      const [, cy, w] = this.spotR();
      this.word(t, len, cy + w / 1.394 + (this.ph ? 10 : 16 / (this.k || 1)), spotFoot(txt, this.ph, this.k || 1), on);
    },
    // the number on the boost card flies to the villain's attack and a ring lands there
    badge(txt, x, y, t, hold, to) {
      const m = this.ph ? 1 : 1 / (this.k || 1),
        s = (this.ph ? 78 : 128) * m,
        p = cp(
          this.face ? (this.pos[this.ph ? "vchips" : "vatk"] && !this.ph ? this.pos.vatk : this.P(to)) : this.P(to),
        ),
        id = this.id();
      this.layer(
        id,
        x - s / 2,
        y - s / 2,
        s,
        s,
        86,
        `<div style="position:absolute;inset:0;background:${INK};${star(12, 50, 39)}"></div><div style="position:absolute;inset:4%;background:${S};${star(12, 50, 39)};display:flex;align-items:center;justify-content:center;color:#fff;${B};font-size:${s * 0.44}px">${txt}</div>`,
      );
      const T = hold + 520;
      this.a(
        id,
        [
          { opacity: 1, transform: "scale(.2) rotate(-20deg)" },
          { opacity: 1, transform: "scale(1.2) rotate(5deg)", offset: 0.1 },
          { opacity: 1, transform: "none", offset: 0.17 },
          { opacity: 1, transform: "none", offset: hold / T, easing: "cubic-bezier(.6,0,.9,.6)" },
          { opacity: 1, transform: `translate(${r(p[0] - x)}px,${r(p[1] - y)}px) scale(.62)` },
        ],
        T,
        t,
        "ease-out",
      );
      const R = this.id(),
        q = s * 1.5;
      this.layer(
        R,
        p[0] - q / 2,
        p[1] - q / 2,
        q,
        q,
        86,
        "",
        `border:${5 * m}px solid ${AMB};border-radius:50%;box-sizing:border-box;`,
      );
      this.a(
        R,
        [
          { opacity: 1, transform: "scale(.3)" },
          { opacity: 0, transform: "scale(1.25)" },
        ],
        560,
        t + T,
        "ease-out",
      );
    },
    toSpot() {
      const t = this.t,
        [cx, cy, w] = this.spotR(),
        d = this.dock,
        n = this.s.f.dealt.length;
      this.wash(t, 560, 0, 1);
      this.head(t + 300, 260, `Encounter card ${3 - n} of 2`);
      this.fly(
        "back-encounter",
        [
          [d[0] + d[2] / 2, d[1] + d[3] / 2, d[2], 0, 0],
          [cx, cy, w, 480, 80],
        ],
        t,
        { z: 84 },
      );
      this.t = t + 550;
    },
  });
  const spotHead = (t, ph, k) =>
    `<div style="text-align:center;${B};font-size:${(ph ? 25 : 38) / k}px;line-height:1.1;color:#fff;text-shadow:3px 3px 0 ${INK}">${t}</div>`;
  const spotFoot = (t, ph, k) =>
    `<div style="display:flex;justify-content:center"><span style="background:${INK};border-left:${5 / k}px solid ${AMB};color:#fff;font-weight:700;font-size:${(ph ? 13.5 : 16) / k}px;line-height:1.35;padding:${5 / k}px ${12 / k}px">${t}</span></div>`;
  const N_ = {
    tk: () => ({ title: "", text: "", free: 1, opts: [] }),
    gate: () => ({
      title: "Your turn is over",
      text: "Now Rhino acts, in 5 steps. Nothing moves until you press, and you can stop to defend or play a card.",
      short: "Rhino acts in 5 steps. Nothing moves until you press.",
      card: "01094",
      stop: 1,
      opts: [
        {
          t: "Start villain phase",
          red: 1,
          go: (q) => {
            q.s.f.step = 1;
            if (!q.ph)
              q.set((s) => {
                s.vp = 1;
                s.corner = 1;
                s.phase = "Villain phase";
              }, 60);
            q.say_ = "The villain phase begins";
            q.banner(60, "Villain phase", 1250);
            q.t = 1250;
            return "threat";
          },
        },
      ],
    }),
    threat: (s) => ({
      title: "Threat goes up by 1",
      text: `The Break-In! gains 1 every round. It goes from ${s.thr.v} to ${s.thr.v + 1}. At 7, you lose.`,
      card: "01097",
      opts: [
        {
          t: "Place 1 threat",
          red: 1,
          go: (q) => {
            q.say_ = "Threat goes up by 1";
            const t = q.t;
            q.hit("01097", t, "+1", AMB, { fg: INK, calm: 1 });
            q.set((s) => {
              s.thr.v++;
              s.log = `The Break-In!: ${s.thr.v} of 7 threat|${s.thr.v} of 7 threat`;
            }, t + 80);
            note(q.s, "01097", "The Break-In! grew", "+1", AMB);
            q.s.f.step = 2;
            q.t = t + 1100;
            return "sense";
          },
        },
      ],
    }),
    sense: (s) => ({
      title: "Rhino is about to attack you",
      text: "Interrupt: Spider-Sense. When the villain attacks you, draw 1 card.",
      short: "Spider-Sense: draw 1 card when the villain attacks you.",
      card: "01001a",
      stop: 1,
      opts: [
        {
          t: "Draw 1 card",
          red: 1,
          w: 1.5,
          go: (q) => {
            q.say_ = "Spider-Sense";
            drawCard(q, "01061", q.t);
            note(q.s, "01001a", "Spider-Sense: you drew Great Responsibility");
            q.t += 200;
            dealBoost(q);
            return "def";
          },
        },
        {
          t: "Skip it",
          go: (q) => {
            q.say_ = "Rhino gets a boost card";
            dealBoost(q);
            return "def";
          },
        },
      ],
    }),
    def: (s, v) => {
      const pick = (q, k) => {
        q.s.f.k = k;
        q.say_ = k ? `${nm(k)} defends` : "No one defends";
        guardUp(q, k, "vil");
        return "boost";
      };
      const l = shieldOpts(s, 5, 3, 1, pick);
      return defNode(l, v.ph, {
        title: "Who defends?",
        text: "Rhino 2 + Charge 3 = 5, plus the facedown boost card. Overkill: what an ally can't take hits you.",
        short: "5 damage plus the boost card. With overkill, extra damage hits you.",
        card: "back-encounter",
      });
    },
    boost: (s, v) => ({
      title: "Turn over the boost card",
      text: "Each boost icon on it adds 1 damage to this attack.",
      card: "back-encounter",
      opts: [
        {
          t: "Turn it over",
          red: 1,
          go: (q) => {
            q.say_ = "The boost card is Shocker";
            q.why = "2 boost icons, so Rhino hits for 2 more.";
            q.dockCard = "back-encounter";
            const t = q.t,
              [cx, cy, w] = q.spotR(),
              d = q.dock,
              u = q.ph ? 2 : 1;
            q.wash(t, 3550);
            q.head(t + 420, 2500, "Rhino's boost card");
            q.fly(
              "01103",
              [
                [d[0] + d[2] / 2, d[1] + d[3] / 2, d[2], 0, 0],
                [cx, cy, w, 520, 2250],
                [d[0] + d[2] / 2, d[1] + d[3] / 2, d[2], 460, 0],
              ],
              t,
              { back: "encounter", flipAt: 620, z: 84 },
            );
            q.set((s) => {
              s.boost = "01103";
            }, t + 3230);
            q.foot(t + 1050, 1870, "Each boost icon adds 1 to this attack");
            q.badge("+2", cx + w * 0.36, cy + w * 0.52, t + 1050, 1500, "vil");
            q.set((s) => {
              s.vatk = 7;
              s.vilo = {
                atk: [
                  ["SCH", 1, S],
                  ["ATK", 7, A],
                ],
              };
              s.log = "Boost card: Shocker, 2 icons|Shocker: 2 icons";
            }, t + 2850);
            note(q.s, "01103", "Boost card: Shocker, 2 icons", "+2", S);
            q.t = t + 3650;
            return "dmg";
          },
        },
      ],
    }),
    dmg: (s, v) => {
      const k = s.f.k,
        [a, h] = split(s, k, 7, 1),
        ally = k && k != "hero";
      const bf = hOf_(s, "01003");
      const eq = [
        [5, v.ph ? "Attack" : "Rhino", A],
        [2, "Shocker", S, "+"],
        ...(k == "hero" ? [[3, "Block", D, "-"]] : ally ? [[a, v.ph ? "Ally" : nm(k), D, "-"]] : []),
        [h, "To you", INK, "="],
      ];
      const can = h > 0 && bf >= 0;
      const land_ = (f) => (q) => {
        q.say_ = f ? "You play Backflip" : h ? `${h} damage` : "Rhino hits";
        if (f) q.dockCard = "01003";
        land(q, "vil", k, 7, 1, f);
        if (q.s.hero.v <= 0) return "lost";
        return afterRhino(q);
      };
      return {
        title: h ? `${h} damage incoming` : "You are safe",
        eq,
        card: "01103",
        flip: 1,
        now: can ? ["h" + bf] : [],
        stop: 1,
        hot: can ? [{ k: "h" + bf, a: "Play Backflip", go: land_(1) }] : null,
        opts: can
          ? [
              { t: "Play Backflip", sub: "free, take 0", w: 1.4, go: land_(1) },
              { t: `Take ${h}`, red: 1, sub: h >= s.hero.v ? "you would be defeated" : "", go: land_(0) },
            ]
          : [{ t: h ? `Take ${h}` : "Continue", red: 1, go: land_(0) }],
      };
    },
    order: (s) => ({
      title: "Which minion goes first?",
      pick: s.f.todo,
      ask: "Pick one",
      text: "Both minions engaged with you attack. You choose the order.",
      card: null,
      opts: s.f.todo.map((m) => ({
        t: nm(m),
        sub: `${m == "01101" ? 1 : 3} attack`,
        go: (q) => {
          if (q.s.f.todo[0] != m) q.s.f.todo.reverse();
          q.say_ = nm(m) + " goes first";
          q.hit(m, 60, "First", AMB, { fg: INK, calm: 1, len: 700, fs: q.ph ? 18 : 34 });
          q.t = 720;
          return "mdef";
        },
      })),
      hot: s.f.todo.map((m) => ({
        k: m,
        a: nm(m) + " first",
        go: (q) => {
          if (q.s.f.todo[0] != m) q.s.f.todo.reverse();
          q.say_ = nm(m) + " goes first";
          q.hit(m, 60, "First", AMB, { fg: INK, calm: 1, len: 700, fs: q.ph ? 18 : 34 });
          q.t = 720;
          return "mdef";
        },
      })),
    }),
    mdef: (s, v) => {
      const m = s.f.todo[0],
        atk = m == "01101" ? 1 : 3;
      const pick = (q, k) => {
        q.say_ = k ? `${nm(k)} defends` : "No one defends";
        const h = split(q.s, k, atk, 0)[1];
        q.s.f.k = k;
        if (h && hOf_(q.s, "01003") >= 0) {
          guardUp(q, k, m);
          return "mdmg";
        }
        q.set((s) => {
          if (k == "hero") s.hero.exh = 1;
          else if (k) s.allies.find((a) => a.c == k).exh = 1;
        }, q.t);
        land(q, m, k, atk, 0, 0);
        return q.s.hero.v <= 0 ? "lost" : nextMinion(q);
      };
      const l = shieldOpts(s, atk, 0, 0, pick);
      if (l.length == 1)
        return {
          title: `${nm(m)} attacks for ${atk}`,
          text: "Everyone is exhausted, so no one can defend.",
          card: m,
          opts: [{ t: `Take ${atk}`, red: 1, sub: atk >= s.hero.v ? "you would be defeated" : "", go: l[0].go }],
        };
      return defNode(l, v.ph, {
        title: `${nm(m)} attacks for ${atk}`,
        text: "Who defends? Minions get no boost card, so these numbers are exact.",
        short: "Who defends? Minions get no boost card.",
        card: m,
      });
    },
    mdmg: (s, v) => {
      const m = s.f.todo[0],
        k = s.f.k,
        atk = m == "01101" ? 1 : 3,
        h = split(s, k, atk, 0)[1],
        bf = hOf_(s, "01003");
      const g = (f) => (q) => {
        q.say_ = f ? "You play Backflip" : `${h} damage`;
        if (f) q.dockCard = "01003";
        land(q, m, k, atk, 0, f);
        return q.s.hero.v <= 0 ? "lost" : nextMinion(q);
      };
      return {
        title: `${h} damage incoming`,
        text: "Backflip can stop all of it, for free.",
        card: "01003",
        stop: 1,
        now: ["h" + bf],
        hot: [{ k: "h" + bf, a: "Play Backflip", go: g(1) }],
        opts: [
          { t: "Play Backflip", sub: "free, take 0", w: 1.4, go: g(1) },
          { t: `Take ${h}`, red: 1, sub: h >= s.hero.v ? "you would be defeated" : "", go: g(0) },
        ],
      };
    },
    deal: (s) => ({
      title: "2 encounter cards for you",
      text: "1 every round, and 1 more for the hazard icon on Breakin' & Takin'.",
      card: "01107",
      opts: [
        {
          t: "Deal 2 cards",
          red: 1,
          go: (q) => {
            q.say_ = "2 cards are dealt to you";
            q.s.f.step = 3;
            const t = q.t,
              d = q.dock,
              e = q.at("ek");
            [0, 1].forEach((i) =>
              q.fly(
                "back-encounter",
                [
                  [...e, 0, 0],
                  [d[0] + d[2] / 2 + (1 - i) * (q.ph ? 12 : 20), d[1] + d[3] / 2, d[2], 480, 900 - i * 300],
                ],
                t + i * 300,
                { z: 80 + i },
              ),
            );
            q.set((s) => {
              s.ek = [s.ek[0] - 2, s.ek[1], s.ek[2]];
              s.f.dealt = ["01104", "01188"];
              s.log = "2 encounter cards are dealt to you|2 cards dealt";
            }, t);
            note(q.s, "01107", "You were dealt 2 encounter cards");
            q.s.f.step = 4;
            q.t = t + 1250;
            q.toSpot();
            return "rev";
          },
        },
      ],
    }),
    rev: (s) => {
      const n = s.f.dealt.length;
      return {
        title: n == 2 ? "Your first card" : "Your last card",
        text: "It takes effect when you turn it over. Some of your cards can answer it.",
        short: "It takes effect when you turn it over.",
        cards: s.f.dealt.slice(1).map(() => "back-encounter"),
        spot: { c: "back-encounter", h: `Encounter card ${3 - n} of 2`, f: "Press the card to turn it over" },
        opts: [
          {
            t: "Turn it over",
            red: 1,
            go: (q) => {
              q.say_ = "You turn it over";
              const c = q.s.f.dealt[0],
                t = q.t,
                [cx, cy, w] = q.spotR();
              q.wash(t, 900, 1, 1);
              q.head(t, 900, `Encounter card ${3 - n} of 2`, 1);
              q.fly(
                c,
                [
                  [cx, cy, w, 0, 120],
                  [cx, cy, w * 1.07, 190, 60],
                  [cx, cy, w, 220, 300],
                ],
                t,
                { back: "encounter", flipAt: 120, z: 84 },
              );
              q.foot(t + 420, 480, SAY[c], 1);
              q.set((s) => {
                s.log = "Revealed: " + N[s.f.dealt[0]] + "|Card revealed";
              }, t + 300);
              q.t = t + 880;
              return "up";
            },
          },
        ],
      };
    },
    up: (s) => {
      const n = s.f.dealt.length,
        c = s.f.dealt[0];
      return {
        title: N[c],
        text: "You revealed this. Read it, then carry on. You can still answer it.",
        short: "Read it, then carry on. You can still answer it.",
        cards: s.f.dealt.slice(1).map(() => "back-encounter"),
        spot: { c, h: `Encounter card ${3 - n} of 2`, f: SAY[c], i: 1 },
        stop: 1,
        opts: [
          {
            t: "Continue",
            red: 1,
            go: (q) => {
              q.say_ = N[c];
              const t = q.t,
                [cx, cy, w] = q.spotR(),
                d = q.dock;
              q.wash(t, 420, 1);
              q.fly(
                c,
                [
                  [cx, cy, w, 0, 0],
                  [d[0] + d[2] / 2, d[1] + d[3] / 2, d[2], 420, 0],
                ],
                t,
                { z: 84 },
              );
              q.t = t + 430;
              return "show";
            },
          },
        ],
      };
    },
    show: (s, v) => {
      const c = s.f.dealt[0],
        x = cancelOpt(s);
      const now = x ? ["h" + x.i] : [],
        hot = x ? [{ k: "h" + x.i, a: "Play Enhanced Spider-Sense", go: x.go }] : [];
      const cx = x
        ? [
            {
              t: v.ph ? "Cancel it" : "Enhanced Spider-Sense",
              sub: v.ph ? "Spider-Sense, costs 1" : "cancel it, costs 1",
              go: x.go,
            },
          ]
        : [];
      const rest = s.f.dealt.length > 1 ? [c, "back-encounter"] : [c];
      if (c == "01104") {
        const to = Math.min(14, s.vil.v + 4);
        return {
          title: "Hard to Keep Down",
          text: `When revealed: Rhino heals 4. He goes from ${s.vil.v} to ${to} health.`,
          cards: rest,
          flip: 1,
          stop: 1,
          now,
          hot,
          opts: [
            ...cx,
            {
              t: v.ph ? "Let it happen" : "Rhino heals 4",
              red: 1,
              go: (q) => {
                q.say_ = "Rhino heals 4";
                q.dockCard = c;
                const t = q.t;
                q.hit("vil", t, "+4", HEAL, { calm: 1 });
                q.set((s) => {
                  s.vil.v = to;
                  s.log = "Rhino heals 4";
                }, t + 60);
                note(q.s, c, "Rhino healed", "+4", HEAL);
                q.t = t + 1000;
                return doneCard(q, c);
              },
            },
          ],
        };
      }
      const ups = s.ups.map((u, i) => ({ k: i == 1 ? "01008b" : u.c, i, u })).filter((o) => !o.u.gone);
      return {
        title: "Caught Off Guard",
        text: `When revealed: discard an upgrade or support. ${v.ph ? "Tap" : "Click"} a glowing card.`,
        cards: rest,
        flip: 1,
        stop: 1,
        now,
        opts: cx,
        hot: [
          ...hot,
          ...ups.map((o) => ({
            k: o.k,
            a: "Discard " + N[o.u.c],
            go: (q) => {
              q.say_ = `You discard ${N[o.u.c]}`;
              q.dockCard = c;
              const t = q.t;
              q.out(o.k, "pd", t, o.u.c);
              q.set((s) => {
                s.ups[o.i].gone = 1;
                s.dk = [s.dk[0], s.dk[1] + 1, o.u.c];
                s.log = "You discard " + N[o.u.c];
              }, t + 20);
              note(q.s, c, "You discarded " + N[o.u.c]);
              q.t = t + 800;
              return doneCard(q, c);
            },
          })),
        ],
      };
    },
    pay: (s, v) => {
      const i = hOf_(s, "01004"),
        P_ = payers(s, i),
        c = s.f.dealt[0];
      const now = P_.filter((k) => k[0] == "h");
      return {
        title: "Pay 1 to cancel it",
        text: `${v.ph ? "Tap" : "Click"} a glowing card to pay: a card from your hand, or a web counter.`,
        card: "01004",
        now,
        nowTag: "Pay",
        stop: 1,
        opts: [{ t: "Never mind", back: 1 }],
        hot: P_.map((k) => ({
          k,
          a: "Pay with this card",
          go: (q) => {
            q.say_ = "Enhanced Spider-Sense";
            q.dockCard = c;
            const t = q.t,
              hk = "h" + i,
              p = q.at(hk),
              d = q.dock,
              pd = q.at("pd");
            const pi = k[0] == "h" ? +k[1] : -1;
            if (pi >= 0) {
              const a = q.at(k);
              q.hide(q.cu(k), t);
              q.fly(
                s.hand[pi],
                [
                  [...a, 0, 0],
                  [a[0], a[1] - 40, a[2], 160, 100],
                  [...pd, 340, 0],
                ],
                t,
                { z: 79 },
              );
            } else q.hit(k, t, "-1", S, { calm: 1, w: q.ph ? 50 : 90, fs: q.ph ? 20 : 34 });
            q.hide(q.cu(hk), t + 380);
            q.fly(
              "01004",
              [
                [...p, 0, 0],
                [d[0] + d[2] / 2, d[1] - (q.ph ? 70 : 130), q.ph ? 110 : 190, 300, 520],
                [d[0] + d[2] / 2, d[1] + d[3] / 2, d[2], 180, 150],
                [...pd, 420, 0],
              ],
              t + 380,
            );
            q.set((s) => {
              s.hand = s.hand.filter((_, j) => j != i && j != pi);
              if (pi < 0) {
                const u = s.ups[k == "01008b" ? 1 : 0];
                u.count--;
                u.exh = 1;
                if (!u.count) u.gone = 1;
              }
              s.dk = [
                s.dk[0],
                s.dk[1] + 1 + (pi >= 0 ? 1 : 0) + (pi < 0 && !s.ups[k == "01008b" ? 1 : 0].count ? 1 : 0),
                "01004",
              ];
              s.log = N[c] + " is cancelled|Cancelled";
            }, t + 400);
            note(q.s, "01004", `You cancelled ${N[c]}`);
            q.t = t + 1950;
            return doneCard(q, c);
          },
        })),
      };
    },
    end: (s) => ({
      title: "Round 3 ends",
      text: "The first player token passes on. Playing alone, it comes back to you.",
      card: "01001a",
      opts: [
        {
          t: "See what happened",
          red: 1,
          go: (q) => {
            q.s.f.step = 5;
            q.say_ = "The round ends";
            q.set((s) => {
              s.log = "Round 3 ends";
            }, 60);
            q.t = 160;
            return "recap";
          },
        },
      ],
    }),
    recap: () => ({
      title: "",
      text: "",
      recap: 1,
      stop: 1,
      opts: [
        {
          t: "Start round 4",
          red: 1,
          go: (q) => {
            q.say_ = "Round 4";
            q.banner(60, "Round 4", 1300);
            q.set((s) => {
              const b = base();
              s.vp = 0;
              s.hs = {};
              s.corner = 0;
              s.f.end = 1;
              s.actsOff = s.hero.exh ? 1 : 0;
              s.acts = b.acts;
              s.flip = b.flip;
              s.phase = "Your turn";
              s.rd = 4;
              s.log = s.hero.exh ? "Spider-Man is still exhausted from defending|Still exhausted" : "Your turn";
            }, 700);
            q.t = 1450;
            return "done";
          },
        },
      ],
    }),
    done: () => ({ title: "", text: "", free: 1, pw: 0, opts: [] }),
    lost: (s) => ({
      title: "Spider-Man is defeated",
      text: "He has no health left, so the game is lost. Step back and choose differently.",
      card: "01001b",
      stop: 1,
      opts: [{ t: "Go back one choice", red: 1, back: 1 }],
    }),
  };

  // Desktop villain phase: a side panel slides in from the right and the table eases narrower beside it.
  const PW = { n: 472, w: 760 };
  // how the table is laid out beside a panel of a given width (virtual size, then scaled by k)
  const layOf = (pw) => {
    if (!pw) return { pw: 0, W: 1440, H: 900, k: 1 };
    const W = pw > 500 ? 920 : 1190,
      k = (1440 - pw) / W;
    return { pw, W, k, H: 900 / k, n: 1, wide: pw > 500 };
  };
  const gridFit = (n, w, h, q, max = 999) => {
    let b = null;
    for (let c = 1; c <= n; c++) {
      const R = Math.ceil(n / c),
        cw = Math.min(max, (w - (c - 1) * q) / c, ((h - (R - 1) * q) / R) * 0.697);
      if (!b || cw > b.w + 0.5) b = { c, R, w: cw };
    }
    return b;
  };
  const topN = (pos, s, k) => {
    const t = top(1440, 48, { phase: s.phase, log: LG(s, 0), rd: s.rd });
    return K(
      pos,
      "top",
      `<div style="position:absolute;left:0;top:0;width:1440px;height:48px;transform:scale(${1 / k});transform-origin:0 0;z-index:50">${t}</div>`,
      [0, 0, 1440, 48],
    );
  };
  const putN = (pos) => (o, x, y, w, h, t) => {
    pos[o.id || o.c] = [x, y, w, h || (LAND.has(o.c) ? w * 0.699 : w / 0.697)];
    return o.gone ? "" : K(pos, o.id || o.c, t ? tile(o.c, x, y, w, h, o) : card(o.c, x, y, w, { ...o, atk: 0 }));
  };
  const putGrid = (put, L, x, y, w, h, q, max, o = {}) => {
    const f = gridFit(L.length, w, h, q, max),
      tw = f.c * f.w + (f.c - 1) * q,
      th = (f.R * f.w) / 0.697 + (f.R - 1) * q,
      x0 = x + (o.right ? w - tw : 0),
      y0 = y + (h - th) / 2;
    let c = "";
    L.forEach((m, i) => (c += put(m, x0 + (i % f.c) * (f.w + q), y0 + ((i / f.c) | 0) * (f.w / 0.697 + q), f.w)));
    return { c, w: tw, x: x0, cw: f.w };
  };
  const handN = (s, W, H, k, pos, B_) =>
    handW(
      s,
      W / 2,
      H - (k > 0.78 ? 176 : 200) + (B_ ? 14 : 0),
      k > 0.78 ? 150 : 168,
      Math.min(118, (W - (B_ || (k > 0.78 ? 0 : 60)) - (k > 0.78 ? 150 : 168) - 30) / Math.max(1, s.hand.length - 1)),
      pos,
    );
  function ANAR(s, l) {
    const { W, H, k } = l,
      R = s.sd ?? SIDE.r,
      X = (x, w) => (R ? W - x - w : x),
      g = 14,
      pos = {},
      put = putN(pos),
      t0 = 56 / k,
      hh = l.wide ? 186 : 166,
      mh = (H - t0 - hh - 14) / 2,
      y1 = t0,
      y2 = t0 + mh + 12,
      p = 18,
      q = 12;
    let c = "",
      bg =
        K(pos, "mA", mat("m-rhino", g, y1, W - 2 * g, mh, "50% 45%"), [g, y1, W - 2 * g, mh]) +
        K(pos, "mB", mat(s.mat, g, y2, W - 2 * g, mh, "50% 35%"), [g, y2, W - 2 * g, mh]);
    const px = W - g - p - 84,
      cw = Math.min(212, (mh - 2 * p) * 0.697),
      py = (mh - 250) / 2;
    c +=
      K(pos, "ek", pile("encounter", X(px, 84), y1 + py, 84, s.ek[0], "deck"), [X(px, 84), y1 + py, 84, 120]) +
      K(pos, "ed", pile("encounter", X(px, 84), y1 + py + 130, 84, s.ek[1], "used", s.ek[2]), [
        X(px, 84),
        y1 + py + 130,
        84,
        120,
      ]);
    const M = putGrid(
      put,
      s.minions,
      X(px - 16 - (l.wide ? 168 : 330), l.wide ? 168 : 330),
      y1 + p,
      l.wide ? 168 : 330,
      mh - 2 * p,
      q,
      168,
      { right: !R },
    );
    c += M.c;
    const vx0 = (R ? X(M.x, M.w) : M.x) - 22 - cw,
      vx = R ? W - vx0 - cw + s.atts.length * 36 : vx0,
      vy = y1 + (mh - cw / 0.697) / 2,
      an = s.atts.length;
    s.atts.forEach((a, i) => (c += put(at(a), vx - (an - i) * 36, vy - 4 + (an - i) * 7, cw)));
    c += put({ c: "01094", ...s.vil, col: FOE }, vx, vy, cw);
    const x = g + p + 4,
      av = vx0 - an * 36 - 20 - x,
      L = [
        { c: "01097", ...thr(s), col: AMB, label: "threat", dim: s.dimMain },
        ...s.sides.map((d) => ({ ...d, max: -1, col: AMB, label: "threat" })),
      ],
      n = L.length,
      sw = Math.min(av, (mh - 2 * p - (n - 1) * q) / n / 0.699),
      sy = y1 + (mh - (n * sw * 0.699 + (n - 1) * q)) / 2;
    L.forEach((d, i) => (c += put(d, X(x, sw), sy + i * (sw * 0.699 + q), sw)));
    const hy = y2 + (mh - cw / 0.697) / 2,
      py2 = y2 + py;
    c += put({ ...s.hero, atk: 0 }, x, hy, cw);
    let ax = x + cw + 20;
    const aw = l.wide ? 150 : 310,
      al_ = putGrid(put, s.allies, ax, y2 + p, aw, mh - 2 * p, q, 162);
    c += al_.c;
    ax += al_.w + 20;
    c += putGrid(put, uniq(s.ups), ax, y2 + p, px - 18 - ax, mh - 2 * p, 10, 150).c;
    c +=
      K(pos, "pk", pile("player", px, py2, 84, s.dk[0], "deck"), [px, py2, 84, 120]) +
      K(pos, "pd", pile("player", px, py2 + 130, 84, s.dk[1], "used", s.dk[2]), [px, py2 + 130, 84, 120]) +
      handN(s, W, H, k, pos);
    pos.vil = pos["01094"];
    pos.hero = pos[s.hero.c];
    return { bg, top: topN(pos, s, k), cards: c, pos, W, H };
  }
  function BNAR(s, l) {
    const { W, H, k } = l,
      pos = {},
      put = putN(pos),
      L = l.wide ? 216 : 262,
      cut = l.wide ? 30 : 44,
      t0 = 60 / k,
      q = 12,
      hh = l.wide ? 186 : 168;
    let c = "",
      bg = "";
    const full = `polygon(0 0,100% 0,calc(100% - ${cut}px) 100%,0 100%)`,
      rf = `polygon(${cut}px 0,100% 0,100% 100%,0 100%)`;
    bg +=
      K(pos, "sL", slabHero(s, L, W, H, full, "62% 30%"), [0, 0, L, H]) +
      K(pos, "sR", slab(W - L, 0, L, H, rf, "v-rhino", INK, "62% 40%"), [W - L, 0, L, H]);
    const y0 = H - 24,
      hr = s.hero,
      fs = l.wide ? 36 : 42;
    c +=
      name(16, y0 - 190, L, fs, hr.nm) +
      K(pos, "hbar", bar(18, y0 - 136, L * 0.72, 36, hr.v, hr.max, HEAL, "health", hr.hit), [
        18,
        y0 - 136,
        L * 0.72,
        36,
      ]) +
      (hr.exh
        ? K(pos, "hexh", box(18, y0 - 222, 120, 28, "", pill(0, 0, "Exhausted", "#fff", INK, 14)), [
            18,
            y0 - 222,
            120,
            28,
          ])
        : "");
    const bs = l.wide ? 52 : 60;
    c += hr.st
      .map(([a, v], i) =>
        burst(16 + i * (bs + 8), y0 - 88, bs, { THW: "Thwart", ATK: "Attack", DEF: "Defend" }[a], v, { stat: 1 }),
      )
      .join("");
    const vx = W - L + cut + 4,
      vw = L - cut - 20;
    c +=
      name(vx - 10, y0 - 190, vw + 10, fs + 8, N["01094"], 1) +
      K(pos, "vbar", bar(vx, y0 - 136, vw, 36, s.vil.v, s.vil.max, FOE, "health"), [vx, y0 - 136, vw, 36]) +
      burst(W - 20 - bs * 2 - 10, y0 - 88, bs, "Scheme", 1, { stat: 1 }) +
      K(pos, "vatk", burst(W - 20 - bs, y0 - 88, bs, "Attack", s.vatk || 5, { stat: 1 }), [
        W - 20 - bs,
        y0 - 88,
        bs,
        bs + 18,
      ]);
    pos.vil = [W - L + cut, H * 0.28, L - cut, H * 0.34];
    pos.hero = [0, H * 0.28, L - cut, H * 0.34];
    const fx = L + 2,
      fw = W - 2 * L - 4;
    let y = t0;
    const tw = (fw - q) / 2,
      sh = l.wide ? 116 : 104;
    c += put({ c: "01097", ...thr(s), col: AMB, label: "threat", fs: 15, dim: s.dimMain }, fx, y, tw, sh, 1);
    s.sides.forEach(
      (d, i) => (c += put({ ...d, max: -1, col: AMB, label: "threat", fs: 14 }, fx + tw + q, y, tw, sh, 1)),
    );
    y += sh + q;
    const lh = (H - hh - y - q - 6) / 2,
      lane = (a, b, cl, key, yy) =>
        K(
          pos,
          key,
          box(
            fx - 14,
            yy,
            fw + 28,
            lh,
            `background:linear-gradient(${a}deg,transparent,${b}3d 70%,${b}60);clip-path:${cl}`,
          ),
          [fx - 14, yy, fw + 28, lh],
        );
    bg += lane(90, "#d92a3f", "polygon(0 0,100% 0,97% 100%,3% 100%)", "l1", y);
    const pw = 72,
      py = (lh - 218) / 2;
    c +=
      K(pos, "ek", pile("encounter", fx + 2, y + py, pw, s.ek[0], "deck"), [fx + 2, y + py, pw, 103]) +
      K(pos, "ed", pile("encounter", fx + 2, y + py + 114, pw, s.ek[1], "used", s.ek[2]), [
        fx + 2,
        y + py + 114,
        pw,
        103,
      ]);
    const aw = l.wide ? 96 : 112;
    c += K(
      pos,
      "lab",
      box(
        fx + pw + 14,
        y + 8,
        aw + 30,
        20,
        "font-weight:800;font-size:13px;color:#ffc9cf;line-height:20px;white-space:nowrap",
        "Attached",
      ),
      [fx + pw + 14, y + 8, aw, 20],
    );
    const ah = (lh - 44 - q) / 2;
    s.atts.forEach((a, i) => (c += put({ ...at(a), fs: 12 }, fx + pw + 14, y + 32 + i * (ah + q), aw, ah, 1)));
    const mx = fx + pw + aw + 30;
    c += putGrid(put, s.minions, mx, y + 10, fx + fw - mx, lh - 20, q, 190, { right: 1 }).c;
    y += lh + q;
    bg += lane(270, "#2471b8", "polygon(3% 0,97% 0,100% 100%,0 100%)", "l2", y);
    const end = fx + fw - pw - 2,
      A_ = putGrid(put, s.allies, fx + 10, y + 10, (end - fx) * (l.wide ? 0.38 : 0.56), lh - 20, q, 190);
    c += A_.c;
    const ux = fx + 10 + A_.w + 14;
    c += putGrid(put, uniq(s.ups), ux, y + 10, end - 12 - ux, lh - 20, 8, 130).c;
    c +=
      K(pos, "pk", pile("player", end, y + py, pw, s.dk[0], "deck"), [end, y + py, pw, 103]) +
      K(pos, "pd", pile("player", end, y + py + 114, pw, s.dk[1], "used", s.dk[2]), [end, y + py + 114, pw, 103]) +
      handN(s, W, H, k, pos, 2 * L - (l.wide ? 40 : 0));
    return { bg, top: topN(pos, s, k), cards: c, pos, W, H, face: 1 };
  }
  N_.turn = () => ({
    title: "Your turn",
    text: "",
    free: 1,
    stop: 1,
    pw: 0,
    end: 1,
    opts: [
      {
        t: "End turn",
        red: 1,
        go: (q) => {
          q.set((s) => {
            s.log = "You end your turn";
          }, 60);
          q.t = 260;
          return "gate";
        },
      },
    ],
  });
  N_.again = () => ({
    title: "",
    text: "",
    recap: 1,
    free: 1,
    stop: 1,
    pw: PW.w,
    opts: [
      {
        t: "Close",
        red: 1,
        go: (q) => {
          q.t = 60;
          return "done";
        },
      },
    ],
  });
  const VSTEP = [
    "Place threat",
    "Rhino and his minions attack",
    "Deal encounter cards",
    "Reveal encounter cards",
    "Pass the first player token",
  ];
  class VD extends VP {
    reset() {
      if (!this.pan) {
        this.el.innerHTML = "";
        const d = (p, z, x = "") => {
          const e = document.createElement("div");
          e.dataset.p = p;
          e.style.cssText = `position:absolute;inset:0;z-index:${z};${x}`;
          this.el.appendChild(e);
          return e;
        };
        this.bgE = d("bg", 0);
        this.bgE.innerHTML = this.L == "A" ? felt : scene(this.W, this.H);
        this.pan = d(
          "dock",
          1,
          `left:auto;top:48px;width:${PW.n}px;box-sizing:border-box;background:${INK};border-left:3px solid #f4efe3;color:#f4efe3;box-shadow:420px 0 0 ${INK}`,
        );
        this.stage = d("stage", 2, "pointer-events:none");
        this.over = d("over", 71, "pointer-events:none");
        const st = document.createElement("style");
        st.textContent = "[data-p=stage] [data-card],[data-p=stage] [data-zoom]{pointer-events:auto}";
        this.el.appendChild(st);
        for (const e of [this.over, this.pan])
          e.addEventListener("click", (ev) => {
            const b = ev.target.closest("[data-do]");
            if (b) this.press(b.dataset.do);
          });
      }
      this.lay = null;
      this.hid = 0;
      super.reset();
    }
    begin(s) {
      const b = base();
      Object.assign(s, {
        corner: 0,
        actsOff: 1,
        vp: 0,
        acts: b.acts,
        flip: b.flip,
        phase: "Your turn",
        log: "Your turn is almost over",
      });
      return "turn";
    }
    pwOf(nd) {
      return this.hid ? 0 : (nd.pw ?? ((nd.pick && nd.pick.length > 2) || nd.recap ? PW.w : PW.n));
    }
    view(s, l) {
      const o = l.pw ? (this.L == "A" ? ANAR : BNAR)(s, l) : F[this.L].w(s);
      if (!l.pw) {
        const p = o.pos,
          mh = 330;
        if (this.L == "A") {
          p.mA = [24, 52, 1392, mh];
          p.mB = [24, 395, 1392, mh];
        } else {
          p.sL = [0, 0, 324, 900];
          p.sR = [1116, 0, 324, 900];
          p.l1 = [308, 164, 824, 248];
          p.l2 = [308, 424, 824, 248];
        }
        if (this.L == "A")
          o.bg = o.bg
            .replace(felt, "")
            .replace(/<div  style/g, () => `<div data-k="${o._m ? "mB" : ((o._m = 1), "mA")}" style`);
        else {
          o.bg = o.bg.replace(scene(1440, 900), "");
          const ks = ["sL", "sR", "l1", "l2"];
          let i = 0;
          o.bg = o.bg.replace(
            /<div  style="position:absolute;left:[\d.-]+px;top:[\d.-]+px;width:([\d.]+)px;height:([\d.]+)px;[^"]*clip-path/g,
            (m) => (i < 4 ? m.replace("<div ", `<div data-k="${ks[i++]}" `) : m),
          );
        }
      }
      return o;
    }
    prep(q) {
      const l = this.lay,
        sl = [1440 - l.pw + (l.pw ? 20 : 0), this.slotY || 360, 150, 215];
      q.k = l.k;
      q.dk = 1;
      q.dock = sl.map((v) => v / l.k);
    }
    wrapS(h) {
      const l = this.lay;
      return `<div style="position:absolute;left:0;top:0;width:${r(l.W)}px;height:${r(l.H)}px;transform:scale(${l.k});transform-origin:0 0"><div data-k="board" style="position:absolute;inset:0">${h}</div></div>`;
    }
    run(fn) {
      this.last = { s: C(this.s), fn, node: this.node };
      const s = C(this.s);
      if (this.node != "turn") s.hs = Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map((i) => [i, { dim: 2 }]));
      [s.hero, ...s.allies, ...s.minions, ...s.ups].forEach((x) => (x.ring = 0));
      const l = this.lay,
        q = new Seq(this.L, 0, l.W, l.H, s, (x) => this.view(x, l));
      q.px = "b" + ++this.n + "_";
      q.t = 60;
      this.prep(q);
      const next = fn(q);
      this.sheet = "";
      this.stage.innerHTML = fast(this.wrapS(flat(q.first) + q.html));
      this.busy = { q, next };
      playSeq(this.stage, q.an);
      this.dock(true);
      if (!this.manual) this.tm = setTimeout(() => this.commit(), q.t + 80);
      return q.t + 80;
    }
    press(id) {
      if (id == "hide") {
        if (this.busy) return;
        this.hid = !this.hid;
        return this.draw();
      }
      if (id == "handle") {
        if (this.busy) return;
        if (this.node == "done") {
          this.hist.push({ s: C(this.s), node: "done" });
          this.node = "again";
          return this.draw();
        }
        this.hid = 0;
        return this.draw();
      }
      super.press(id);
    }
    back() {
      this.hid = 0;
      super.back();
    }
    draw() {
      const nd = (this.nd = N_[this.node](this.s, this));
      if (this.node == "again") {
      } else this.tagHand(nd);
      const s = this.s,
        pl = nd.free;
      s.vp = pl ? 0 : 1;
      const old = this.lay,
        oo = this.o,
        l = (this.lay = layOf(this.pwOf(nd)));
      if (!l.pw && !pl) {
        s.vp = 1;
      }
      this.o = this.view(s, l);
      this.stage.innerHTML = fast(this.wrapS(flat(this.o)));
      (this.tr || []).forEach((a) => a.cancel());
      this.tr = [];
      if (!l.pw && old && old.pw) this.keep = old.pw;
      this.dock();
      if (old && old.pw != l.pw) this.ease(old, oo, l);
      if (this.auto && !this.manual && nd.opts && nd.opts.length == 1 && !nd.hot && !nd.stop)
        this.at = setTimeout(() => this.press("o0"), 1700);
    }
    // every card glides from where it was to where the narrower (or wider) table puts it
    ease(a, oa, b) {
      const T = 480,
        ez = "cubic-bezier(.3,.75,.2,1)",
        k = a.k / b.k,
        A_ = oa.pos,
        Bp = this.o.pos;
      const bd = this.stage.querySelector('[data-k="board"]');
      for (const e of bd.querySelectorAll("[data-k]")) {
        const id = e.dataset.k,
          p = A_[id],
          n = Bp[id];
        if (id == "top") continue;
        if (!p || !n) {
          this.tr.push(e.animate([{ opacity: 0 }, { opacity: 0, offset: 0.6 }, { opacity: 1 }], { duration: T }));
          continue;
        }
        const bt = (e.style.transform || "").replace("none", ""),
          mt = /^(m[AB]|s[LR]|l[12])$/.test(id),
          dx = (p[0] + p[2] / 2) * k - (n[0] + n[2] / 2),
          dy = (p[1] + p[3] / 2) * k - (n[1] + n[3] / 2),
          sx = (p[2] * k) / n[2],
          sy = mt ? (p[3] * k) / n[3] : sx;
        this.tr.push(
          e.animate(
            [
              {
                transform: `translate(${r(dx)}px,${r(dy)}px) scale(${Math.round(sx * 1e3) / 1e3},${Math.round(sy * 1e3) / 1e3}) ${bt}`,
              },
              { transform: bt || "none" },
            ],
            { duration: T, easing: ez },
          ),
        );
      }
      const P0 = a.pw,
        P1 = b.pw,
        w = P1 || P0;
      this.tr.push(
        this.pan.animate([{ transform: `translateX(${w - P0}px)` }, { transform: `translateX(${w - P1}px)` }], {
          duration: T,
          easing: ez,
        }),
      );
      this.over.animate &&
        this.tr.push(
          this.over.animate([{ opacity: 0 }, { opacity: 0, offset: 0.7 }, { opacity: 1 }], { duration: T + 120 }),
        );
    }
    rect(k) {
      const o = this.o;
      return (o.pos[k] || [0, 0, 0, 0]).map((v) => v * this.lay.k);
    }
    sc(h) {
      const l = this.lay;
      return `<div style="position:absolute;left:0;top:0;width:${r(l.W)}px;height:${r(l.H)}px;transform:scale(${l.k});transform-origin:0 0">${h}</div>`;
    }
    dock(run) {
      const nd = this.nd,
        l = this.lay,
        s = this.s;
      const w = l.pw || this.keep || PW.n;
      this.pan.style.width = w + "px";
      if (l.pw || !this.keep) this.pan.style.transform = l.pw ? "none" : `translateX(${w}px)`;
      else this.pan.style.transform = `translateX(${w}px)`;
      if (l.pw || run) this.pan.innerHTML = fast(this.side(run, w));
      let c = `<button type="button" data-do="log" aria-label="Game log" style="pointer-events:auto;position:absolute;left:490px;top:8px;width:460px;height:32px;border:0;background:transparent;cursor:pointer"></button>`;
      if (!run) {
        if (nd.end) {
          const p = this.L == "A" ? [1226, 830, 190, 56] : [1170, 826, 250, 58];
          c += `<button type="button" data-do="o0" aria-label="End turn" style="pointer-events:auto;position:absolute;left:${p[0]}px;top:${p[1]}px;width:${p[2]}px;height:${p[3]}px;border:0;background:transparent;cursor:pointer"></button>`;
        }
        if (nd.spot) c += this.spot(nd.spot);
        let z = "";
        (nd.hot || []).forEach((o, i) => {
          const hand = o.k[0] == "h" && o.k.length == 2;
          let p = this.o.pos[o.k];
          if (!p) return;
          if (hand) p = [p[0], p[1], p[2] * 0.75, Math.min(p[3], l.H - p[1])];
          z += `<button type="button" data-do="t${i}" data-zoom="${zc(this.s, o.k)}" aria-label="${o.a}" style="pointer-events:auto;position:absolute;left:${r(p[0])}px;top:${r(p[1])}px;width:${r(p[2])}px;height:${r(p[3])}px;border:0;background:transparent;cursor:pointer;padding:0"></button>`;
          if (o.chip) z += chip(this.o, o.k, o.chip).replace("z-index:70", "z-index:3");
        });
        if (!nd.free && !nd.spot) z += this.tags(nd);
        c += this.sc(z);
        if (!l.pw && (this.hid || this.node == "done"))
          c += `<button type="button" data-do="handle" style="pointer-events:auto;position:absolute;right:0;top:330px;width:46px;height:210px;border:3px solid #f4efe3;border-right:0;background:${this.hid ? RED : INK};color:#fff;border-radius:10px 0 0 10px;cursor:pointer;padding:0"><span style="display:block;writing-mode:vertical-rl;transform:rotate(180deg);margin:auto;${B};font-size:23px;line-height:1">${this.hid ? "Rhino is waiting" : "Round 3 recap"}</span></button>`;
      }
      this.over.innerHTML = fast(c);
      if (!run && nd.flip) {
        const e = [...this.pan.querySelectorAll('[data-p="pic"]')].pop();
        if (e) this.fl = e.animate([{ opacity: 0.4 }, { opacity: 1 }], { duration: 150 });
      }
    }
    spot(x) {
      const l = this.lay,
        q = { W: l.W, H: l.H, k: l.k },
        [cx, cy, w] = Seq.prototype.spotR.call(q).map((v) => v * l.k);
      return this.spotHTML(x, cx, cy, w, [0, 48, 1440 - l.pw, 852]);
    }
    // ---- the panel
    side(run, W) {
      const nd = this.nd,
        s = this.s,
        st = s.f.step,
        wide = W > 500,
        b = (t, id, o = {}) =>
          `<button type="button" data-do="${id}" style="height:${o.h || 40}px;padding:0 14px;border:2px solid #f4efe3;background:${o.on ? "#f4efe3" : "transparent"};color:${o.on ? INK : "#f4efe3"};${P};font-weight:800;font-size:14px;cursor:pointer;white-space:nowrap">${t}</button>`;
      const head = `<div style="display:flex;align-items:center;gap:8px;height:44px"><div style="${B};font-size:29px;line-height:1;color:#ff4a5e;margin-right:auto;white-space:nowrap">Villain phase, round 3</div>${b("Auto: " + (this.auto ? "on" : "off"), "auto", { on: this.auto })}${nd.recap && nd.free ? "" : b("Hide", "hide")}</div>`;
      const wrap = (x) =>
        `<div style="position:absolute;inset:0;padding:14px 20px 16px;width:${W - 3}px;box-sizing:border-box;display:flex;flex-direction:column">${x}</div>`;
      if (!run && nd.recap) return wrap(head + this.recapD(nd));
      if (!run && this.sheet == "log")
        return wrap(
          head +
            `<div style="${B};font-size:26px;margin:14px 0 6px">What has happened</div>` +
            this.rowsD() +
            `<div style="margin-top:auto;display:flex;gap:10px">${b("Back to it", "log", { h: 46 })}</div>`,
        );
      const res = [
        st > 1 ? `+1, now ${s.thr.v} of 7` : "",
        st > 2 ? `you have ${s.hero.v} health` : "",
        st > 3 ? "2 cards" : "",
        "",
      ];
      const steps = `<div style="display:flex;flex-direction:column;gap:5px;margin-top:10px">${VSTEP.map((n, i) => {
        const on = i + 1 == st,
          dn = i + 1 < st;
        return `<div style="height:${on ? 36 : 30}px;box-sizing:border-box;border:2px solid ${on ? AMB : dn ? "#f4efe366" : "#f4efe333"};background:${on ? AMB : "transparent"};color:${on ? INK : dn ? "#f4efe3" : "#f4efe399"};display:flex;align-items:center;gap:8px;padding:0 12px;font-weight:800;font-size:${on ? 16 : 14}px"><span style="width:16px;${dn ? `color:${AMB}` : ""}">${dn ? "&#10003;" : i + 1}</span><span>${n}</span><span style="margin-left:auto;font-weight:600;font-size:13.5px">${dn ? res[i] : ""}</span></div>`;
      }).join("")}</div>`;
      const info = run
        ? {
            title: this.busy.q.say_ || nd.title,
            text: this.busy.q.why || "",
            eq: null,
            card: this.busy.q.dockCard || nd.card,
            cards: this.busy.q.dockCard ? null : nd.cards,
            opts: [],
          }
        : nd;
      const pics = (info.cards || [info.card]).filter(Boolean),
        pk = !run && nd.pick;
      const sy = pk ? 0 : 46 + 44 + 10 + 5 * 35 + 6 + 34;
      this.slotY = 48 + 14 + 44 + 10 + 4 * 35 + 36 + 20 + 30 + (wide ? 0 : 0);
      const pic =
        pics.length && !pk
          ? `<div style="position:relative;flex:none;width:150px;height:215px">${pics
              .map(
                (p, i) =>
                  `<img ${p.startsWith("back") ? "" : `data-zoom="${p}"`} data-p="pic" src="${U(p)}" alt="${N[p] || "Facedown card"}" style="position:absolute;${LAND.has(p) ? "left:0;top:36px;width:150px;height:105px" : `left:${(pics.length - 1 - i) * 14}px;top:${(pics.length - 1 - i) * 5}px;width:${150 - (pics.length - 1) * 14}px;height:${(150 - (pics.length - 1) * 14) / 0.697}px`};border-radius:7px;box-shadow:0 0 0 2px #000,0 8px 20px #000;${run && this.busy.q.away ? "opacity:0" : ""}">`,
              )
              .reverse()
              .join("")}</div>`
          : "";
      const eq = info.eq ? this.eqD(info.eq) : "";
      const now = `<div style="font-weight:800;font-size:14px;color:#f4efe3aa;margin-top:18px;height:20px">Happening now</div><div style="display:flex;gap:18px;margin-top:8px;${pk ? "" : "min-height:215px"}">${pic}<div style="flex:1;min-width:0"><div style="${B};font-size:31px;line-height:1.05">${info.title}</div>${eq || `<div style="font-size:16px;font-weight:600;line-height:1.4;margin-top:8px;color:#f4efe3dd">${info.text}</div>`}</div></div>`;
      const n = info.opts.length,
        bt = (o, i) =>
          `<button type="button" data-do="o${i}" style="min-height:${n > 1 ? 54 : 58}px;flex:1 1 ${n > 2 ? "100%" : "40%"};padding:4px 12px;border:3px solid ${o.red ? "#f4efe3" : INK};background:${o.red ? RED : "#f4efe3"};color:${o.red ? "#fff" : INK};cursor:pointer;line-height:1.12;${B};font-size:${o.t.length > 18 ? 21 : 25}px">${o.t}${o.sub ? `<span style="display:block;${P};letter-spacing:0;font-weight:700;font-size:13.5px;margin-top:2px">${o.sub}</span>` : ""}</button>`;
      const tip = run
        ? ""
        : pk
          ? ""
          : (nd.now || []).length && n < 2
            ? "Or click the glowing card in your hand."
            : nd.hot && !n
              ? "Click a glowing card on the table."
              : nd.hot
                ? "You can also click the glowing cards."
                : "Nothing moves until you press.";
      const dec = `<div style="margin-top:auto;border:3px solid ${AMB};padding:12px 14px 14px;${run ? "opacity:.75" : ""}"><div style="font-weight:800;font-size:15px;color:${AMB};margin-bottom:${pk ? 10 : 9}px">${run ? "Watch the table" : pk ? nd.ask : n > 1 || nd.hot ? "Your choice" : "When you are ready"}</div>${pk ? this.pickD(nd, wide) : `<div style="display:flex;flex-wrap:wrap;gap:10px">${run ? `<button type="button" data-do="skip" style="height:50px;flex:1;border:2px solid #f4efe3;background:transparent;color:#f4efe3;${P};font-weight:800;font-size:15px;cursor:pointer">Skip ahead</button>` : info.opts.map(bt).join("")}</div>`}${tip ? `<div style="font-size:14px;font-weight:600;color:#f4efe3aa;margin-top:${n ? 9 : 0}px">${tip}</div>` : ""}</div>`;
      const foot = `<div style="display:flex;gap:10px;margin-top:12px">${b("Log", "log", { h: 42 })}<span style="${this.last && !run ? "" : "opacity:.4"}">${b("Show that again", "replay", { h: 42 })}</span></div>`;
      return wrap(head + steps + now + dec + foot);
    }
    eqD(L) {
      return `<div style="display:flex;flex-direction:column;gap:7px;margin-top:10px">${L.map(([v, l, b, g], i) => `<div style="display:flex;align-items:center;gap:10px;${g == "=" ? "border-top:2px solid #f4efe3;padding-top:8px" : ""}"><span style="width:16px;font-weight:800;font-size:22px;text-align:center">${g || ""}</span><span style="min-width:44px;text-align:center;${B};font-size:27px;line-height:1;color:#fff;background:${b == INK ? RED : b};border:2px solid #000;padding:3px 8px;transform:skewX(-8deg);box-sizing:border-box">${v}</span><span style="font-weight:700;font-size:16px">${l == "Attack" ? "Rhino" : l}</span></div>`).join("")}</div>`;
    }
    // full-size cards to choose from, each with what it would cost you
    pickD(nd, wide) {
      const w = wide ? 162 : 190,
        h = w / 0.697;
      return `<div style="display:flex;gap:${nd.opts.length > 3 ? 11 : nd.opts.length > 2 ? 28 : 14}px">${nd.opts
        .map((o, i) => {
          const c = nd.pick[i],
            code = c == "hero" ? "01001a" : c;
          return `<button type="button" data-do="o${i}" style="flex:none;width:${w}px;padding:0;border:0;background:none;color:#f4efe3;cursor:pointer;text-align:left">${code ? `<img data-zoom="${code}" src="${U(code)}" alt="" style="display:block;width:${w}px;height:${r(h)}px;border-radius:8px;box-shadow:0 0 0 2px #000,0 0 0 5px ${AMB}">` : `<span style="display:flex;width:${w}px;height:${r(h)}px;border-radius:8px;box-sizing:border-box;border:3px dashed #f4efe3aa;align-items:center;justify-content:center;text-align:center;${B};font-size:27px;line-height:1.1;padding:10px">Let it<br>through</span>`}<span style="display:block;margin-top:12px;font-weight:800;font-size:15.5px;line-height:1.2;white-space:nowrap">${o.full || o.t}</span><span style="display:inline-block;margin-top:5px;background:${/no damage|take 0/.test(o.sub || "") ? HEAL : RED};color:#fff;${B};font-size:19px;line-height:1.15;padding:2px 9px;transform:skewX(-8deg);white-space:nowrap">${(o.sub || "").replace(/^./, (x) => x.toUpperCase())}</span></button>`;
        })
        .join("")}</div>`;
    }
    rowsD() {
      return `<div style="overflow:auto;min-height:0">${this.s.f.rows.map((x) => `<div style="display:flex;align-items:center;gap:12px;padding:7px 0;border-bottom:1px solid #f4efe333"><span style="position:relative;width:46px;height:46px;flex:none;border-radius:5px;overflow:hidden">${art(x[0], 0, 0, 46, 46)}</span><span style="flex:1;font-size:15px;font-weight:600;line-height:1.3">${x[1]}</span>${x[2] ? num(x[2], x[3], x[3] == AMB ? INK : "#fff") : ""}</div>`).join("") || '<div style="font-size:15px;font-weight:600">Nothing has happened yet.</div>'}</div>`;
    }
    // the round read back as a strip, step by step
    recapD(nd) {
      const s = this.s,
        G_ = [1, 2, 4].map((n) => [n, s.f.rows.filter((x) => (x[4] == 3 ? 4 : x[4]) == n)]).filter((x) => x[1].length);
      const tot = s.f.rows.length,
        w = tot > 11 ? 92 : 104;
      return `<div style="display:flex;gap:10px;margin:12px 0 4px">${[
        ["Your health", s.hero.v + " / 10", HEAL],
        ["Threat", s.thr.v + " / 7", AMB],
        ["Rhino's health", s.vil.v + " / 14", FOE],
      ]
        .map(
          ([a, b, c]) =>
            `<div style="flex:1;border:2px solid #f4efe344;border-bottom:6px solid ${c};padding:7px 12px"><div style="font-weight:800;font-size:13.5px">${a}</div><div style="${B};font-size:27px;line-height:1.1">${b}</div></div>`,
        )
        .join(
          "",
        )}</div><div style="overflow:auto;min-height:0;flex:1">${G_.map(([n, L]) => `<div style="padding:12px 0 4px"><div style="${B};font-size:23px;line-height:1.1;color:${AMB};margin-bottom:8px">${{ 1: "1. Threat", 2: "2. Attacks", 4: "3 and 4. Encounter cards" }[n]}</div><div style="display:flex;flex-wrap:wrap;gap:12px 12px">${L.map((x) => `<div style="width:${w}px"><div data-zoom="${x[0]}" style="position:relative;width:${w}px;height:84px;border-radius:7px;overflow:hidden;box-shadow:0 0 0 2px #f4efe3">${art(x[0], 0, 0, w, 84)}${x[2] ? `<span style="position:absolute;right:4px;bottom:4px">${num(x[2], x[3], x[3] == AMB ? INK : "#fff")}</span>` : ""}</div><div style="font-size:13px;font-weight:600;line-height:1.28;margin-top:6px">${x[1]}</div></div>`).join("")}</div></div>`).join("")}</div><div style="margin-top:12px;display:flex"><button type="button" data-do="o0" style="flex:1;height:56px;border:3px solid #f4efe3;background:${RED};color:#fff;${B};font-size:27px;cursor:pointer">${nd.opts[0].t}</button></div>`;
    }
    tags(nd) {
      return super.tags(nd);
    }
  }

  // Inspect: the card at full size beside what it means right now. Words and named cards open in place.
  const WD = {
    Toughness: "It comes into play with a tough status card.",
    Tough: "The next damage it would take is prevented, and the tough card is discarded instead.",
    Guard: "While this minion is engaged with you, you cannot attack the villain.",
    Patrol: "While this minion is engaged with you, you cannot thwart the main scheme.",
    Overkill: "Damage beyond what an ally can take is dealt to the player who controls it.",
    Surge: "After you resolve this card, reveal one more encounter card.",
    "Hazard icon": "Deal 1 more encounter card each villain phase while this is in play.",
    "Crisis icon": "While this is in play, you cannot remove threat from the main scheme.",
    "When revealed": "It happens once, as the card is turned over. Cards that cancel it must be played then.",
    Uses: "It enters with this many counters. When they are gone, discard it.",
    "(attack)": "This event is an attack, so anything that answers an attack can answer it.",
    "(defense)": "This event is a defense. Your hero does not have to exhaust to play it.",
    Wild: "Counts as any resource type you need.",
    Hinder: "It enters with this much extra threat for each player.",
    "Victory 2": "When it is defeated it goes to the victory display and is worth 2 points.",
  };
  const TR =
    "Aerial Attack Superpower Avenger Brute Criminal Elite Defender Item Tech Weapon Hydra Defense Skill Sentinel".split(
      " ",
    );
  const IN = {
    "01005": {
      t: "Event",
      cost: 3,
      x: "Hero Action (attack): Deal 8 damage to an enemy.",
      g: ["Mental", 1],
      set: "Core Set, Spider-Man",
      q: 3,
      ok: 1,
      now: "You can play this now. Pay 3 from your hand and your Web-Shooters.",
      n: [
        ["Can hit", "Hydra Mercenary, Sandman"],
        ["Not Rhino", "Hydra Mercenary has Guard, so Rhino cannot be attacked yet."],
        ["Against Sandman", "He is Tough, so all 8 damage would be prevented."],
      ],
      w: ["(attack)", "Guard", "Tough", "Aerial", "Attack", "Superpower"],
      c: ["01101", "01102", "01008"],
      a: "Play it",
    },
    "01003": {
      t: "Event",
      cost: 0,
      x: "Interrupt (defense): When you would take any amount of damage from an attack, prevent all of that damage.",
      g: ["Physical", 1],
      set: "Core Set, Spider-Man",
      q: 2,
      ok: 0,
      now: "Not yet. You play this when an attack is about to damage you.",
      n: [
        ["When it will help", "Rhino attacks for 5 this round. The game will stop and offer it to you."],
        ["Or spend it", "It pays for another card as 1 physical."],
      ],
      w: ["(defense)", "Defense", "Skill"],
      c: ["01094"],
      a: "Spend as resource",
    },
    "01094": {
      t: "Villain, stage I",
      hp: "9 of 14",
      x: "Rhino smashes things. Real good.",
      set: "Core Set, Rhino",
      ok: 0,
      now: "You cannot attack Rhino. Hydra Mercenary has Guard and is engaged with you.",
      n: [
        ["His attack this round", "2, and 3 more from Charge. A boost card can add to it."],
        ["Next stage", "Rhino II has 15 health. When he arrives, Breakin' & Takin' is revealed."],
      ],
      w: ["Guard", "Overkill", "Brute", "Criminal"],
      at: ["01099", "01098"],
      c: ["01101", "01107"],
    },
    "01102": {
      t: "Minion, engaged with you",
      hp: "4 of 4",
      x: "Toughness. (This character enters play with a tough status card.)",
      set: "Core Set, Rhino",
      q: 1,
      ok: 1,
      now: "You can attack Sandman, but he is Tough. The first hit only knocks that off.",
      n: [
        ["His attack", "3, every villain phase"],
        ["A good first hit", "Black Cat attacks for 1, so you waste the least."],
      ],
      w: ["Toughness", "Tough", "Elite"],
      c: ["01002"],
      a: "Attack Sandman",
    },
    "01101": {
      t: "Minion, engaged with you",
      hp: "3 of 3",
      x: "Guard. (While this minion is engaged with you, you cannot attack the villain.)",
      set: "Core Set, Rhino",
      q: 2,
      ok: 1,
      now: "You can attack it. It needs 3 damage, and then Rhino is open.",
      n: [
        ["Its attack", "1, every villain phase"],
        ["One way to do it", "Spider-Man for 2, then Black Cat for 1."],
      ],
      w: ["Guard", "Hydra"],
      c: ["01094", "01002"],
      a: "Attack it",
    },
    "01059": {
      t: "Ally",
      cost: 3,
      hp: "2 of 3",
      x: "Jessica Jones gets +1 THW for each side scheme in play.",
      g: ["Energy", 1],
      set: "Core Set, Justice",
      q: 1,
      ok: 1,
      now: "She is ready. She can thwart for 2 or attack for 2.",
      n: [
        ["Her thwart", "1 printed, and 1 more for Breakin' & Takin'"],
        ["What it costs her", "1 damage each time she thwarts or attacks"],
      ],
      w: ["Defender"],
      c: ["01107", "01097"],
      a: "Thwart with Jessica",
    },
    "01002": {
      t: "Ally",
      cost: 2,
      hp: "2 of 2",
      x: "Forced Response: After you play Black Cat from your hand, discard the top 2 cards of your deck. Add each card with a printed mental resource discarded this way to your hand.",
      g: ["Energy", 1],
      set: "Core Set, Spider-Man",
      q: 1,
      ok: 1,
      now: "She is ready. She can thwart for 1 or attack for 1.",
      n: [["What it costs her", "Attacking and thwarting: 1 damage to thwart is not taken, attacking costs none."]],
      w: ["Hero for Hire"],
      c: ["01101"],
      a: "Attack with Black Cat",
    },
    "01107": {
      t: "Side scheme",
      th: 3,
      x: "When Revealed: Place an additional 1 threat per player here. (Hazard Icon: Deal +1 encounter card during the villain phase.)",
      set: "Core Set, Rhino",
      q: 1,
      ok: 1,
      now: "You can thwart this. It needs 3, and Jessica Jones with Spider-Man can do it this turn.",
      n: [["While it is here", "You are dealt 2 encounter cards each round, not 1."]],
      w: ["Hazard icon", "When revealed"],
      c: ["01059", "01060"],
      a: "Thwart it",
    },
    "01097": {
      t: "Main scheme, stage 1B",
      th: "4 of 7",
      x: "Rhino is trying to break through the walls. If this stage is completed, the players lose the game.",
      set: "Core Set, Rhino",
      ok: 1,
      now: "You can thwart this. At 7 threat you lose the game.",
      n: [["Each round", "It gains 1 threat, so you have 2 more rounds before the last one."]],
      w: [],
      c: ["01107"],
      a: "Thwart it",
    },
    "01104": {
      t: "Treachery",
      x: "When Revealed: Rhino heals 4 damage. If no damage was healed this way, this card gains surge.",
      set: "Core Set, Rhino",
      q: 2,
      ok: 1,
      now: "You can cancel this with Enhanced Spider-Sense. It costs 1.",
      n: [
        ["If you let it happen", "Rhino heals 4, from 9 to 13 health."],
        ["No surge", "He has damage to heal, so no extra card this time."],
      ],
      w: ["When revealed", "Surge"],
      c: ["01094", "01004"],
    },
    "01188": {
      t: "Treachery",
      x: "When Revealed: Discard an upgrade or support you control. If no cards were discarded this way, this card gains surge.",
      set: "Core Set, Standard",
      q: 1,
      ok: 0,
      now: "You will choose which card to lose after you continue.",
      n: [
        ["What you could lose", "2 Web-Shooters, Heroic Intuition, Aunt May, Avengers Mansion"],
        ["The cheapest loss", "The Web-Shooter with the fewest counters left"],
      ],
      w: ["When revealed", "Surge"],
      c: ["01008", "01004"],
    },
    "01103": {
      t: "Minion",
      hp: "3",
      x: "When Revealed: Deal 1 damage to each hero.",
      set: "Core Set, Rhino",
      q: 1,
      ok: 0,
      now: "This is a boost card for this attack. Only its 2 boost icons count, so he does not enter play.",
      n: [["What it adds", "2 to this attack"]],
      w: ["When revealed", "Criminal"],
      c: ["01094"],
    },
    "01008": {
      t: "Upgrade",
      cost: 1,
      x: "Uses (3 web counters). Hero Resource: Exhaust Web-Shooter and remove 1 web counter from it to generate a wild resource.",
      g: ["Physical", 1],
      set: "Core Set, Spider-Man",
      q: 2,
      ok: 1,
      now: "Ready, with 2 counters left. It can pay 1 for any card.",
      n: [],
      w: ["Uses", "Wild", "Item", "Tech"],
      c: ["01005"],
    },
    "01004": {
      t: "Event",
      cost: 1,
      x: 'Hero Interrupt: When a treachery card is revealed from the encounter deck, cancel its "When Revealed" effects.',
      g: ["Mental", 1],
      set: "Core Set, Spider-Man",
      q: 2,
      ok: 0,
      now: "Not yet. The game will stop and offer it when a treachery is turned over.",
      n: [["Keep 1 to pay", "A Web-Shooter counter is enough."]],
      w: ["When revealed", "Superpower"],
      c: ["01008"],
      a: "Spend as resource",
    },
    "01001a": {
      t: "Hero",
      hp: "7 of 10",
      x: "Spider-Sense. Interrupt: When the villain initiates an attack against you, draw 1 card.",
      set: "Core Set, Spider-Man",
      ok: 1,
      now: "Ready. You can attack for 2, thwart for 2, or stay ready to defend for 3.",
      n: [
        ["Other side", "Peter Parker. You can flip once each turn."],
        ["If you defend", "You exhaust, and Rhino's attack does 3 less."],
      ],
      w: ["Avenger"],
      c: ["01094", "01004"],
      a: "Attack",
    },
    "01099": {
      t: "Attachment, on Rhino",
      x: "Attach to Rhino. Forced Interrupt: When Rhino attacks, the attack gains overkill. At the end of this attack, discard Charge.",
      set: "Core Set, Rhino",
      q: 2,
      ok: 0,
      now: "Rhino has +3 attack until his next attack ends.",
      n: [],
      w: ["Overkill"],
      c: ["01094"],
    },
    "01060": {
      t: "Event",
      cost: 2,
      x: "Hero Action (thwart): Remove 3 threat from a scheme. If you paid for this card using a mental resource, remove 4 instead.",
      g: ["Energy", 1],
      set: "Core Set, Justice",
      ok: 1,
      now: "You can play this now. It would clear Breakin' & Takin' on its own.",
      n: [
        ["Pay with Backflip and Energy", "That removes 3. Swinging Web Kick is mental, so spending it would remove 4."],
      ],
      w: ["Thwart"],
      c: ["01107", "01097"],
      a: "Play it",
    },
    "01088": {
      t: "Resource",
      x: "You can have at most 1 copy of this card in your deck.",
      g: ["Energy", 2],
      set: "Core Set",
      ok: 1,
      now: "Spend it to pay 2 for any card. It cannot be played on its own.",
      n: [],
      w: [],
      c: ["01005", "01060"],
    },
  };
  delete IN["01002"].x;
  Object.assign(IN["01002"], {
    x: "Forced Response: After you play Black Cat, discard the top 2 cards of your deck. Add each card with a printed mental resource discarded this way to your hand.",
    n: [["Her attack", "1. Enough to finish Hydra Mercenary after Spider-Man hits it."]],
  });
  const ORD = [
    "01005",
    "01060",
    "01088",
    "01003",
    "01004",
    "01001a",
    "01002",
    "01059",
    "01008",
    "01097",
    "01107",
    "01094",
    "01099",
    "01101",
    "01102",
  ];
  function openInspect(vp, code, from) {
    const { ph, W, H, el } = vp;
    if (vp.ins) vp.ins.remove();
    const d = document.createElement("div");
    vp.ins = d;
    d.dataset.p = "ins";
    d.style.cssText = `position:absolute;inset:0;z-index:98;color:#fff;${P}`;
    el.appendChild(d);
    const S_ = { c: code, open: null, back: [] };
    const paint = (dir) => {
      const c = S_.c,
        i = IN[c] || {
          t: "Card",
          x: "",
          ok: 0,
          now: "Nothing to do with this card right now.",
          n: [],
          w: [],
          c: [],
          set: "",
        },
        land = LAND.has(c),
        name_ = N[c];
      const chip_ = (t, do_, on) =>
        `<button type="button" data-i="${do_}" style="min-height:${ph ? 40 : 36}px;padding:0 13px;border:2px solid ${on ? AMB : "#f4efe3aa"};background:${on ? AMB : "transparent"};color:${on ? INK : "#f4efe3"};${P};font-weight:800;font-size:14px;cursor:pointer">${t}</button>`;
      const cardChip = (k) =>
        `<button type="button" data-i="card:${k}" style="height:46px;padding:0 13px 0 0;border:2px solid #f4efe3aa;background:transparent;color:#f4efe3;${P};font-weight:800;font-size:14px;cursor:pointer;display:flex;align-items:center;gap:9px;overflow:hidden"><span style="position:relative;width:42px;height:42px;overflow:hidden;display:block">${art(k, 0, 0, 42, 42)}</span>${N[k]}</button>`;
      const lab = (t) =>
        `<div style="font-weight:800;font-size:14px;color:#f4efe3a8;margin:${ph ? 15 : 17}px 0 7px">${t}</div>`;
      const words = i.w || [];
      const now = `<div style="border:3px solid ${i.ok ? HEAL : RED};background:${i.ok ? "#2f9e6330" : "#c8102e33"};padding:11px 14px;font-size:${ph ? 15.5 : 17}px;font-weight:700;line-height:1.36">${i.now}</div>`;
      const facts = [...(i.hp ? [["Health", i.hp]] : []), ...(i.th ? [["Threat", i.th]] : []), ...i.n];
      const rules = `${lab("Right now")}${now}${facts.length ? `<div style="margin-top:13px;display:flex;flex-direction:column;gap:9px">${facts.map(([a, b]) => `<div style="font-size:15px;line-height:1.38"><b style="color:${AMB}">${a}.</b> ${b}</div>`).join("")}</div>` : ""}${i.at ? lab("Attached") + `<div style="display:flex;flex-wrap:wrap;gap:8px">${i.at.map(cardChip).join("")}</div>` : ""}${words.some((w) => !WD[w]) ? `<div style="margin-top:13px;font-size:14.5px"><b style="color:${AMB}">Traits.</b> ${words.filter((w) => !WD[w]).join(", ")}</div>` : ""}${
        words.some((w) => WD[w])
          ? lab("Words to know") +
            `<div style="display:flex;flex-wrap:wrap;gap:8px">${words
              .filter((w) => WD[w])
              .map((w) => chip_(w, "word:" + w, S_.open == w))
              .join(
                "",
              )}</div>${S_.open ? `<div data-p="def" style="margin-top:9px;border-left:5px solid ${AMB};background:#f4efe31a;padding:9px 12px;font-size:15px;font-weight:600;line-height:1.38"><b>${S_.open}.</b> ${WD[S_.open]}</div>` : ""}`
          : ""
      }${i.c.length ? lab("Cards that matter here") + `<div style="display:flex;flex-wrap:wrap;gap:8px">${i.c.map(cardChip).join("")}</div>` : ""}`;
      const act = (t, id, red, o = "") =>
        `<button type="button" data-i="${id}" style="height:50px;border:${red ? 3 : 2}px solid ${red ? "#f4efe3" : "#f4efe3aa"};background:${red ? RED : INK};color:#fff;${red ? B + ";font-size:24px" : P + ";font-weight:800;font-size:15px"};cursor:pointer;white-space:nowrap;padding:0 16px;${o}">${t}</button>`;
      const head = `<div style="display:flex;align-items:stretch">${i.cost != null ? `<div style="background:${RED};color:#fff;${B};font-size:${ph ? 32 : 42}px;line-height:1;display:flex;align-items:center;padding:0 ${ph ? 15 : 20}px">${i.cost}</div>` : ""}<div style="padding:${ph ? "8px 12px" : "10px 18px"};min-width:0;flex:1"><div style="${B};font-size:${ph ? (name_.length > 18 ? 22 : 26) : name_.length > 18 ? 29 : 36}px;line-height:1.05">${name_}</div><div style="font-weight:700;font-size:14px;margin-top:3px">${i.t}</div></div>`;
      const foot = `${i.g ? `<div style="font-weight:700;font-size:14.5px;margin-top:8px">Pays ${i.g[1]} ${i.g[0].toLowerCase()} when you spend it.</div>` : ""}`;
      if (!ph) {
        const ch = 520,
          cw = ch * 0.697,
          lw = 470,
          L = (W - lw - 560 - 20) / 2;
        d.innerHTML = fast(`<div data-i="shut" style="position:absolute;inset:0;background:#0b0807d9"></div>
   <div data-p="card" style="position:absolute;left:${L}px;top:82px;width:${lw}px;height:728px;background:${PAPER};color:${INK};box-shadow:0 0 0 4px ${INK},0 30px 70px #000;display:flex;flex-direction:column;overflow:hidden">${head}</div><div style="flex:1;min-height:0;background:#ddd4bf;border:solid ${INK};border-width:4px 0;display:flex;align-items:center;justify-content:center;padding:12px"><img src="${U(c)}" alt="${name_}" style="${land ? "width:440px" : "height:100%;max-height:520px"};display:block;border-radius:14px;box-shadow:0 8px 24px #0008"></div><div style="padding:12px 18px 14px"><div style="font-size:15.5px;font-weight:600;line-height:1.4">${i.x}</div>${foot}<div style="font-size:13.5px;font-weight:600;margin-top:8px;color:#5b5145">${i.set}${i.q ? `, ${i.q} in the set` : ""}</div></div></div>
   <div data-p="rules" style="position:absolute;left:${L + lw + 20}px;top:82px;width:560px;height:728px;box-sizing:border-box;background:${INK};border:4px solid ${PAPER};box-shadow:0 30px 70px #000;padding:16px 24px 20px;display:flex;flex-direction:column"><div style="display:flex;align-items:center"><div style="${B};font-size:30px;margin-right:auto">Rules and state</div>${S_.back.length ? act("Back", "back", 0, "height:40px;margin-right:8px") : ""}${act("Close", "shut", 0, "height:40px")}</div><div style="overflow:auto;flex:1;min-height:0">${rules}</div>${i.a ? `<div style="padding-top:14px;display:flex">${act(i.a, "act", 1, "flex:1;height:56px")}</div>` : ""}</div>
   <div style="position:absolute;left:${L}px;width:${lw + 580}px;top:826px;display:flex;justify-content:space-between">${act("Previous card", "prev", 0, "height:44px")}<span style="align-self:center;font-size:14px;font-weight:600">Click outside the card to close</span>${act("Next card", "next", 0, "height:44px")}</div>`);
      } else {
        const small = H < 700,
          ih = small ? 200 : 290,
          iw = ih * 0.697;
        d.innerHTML =
          fast(`<div data-i="shut" style="position:absolute;inset:0;background:#0b0807d9"></div><div data-p="card" style="position:absolute;left:0;top:${small ? 26 : 44}px;width:${W}px;bottom:0;background:${INK};border-radius:16px 16px 0 0;overflow:hidden;box-shadow:0 -10px 40px #000;display:flex;flex-direction:column"><div style="background:${PAPER};color:${INK};border-bottom:4px solid ${INK}">${head}<button type="button" data-i="shut" aria-label="Close" style="width:52px;border:0;background:none;color:${INK};font-size:26px;font-weight:800;cursor:pointer">&#10005;</button></div></div>
   <div style="flex:1;min-height:0;overflow:auto;padding:12px 14px 16px"><div style="display:flex;gap:13px;align-items:flex-start">${land ? "" : `<img data-i="big" src="${U(c)}" alt="${name_}" style="width:${r(iw)}px;height:${ih}px;flex:none;border-radius:9px;display:block">`}<div style="flex:1;min-width:0">${land ? `<img data-i="big" src="${U(c)}" alt="${name_}" style="width:100%;display:block;border-radius:9px;margin-bottom:10px">` : ""}<div style="font-size:14.5px;font-weight:600;line-height:1.38">${i.x}</div>${foot}<div style="font-size:12.5px;font-weight:600;margin-top:8px;color:#f4efe3a8">${i.set}</div></div></div>${rules}</div>
   <div style="display:flex;gap:7px;padding:9px 10px 11px;border-top:2px solid #f4efe333">${S_.back.length ? act("Back", "back", 0, "flex:1") : act("&#8249;", "prev", 0, "width:54px;font-size:26px;line-height:1")}${i.a ? act(i.a, "act", 1, `flex:3;padding:0 6px;font-size:${i.a.length > 17 ? 19 : 22}px`) : `<span style="flex:3"></span>`}${act("&#8250;", "next", 0, "width:54px;font-size:26px;line-height:1")}</div></div>`);
      }
      const A = [...d.querySelectorAll("[data-p]")];
      if (dir === "in") {
        vp.insA = [];
        A.forEach((e, k) => {
          if (e.dataset.p == "def") return;
          const kf = ph
            ? [{ transform: "translateY(100%)" }, { transform: "none" }]
            : [
                { opacity: 0, transform: k ? "translateX(-90px)" : "scale(.55) rotate(-4deg)" },
                { opacity: 1, transform: "none" },
              ];
          vp.insA.push(
            e.animate(kf, {
              duration: ph ? 300 : 320,
              delay: k ? 110 : 0,
              easing: "cubic-bezier(.2,.9,.25,1)",
              fill: "backwards",
            }),
          );
        });
      } else if (dir) {
        const e = A[0];
        vp.insA = [
          e.animate(
            [
              { opacity: 0.3, transform: `translateX(${dir * 60}px)` },
              { opacity: 1, transform: "none" },
            ],
            { duration: 200, easing: "ease-out" },
          ),
        ];
      } else vp.insA = [];
    };
    const act = (id) => {
      const go = (c, dir) => {
        S_.c = c;
        S_.open = null;
        paint(dir);
      };
      if (id == "shut" || id == "act") {
        d.remove();
        vp.ins = null;
        vp.insDone && vp.insDone(id, S_.c);
        return;
      }
      if (id == "prev" || id == "next") {
        const L = vp.order || ORD,
          i = Math.max(0, L.indexOf(S_.c));
        S_.back = [];
        return go(L[(i + (id == "next" ? 1 : -1) + L.length) % L.length], id == "next" ? 1 : -1);
      }
      if (id == "back") return go(S_.back.pop(), -1);
      if (id.startsWith("card:")) {
        S_.back.push(S_.c);
        return go(id.slice(5), 1);
      }
      if (id.startsWith("word:")) {
        const w = id.slice(5);
        S_.open = S_.open == w ? null : w;
        return paint();
      }
    };
    d.act = act;
    d.addEventListener("click", (e) => {
      e.stopPropagation();
      const b = e.target.closest("[data-i]");
      if (b) act(b.dataset.i);
    });
    d.addEventListener("mouseover", (e) => e.stopPropagation());
    paint("in");
    return d;
  }

  // The battle talks: heroes, the villain and a narrator at the turning points. Each press plays one moment.
  const say = (who, t, rule, cite) => ({ who, t, rule, cite });
  const flyEv = (q, c, to, t) => {
    const i = q.s.hand.indexOf(c),
      p = q.at("h" + i),
      m = mid(q),
      g = cp(q.P(to)),
      d = q.at("pd");
    q.hide(q.cu("h" + i), t);
    q.fly(
      c,
      [
        [...p, 0, 0],
        [m[0], q.ph ? m[1] : m[1] - 80, q.ph ? 170 : 240, 320, 560],
        [g[0], g[1], q.ph ? 56 : 120, 240, 150],
        [d[0], d[1], d[2], 420, 0],
      ],
      t,
    );
    q.set(
      (s) => {
        s.hand.splice(i, 1);
        s.dk = [s.dk[0], s.dk[1] + 1, c];
      },
      t + 30,
      {},
    );
    return t + 1130;
  };
  const dmg = (q, src, to, n, fn, o = {}) => {
    const h = q.lunge(src, to, q.t, { near: 0.55, soft: o.soft });
    q.hit(to, h, "-" + n, o.c || RED, o.o || {});
    q.set(fn, h + 60);
    q.t = h + 780;
    return h;
  };
  const newAlly = (q, c, a, t, foe) => {
    q.set((s) => {
      (foe ? s.minions : s.allies).push({ ...a, c });
    }, t);
    const p = q.at(c),
      e = q.at("ek");
    q.a(q.cu(c), [{ opacity: 0 }, { opacity: 0 }], 900, t, "", "forwards");
    q.show(q.cu(c), t + 902);
    const m = mid(q);
    q.fly(
      c,
      [
        [...e, 0, 0],
        [m[0], m[1] - (q.ph ? 20 : 90), q.ph ? 160 : 230, 420, 260],
        [p[0], p[1], p[2], 240, 0],
      ],
      t,
      { back: "encounter", flipAt: 200 },
    );
    q.t = t + 1100;
  };
  const TALK = {
    one: {
      start(s) {
        s.vil.v = 8;
        s.thr.v = 5;
        s.minions = [s.minions[1]];
        s.log = "Your turn";
      },
      steps: [
        [
          "You bring Rhino below half health",
          (q) =>
            dmg(q, "hero", "vil", 2, (s) => {
              s.vil.v -= 2;
              s.hero.exh = 1;
              s.log = "Spider-Man hits Rhino for 2|Rhino takes 2";
            }),
          say("hero", "That one landed, Rhino. You felt it."),
        ],
        [
          "Your allies bring him down to a quarter",
          (q) => {
            dmg(q, "01002", "vil", 1, (s) => {
              s.vil.v -= 1;
              s.allies[0].exh = 1;
            });
            dmg(q, "01059", "vil", 2, (s) => {
              s.vil.v -= 2;
              s.allies[1].exh = 1;
              s.allies[1].v--;
              s.log = "Rhino has 3 health left|Rhino: 3 health left";
            });
          },
          say("vil", "Rhino don't stop! Rhino don't ever stop!"),
        ],
        [
          "You clear a side scheme",
          (q) => {
            const t = flyEv(q, "01060", "01107", q.t);
            q.hit("01107", t - 150, "-3", T);
            q.set((s) => {
              s.sides[0].v = 0;
              s.log = "Breakin' & Takin' is cleared|Side scheme cleared";
            }, t);
            q.t = t + 650;
            q.out("01107", "ed", q.t);
            q.set((s) => {
              s.sides = [];
              s.ek = [s.ek[0], s.ek[1] + 1, "01107"];
            }, q.t + 20);
            q.t += 750;
          },
          say("hero", "Breakin' & Takin' is done. Next."),
        ],
        [
          "The main scheme is almost complete",
          (q) => {
            q.hit("01097", q.t, "+1", AMB, { fg: INK, calm: 1 });
            q.set((s) => {
              s.thr.v++;
              s.log = "The Break-In!: 6 of 7 threat|6 of 7 threat";
            }, q.t + 60);
            q.t += 1000;
          },
          say("vil", "Outta my way. Job's almost done!"),
        ],
        [
          "Rhino brings you to half health",
          (q) =>
            dmg(q, "vil", "hero", 2, (s) => {
              s.hero.v -= 2;
              s.log = "Rhino hits you for 2|You take 2";
            }),
          say("vil", "Stand still and get flattened!"),
        ],
      ],
    },
    camp: {
      start(s) {
        s.vil = { v: 16, max: 16 };
        s.thr = { v: 2, max: 5 };
        s.minions = [{ ...s.minions[1], v: 2, max: 2, atk: [["ATK", 2, A]], tag: "" }];
        s.minions[0].c = "01101";
        s.sides = [
          { c: "01107", v: 2 },
          { c: "01109", v: 1 },
          { c: "01108", v: 3 },
        ];
        s.allies = [s.allies[1]];
        s.atts = ["01099"];
        s.ups = [...s.ups.slice(0, 4), { c: "01091" }];
        s.vilo = {
          atk: [
            ["SCH", 1, S],
            ["ATK", 2, A],
          ],
        };
        s.vatk = 2;
        s.rd = 1;
        s.nohaz = 1;
        s.note = "+1 threat each round";
        s.log = "Issue #2: Deploy the Sentinels|Issue #2";
        s.ek = [19, 3, "01106"];
      },
      steps: [
        [
          "The battle opens",
          (q) => {
            q.hit("vil", q.t, "!", S, { calm: 1 });
            q.t += 700;
          },
          say(
            "vil",
            "TARGET LOCATED: SPIDER-MAN. THREAT LEVEL: MAXIMUM. SURRENDER.",
            "You lose once Operation Zero Tolerance has 4 cards under it. An ally defeated by an enemy attack goes there.",
            "MC32 p. 9",
          ),
        ],
        [
          "What you did in issue #1 matters",
          (q) => {
            q.hit("hero", q.t, "Ready", HEAL, { calm: 1, fs: q.ph ? 17 : 32 });
            q.t += 800;
          },
          say(
            "hero",
            "What I did last time paid off. Time to use it.",
            "You start with a role upgrade, because Frightened Police was defeated in issue #1.",
            "MC32 p. 10",
          ),
        ],
        [
          "You clear Abduction Protocols",
          (q) => {
            dmg(
              q,
              "hero",
              "01107",
              2,
              (s) => {
                s.sides[0].v = 0;
                s.hero.exh = 1;
                s.log = "Abduction Protocols is cleared|Scheme cleared";
              },
              { c: T },
            );
            q.out("01107", "ed", q.t);
            q.set((s) => {
              s.sides.shift();
              s.ek = [s.ek[0], s.ek[1] + 1, "01107"];
            }, q.t + 20);
            q.t += 700;
            newAlly(q, "32089", al("32089", 3, 3, 1, 1), q.t);
          },
          say(
            "hero",
            "Cell's open! Can you fight? Good, because I could use the company.",
            "A random Captive ally joined you. Win, and each one who came with you is kept for later issues.",
            "MC32 pp. 10, 12",
          ),
        ],
        [
          "You bring the Sentinel to half health",
          (q) => {
            const t = flyEv(q, "01005", "vil", q.t);
            q.hit("vil", t - 150, "-8", RED);
            q.set((s) => {
              s.vil.v -= 8;
              s.log = "Sentinel: 8 health left";
            }, t - 90);
            q.t = t + 850;
          },
          say("vil", "STRUCTURAL DAMAGE DETECTED. PURSUIT CONTINUES."),
        ],
        [
          "You save Jubilee at the mall",
          (q) => {
            dmg(
              q,
              "01059",
              "01109",
              1,
              (s) => {
                s.sides[0].v = 0;
                s.allies[0].exh = 1;
                s.allies[0].v--;
                s.log = "Mutants at the Mall is cleared|Scheme cleared";
              },
              { c: T },
            );
            q.set((s) => {
              s.sides.shift();
            }, q.t);
            q.t += 200;
            newAlly(q, "32088b", al("32088b", 3, 3, 1, 1), q.t);
            newAlly(q, "01102", { c: "01102", v: 5, max: 5, col: FOE, atk: [["ATK", 3, A]] }, q.t, 1);
          },
          say(
            "nar",
            "Fireworks go off in the food court. A kid in a yellow coat waves at Spider-Man.",
            "Jubilee joins you, but a Sentinel is revealed too. If she is still in play when you win, she starts issue #3 with you.",
            "MC32 pp. 10, 12",
          ),
        ],
      ],
    },
  };
  const skinOn = () => {
    Object.assign(SK, {
      "01094": "32084",
      "01097": "32087b",
      "01107": "32100",
      "01109": "32088a",
      "01108": "32104",
      "01099": "32095",
      "01101": "32101",
      "01102": "32105",
      "m-rhino": "m-sentinel",
      "v-rhino": "v-sentinel",
      "s-rhino": "m-sentinel",
    });
    Object.assign(N, {
      "01094": "Sentinel",
      "01097": "Night of the Sentinels",
      "01107": "Abduction Protocols",
      "01109": "Mutants at the Mall",
      "01108": "Operation Zero Tolerance",
      "01099": "Learning A.I.",
      "01101": "Sentinel Mark II",
      "01102": "Sentinel Mark V",
      32089: "Rictor",
      "32088b": "Jubilee",
      32084: "Sentinel",
    });
    Object.assign(FOC, {
      "01094": [0.43, 0.17],
      "01097": [0.78, 0.4],
      "01107": [0.2, 0.5],
      "01109": [0.2, 0.42],
      "01108": [0.24, 0.5],
      "01099": [0.6, 0.08],
      "01101": [0.68, 0.17],
      "01102": [0.55, 0.22],
      32089: [0.6, 0.17],
      "32088b": [0.5, 0.17],
    });
    FACE["v-rhino"] = [0.33, 0.15, 631, 960];
  };
  // a round portrait of whoever speaks
  const faceOf = (who, d) => {
    const im = who == "hero" ? "h-spider" : "v-rhino";
    return `<div data-t="face" style="position:relative;width:${d}px;height:${d}px;flex:none;border-radius:50%;overflow:hidden;border:3px solid ${who == "hero" ? "#fff" : "#fff"};box-shadow:0 0 0 3px ${INK},0 6px 16px #000a;background:${INK};box-sizing:border-box">${G.faceImg(im, d, d, 0.5, 0.5, who == "hero" ? 2.6 : 1.9)}</div>`;
  };
  class TK extends VP {
    constructor(el, L, ph, W, H, man, kind) {
      const root = el;
      root.innerHTML = "";
      const bar = document.createElement("div"),
        tb = document.createElement("div");
      bar.style.cssText = `position:absolute;left:0;top:0;width:${W}px;height:64px;box-sizing:border-box;background:${PAPER};color:${INK};display:flex;align-items:center;gap:10px;padding:0 ${ph ? 10 : 24}px;${P}`;
      tb.style.cssText = `position:absolute;left:0;top:64px;width:${W}px;height:${H}px;overflow:hidden;background:#15110e`;
      root.append(bar, tb);
      TK.kind = kind;
      super(tb, L, ph, W, H, man);
      this.bar = bar;
      bar.addEventListener("click", (e) => {
        const b = e.target.closest("[data-do]");
        if (!b) return;
        b.dataset.do == "next" ? this.step() : this.reset();
      });
      this.paintBar();
    }
    reset() {
      this.kind = TK.kind_?.get(this) || TK.kind;
      (TK.kind_ = TK.kind_ || new WeakMap()).set(this, this.kind);
      this.T = TALK[this.kind];
      clearTimeout(this.tm);
      this.busy = null;
      this.free = 1;
      this.i = 0;
      this.line = null;
      this.big = 0;
      const s = base();
      s.talk = 1;
      this.T.start(s);
      s.actsOff = 0;
      s.f = { step: 0, todo: [], dealt: [], rows: [] };
      s.hs = {};
      this.s = s;
      this.hist = [];
      this.node = "tk";
      this.last = null;
      this.sheet = "";
      this.draw();
      this.bar && this.paintBar();
    }
    step() {
      if (this.ins) return;
      if (this.busy) return this.commit();
      if (this.i >= this.T.steps.length) return this.reset();
      const st = this.T.steps[this.i++];
      this.line = null;
      this.big = 0;
      this.next_ = st[2];
      this.go((q) => {
        q.t = 80;
        st[1](q);
        return "tk";
      });
      this.paintBar();
    }
    commit() {
      if (!this.busy) return;
      this.line = this.next_;
      this.pop = 1;
      super.commit();
      this.paintBar();
    }
    paintBar() {
      const b = (t, id, red) =>
        `<button type="button" data-do="${id}" style="height:46px;padding:0 ${this.ph ? 13 : 20}px;border:${red ? 3 : 2}px solid ${INK};background:${red ? RED : "#fff"};color:${red ? "#fff" : INK};${red ? B + `;font-size:${this.ph ? 19 : 23}px` : P + ";font-weight:800;font-size:14px"};cursor:pointer;white-space:nowrap">${t}</button>`;
      const n = this.T.steps.length,
        e = this.i >= n && !this.busy;
      this.bar.innerHTML = `<span style="font-size:${this.ph ? 13.5 : 16}px;font-weight:800;line-height:1.25;margin-right:auto;min-width:0">${this.i ? `${this.i} of ${n}. ${this.T.steps[this.i - 1][0]}` : this.kind == "camp" ? "A campaign battle, one moment at a time" : "A single game, one moment at a time"}</span>${this.i && !e ? b("Start over", "over") : ""}${b(e ? "Start over" : this.busy ? "Skip ahead" : this.i ? "Next moment" : this.ph ? "Start" : "Play the first moment", "next", 1)}`;
    }
    dock(run) {
      let c = "";
      if (!run && this.line) c += this.voice(this.line);
      this.over.innerHTML = fast(c);
      if (this.pop && !run && this.line) {
        this.pop = 0;
        const f = [...this.over.querySelectorAll('[data-t="face"]')],
          b = [...this.over.querySelectorAll('[data-t="bub"]')],
          u = [...this.over.querySelectorAll('[data-t="rule"]')];
        this.tr = [];
        const an = (e, kf, d, dl) =>
          this.tr.push(e.animate(kf, { duration: d, delay: dl, easing: "ease-out", fill: "backwards" }));
        f.forEach((e) =>
          an(e, [{ transform: "scale(0)" }, { transform: "scale(1.18)", offset: 0.6 }, { transform: "none" }], 320, 0),
        );
        b.forEach((e) =>
          an(
            e,
            [
              { transform: "scale(.1)", opacity: 0 },
              { transform: "scale(1.07)", opacity: 1, offset: 0.5 },
              { transform: "scale(.97)", offset: 0.75 },
              { transform: "none" },
            ],
            420,
            130,
          ),
        );
        u.forEach((e) =>
          an(
            e,
            [
              { opacity: 0, transform: "translateY(-10px)" },
              { opacity: 1, transform: "none" },
            ],
            260,
            520,
          ),
        );
      }
    }
    press(id) {
      if (id == "bub") {
        this.just = 1;
        if (this.ph) {
          if (this.big) {
            this.line = null;
            this.big = 0;
          } else this.big = 1;
        } else this.line = null;
        return this.dock();
      }
      if (id == "guide") {
        this.just = 1;
        return this.guide();
      }
    }
    // the rule in full, from the line's own note
    guide() {
      const l = this.line,
        { ph, W, H } = this,
        w = ph ? W : 520,
        d = document.createElement("div");
      d.dataset.p = "sheet";
      d.style.cssText = `position:absolute;right:0;top:${ph ? H * 0.3 : 48}px;width:${w}px;bottom:0;background:${PAPER};color:${INK};z-index:97;box-sizing:border-box;padding:18px 22px;border-left:4px solid ${INK};box-shadow:-20px 0 50px #000a;display:flex;flex-direction:column;${P}`;
      d.innerHTML = `<div style="${B};font-size:31px;line-height:1.05">Mission guide</div><div style="font-weight:700;font-size:15px;margin:4px 0 14px">Issue #2, Deploy the Sentinels</div>${missionRules(l.rule)}<div style="margin-top:auto;display:flex"><button type="button" style="height:52px;flex:1;border:3px solid ${INK};background:${RED};color:#fff;${B};font-size:24px;cursor:pointer">Back to the battle</button></div>`;
      d.addEventListener("click", (e) => {
        e.stopPropagation();
        if (e.target.closest("button")) d.remove();
      });
      this.el.appendChild(d);
      d.animate([{ transform: ph ? "translateY(100%)" : "translateX(100%)" }, { transform: "none" }], {
        duration: 260,
        easing: "cubic-bezier(.2,.9,.3,1)",
      });
    }
    voice(l) {
      const { ph, W, H, L } = this,
        who = l.who,
        nm_ = who == "hero" ? "Spider-Man" : who == "vil" ? N["01094"] : "",
        nar = who == "nar";
      const bub = (o) =>
        `<button type="button" data-do="bub" data-t="bub" aria-label="${ph ? "Open or close this line" : "Close this line"}" style="pointer-events:auto;position:relative;display:block;text-align:left;margin:0;border:3px solid ${INK};border-radius:${nar ? 0 : o.r || 18}px;background:${nar ? "#ffe27a" : "#fff"};color:${INK};${P};cursor:pointer;padding:${o.p || "8px 14px"};box-shadow:4px 5px 0 #000a;transform-origin:${o.or || "0 50%"};${o.css || ""}">${nm_ && !o.nn ? `<span style="display:block;color:${RED};font-weight:800;font-size:${o.ns || 13.5}px;line-height:1.2">${nm_}</span>` : ""}<span style="display:block;font-weight:700;font-size:${o.fs || 17}px;line-height:1.28">${l.t}</span>${nar ? "" : o.tail || ""}</button>`;
      const rule = (o = {}) =>
        l.rule
          ? `<div data-t="rule" style="pointer-events:auto;background:${INK};color:#fff;border:2px solid #f4efe3;font-size:${o.fs || 13.5}px;font-weight:600;line-height:1.36;padding:7px 11px;${o.css || ""}">${l.rule} <span style="white-space:nowrap;color:#f4efe3b0">${l.cite}</span> <button type="button" data-do="guide" style="border:0;background:none;color:${AMB};${P};font-weight:800;font-size:${o.fs || 13.5}px;padding:0;cursor:pointer;white-space:nowrap;text-decoration:underline">In the guide</button></div>`
          : "";
      const tail = (css, rot) =>
        `<span style="position:absolute;${css};width:0;height:0;border:11px solid transparent;border-right:18px solid ${INK};transform:rotate(${rot}deg)"><span style="position:absolute;left:-4px;top:-7px;border:7px solid transparent;border-right:12px solid #fff"></span></span>`;
      if (!ph && L == "A") {
        const x = 944,
          w = 470;
        return `<div style="position:absolute;left:${x}px;bottom:${H - 822}px;width:${w}px"><div style="display:flex;align-items:center;gap:20px">${nar ? "" : faceOf(who, l.rule ? 62 : 78)}${bub({ fs: l.rule ? 15.5 : 18, tail: tail("left:-25px;top:calc(50% - 11px)", 0), css: "flex:0 1 auto" })}</div>${rule({ fs: 12.5, css: "margin-top:7px;padding:5px 10px" })}</div>`;
      }
      if (!ph) {
        const h = who != "vil";
        return `<div style="position:absolute;left:${h ? 16 : 1178}px;top:${h ? 64 : 102}px;width:${h ? 250 : 246}px">${bub({ fs: 18, p: "10px 15px 12px", or: h ? "60% 120%" : "40% 120%", tail: tail(`left:${h ? 150 : 80}px;bottom:-25px`, h ? 90 : 90) })}${rule({ css: `margin-top:${nar ? 8 : 28}px` })}</div>`;
      }
      if (this.big) {
        return `<div style="position:absolute;left:8px;right:8px;top:46px"><div style="display:flex;align-items:flex-start;gap:18px">${nar ? "" : faceOf(who, 58)}${bub({ fs: 17, tail: tail("left:-25px;top:18px", 0), css: "flex:1" })}</div>${rule({ fs: 14.5, css: "margin-top:9px" })}<div style="text-align:center;margin-top:7px"><span style="background:${INK};color:#fff;font-size:12.5px;font-weight:700;padding:3px 10px">Tap the bubble to close it</span></div></div>`;
      }
      const more = l.rule
        ? `<span data-t="rule" style="position:absolute;right:6px;bottom:-11px;background:${AMB};border:2px solid ${INK};color:${INK};font-weight:800;font-size:11.5px;line-height:17px;padding:0 6px">What it means</span>`
        : "";
      if (L == "A")
        return `<div style="position:absolute;left:0;top:0;width:${W}px;height:42px;background:${INK}"></div><div style="position:absolute;left:5px;right:5px;top:3px;display:flex;align-items:center;gap:15px">${nar ? "" : faceOf(who, 40)}<div style="flex:1;position:relative">${bub({ nn: 1, r: 12, p: "2px 9px", fs: l.t.length > 50 ? 12.5 : 14.5, css: "width:100%;min-height:39px;box-shadow:none", tail: tail("left:-25px;top:8px", 0) })}${more}</div></div>`;
      const sm = H < 700,
        half = W / 2,
        top_ = 46,
        hh = (sm ? 176 : 216) - 60 - top_ + 4;
      if (nar)
        return `<div style="position:absolute;left:8px;right:8px;top:${top_}px">${bub({ nn: 1, fs: 14, p: "6px 11px", css: "width:100%" })}${more}</div>`;
      const v = who == "vil";
      const fs = l.t.length > 55 ? (sm && !v ? 12 : 13.5) : l.t.length > 38 ? (sm && !v ? 13 : 14.5) : 16;
      return `<div style="position:absolute;left:${v ? 8 : half + 12}px;width:${r(v ? W * 0.6 : half - 22)}px;top:${top_}px">${bub({ nn: 1, r: 14, p: "5px 10px 6px", fs, or: v ? "100% 40%" : "0 40%", css: "width:100%", tail: v ? tail("right:-25px;top:22px", 180) : tail("left:-25px;top:22px", 0) })}${more}</div>`;
    }
    hover(e) {
      super.hover(e);
    }
  }
  const MR = [
    [
      "Don't let them take people",
      "You lose once Operation Zero Tolerance has 4 cards under it. An ally defeated by an enemy's attack goes there, and so does the top card of your deck each time it reaches 5 threat.",
      "MC32 p. 9",
    ],
    [
      "Allies to rescue",
      "Clear Mutants at the Mall and Jubilee joins you, but a Sentinel is revealed too. Clear an Abduction Protocols and a random Captive ally joins you.",
      "MC32 pp. 9, 10",
    ],
    [
      "What you carried in",
      "You start with a role upgrade, because Frightened Police was defeated in issue #1.",
      "MC32 p. 10",
    ],
  ];
  const missionRules = (hi, o = {}) =>
    `<div style="display:flex;flex-direction:column;gap:${o.g || 12}px;overflow:auto;min-height:0">${MR.map(([a, b, c]) => `<div style="border:2px solid ${INK};border-left:8px solid ${hi && ((hi.includes("role") && a.includes("carried")) || (hi.includes("lose") && a.includes("Don")) || (/Captive|Jubilee/.test(hi) && a.includes("rescue"))) ? RED : AMB};background:#fff;padding:${o.p || "10px 14px"}"><div style="${B};font-size:${o.h || 22}px;line-height:1.1">${a}</div><div style="font-size:${o.f || 15}px;font-weight:600;line-height:1.4;margin-top:4px">${b} <span style="color:#6a6054;white-space:nowrap">${c}</span></div></div>`).join("")}</div>`;

  // Inspect on its own table: opens on a card, and any card on the table opens it again
  class IS extends VP {
    reset() {
      this.free = 1;
      const s = base();
      s.f = { step: 0, todo: [], dealt: [], rows: [] };
      s.hs = {};
      this.s = s;
      this.hist = [];
      this.node = "tk";
      this.sheet = "";
      this.draw();
      this.over.innerHTML = "";
      if (!this.ins) openInspect(this, "01005");
    }
    dock() {
      this.over.innerHTML = "";
    }
  }

  // A campaign issue from the map to the aftermath, on the new table.
  const CSTEP = [
    "The map",
    "The briefing",
    "The mat rolls out",
    "What is different in this mission",
    "The battle",
    "The aftermath",
  ];
  class CP {
    constructor(el, L, ph, W, H, man) {
      Object.assign(this, { el, L, ph, W, H, man });
      el.innerHTML = "";
      const bar = document.createElement("div"),
        pg = document.createElement("div");
      bar.style.cssText = `position:absolute;left:0;top:0;width:${W}px;height:64px;box-sizing:border-box;background:${PAPER};color:${INK};display:flex;align-items:center;gap:10px;padding:0 ${ph ? 10 : 24}px;z-index:5;${P}`;
      pg.style.cssText = `position:absolute;left:0;top:64px;width:${W}px;height:${H}px;overflow:hidden;background:${INK};color:#fff;${P}`;
      el.append(bar, pg);
      this.bar = bar;
      this.pg = pg;
      el.addEventListener("click", (e) => {
        const b = e.target.closest("[data-c]");
        if (b) this.act(b.dataset.c);
      });
      this.go(0);
    }
    btn(t, id, red, o = "") {
      return `<button type="button" data-c="${id}" style="min-height:${this.ph ? 50 : 54}px;padding:0 ${this.ph ? 14 : 24}px;border:${red ? 3 : 2}px solid ${red ? "#f4efe3" : "#f4efe3aa"};background:${red ? RED : INK};color:#fff;${red ? B + `;font-size:${this.ph ? 23 : 27}px` : P + ";font-weight:800;font-size:15px"};cursor:pointer;white-space:nowrap;${o}">${t}</button>`;
    }
    strip(n, sub) {
      this.bar.innerHTML = `<span style="font-size:${this.ph ? 14 : 16}px;font-weight:800;line-height:1.25;margin-right:auto">${n + 1} of 6. ${CSTEP[n]}${this.ph ? "" : `<span style="font-weight:600;margin-left:12px">${sub || ""}</span>`}</span>${n ? `<button type="button" data-c="go0" style="height:44px;padding:0 13px;border:2px solid ${INK};background:#fff;color:${INK};${P};font-weight:800;font-size:14px;cursor:pointer;white-space:nowrap">Start over</button>` : ""}`;
    }
    act(c) {
      if (c.startsWith("go")) return this.go(+c.slice(2));
      if (c == "lose") return this.loss();
      if (c == "win") return this.go(5);
      if (c == "map2") return this.go(0, 1);
    }
    pop(sel, o = {}) {
      [...this.pg.querySelectorAll(sel)].forEach((e, i) =>
        e.animate(
          o.kf || [
            { opacity: 0, transform: "scale(.2)" },
            { opacity: 1, transform: "scale(1.08)", offset: 0.55 },
            { transform: "scale(.97)", offset: 0.8 },
            { transform: "none" },
          ],
          { duration: o.d || 420, delay: (o.at || 0) + i * (o.gap || 90), easing: "ease-out", fill: "backwards" },
        ),
      );
    }
    go(n, after) {
      clearTimeout(this.tm);
      this.n = n;
      [this.map, this.brief, this.roll, this.mission, this.battle, this.after][n].call(this, after);
    }
    // ---- 1. the route map
    map(won) {
      const { ph, W, H, pg } = this;
      this.strip(0, "Mutant Genesis, five issues");
      const sm = ph && H < 700,
        foot = ph ? 126 : 128,
        top = ph ? 52 : 64,
        mh = H - foot - top;
      const S = ph
          ? [
              [0.27, 0.13],
              [0.73, 0.31],
              [0.27, 0.49],
              [0.73, 0.67],
              [0.27, 0.85],
            ]
          : [
              [0.12, 0.34],
              [0.31, 0.62],
              [0.5, 0.34],
              [0.69, 0.62],
              [0.88, 0.34],
            ],
        d = ph ? (sm ? 96 : 140) : 214;
      const nm = ["Washington", "The streets", "The factory", "The X-Mansion", "Asteroid M"],
        iss = ["Sabretooth", "Project Wideawake", "Master Mold", "Mansion Attack", "Magneto"],
        at = won ? 2 : 1;
      const pt = S.map(([x, y]) => [x * W, top + y * mh]);
      const glow = ["#ffb347", "#ff6fd0", "#6fd6ff", "#ffd23c", "#ff4fa0"];
      const line = (a, b, on) =>
        `<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" stroke="${on ? AMB : "#f4efe366"}" stroke-width="${ph ? 5 : 7}" ${on ? "" : 'stroke-dasharray="4 14" stroke-linecap="round"'}/>`;
      pg.innerHTML =
        fast(`<img src="${U("cv-mg")}" alt="" style="position:absolute;left:-5%;top:-5%;width:110%;height:110%;object-fit:cover;filter:blur(${ph ? 7 : 12}px) brightness(.42) saturate(.9)"><svg width="${W}" height="${H}" style="position:absolute;left:0;top:0">${pt
          .slice(1)
          .map((b, i) => line(pt[i], b, i < at))
          .join("")}</svg>
  <div style="position:absolute;left:0;top:0;width:${W}px;height:${top}px;background:${INK};display:flex;align-items:center;padding:0 ${ph ? 12 : 24}px;box-sizing:border-box"><span style="${B};font-size:${ph ? 25 : 31}px">Mutant Genesis</span><span style="margin-left:auto;font-weight:700;font-size:14px">Issue ${at + 1} of 5</span></div>
  ${pt
    .map(([x, y], i) => {
      const cur = i == at,
        done = i < at,
        far = i > at,
        D = cur ? d * 1.14 : d;
      return `<div data-w="1" style="position:absolute;left:${r(x - D / 2)}px;top:${r(y - D / 2)}px;width:${r(D)}px;height:${r(D)}px;border-radius:50%;overflow:hidden;box-sizing:border-box;border:${ph ? 4 : 6}px ${far ? "dashed #f4efe399" : "solid " + (cur ? "#fff" : AMB)};box-shadow:0 0 ${cur ? 46 : 22}px ${far ? "#000" : glow[i]}${cur ? `,0 0 0 ${ph ? 5 : 8}px ${RED}` : ""};background:${INK}"><img src="${U("w-" + (i + 1))}" alt="${nm[i]}" style="width:100%;height:100%;object-fit:cover;${far ? "filter:grayscale(1) brightness(.5)" : ""}"></div><div data-n="1" style="position:absolute;left:${r(x - (ph ? 84 : 110))}px;width:${ph ? 168 : 220}px;top:${r(y + D / 2 - (ph ? 16 : 20))}px;text-align:center"><span style="display:inline-block;background:${INK};padding:3px 10px 5px;border:2px solid ${cur ? "#fff" : "#f4efe366"}"><span style="display:block;${B};font-size:${ph ? 17 : 22}px;line-height:1.1;white-space:nowrap">${i + 1}. ${nm[i]}</span><span style="display:block;font-weight:700;font-size:12.5px;color:${done ? "#7fe0a4" : cur ? AMB : "#f4efe3b0"}">${done ? "Won" : cur ? "Up next" : "Sealed"}</span></span></div>`;
    })
    .join("")}
  <div style="position:absolute;left:0;bottom:0;width:${W}px;height:${foot}px;box-sizing:border-box;background:${INK};border-top:4px solid ${RED};display:flex;${ph ? "flex-direction:column;justify-content:space-between;padding:9px 12px 10px" : "align-items:center;padding:0 28px"}"><div style="margin-right:auto"><div style="${B};font-size:${ph ? 22 : 32}px;line-height:1.1">${at + 1}. ${iss[at]}</div><div style="font-weight:600;font-size:${ph ? 13 : 16}px;margin-top:2px">${won ? "Rictor and Jubilee are coming with you." : ph ? "You took Frightened Police. It pays off now." : "You defeated Frightened Police in issue #1. It pays off in this one."}</div></div>${won ? this.btn("Play this issue again", "go0", 1, ph ? "width:100%;min-height:46px" : "") : this.btn(`Read issue #${at + 1}`, "go1", 1, ph ? "width:100%;min-height:46px" : "")}</div>`);
      this.pop("[data-w]", { gap: 110 });
      this.pop("[data-n]", { at: 260, gap: 110, kf: [{ opacity: 0 }, { opacity: 1 }], d: 240 });
    }
    face(k, d) {
      return `<img src="${U(k)}" alt="" data-f="1" style="width:${d}px;height:${d}px;border-radius:50%;object-fit:cover;border:3px solid #fff;box-shadow:0 0 0 3px ${INK};flex:none">`;
    }
    bub(n, t, fs) {
      return `<div data-b="1" style="position:relative;transform-origin:0 50%;background:#fff;color:${INK};border:3px solid ${INK};border-radius:18px;padding:9px 15px 11px;box-shadow:4px 5px 0 #000a"><span style="position:absolute;left:-26px;top:22px;width:0;height:0;border:11px solid transparent;border-right:18px solid ${INK}"><span style="position:absolute;left:-4px;top:-7px;border:7px solid transparent;border-right:12px solid #fff"></span></span><b style="display:block;color:${RED};font-size:14px">${n}</b><span style="font-weight:700;font-size:${fs}px;line-height:1.32">${t}</span></div>`;
    }
    // ---- 2. the briefing
    brief() {
      const { ph, W, H, pg } = this;
      this.strip(1, "Issue #2, Deploy the Sentinels");
      const sm = ph && H < 700;
      const li = (a, b) =>
        `<div data-l="1" style="display:flex;gap:11px;align-items:flex-start;padding:${ph ? 7 : 10}px 0;border-bottom:1px solid #cfc5ae"><span style="width:24px;height:24px;flex:none;border-radius:50%;background:${HEAL};color:#fff;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:14px">&#10003;</span><span style="font-size:${ph ? 14 : 16}px;font-weight:600;line-height:1.35"><b>${a}</b> ${b}</span></div>`;
      const list = `<div style="${B};font-size:${ph ? 22 : 27}px;margin-bottom:2px">Handled for you</div>${li("Your role upgrade starts in play.", "You earned it in issue #1.")}${li("Two side schemes start in play.", "Operation Zero Tolerance and Mutants at the Mall.")}${li("Captive allies are set aside.", "You free them during the battle.")}`;
      const seg = (l, o, on) =>
        `<div style="display:flex;align-items:center;gap:10px;margin-top:${ph ? 8 : 12}px"><span style="font-weight:800;font-size:14px;width:${ph ? 78 : 96}px">${l}</span>${o.map((t, i) => `<span style="flex:1;text-align:center;border:2px solid ${INK};padding:${ph ? 8 : 9}px 0;font-weight:800;font-size:14px;background:${i == on ? INK : "#fff"};color:${i == on ? "#fff" : INK}">${t}</span>`).join("")}</div>`;
      const deck = `<div style="display:flex;align-items:center;gap:12px;border:2px solid ${INK};background:#fff;padding:7px 12px 7px 7px"><span style="position:relative;width:46px;height:46px;overflow:hidden;flex:none">${G.faceImg("h-spider", 46, 46, 0.5, 0.5, 2.2)}</span><span style="font-weight:800;font-size:15.5px;line-height:1.3">Spider-Man<span style="display:block;font-weight:600;font-size:13.5px">Justice, 40 cards</span></span><span style="margin-left:auto;font-weight:800;font-size:14px;text-decoration:underline">Edit</span></div>`;
      const say_ = this.bub(
        "Colossus",
        "We saved him and he called in an army. I do not understand people sometimes.",
        ph ? 15 : 19,
      );
      if (ph)
        pg.innerHTML = fast(
          `<div style="position:absolute;left:0;top:0;width:${W}px;height:${sm ? 150 : 250}px;overflow:hidden"><img src="${U("pg-3")}" alt="Sentinels march through the streets" style="position:absolute;left:0;top:${sm ? -6 : -6}px;width:${W * 1.95}px"><div style="position:absolute;left:0;right:0;bottom:0;padding:26px 12px 6px;background:linear-gradient(transparent,${INK});${B};font-size:27px;line-height:1.05">Deploy the Sentinels</div></div><div style="position:absolute;left:0;right:0;top:${sm ? 150 : 250}px;bottom:70px;overflow:auto;background:${PAPER};color:${INK};padding:12px 12px 14px"><div style="display:flex;gap:18px;align-items:flex-start;margin-bottom:14px">${this.face("f-colossus", 54)}${say_}</div>${list}<div style="margin-top:14px">${deck}${seg("Difficulty", ["Standard", "Expert"], 0)}${seg("Heroic", ["Off", "1", "2"], 0)}</div></div><div style="position:absolute;left:0;right:0;bottom:0;height:70px;box-sizing:border-box;padding:9px 12px;display:flex;gap:9px">${this.btn("Map", "go0")}${this.btn("Open issue #2", "go2", 1, "flex:1")}</div>`,
        );
      else
        pg.innerHTML = fast(
          `<div style="position:absolute;left:0;top:0;width:560px;height:${H}px;overflow:hidden;border-right:5px solid ${INK};box-sizing:border-box"><img src="${U("pg-3")}" alt="Sentinels march through the streets" style="position:absolute;left:-10px;top:-6px;width:1190px"><div style="position:absolute;left:0;right:0;bottom:0;padding:130px 26px 26px;background:linear-gradient(transparent,${INK} 78%)"><div style="font-weight:800;font-size:16px;color:${AMB}">Issue #2</div><div style="${B};font-size:52px;line-height:1">Deploy the Sentinels</div></div></div><div style="position:absolute;left:560px;right:0;top:0;bottom:92px;background:${PAPER};color:${INK};padding:34px 44px;box-sizing:border-box"><div style="display:flex;gap:26px;align-items:center">${this.face("f-colossus", 92)}${say_}</div><div style="display:flex;gap:42px;margin-top:36px"><div style="flex:1">${list}</div><div style="width:350px"><div style="${B};font-size:27px;margin-bottom:10px">Your deck</div>${deck}<div style="${B};font-size:27px;margin-top:24px">Modes</div>${seg("Difficulty", ["Standard", "Expert"], 0)}${seg("Heroic", ["Off", "1", "2"], 0)}</div></div><div style="margin-top:34px"><div style="${B};font-size:27px;margin-bottom:10px">In play when you start</div><div style="display:flex;gap:14px">${["01097", "01108", "01109"].map((c) => `<div data-l="1" style="width:236px;height:165px;border-radius:9px;overflow:hidden;box-shadow:0 6px 16px #0006"><img src="${U(c)}" alt="${N[c]}" style="width:100%;height:100%;display:block"></div>`).join("")}</div></div></div><div style="position:absolute;left:560px;right:0;bottom:0;height:92px;box-sizing:border-box;padding:18px 28px;display:flex;gap:12px;justify-content:flex-end">${this.btn("Back to the map", "go0")}${this.btn("Open issue #2", "go2", 1, "min-width:300px")}</div>`,
        );
      this.pop("[data-f]", { d: 320 });
      this.pop("[data-b]", { at: 140 });
      this.pop("[data-l]", {
        at: 420,
        gap: 120,
        d: 260,
        kf: [
          { opacity: 0, transform: "translateX(-24px)" },
          { opacity: 1, transform: "none" },
        ],
      });
    }
    table() {
      const { L, ph, W, H, pg } = this;
      pg.innerHTML = "";
      const b = document.createElement("div");
      b.style.cssText = "position:absolute;inset:0";
      pg.appendChild(b);
      const s = base();
      TALK.camp.start(s);
      const o = ph ? F[L].p(s, W, H) : F[L].w(s);
      b.innerHTML = fast(
        `<div data-bg="1" style="position:absolute;inset:0">${o.bg}</div><div style="position:absolute;inset:0" data-fg="1">${flat({ ...o, bg: "" })}</div>`,
      );
      return b;
    }
    // ---- 3. the mats roll out, then the cards are dealt onto them
    roll() {
      const { ph, W, H, pg, L } = this;
      this.strip(2, "The Sentinel mat meets Spider-Man's");
      this.table();
      const bg = pg.querySelector("[data-bg]"),
        D = 1500,
        ez = "cubic-bezier(.45,.05,.35,1)",
        cy = ph ? 46 : 84;
      const rollr = (im, l, t, w, h, ax, dir, len, dl) => {
        const d = document.createElement("div");
        d.style.cssText = `position:absolute;left:${l}px;top:${t}px;width:${w}px;height:${h}px;border-radius:${Math.min(w, h) / 2}px;overflow:hidden;box-shadow:0 14px 40px #000,0 0 0 2px #0006;z-index:3`;
        const inner = document.createElement("div");
        inner.style.cssText = `position:absolute;inset:0;background:url(${U(im)}) 0 0/${ax == "X" ? "auto 100%" : "100% auto"};`;
        const sh = document.createElement("div");
        sh.style.cssText = `position:absolute;inset:0;background:linear-gradient(${ax == "X" ? 90 : 180}deg,#000b,#fff4 38%,#0000 60%,#000c)`;
        d.append(inner, sh);
        pg.appendChild(d);
        d.animate(
          [
            { transform: "none", opacity: 1 },
            { transform: `translate${ax}(${dir * len * 0.985}px) scale${ax}(.32)`, opacity: 1, offset: 0.95 },
            { transform: `translate${ax}(${dir * len}px) scale${ax}(.1)`, opacity: 0 },
          ],
          { duration: D, delay: dl, easing: ez, fill: "both" },
        );
        inner.animate(
          ax == "X"
            ? [{ backgroundPosition: "0 0" }, { backgroundPosition: dir * len + "px 0" }]
            : [{ backgroundPosition: "0 0" }, { backgroundPosition: "0 " + dir * len + "px" }],
          { duration: D, delay: dl, easing: ez, fill: "both" },
        );
      };
      const half = (clip0, clip1, dl) => {
        const c = bg.cloneNode(true);
        c.removeAttribute("data-bg");
        bg.parentNode.insertBefore(c, bg);
        c.animate([{ clipPath: clip0 }, { clipPath: clip1 }], { duration: D, delay: dl, easing: ez, fill: "both" });
        return c;
      };
      if (L == "A") {
        const m = ph ? H * 0.41 : H * 0.45;
        half(`inset(0 0 ${H - m}px 100%)`, `inset(0 0 ${H - m}px 0)`, 150);
        half(`inset(${m}px 100% 0 0)`, `inset(${m}px 0 0 0)`, 550);
        rollr("m-sentinel", W - cy, ph ? 46 : 52, cy, m - (ph ? 48 : 58), "X", -1, W - cy, 150);
        rollr("m-spider", 0, m + 4, cy, (ph ? 0.37 : 0.36) * H, "X", 1, W - cy, 550);
      } else if (ph) {
        half(`inset(0 0 100% 0)`, `inset(0 0 0 0)`, 200);
        rollr("m-sentinel", 0, 0, W, cy, "Y", 1, H - cy, 200);
      } else {
        const m = W / 2;
        half(`inset(0 ${W - m}px 0 ${m}px)`, `inset(0 ${W - m}px 0 0)`, 200);
        half(`inset(0 ${m}px 0 ${m}px)`, `inset(0 0 0 ${m}px)`, 200);
        rollr("m-spider", m - cy, 0, cy, H, "X", -1, m - cy, 200);
        rollr("m-sentinel", m, 0, cy, H, "X", 1, m - cy, 200);
      }
      bg.animate([{ opacity: 0 }, { opacity: 0 }], { duration: L == "A" ? 2050 : 1700, fill: "backwards" });
      const fg = pg.querySelector("[data-fg]");
      const cards = [...fg.querySelectorAll("[data-zoom],[data-card]")];
      const rest = [...fg.children];
      const t0 = L == "A" ? 1900 : 1600;
      fg.animate([{ opacity: 0 }, { opacity: 0 }], { duration: t0, fill: "backwards" });
      cards.forEach((c, i) => {
        const b = c.style.transform || "";
        c.animate(
          [
            { opacity: 0, transform: `translateY(-60px) scale(1.18) ${b}` },
            { opacity: 1, offset: 0.6 },
            { opacity: 1, transform: b || "none" },
          ],
          { duration: 380, delay: t0 + i * 55, easing: "cubic-bezier(.2,.9,.3,1)", fill: "backwards" },
        );
      });
      const end = t0 + cards.length * 55 + 700;
      if (!this.man) this.tm = setTimeout(() => this.go(3), end);
      else fg.animate([{ opacity: 1 }, { opacity: 1 }], { duration: end });
    }
    // ---- 4. the mission card slides in beside the table
    mission() {
      const { ph, W, H, pg } = this;
      this.strip(3, "Open it again any time from the menu");
      this.table();
      const w = ph ? W : 560,
        h = ph ? Math.min(H - 90, 560) : H - 48;
      const sm = H < 700;
      const d = document.createElement("div");
      d.style.cssText = `position:absolute;right:0;bottom:0;width:${w}px;height:${ph ? h : H}px;box-sizing:border-box;background:${PAPER};color:${INK};z-index:60;display:flex;flex-direction:column;${ph ? `border-top:4px solid ${INK};border-radius:16px 16px 0 0;padding:14px 14px 12px;box-shadow:0 -20px 50px #000b` : `border-left:4px solid ${INK};padding:26px 30px 24px;box-shadow:-24px 0 60px #000b`}`;
      d.innerHTML = fast(
        `<div style="${B};font-size:${ph ? 25 : 35}px;line-height:1.05">What is different in this mission</div><div style="font-weight:700;font-size:${ph ? 13.5 : 16}px;margin:4px 0 ${ph ? 10 : 16}px">Issue #2, Project Wideawake</div>${missionRules("", ph ? { g: 8, h: 19, f: sm ? 13 : 13.5, p: "7px 11px 9px" } : { g: 14, h: 25, f: 16.5, p: "13px 17px 15px" })}${ph ? "" : `<div style="display:flex;gap:12px;margin-top:18px">${["01108", "01107", "32088b"].map((c) => `<img data-zoom="${c}" src="${U(c)}" alt="${N[c]}" style="height:${LAND.has(c) || c != "32088b" ? 118 : 168}px;align-self:center;border-radius:8px;box-shadow:0 5px 14px #0007">`).join("")}</div>`}<div style="margin-top:auto;padding-top:12px;display:flex;gap:10px">${this.btn("Back", "go1", 0, "")}${this.btn("To battle", "go4", 1, "flex:1")}</div>`,
      );
      pg.appendChild(d);
      d.animate([{ transform: ph ? "translateY(100%)" : "translateX(100%)" }, { transform: "none" }], {
        duration: 340,
        easing: "cubic-bezier(.2,.9,.3,1)",
      });
    }
    // ---- 5. the battle, one moment at a time
    battle() {
      const { ph, W, H, L } = this;
      const hold = document.createElement("div");
      hold.style.cssText = `position:absolute;inset:0;z-index:6`;
      this.pg.innerHTML = "";
      this.el.appendChild(hold);
      const me = this,
        tk = (this.tk = new TK(hold, L, ph, W, H, this.man, "camp"));
      const pb = tk.paintBar.bind(tk);
      const end = (c) => {
        hold.remove();
        me.tk = null;
        me.act(c);
      };
      tk.paintBar = function () {
        pb();
        if (this.i >= this.T.steps.length && !this.busy) {
          [...this.bar.querySelectorAll("button")].forEach((b) => b.remove());
          this.bar.insertAdjacentHTML(
            "beforeend",
            `<button type="button" data-e="lose" style="height:46px;padding:0 13px;border:2px solid ${INK};background:#fff;color:${INK};${P};font-weight:800;font-size:14px;cursor:pointer;white-space:nowrap">${ph ? "If you lose" : "See what a loss looks like"}</button><button type="button" data-e="win" style="height:46px;padding:0 ${ph ? 12 : 20}px;border:3px solid ${INK};background:${RED};color:#fff;${B};font-size:${ph ? 19 : 23}px;cursor:pointer;white-space:nowrap">Win the issue</button>`,
          );
        }
      };
      hold.addEventListener("click", (e) => {
        const b = e.target.closest("[data-e]");
        if (b) {
          e.stopPropagation();
          end(b.dataset.e);
        }
      });
    }
    // ---- 6. the aftermath
    after() {
      const { ph, W, H, pg } = this;
      this.strip(5, "What you did is kept for later issues");
      const sm = ph && H < 700;
      const it = (c, a, b, cite) =>
        `<div data-l="1" style="display:flex;gap:13px;align-items:center;background:#f4efe314;border-left:6px solid ${HEAL};padding:${ph ? 8 : 12}px ${ph ? 10 : 16}px"><span style="position:relative;width:${ph ? 52 : 74}px;height:${ph ? 52 : 74}px;overflow:hidden;flex:none;border:2px solid #fff;box-sizing:border-box">${art(c, 0, 0, ph ? 52 : 74, ph ? 52 : 74)}</span><span style="font-size:${ph ? 13.5 : 16}px;font-weight:600;line-height:1.36"><b style="display:block;${B};font-size:${ph ? 19 : 24}px;font-weight:400">${a}</b>${b} <span style="color:#f4efe3a8;white-space:nowrap">${cite}</span></span></div>`;
      const log = `<div style="${B};font-size:${ph ? 25 : 36}px;margin-bottom:${ph ? 8 : 14}px">What went in the log</div><div style="display:flex;flex-direction:column;gap:${ph ? 8 : 12}px">${it("32088b", "Jubilee is safe", "She was in play when you won, so she starts issue #3 in play.", "MC32 pp. 10, 12")}${it("32089", "Rictor is free", "He can be shuffled into any deck from issue #3 on.", "MC32 pp. 10, 12")}</div>`;
      const say_ = this.bub(
        "Shadowcat",
        "That was only the first wave. Whoever built them built a lot of them.",
        ph ? 15 : 19,
      );
      const won = `<span data-s="1" style="display:inline-block;background:${HEAL};color:#fff;border:3px solid #fff;${B};font-size:${ph ? 25 : 38}px;line-height:1;padding:6px 16px 8px;box-shadow:0 5px 18px #000">Issue #2 won</span>`;
      if (ph)
        pg.innerHTML = fast(
          `<div style="position:absolute;left:0;top:0;width:${W}px;height:${sm ? 160 : 270}px;overflow:hidden"><img src="${U("pg-3")}" alt="Magneto offers the X-Men a truce" style="position:absolute;left:${-W * 1.0}px;top:${-W * (sm ? 0.7 : 0.7)}px;width:${W * 2.05}px"><div style="position:absolute;left:10px;bottom:10px">${won}</div></div><div style="position:absolute;left:0;right:0;top:${sm ? 160 : 270}px;bottom:70px;overflow:auto;padding:12px;background:${INK}"><div style="display:flex;gap:18px;align-items:flex-start;margin-bottom:14px">${this.face("f-shadowcat", 54)}${say_}</div>${log}</div><div style="position:absolute;left:0;right:0;bottom:0;height:70px;box-sizing:border-box;padding:9px 12px;display:flex">${this.btn("Back to the map", "map2", 1, "flex:1")}</div>`,
        );
      else
        pg.innerHTML = fast(
          `<div style="position:absolute;left:0;top:0;width:640px;height:${H}px;overflow:hidden"><img src="${U("pg-3")}" alt="Magneto offers the X-Men a truce" style="position:absolute;left:-648px;top:-430px;width:1330px;height:1330px"><div style="position:absolute;left:24px;bottom:30px">${won}</div></div><div style="position:absolute;left:640px;right:0;top:0;bottom:0;background:${INK};border-left:5px solid ${AMB};box-sizing:border-box;padding:40px 44px 28px;display:flex;flex-direction:column"><div style="display:flex;gap:26px;align-items:center;margin-bottom:38px">${this.face("f-shadowcat", 92)}${say_}</div>${log}<div style="margin-top:auto;display:flex;justify-content:flex-end">${this.btn("Back to the map", "map2", 1, "min-width:300px")}</div></div>`,
        );
      this.pop("[data-s]", {
        kf: [
          { opacity: 0, transform: "scale(2.4) rotate(-14deg)" },
          { opacity: 1, transform: "scale(.94) rotate(-3deg)", offset: 0.7 },
          { transform: "none" },
        ],
        d: 380,
      });
      this.pop("[data-f]", { at: 320, d: 300 });
      this.pop("[data-b]", { at: 440 });
      this.pop("[data-l]", {
        at: 800,
        gap: 220,
        d: 300,
        kf: [
          { opacity: 0, transform: "translateY(26px)" },
          { opacity: 1, transform: "none" },
        ],
      });
    }
    // ---- a loss: the page goes grey and the Sentinel tears through it
    loss() {
      const { ph, W, H, pg } = this;
      this.strip(5, "If the Sentinels win");
      this.bar.querySelector("span").firstChild.textContent = "A lost issue ";
      this.table();
      const t = pg.firstChild;
      t.style.filter = "grayscale(1) contrast(1.1) brightness(.3)";
      t.animate(
        [{ filter: "grayscale(0) contrast(1) brightness(1)" }, { filter: "grayscale(1) contrast(1.1) brightness(.3)" }],
        { duration: 420, fill: "backwards" },
      );
      const pw = ph ? W - 28 : 660,
        ph_ = ph ? (H < 700 ? 300 : 470) : 660,
        x = ph ? 14 : 96,
        y = ph ? 18 : 110;
      const pts = [];
      for (let i = 0; i <= 18; i++) pts.push([(i / 18) * 100, (i % 2 ? 2.4 : 0) + ((i * 37) % 5) / 3]);
      for (let i = 1; i <= 12; i++) pts.push([100 - (i % 2 ? 2 : 0), (i / 12) * 100]);
      for (let i = 17; i >= 0; i--) pts.push([(i / 18) * 100, 100 - (i % 2 ? 3 : 0) - ((i * 23) % 5) / 3]);
      for (let i = 11; i > 0; i--) pts.push([i % 2 ? 2 : 0, (i / 12) * 100]);
      const poly = (k) =>
        `polygon(${pts.map(([a, b]) => `${r(50 + (a - 50) * k)}% ${r(50 + (b - 50) * k)}%`).join(",")})`;
      const d = document.createElement("div");
      d.style.cssText = `position:absolute;inset:0;z-index:60`;
      d.innerHTML =
        fast(`<div data-tear="1" style="position:absolute;left:${x - 10}px;top:${y - 10}px;width:${pw + 20}px;height:${ph_ + 20}px;background:#fff;clip-path:${poly(1)}"></div><div data-tear="1" style="position:absolute;left:${x}px;top:${y}px;width:${pw}px;height:${ph_}px;overflow:hidden;clip-path:${poly(1)};background:${INK}">${G.faceImg("v-rhino", pw, ph_, 0.5, 0.36, ph ? 1.15 : 1.1)}</div><div data-b="1" style="position:absolute;left:${ph ? 26 : x + 330}px;top:${ph ? y + ph_ - (H < 700 ? 84 : 92) : y + ph_ - 120}px;width:${ph ? W - 90 : 400}px;background:#fff;color:${INK};border:3px solid ${INK};border-radius:18px;padding:9px 15px 11px;box-sizing:border-box;box-shadow:4px 5px 0 #000a"><b style="display:block;color:${RED};font-size:14px">Sentinel</b><span style="font-weight:700;font-size:${ph ? 15 : 19}px;line-height:1.3">${LOSS}</span></div>
  <div data-l="1" style="position:absolute;${ph ? `left:14px;right:14px;top:${y + ph_ + 26}px` : `left:830px;width:520px;top:230px`}"><div style="${B};font-size:${ph ? 34 : 66}px;line-height:1">Rewind issue #2</div><div style="font-size:${ph ? 14 : 18}px;font-weight:600;line-height:1.4;margin:${ph ? 6 : 14}px 0 ${ph ? 10 : 26}px">${ph && H < 700 ? "Everything from issue #1 is kept." : "Everything from issue #1 is kept. This battle starts again, and you can change your deck first."}</div><div style="display:flex;flex-direction:column;gap:${ph ? 8 : 12}px">${this.btn("Try again, new shuffle", "go2", 1, ph ? "min-height:48px" : "min-height:64px")}<div style="display:flex;gap:${ph ? 8 : 12}px">${this.btn("Edit deck", "go1", 0, "flex:1;min-height:46px;padding:0 6px")}${this.btn("Back to the map", "go0", 0, "flex:1;min-height:46px;padding:0 6px")}</div></div></div>`);
      pg.appendChild(d);
      [...d.querySelectorAll("[data-tear]")].forEach((e) =>
        e.animate(
          [
            { clipPath: poly(0.02), transform: "scale(1.02) rotate(-2deg)" },
            { clipPath: poly(0.5), offset: 0.35, transform: "rotate(1.4deg)" },
            { clipPath: poly(0.55), offset: 0.5, transform: "rotate(-1deg)" },
            { clipPath: poly(1), transform: "none" },
          ],
          { duration: 760, delay: 380, easing: "ease-out", fill: "backwards" },
        ),
      );
      this.pop("[data-b]", { at: 1050 });
      this.pop("[data-l]", {
        at: 1250,
        d: 300,
        kf: [
          { opacity: 0, transform: "translateY(30px)" },
          { opacity: 1, transform: "none" },
        ],
      });
    }
  }
  const LOSS = "Sentinels learn from every fight. Next time they will remember this one.";

  // How a player reaches the table view settings: the table's own button, the menu, or Settings.
  const VM = [
    ["m-spider", "Web-slinger"],
    ["m-marvel", "Higher, further"],
    ["m-leader", "Leadership pages"],
    ["m-quiet", "Quiet"],
    ["m-ironman", "Hex plate", "Win a game as Iron Man"],
    ["m-shehulk", "Gamma green", "Win a game as She-Hulk"],
    ["m-justice", "Justice pages", "Win 5 games with Justice decks. You have 3 so far"],
  ];
  // a stand-in for a picture from the player's phone: a child's crayon drawing
  const KID =
    "data:image/svg+xml," +
    encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="900" viewBox="0 0 1200 900"><rect width="1200" height="900" fill="#8fd0f5"/><g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M-20 90Q200 40 420 100T900 80T1230 110M-20 190Q260 140 500 200T1230 190" stroke="#6fbdeb" stroke-width="34"/><circle cx="1040" cy="150" r="80" fill="#ffd23e" stroke="#f2a900" stroke-width="14"/><path d="M1040 20V-10M920 60L895 35M900 150H860M925 245L895 272M1040 262V300M1150 245L1180 270" stroke="#f2a900" stroke-width="16"/><path d="M-20 700Q300 640 620 700T1230 680V920H-20Z" fill="#6cc04a" stroke="#4c9a32" stroke-width="14"/><g stroke="#4b4b58" stroke-width="10"><path d="M60 700V360H240V690M270 690V260H440V690M1010 690V330H1170V690" fill="#a9a9bd"/><path d="M95 420h40v45h-40zM165 420h40v45h-40zM95 520h40v45h-40zM165 520h40v45h-40zM305 320h40v45h-40zM370 320h40v45h-40zM305 430h40v45h-40zM370 430h40v45h-40zM1050 400h36v45h-36zM1110 400h36v45h-36z" fill="#fff27a"/></g><path d="M700 470Q560 520 520 690L640 640L690 700L745 640L850 690Q820 520 700 470Z" fill="#7a3fc4" stroke="#54268f" stroke-width="12"/><path d="M640 500H765L785 690H620Z" fill="#e23a3a" stroke="#a81f1f" stroke-width="12"/><path d="M645 520L540 400M765 520L880 420" stroke="#e23a3a" stroke-width="42"/><circle cx="530" cy="388" r="28" fill="#f6c9a0" stroke="#b98553" stroke-width="8"/><circle cx="892" cy="408" r="28" fill="#f6c9a0" stroke="#b98553" stroke-width="8"/><path d="M660 690V800M745 690V800" stroke="#2b56c8" stroke-width="46"/><circle cx="702" cy="390" r="92" fill="#f6c9a0" stroke="#b98553" stroke-width="10"/><path d="M612 372Q700 330 792 372L786 420Q745 440 702 410Q660 440 618 420Z" fill="#7a3fc4" stroke="#54268f" stroke-width="8"/><circle cx="665" cy="392" r="13" fill="#fff"/><circle cx="740" cy="392" r="13" fill="#fff"/><path d="M665 440Q702 475 742 440" stroke="#a81f1f" stroke-width="10"/><path d="M620 330Q640 270 690 312Q710 250 745 312Q790 280 785 335" fill="#5a3216" stroke="#5a3216" stroke-width="16"/><path d="M702 540l16 34 38 4-28 25 8 37-34-19-34 19 8-37-28-25 38-4z" fill="#ffd23e" stroke="#f2a900" stroke-width="6"/></g></svg>`,
    );
  const VL = [
    ["C", "Classic", "Today's table"],
    ["A", "Playmat", "Cards lie on two mats"],
    ["B", "Face-off", "You on one side, the villain on the other"],
  ];
  const rq = (x, y, w, h, f) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${f}"/>`;
  const VI = {
    C:
      rq(0, 0, 120, 76, INK) +
      rq(5, 6, 36, 28, "#fff") +
      rq(45, 6, 56, 28, "#fff") +
      rq(105, 6, 10, 28, "#c96a12") +
      rq(5, 38, 26, 22, "#fff") +
      rq(35, 38, 80, 22, "#eae3d3") +
      rq(5, 65, 110, 6, RED),
    A:
      rq(0, 0, 120, 76, INK) +
      rq(5, 6, 110, 26, "#4a5468") +
      rq(5, 35, 110, 26, "#a3142a") +
      rq(50, 9, 14, 20, "#fff") +
      rq(70, 10, 22, 14, "#fff") +
      rq(10, 38, 14, 20, "#fff") +
      rq(30, 40, 12, 17, "#fff") +
      rq(45, 40, 12, 17, "#fff") +
      rq(36, 64, 48, 12, "#fff"),
    B:
      rq(0, 0, 120, 76, INK) +
      '<path d="M0 0H30L25 76H0Z" fill="#a3142a"/><path d="M95 0H120V76H90Z" fill="#6b7793"/>' +
      rq(35, 8, 54, 9, "#f2b01e") +
      rq(62, 21, 12, 17, "#fff") +
      rq(77, 21, 12, 17, "#fff") +
      rq(35, 42, 12, 17, "#fff") +
      rq(50, 42, 12, 17, "#fff") +
      rq(40, 64, 42, 12, "#fff"),
  };
  const LOCK = `<svg viewBox="0 0 24 28" aria-hidden="true" style="position:absolute;left:50%;top:50%;height:28px;transform:translate(-50%,-50%)"><path d="M7 13V8a5 5 0 0 1 10 0v5" fill="none" stroke="#fff" stroke-width="3"/><rect x="3" y="12" width="18" height="14" rx="2" fill="#fff"/><path d="M12 17v4" stroke="${INK}" stroke-width="3"/></svg>`;
  class TV {
    constructor(el, L, ph, W, H, man) {
      Object.assign(this, {
        el,
        ph,
        W,
        H,
        sm: ph && H < 700,
        lay: "A",
        mat: "m-spider",
        match: 1,
        roll: 1,
        way: 0,
        scr: "table",
        tab: "Display",
        own: null,
        ed: 0,
        ask: "",
      });
      el.innerHTML = "";
      const mk = (t, h, z, bg) => {
        const d = document.createElement("div");
        d.style.cssText = `position:absolute;left:0;top:${t}px;width:${W}px;height:${h}px;overflow:hidden;z-index:${z};${bg}`;
        el.appendChild(d);
        return d;
      };
      this.bar = mk(0, 64, 5, `background:${PAPER};color:${INK};${P}`);
      this.pg = mk(64, H, 1, `background:#15110e;color:#fff;${P}`);
      this.tb = document.createElement("div");
      this.tb.style.cssText = `position:absolute;left:0;top:0;width:${W}px;height:${H}px;transform-origin:0 0;overflow:hidden`;
      this.ov = document.createElement("div");
      this.ov.style.cssText = `position:absolute;inset:0;z-index:90;pointer-events:none`;
      this.pg.append(this.tb, this.ov);
      el.addEventListener("click", (e) => {
        const b = e.target.closest("[data-v]");
        if (b) return this.act(b.dataset.v);
        if (this.scr != "table") return;
        const i = e.target.closest('[aria-label="Table view"],[aria-label="Menu"]');
        if (i) this.act(i.getAttribute("aria-label") == "Menu" ? "menu" : "panel");
      });
      el.addEventListener("change", (e) => {
        const k = e.target.dataset.k;
        if (k) this[k] = e.target.checked ? 1 : 0;
        if (e.target.type == "file" && e.target.files[0]) {
          const r = new FileReader();
          r.onload = () => this.load(r.result);
          r.readAsDataURL(e.target.files[0]);
        }
      });
      el.addEventListener("input", (e) => {
        const r = e.target.dataset.r;
        if (r && this.own) {
          this.own[r] = +e.target.value;
          this.draw();
        }
      });
      this.dragOn(el);
      this.table();
      this.paint();
    }
    table(rolled) {
      const { ph, W, H, tb } = this;
      if (this.lay == "C") {
        tb.innerHTML =
          fast(
            `<img src="${U(ph ? "today-se" : "today-desktop")}" alt="Today's table" style="display:block;width:${W}px;margin-top:${ph ? Math.max(0, (H - (W * 667) / 375) / 2) : 0}px">`,
          ) +
          `<button type="button" aria-label="Menu" style="position:absolute;right:0;top:${ph ? Math.max(0, (H - (W * 667) / 375) / 2) : 0}px;width:${ph ? 90 : 110}px;height:48px;border:0;background:none;cursor:pointer"></button>`;
        return;
      }
      const s = base();
      s.sd = this.sd || 0;
      s.mat = this.mat;
      s.log = "Black Cat thwarted The Break-In! for 1|Black Cat thwarted for 1";
      const o = ph ? F[this.lay].p(s, W, H) : F[this.lay].w(s);
      this.tpos = o.pos;
      tb.innerHTML = fast(flat(o)).replace('aria-label="Change playmat"', 'aria-label="Table view"');
      if (rolled) {
        const im = [...tb.querySelectorAll("img")].find((i) => i.getAttribute("src") == U(this.mat));
        if (im)
          im.parentNode.animate([{ clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0 0 0)" }], {
            duration: 900,
            easing: "cubic-bezier(.45,.05,.35,1)",
          });
      }
    }
    // switching layouts: the old table fades out, then the new one is set out in its own way. Pressing again skips ahead.
    swap(n) {
      const { tb, W, H } = this;
      tb.querySelectorAll("[data-old]").forEach((e) => e.remove());
      const old = document.createElement("div");
      old.dataset.old = 1;
      old.style.cssText = "position:absolute;inset:0;z-index:200;pointer-events:none;background:#15110e";
      while (tb.firstChild) old.appendChild(tb.firstChild);
      this.lay = n;
      this.table();
      const ks = [...tb.children];
      tb.appendChild(old);
      const fade = 260;
      old
        .animate(
          [
            { opacity: 1, transform: "none" },
            { opacity: 0, transform: "scale(.985)" },
          ],
          { duration: fade, easing: "ease-in", fill: "forwards" },
        )
        .finished.then(
          () => old.remove(),
          () => {},
        );
      if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      const go = (e, k, d, t, ez = "cubic-bezier(.2,.8,.3,1)") =>
        e.animate(k, { duration: d, delay: fade + t, easing: ez, fill: "backwards" });
      if (n == "C") {
        ks.forEach((e) =>
          go(
            e,
            [
              { opacity: 0, transform: "translateY(18px)" },
              { opacity: 1, transform: "none" },
            ],
            360,
            0,
          ),
        );
        return;
      }
      let first = 0;
      const big = ks.filter((e) => !e.dataset.k && e.offsetWidth && e.offsetHeight > H * 0.12);
      if (n == "A") {
        const mats = big.filter((e) => {
          const i = e.querySelector("img");
          return i && /hidden/.test(e.style.overflow) && e.offsetWidth > W * 0.6 && e.offsetHeight < H * 0.6;
        });
        mats.forEach((e, i) =>
          go(
            e,
            i
              ? [{ clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0 0 0)" }]
              : [{ clipPath: "inset(0 0 0 100%)" }, { clipPath: "inset(0 0 0 0)" }],
            620,
            i * 90,
            "cubic-bezier(.45,.05,.35,1)",
          ),
        );
        first = 430;
      } else {
        const sl = big.filter((e) => /polygon/.test(e.style.clipPath) && e.querySelector("img"));
        sl.forEach((e) => {
          const L = e.offsetLeft + e.offsetWidth / 2 < W / 2;
          go(
            e,
            [
              { transform: `translateX(${L ? -105 : 105}%)` },
              { transform: "translateX(1.5%)", offset: 0.8 },
              { transform: "none" },
            ],
            460,
            0,
          );
        });
        first = 330;
      }
      const cards = ks
        .filter((e) => e.dataset.k && !["top", "end", "acts", "vbar", "hbar"].includes(e.dataset.k))
        .sort((a, b) => a.offsetTop + a.offsetLeft * 0.35 - b.offsetTop - b.offsetLeft * 0.35);
      cards.forEach((e, i) => {
        const t = e.style.transform && e.style.transform != "none" ? e.style.transform : "";
        go(
          e,
          [
            {
              opacity: 0,
              transform: `translateY(${n == "A" ? -22 : 0}px) ${n == "A" ? "scale(1.08)" : `translateX(${e.offsetLeft + e.offsetWidth / 2 < W / 2 ? -60 : 60}px)`} ${t}`,
            },
            { opacity: 1, transform: t || "none" },
          ],
          300,
          first + i * Math.min(28, 520 / cards.length),
        );
      });
      ks.filter((e) => !cards.includes(e) && (e.dataset.k || !big.includes(e))).forEach((e) =>
        go(e, [{ opacity: 0 }, { opacity: 1 }], 240, first + 120),
      );
    }
    // the whole table stays in sight, smaller, while the panel is open
    fit(on, anim) {
      const { ph, W, H, tb, sm } = this;
      const pw = ph ? W : 470,
        sh = ph ? (sm ? 404 : 470) : 0;
      const k = ph ? (H - sh - 34) / H : (W - pw - 48) / W;
      const to = on
        ? ph
          ? `translate(${(W - W * k) / 2}px,10px) scale(${k})`
          : `translate(24px,${(H - H * k) / 2 - 20}px) scale(${k})`
        : "translate(0,0) scale(1)";
      const from = tb.style.transform || "translate(0,0) scale(1)";
      tb.style.transform = to;
      tb.style.boxShadow = on ? "0 0 0 4px #f4efe3,0 20px 60px #000" : "none";
      tb.style.pointerEvents = on ? "none" : "";
      if (anim && from != to)
        tb.animate([{ transform: from }, { transform: to }], { duration: 320, easing: "cubic-bezier(.3,.8,.3,1)" });
    }
    act(a) {
      const old = this.scr;
      if (/^(way|tab|close|menu|panel|more|settings)/.test(a)) this.ed = 0;
      if (a.startsWith("way")) {
        this.way = +a[3];
        this.scr = this.way == 2 ? "settings" : "table";
        this.tab = "Game";
        if (this.lay == "C" && this.way == 0) {
          this.lay = "A";
          this.table();
        }
        this.from = "";
        return this.paint(old);
      }
      if (a.startsWith("lay:")) {
        const n = a.slice(4);
        if (n == this.lay) return;
        this.swap(n);
        return this.paint(this.scr);
      }
      if (a.startsWith("sd:")) {
        const v = +a[3];
        if (v == (this.sd || 0)) return;
        const old = this.tpos;
        this.sd = v;
        this.table();
        glide((k) => this.tb.querySelector(`[data-k="${k}"]`), old, this.tpos);
        return this.paint(this.scr);
      }
      if (a.startsWith("lock:")) {
        const n = a.slice(5);
        this.ask = this.ask == n ? "" : n;
        return this.paint(this.scr);
      }
      if (a == "own") {
        this.ask = "";
        this.ed = 1;
        if (!this.own) return this.load(KID, 1);
        return this.paint(this.scr);
      }
      if (a == "sample") return this.load(KID, 1);
      if (a == "uncrop") {
        this.ed = 0;
        return this.paint(this.scr);
      }
      if (a == "use") {
        OWN.src = this.cv.toDataURL("image/jpeg", 0.86);
        this.ed = 0;
        this.mat = "m-own";
        this.match = 0;
        this.table(1);
        return this.paint(this.scr);
      }
      if (a.startsWith("mat:")) {
        this.ask = "";
        this.mat = a.slice(4);
        this.match = this.mat == "m-spider" ? this.match : 0;
        this.table(1);
        return this.paint(this.scr);
      }
      if (a.startsWith("tab:")) {
        this.tab = a.slice(4);
        return this.paint(this.scr);
      }
      if (a == "panel") {
        this.from = old == "menu" ? "menu" : "";
        this.scr = "panel";
      } else if (a == "close") this.scr = this.scr == "panel" && this.from == "menu" ? "menu" : "table";
      else if (a == "menu") this.scr = "menu";
      else if (a == "more") {
        this.scr = "settings";
        this.tab = "Display";
      } else if (a == "settings") {
        this.scr = "settings";
        this.tab = "Game";
      } else return;
      this.paint(old);
    }
    btn(t, id, o = {}) {
      return `<button type="button" data-v="${id}" style="box-sizing:border-box;min-height:${o.h || 48}px;padding:0 ${o.p ?? 14}px;border:${o.red ? 3 : 2}px solid ${o.dark ? INK : "#f4efe3"};background:${o.red ? RED : o.bg || (o.dark ? "#fff" : INK)};color:${o.red ? "#fff" : o.fg || (o.dark ? INK : "#fff")};${o.red || o.big ? B + `;font-size:${o.fs || 22}px` : P + `;font-weight:800;font-size:${o.fs || 14.5}px`};cursor:pointer;position:relative;${o.css || ""}">${t}${o.ring ? RING : ""}</button>`;
    }
    layouts(small) {
      const { lay } = this;
      return `<div style="display:flex;gap:${small ? 8 : 12}px">${VL.map(([k, n, d]) => `<button type="button" data-v="lay:${k}" aria-pressed="${k == lay}" style="flex:1 1 0;min-width:0;padding:${small ? 6 : 9}px;border:3px solid ${INK};background:${k == lay ? INK : "#fff"};color:${k == lay ? "#fff" : INK};box-shadow:${k == lay ? `0 0 0 4px ${RED}` : "none"};cursor:pointer;text-align:left;${P}"><svg viewBox="0 0 120 76" style="display:block;width:100%;${small ? "height:48px" : ""}" preserveAspectRatio="xMidYMid meet" aria-hidden="true">${VI[k]}</svg><span style="display:block;${B};font-size:${small ? 18 : 23}px;line-height:1.1;margin-top:${small ? 4 : 7}px;text-align:${small ? "center" : "left"}">${n}</span>${small ? "" : `<span style="display:block;font-size:13px;font-weight:600;line-height:1.3;margin-top:2px;min-height:34px">${d}</span>`}</button>`).join("")}</div>`;
    }
    mats(small) {
      if (this.lay != "A")
        return `<div style="font-size:${small ? 14 : 15.5}px;font-weight:600;line-height:1.4;border-left:6px solid ${AMB};background:#fff;padding:9px 13px">${this.lay == "B" ? "Face-off fills the sides with your hero's and the villain's art, so there is no playmat to pick." : "The Classic table has no playmat. Pick Playmat to use one."}</div>`;
      const w = small ? 74 : 98;
      return `<div style="display:flex;${small ? "overflow-x:auto;margin:0 -14px;padding:5px 14px 8px" : "flex-wrap:wrap;padding:4px 0"};gap:${small ? 9 : 10}px">${this.ownTile(w, small)}${VM.map(([m, n, lk]) => `<button type="button" data-v="${lk ? "lock" : "mat"}:${m}" aria-label="${n}${lk ? ", locked. " + lk : ""}" aria-pressed="${m == this.mat}" style="flex:none;width:${w}px;padding:0;border:0;background:none;cursor:pointer;${P};color:${INK}"><span style="display:block;height:${small ? 48 : 64}px;border:3px solid ${INK};box-shadow:${m == this.mat ? `0 0 0 4px ${RED}` : "none"};overflow:hidden;box-sizing:border-box;position:relative;${lk && this.ask == m ? `outline:3px solid ${AMB};outline-offset:1px` : ""}"><img src="${U(m)}" alt="" style="width:100%;height:100%;object-fit:cover;object-position:78% 40%;display:block;${lk ? "filter:grayscale(1) brightness(.55)" : ""}">${lk ? LOCK : ""}</span><span style="display:block;font-size:12.5px;font-weight:700;line-height:1.2;margin-top:6px">${n}</span></button>`).join("")}</div>${this.ask ? `<div role="status" style="font-size:${small ? 13.5 : 15}px;font-weight:700;line-height:1.35;border-left:6px solid ${AMB};background:#fff;padding:7px 12px;margin:4px 0">To unlock ${VM.find((v) => v[0] == this.ask)[1]}: ${VM.find((v) => v[0] == this.ask)[2].replace("Win", "win")}.</div>` : ""}`;
    }
    ownTile(w, small) {
      const on = this.mat == "m-own";
      return `<button type="button" data-v="own" aria-pressed="${on}" style="flex:none;width:${w}px;padding:0;border:0;background:none;cursor:pointer;${P};color:${INK}"><span style="display:flex;align-items:center;justify-content:center;height:${small ? 48 : 64}px;border:3px ${OWN.src ? "solid" : "dashed"} ${INK};background:#fff;box-shadow:${on ? `0 0 0 4px ${RED}` : "none"};overflow:hidden;box-sizing:border-box">${OWN.src ? `<img src="${OWN.src}" alt="" style="width:100%;height:100%;object-fit:cover;display:block">` : `<svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true"><path d="M15 4V26M4 15H26" stroke="${INK}" stroke-width="5"/></svg>`}</span><span style="display:block;font-size:12.5px;font-weight:700;line-height:1.2;margin-top:6px">Your picture</span></button>`;
    }
    // your own picture: drag it into place, zoom, darken, then use it
    load(src, sample) {
      const im = new Image();
      im.onload = () => {
        const mt = [...this.tb.querySelectorAll("img")].find((i) => i.getAttribute("src") == U(this.mat));
        this.ar = mt && mt.offsetHeight ? mt.offsetWidth / mt.offsetHeight : this.ar || 2.3;
        this.own = { im, z: 1, x: 0.5, y: 0.42, d: 35, sample };
        this.ed = 1;
        this.paint(this.scr);
      };
      im.src = src;
    }
    draw() {
      const c = this.ov.querySelector("canvas"),
        o = this.own;
      if (!c || !o) return;
      this.cv = c;
      const g = c.getContext("2d"),
        W = c.width,
        H = c.height,
        k = Math.max(W / o.im.width, H / o.im.height) * o.z,
        w = o.im.width * k,
        h = o.im.height * k;
      g.drawImage(o.im, (W - w) * o.x, (H - h) * o.y, w, h);
      g.fillStyle = `rgba(12,9,8,${o.d / 100})`;
      g.fillRect(0, 0, W, H);
    }
    dragOn(el) {
      let s = null;
      el.addEventListener("pointerdown", (e) => {
        if (e.target.tagName != "CANVAS") return;
        s = [e.clientX, e.clientY, this.own.x, this.own.y, e.target.getBoundingClientRect()];
        e.target.setPointerCapture(e.pointerId);
      });
      el.addEventListener("pointermove", (e) => {
        if (!s) return;
        const o = this.own,
          c = this.cv,
          k = Math.max(c.width / o.im.width, c.height / o.im.height) * o.z,
          q = c.width / s[4].width,
          dx = c.width - o.im.width * k,
          dy = c.height - o.im.height * k,
          cl = (v) => Math.max(0, Math.min(1, v));
        if (dx < -1) o.x = cl(s[2] + ((e.clientX - s[0]) * q) / dx);
        if (dy < -1) o.y = cl(s[3] + ((e.clientY - s[1]) * q) / dy);
        this.draw();
      });
      for (const t of ["pointerup", "pointercancel"]) el.addEventListener(t, () => (s = null));
      el.addEventListener("keydown", (e) => {
        if (e.target.tagName != "CANVAS") return;
        const m = { ArrowLeft: ["x", 0.05], ArrowRight: ["x", -0.05], ArrowUp: ["y", 0.05], ArrowDown: ["y", -0.05] }[
          e.key
        ];
        if (m) {
          e.preventDefault();
          this.own[m[0]] = Math.max(0, Math.min(1, this.own[m[0]] + m[1]));
          this.draw();
        }
      });
    }
    editor(small) {
      const o = this.own,
        sl = (k, t, a, b, st) =>
          `<label style="display:flex;align-items:center;gap:12px;font-weight:700;font-size:${small ? 14 : 15.5}px;height:${small ? 38 : 46}px"><span style="width:${small ? 62 : 74}px">${t}</span><input type="range" data-r="${k}" min="${a}" max="${b}" step="${st}" value="${o[k]}" style="flex:1;min-width:0;height:40px;accent-color:${RED}"></label>`;
      return `<div style="font-size:${small ? 13.5 : 15.5}px;font-weight:600;line-height:1.4;margin:${small ? 4 : 12}px 0 ${small ? 8 : 12}px">${o.sample ? "This is a sample drawing. " : ""}Drag the picture into place. Darken it if the cards are hard to read.</div><canvas width="1500" height="${Math.round(1500 / this.ar)}" tabindex="0" aria-label="Your picture. Drag, or use the arrow keys, to move it" style="display:block;margin:0 auto;max-width:100%;max-height:${small ? (this.sm ? 120 : 175) : 300}px;border:3px solid ${INK};box-sizing:border-box;cursor:grab;touch-action:none"></canvas>${sl("z", "Zoom", 1, 3, 0.05)}${sl("d", "Darken", 0, 75, 5)}<label style="position:relative;display:flex;align-items:center;justify-content:center;height:${small ? 42 : 48}px;border:2px solid ${INK};background:#fff;font-weight:800;font-size:14.5px;cursor:pointer;overflow:hidden">Choose a different picture<input type="file" accept="image/*" aria-label="Choose a picture" style="position:absolute;inset:0;opacity:0;cursor:pointer;font-size:80px"></label><div style="font-size:${small ? 12.5 : 14}px;font-weight:600;line-height:1.4;margin-top:${small ? 7 : 12}px">It stays on this device. Other players online see their own mats, not yours.</div>`;
    }
    checks(small) {
      if (this.lay != "A") return "";
      const c = (k, t) =>
        `<label style="display:flex;align-items:center;gap:${small ? 7 : 10}px;font-weight:700;font-size:${small ? 13.5 : 15.5}px;min-height:${small ? 38 : 44}px;cursor:pointer"><input type="checkbox" data-k="${k}" ${this[k] ? "checked" : ""} style="width:23px;height:23px;margin:0;accent-color:${RED}">${t}</label>`;
      return `<div style="display:flex;flex-wrap:wrap;gap:0 ${small ? 14 : 24}px">${c("match", "Match my hero")}${c("roll", small ? "Roll out at the start" : "Roll out at the start of a game")}</div><div role="group" aria-label="Schemes on the" style="display:flex;align-items:center;margin-top:${small ? 4 : 10}px;font-weight:700;font-size:${small ? 13.5 : 15.5}px"><span style="margin-right:auto">Main and side schemes</span>${["Left", "Right"].map((t, i) => `<button type="button" data-v="sd:${i}" aria-pressed="${i == (this.sd || 0)}" style="height:44px;width:${small ? 72 : 88}px;border:2px solid ${INK};${i ? "border-left:0;" : ""}background:${i == (this.sd || 0) ? INK : "#fff"};color:${i == (this.sd || 0) ? "#fff" : INK};${P};font-weight:800;font-size:14.5px;cursor:pointer">${t}</button>`).join("")}</div>`;
    }
    panel() {
      const { ph, W, H, sm } = this;
      const h = (t) =>
        `<div style="${B};font-size:${ph ? 20 : 25}px;line-height:1.1;margin:${ph ? (sm ? 9 : 15) : 24}px 0 ${ph ? 6 : 10}px">${t}</div>`;
      const close = this.from == "menu" ? "Back to the menu" : "Done";
      return `<div data-a="panel" style="pointer-events:auto;position:absolute;right:0;bottom:0;box-sizing:border-box;width:${ph ? W : 470}px;height:${ph ? (sm ? 404 : 470) : H}px;background:${PAPER};color:${INK};${ph ? `border-top:4px solid ${INK};border-radius:16px 16px 0 0;padding:12px 14px 10px` : `border-left:4px solid ${INK};padding:26px 28px 24px`};box-shadow:0 0 50px #000a;display:flex;flex-direction:column"><div style="display:flex;align-items:center"><span style="${B};font-size:${ph ? 27 : 38}px;line-height:1;margin-right:auto">${this.ed ? "Your picture" : "Table view"}</span>${ph && !this.ed ? this.btn(this.from == "menu" ? "Back" : "Done", "close", { red: 1, h: 42, fs: 20 }) : ""}</div><div style="flex:1;min-height:0;overflow:auto;padding:2px 5px;margin:0 -5px">${this.ed ? this.editor(ph) : `${h("Layout")}${this.layouts(ph)}${h("Playmat")}${this.mats(ph)}${this.checks(ph)}`}</div><div style="display:flex;gap:10px;padding-top:${ph ? 6 : 14}px">${this.ed ? this.btn("Cancel", "uncrop", { dark: 1, h: ph ? 44 : 52, css: "flex:1" }) + this.btn("Use it", "use", { red: 1, h: ph ? 44 : 52, css: "flex:1", fs: ph ? 22 : 25 }) : this.btn("All display settings", "more", { dark: 1, h: ph ? 42 : 52, css: "flex:1" })}${ph || this.ed ? "" : this.btn(close, "close", { red: 1, h: 52, css: "flex:1", fs: this.from == "menu" ? 21 : 25 })}</div></div>${ph ? "" : `<div style="position:absolute;left:24px;width:${W - 470 - 48}px;bottom:62px;text-align:center;font-size:16px;font-weight:700">Your game stays right here. Each change shows on it straight away.</div>`}`;
    }
    menu() {
      const { ph, W, H, sm } = this;
      const b = (t, id, o = {}) =>
        this.btn(t, id || "x", {
          h: ph ? 46 : 50,
          big: 1,
          fs: ph ? 19 : 21,
          ...o,
          css: (o.css || "") + (o.wide ? ";grid-column:1/-1" : ""),
        });
      const items = `<div style="display:grid;grid-template-columns:1fr 1fr;gap:${sm ? 8 : 10}px">${b("Resume", "close", { red: 1, wide: 1, h: ph ? 54 : 58, fs: 26 })}${b("Table view", "panel", { wide: 1, bg: AMB, fg: INK, ring: this.way == 1 })}${b("Full game log", "", { wide: 1 })}${b("Rules reference", "", { wide: 1 })}${b("Settings", "settings")}${b("Your stats")}${b("Save and quit", "", { wide: 1 })}${b("Music")}${b("Report")}</div>`;
      return `<div data-v="close" style="pointer-events:auto;position:absolute;inset:0;background:#0b0807c9"></div><div data-a="menu" style="pointer-events:auto;position:absolute;box-sizing:border-box;${ph ? `left:10px;right:10px;bottom:10px;padding:14px` : `right:24px;top:62px;width:400px;height:${H - 100}px;padding:24px`};background:${INK};border:4px solid ${PAPER};display:flex;flex-direction:column;box-shadow:0 24px 70px #000"><div style="${B};font-size:${ph ? 28 : 36}px;line-height:1">Paused</div><div style="font-size:14px;font-weight:600;margin:5px 0 ${ph ? 12 : 18}px">Rhino, round 3</div>${items}<div style="margin-top:${ph ? (sm ? 8 : 14) + "px" : "auto"};display:grid">${b("Concede")}</div></div>`;
    }
    settings() {
      const { ph, W, H, sm, tab } = this;
      const T = ["Game", "Cards", "Display", "Sound", "Guide", "More"];
      const rowS = (t, d, v) =>
        `<div style="display:flex;gap:16px;align-items:center;padding:11px 0;border-bottom:1px solid #cfc5ae"><span style="flex:1;font-size:14px;font-weight:600;line-height:1.35"><b style="display:block;font-size:16px">${t}</b>${d}</span><span style="border:2px solid ${INK};background:${v == "On" ? INK : "#fff"};color:${v == "On" ? "#fff" : INK};padding:9px 0;width:62px;text-align:center;font-weight:800;font-size:14px">${v}</span></div>`;
      const h = (t, x = "") =>
        `<div style="display:flex;align-items:baseline;gap:12px;margin:0 0 10px"><span style="${B};font-size:${ph ? 25 : 32}px;line-height:1.1">${t}</span>${x}</div>`;
      const disp = this.ed
        ? `${h("Your picture")}<div style="max-width:560px">${this.editor(ph)}<div style="display:flex;gap:10px;margin-top:14px">${this.btn("Cancel", "uncrop", { dark: 1, h: 48, css: "flex:1" })}${this.btn("Use it", "use", { red: 1, h: 48, css: "flex:1" })}</div></div>`
        : `${h("Table view")}${this.layouts(ph)}<div style="font-weight:800;font-size:15px;margin:${ph ? 14 : 20}px 0 4px">Playmat</div>${this.mats(ph)}${this.checks(ph)}<div style="height:${ph ? 16 : 22}px"></div>${h("Animation and display")}${rowS("Reduced motion", "Cards and mats appear in place without moving.", "Off")}${rowS("Sharper text", "Draws text at your screen's own sharpness.", "Off")}${rowS("Dark mode", "Draws the light screens and popups dark.", "Off")}`;
      const game = `${h("Gameplay")}${rowS("Confirm before ending turn", "Asks first when you still have something to do.", "On")}${rowS("Explain abilities not offered", "Says why a card can't be used.", "On")}${rowS("Same-name hero and ally", "They can't both be in play.", "On")}`;
      const body =
        tab == "Display"
          ? disp
          : tab == "Game"
            ? game
            : `${h(tab)}<div style="font-size:16px;font-weight:600">This tab stays as it is today.</div>`;
      return `<div style="pointer-events:auto;position:absolute;inset:0;background:#0b0807d9"></div><div data-a="settings" style="pointer-events:auto;position:absolute;box-sizing:border-box;${ph ? "inset:0" : `left:${(W - 880) / 2}px;top:30px;width:880px;height:${H - 60}px;border:4px solid ${PAPER}`};background:${PAPER};color:${INK};display:flex;flex-direction:column"><div style="background:${INK};color:#fff;padding:${ph ? "11px 14px" : "18px 28px"};display:flex;align-items:center"><span style="${B};font-size:${ph ? 28 : 38}px;line-height:1;margin-right:auto">Settings</span>${this.btn(ph ? "Close" : "Close settings", "close", { h: 42 })}</div><div style="background:${INK};display:flex;gap:${ph ? 3 : 6}px;padding:0 ${ph ? 6 : 28}px">${T.map((t) => `<button type="button" data-v="tab:${t}" aria-pressed="${t == tab}" style="position:relative;flex:1 1 auto;height:46px;border:0;padding:0 2px;background:${t == tab ? PAPER : "#3a342c"};color:${t == tab ? INK : "#fff"};${P};font-weight:800;font-size:${ph ? 13 : 15}px;cursor:pointer">${t}${t == "Display" && tab != "Display" ? RING : ""}</button>`).join("")}</div><div style="flex:1;min-height:0;overflow:auto;padding:${ph ? "16px 14px" : "26px 34px"}">${body}</div></div>`;
    }
    paint(old) {
      const { ph, W, H, scr } = this;
      const an = old !== scr && old != null;
      this.fit(scr == "panel", an);
      const ways = ph ? ["Table", "Menu", "Settings"] : ["From the table", "From the menu", "From Settings"];
      const tip = [
        ph ? "Tap the glowing button" : "Press the glowing button at the top of the table.",
        ph ? "Open the menu, top right" : "Open the menu at the top right, then Table view.",
        ph ? "Tap Display" : "From the title screen or the menu: Settings, then Display.",
      ][this.way];
      const tip_ =
        scr == "panel"
          ? ph
            ? "Changes show live"
            : "Changes show on the table as you make them."
          : scr == "menu"
            ? ph
              ? "Tap Table view"
              : "Table view is the yellow row."
            : scr == "settings" && this.tab == "Display"
              ? ph
                ? "First on this tab"
                : "Table view comes first on this tab."
              : tip;
      this.bar.innerHTML = `<div style="height:64px;box-sizing:border-box;display:flex;align-items:center;gap:${ph ? 6 : 10}px;padding:0 ${ph ? 8 : 24}px"><span style="margin-right:auto;font-weight:700;font-size:${ph ? 12.5 : 16}px;line-height:1.25">${tip_}</span>${ways.map((w, i) => `<button type="button" data-v="way${i}" aria-pressed="${i == this.way}" style="height:44px;padding:0 ${ph ? 9 : 16}px;border:2px solid ${INK};background:${i == this.way ? INK : "#fff"};color:${i == this.way ? "#fff" : INK};${P};font-weight:800;font-size:${ph ? 13 : 14.5}px;cursor:pointer;white-space:nowrap">${w}</button>`).join("")}</div>`;
      let c = "";
      if (scr == "panel") c = this.panel();
      else if (scr == "menu") c = this.menu();
      else if (scr == "settings") c = this.settings();
      else {
        const k = this.way == 0 ? "Table view" : "Menu",
          b = this.tb.querySelector(`[aria-label="${k}"]`);
        if (b && this.way < 2) {
          let x = 0,
            y = 0,
            e = b;
          while (e && e != this.tb) {
            x += e.offsetLeft;
            y += e.offsetTop;
            e = e.offsetParent;
          }
          const w = b.offsetWidth,
            hh = b.offsetHeight;
          const tx = Math.min(W - (ph ? 6 : 14), x + w + (ph ? 60 : 70));
          c = `<div style="position:absolute;left:${x}px;top:${y}px;width:${w}px;height:${hh}px">${RING}</div>${this.way == 0 && !this.seen ? `<div style="position:absolute;right:${W - x + (ph ? 6 : 12)}px;top:${y + hh / 2 - 15}px;height:30px;box-sizing:border-box;display:flex;align-items:center;background:${AMB};color:${INK};border:2px solid ${INK};padding:0 ${ph ? 8 : 12}px;font-weight:800;font-size:${ph ? 12.5 : 15}px;white-space:nowrap">${ph ? "Change your table" : "Change how your table looks"}<span style="position:absolute;right:-12px;top:6px;border:7px solid transparent;border-right:0;border-left:11px solid ${INK}"></span></div>` : ""}`;
        }
      }
      if (scr == "panel") this.seen = 1;
      const sc = [...this.ov.querySelectorAll("*")]
        .filter((e) => e.scrollTop || e.scrollLeft)
        .map((e) => [e.scrollTop, e.scrollLeft]);
      this.ov.innerHTML = fast(c);
      this.draw();
      {
        const n = this.ov.querySelector("[role=status]");
        if (n)
          setTimeout(() => {
            const b = n.closest('[style*="overflow:auto"]');
            if (b) b.scrollTop = n.offsetTop + n.offsetHeight - b.offsetTop - b.clientHeight + 14;
          }, 0);
      }
      if (!an && sc.length) {
        const L = [...this.ov.querySelectorAll("div")].filter(
          (e) =>
            /auto|scroll/.test(getComputedStyle(e).overflowY + getComputedStyle(e).overflowX) &&
            (e.scrollHeight > e.clientHeight || e.scrollWidth > e.clientWidth),
        );
        sc.forEach(([t, l]) =>
          L.forEach((e) => {
            if (t && e.scrollHeight > e.clientHeight) e.scrollTop = t;
            if (l && e.scrollWidth > e.clientWidth) e.scrollLeft = l;
          }),
        );
      }
      if (an)
        [...this.ov.querySelectorAll("[data-a]")].forEach((e) =>
          e.animate(
            e.dataset.a == "panel"
              ? [{ transform: ph ? "translateY(100%)" : "translateX(100%)" }, { transform: "none" }]
              : [
                  { opacity: 0, transform: "translateY(24px)" },
                  { opacity: 1, transform: "none" },
                ],
            { duration: e.dataset.a == "panel" ? 320 : 200, easing: "cubic-bezier(.3,.8,.3,1)" },
          ),
        );
      [...this.el.querySelectorAll("[data-ring]")].forEach((e) =>
        e.animate(
          [
            { opacity: 1, transform: "scale(1)" },
            { opacity: 0, transform: "scale(1.35)" },
          ],
          { duration: 1100, iterations: Infinity },
        ),
      );
    }
  }
  const RING = `<span style="position:absolute;inset:-4px;border:3px solid ${AMB};border-radius:9px;pointer-events:none"></span><span data-ring="1" style="position:absolute;inset:-4px;border:4px solid ${AMB};border-radius:9px;pointer-events:none"></span>`;

  // Setting the table: mats, villain and scheme, decks, opening hand, mulligan, first turn. It plays by itself and stops where the player decides.
  const SHAND = ["01003", "01005", "01091", "01088", "01004", "01064"],
    SDRAW = ["01060", "01008", "01058", "01065", "01061", "01006"];
  class SU {
    constructor(el, L, ph, W, H) {
      Object.assign(this, { el, L, ph, W, H, sm: ph && H < 700 });
      el.innerHTML = "";
      const mk = (t, h, bg) => {
        const d = document.createElement("div");
        d.style.cssText = `position:absolute;left:0;top:${t}px;width:${W}px;height:${h}px;overflow:hidden;${bg}`;
        el.appendChild(d);
        return d;
      };
      this.bar = mk(
        0,
        64,
        `background:${PAPER};color:${INK};${P};display:flex;align-items:center;gap:12px;padding:0 ${ph ? 10 : 24}px;box-sizing:border-box`,
      );
      this.pg = mk(64, H, `background:#15110e;color:#fff;${P}`);
      this.bar.innerHTML = `<span style="font-size:${ph ? 13 : 15}px;font-weight:700;margin-right:auto;line-height:1.3">${ph ? "Plays by itself, then you choose" : "It plays by itself, then waits for you to choose your opening hand."}</span><button type="button" data-v="again" style="height:46px;padding:0 16px;border:2px solid ${INK};background:#fff;color:${INK};${P};font-weight:800;font-size:14px;cursor:pointer;white-space:nowrap">Play again</button>`;
      el.addEventListener("click", (e) => {
        const b = e.target.closest("[data-v]");
        if (b) this.act(b.dataset.v);
      });
      this.start();
    }
    padDirect(S) {
      return this.step == 1 ? S.filter((x) => /^v:c\d$/.test(x.k)) : [];
    }
    act(a) {
      if (a == "again") return this.start();
      if (a == "skip") return this.skip();
      if (a == "keep") {
        this.sw = new Set();
        return this.finish();
      }
      if (a == "swap") return this.sw.size && this.finish();
      if (a[0] == "c" && this.step == 1) {
        const i = +a.slice(1);
        this.sw.has(i) ? this.sw.delete(i) : this.sw.add(i);
        this.marks();
      }
    }
    state(o) {
      const s = base();
      return {
        ...s,
        hero: { c: "01001b", nm: "Peter Parker", v: 10, max: 10, im: "h-peter", st: [["REC", 3, "#8a6a1c"]] },
        acts: [["Recover", 3]],
        flip: "Flip to<br>Spider-Man",
        foot: [
          ["Recover", 3, "#8a6a1c"],
          ["Flip", "&#8635;", "#3a332b"],
        ],
        vil: { v: 14, max: 14 },
        vatk: 2,
        vilo: {
          atk: [
            ["SCH", 1, S],
            ["ATK", 2, A],
          ],
        },
        thr: { v: 0, max: 7 },
        allies: [],
        ups: [],
        minions: [],
        atts: [],
        sides: [],
        rd: 1,
        note: "+1 threat each round",
        ek: [31, 0, "back-encounter"],
        dk: [34, 0, "back-player"],
        hand: [],
        log: "Setting the table",
        phase: "Setup",
        ...o,
      };
    }
    draw(s) {
      const d = F[this.L][this.ph ? "p" : "w"](s, this.W, this.H);
      this.pos = d.pos;
      this.pg.innerHTML = d.bg + d.cards + d.top;
      this.q("lab")?.remove();
      this.back = [...this.pg.children].filter((e) => !e.dataset.k);
    }
    q(k) {
      return this.pg.querySelector(`[data-k="${k}"]`);
    }
    put(h) {
      this.pg.insertAdjacentHTML("beforeend", h);
      return this.pg.lastElementChild;
    }
    go(e, k, d, t, ez = "cubic-bezier(.2,.8,.3,1)", fill = "backwards") {
      if (!e) return;
      const a = e.animate(k, { duration: d, delay: t, easing: ez, fill });
      this.an.push(a);
      return a;
    }
    // the opening hand lies face up on the empty side of the table, big enough to read
    big(i) {
      const { W, H, ph, L } = this;
      if (!ph) {
        if (L == "A") return [266 + i * 172, 445, 160];
        return [452 + (i % 3) * 182, 176 + ((i / 3) | 0) * 254, 170];
      }
      const top = this.htop,
        av = H - 62 - top - 26,
        h = Math.min((av - 8) / 2, (W - 28) / 3 / 0.697),
        w = h * 0.697,
        g = Math.min(10, (W - 16 - 3 * w) / 2);
      return [(W - 3 * w - 2 * g) / 2 + (i % 3) * (w + g), top + 24 + ((i / 3) | 0) * (h + 8), w];
    }
    cap(n, t, sub, at, till) {
      const { W, H, ph } = this,
        pip = Array.from(
          { length: 5 },
          (_, i) =>
            `<span style="flex:1;height:6px;background:${i < n ? AMB : "#ffffff2e"};transform:skewX(-20deg)"></span>`,
        ).join("");
      const e = this.put(
        ph
          ? box(
              0,
              H - 62,
              W,
              62,
              `z-index:70;background:${INK};border-top:3px solid ${AMB};padding:7px 12px 0;opacity:0`,
              `<div style="display:flex;gap:4px;margin-bottom:5px">${pip}</div><div style="${B};font-size:21px;line-height:1">${t}</div><div style="font-size:12px;font-weight:600;line-height:1.3;color:#e6dfd0;white-space:nowrap">${sub}</div>`,
            )
          : box(
              W / 2 - 300,
              H - 138,
              600,
              104,
              `z-index:70;background:${INK};border:3px solid ${AMB};padding:12px 22px 0;opacity:0;box-shadow:0 10px 26px #000a`,
              `<div style="display:flex;gap:6px;margin-bottom:9px">${pip}</div><div style="${B};font-size:31px;line-height:1">${t}</div><div style="font-size:15px;font-weight:600;line-height:1.35;color:#e6dfd0">${sub}</div>`,
            ),
      );
      const d = till - at;
      this.go(
        e,
        [
          { opacity: 0 },
          { opacity: 1, offset: Math.min(0.2, 140 / d) },
          { opacity: 1, offset: 1 - Math.min(0.2, 140 / d) },
          { opacity: 0 },
        ],
        d,
        at,
        "linear",
        "none",
      );
    }
    skipBtn() {
      const { W, H, ph } = this;
      return this.put(
        box(
          ph ? W - 84 : W - 24 - 120,
          ph ? H - 52 : H - 74,
          ph ? 74 : 120,
          ph ? 44 : 50,
          `z-index:80;background:#1f1b17;border:2px solid #ffffff50;color:#fff;${P};font-weight:800;font-size:14px;cursor:pointer;transform:skewX(-8deg)`,
          '<span style="display:block;transform:skewX(8deg)">Skip</span>',
          "button",
          'type="button" data-v="skip"',
        ),
      );
    }
    // a mat rolls out, its roll running ahead of the edge
    mat(e, t, fromR) {
      const w = e.offsetWidth,
        h = e.offsetHeight,
        x = e.offsetLeft,
        y = e.offsetTop,
        d = this.ph ? 800 : 950,
        R = this.ph ? 26 : 46,
        im = e.querySelector("img").src;
      this.go(
        e,
        [{ clipPath: fromR ? "inset(0 0 0 100%)" : "inset(0 100% 0 0)" }, { clipPath: "inset(0 0 0 0)" }],
        d,
        t,
        "cubic-bezier(.45,.05,.35,1)",
      );
      const r = this.put(
        box(
          x - R / 2,
          y - 3,
          R,
          h + 6,
          `z-index:3;opacity:0;border-radius:${R / 2}px;overflow:hidden;box-shadow:0 10px 22px #000c`,
          `<div style="position:absolute;inset:0;background:url('${im}') 0 50%/auto 100%"></div><div style="position:absolute;inset:0;background:linear-gradient(90deg,#000c,transparent 30%,#ffffff40 45%,transparent 60%,#000d)"></div>`,
        ),
      );
      const a = fromR ? w : 0,
        b = fromR ? 0 : w;
      this.go(
        r,
        [
          { opacity: 1, transform: `translateX(${a}px)` },
          { opacity: 1, offset: 0.96, transform: `translateX(${a + (b - a) * 0.985}px) scaleX(.4)` },
          { opacity: 0, transform: `translateX(${b}px) scaleX(.1)` },
        ],
        d,
        t,
        "cubic-bezier(.45,.05,.35,1)",
        "none",
      );
      this.go(
        r.firstElementChild,
        [{ backgroundPosition: "0 50%" }, { backgroundPosition: `${(fromR ? -1 : 1) * w}px 50%` }],
        d,
        t,
        "cubic-bezier(.45,.05,.35,1)",
        "none",
      );
    }
    land(e, t, o = {}) {
      if (!e) return;
      const b = e.style.transform && e.style.transform != "none" ? e.style.transform : "",
        z = e.style.zIndex;
      this.go(
        e,
        [
          { opacity: 0, transform: `translate(${o.dx || 0}px,${o.dy ?? -30}px) scale(${o.s || 1.15}) ${b}` },
          { opacity: 1, offset: 0.4 },
          { opacity: 1, transform: b || "none" },
        ],
        o.d || 340,
        t,
      );
    }
    // held up in the middle of the table, then set down in its place
    show(e, t, hold = 700, Z = 1.5) {
      if (!e) return;
      const { W, H } = this,
        x = e.offsetLeft + e.offsetWidth / 2,
        y = e.offsetTop + e.offsetHeight / 2,
        k = Math.min((Z * (this.ph ? 230 : 300)) / e.offsetHeight, (W * 0.8) / e.offsetWidth),
        far = `translate(${W / 2 - x}px,${H * 0.44 - y}px) scale(${k})`,
        D = hold + 720;
      this.go(
        e,
        [
          { opacity: 0, transform: far + " scale(.7) rotate(-4deg)", zIndex: 60 },
          { opacity: 1, transform: far, offset: 240 / D, zIndex: 60 },
          {
            opacity: 1,
            transform: far + " scale(1.03)",
            offset: (240 + hold) / D,
            zIndex: 60,
            easing: "cubic-bezier(.6,0,.9,.5)",
          },
          { opacity: 1, transform: "none", offset: (D - 130) / D, zIndex: 60 },
          { transform: "scale(.965)", offset: (D - 70) / D, zIndex: 60 },
          { opacity: 1, transform: "none", zIndex: 60 },
        ],
        D,
        t,
        "linear",
      );
    }
    // the full main scheme card is held up, then shrinks into its tile
    scheme(t) {
      const { W, H, ph, pos } = this,
        a = pos["01097"],
        w = ph ? W * 0.84 : 520,
        h = w * 0.699,
        x = W / 2 - w / 2,
        y = H * (ph ? 0.5 : 0.45) - h / 2,
        e = this.put(card("01097", x, y, w, { z: 62 })),
        D = 1340;
      e.style.opacity = 0;
      const to = `translate(${a[0] + a[2] / 2 - W / 2}px,${a[1] + a[3] / 2 - y - h / 2}px) scale(${r((a[2] / w) * 100) / 100})`;
      this.go(
        e,
        [
          { opacity: 0, transform: "scale(.7) rotate(-4deg)" },
          { opacity: 1, transform: "none", offset: 0.18 },
          { opacity: 1, transform: "scale(1.03)", offset: 0.66, easing: "cubic-bezier(.6,0,.9,.5)" },
          { opacity: 1, transform: to, offset: 0.95 },
          { opacity: 0, transform: to },
        ],
        D,
        t,
        "linear",
        "none",
      );
      this.go(this.q("01097"), [{ opacity: 0 }, { opacity: 1 }], 90, t + D * 0.93);
    }
    clear() {
      (this.an || []).forEach((a) => {
        a.onfinish = null;
        a.cancel();
      });
      this.an = [];
    }
    after(f) {
      const end = Math.max(...this.an.map((a) => a.effect.getComputedTiming().endTime));
      const l = this.an.find((a) => a.effect.getComputedTiming().endTime == end);
      this.done = () => {
        if (!this.done) return;
        this.done = null;
        f();
      };
      l.onfinish = () => this.done && this.done();
    }
    skip() {
      const d = this.done;
      if (!d) return;
      this.an.forEach((a) => {
        a.onfinish = null;
        a.finish();
      });
      d();
    }
    card(i, c, id) {
      const [x, y, w] = this.big(i);
      return box(
        x,
        y,
        w,
        w / 0.697,
        `z-index:40;background:none;border:0;padding:0;cursor:pointer;border-radius:${r(w * 0.045)}px`,
        `<img src="${U(c)}" alt="${N[c]}" style="display:block;width:100%;height:100%;border-radius:${r(w * 0.045)}px;box-shadow:0 8px 18px #0009">`,
        "button",
        `type="button" data-v="${id}" aria-pressed="false"`,
      );
    }
    start() {
      this.clear();
      this.sw = new Set();
      this.step = 0;
      const { ph, L, W, H } = this,
        rm = matchMedia("(prefers-reduced-motion: reduce)").matches;
      this.draw(
        this.state({
          hero: { ...this.state().hero, gone: ph && L == "A" ? 1 : 0 },
          acts: [],
          flip: "",
          foot: [],
          corner: 1,
          ek: [ph ? 31 : 31, 0, "back-encounter"],
        }),
      );
      const p = this.pos;
      ["acts", "end"].forEach((k) => this.q(k)?.remove());
      this.htop = L == "A" ? p["01001b"][1] - 8 : p["01097"][1] + p["01097"][3] + 4;
      if (ph) {
        ["pk", "pd"].forEach((k) => this.q(k)?.remove());
        if (L == "A") this.q("01001b")?.remove();
      }
      const big = (e) => e.offsetWidth && e.offsetHeight > H * 0.12;
      let t = 250;
      // 1 the mats, or the two sides
      if (L == "A") {
        const m = this.back.filter((e) => big(e) && e.querySelector("img") && e.offsetWidth > W * 0.6);
        this.mat(m[0], t, 1);
        this.mat(m[1], t + 320, 0);
        this.cap(1, "Setting the table", "Your playmat and Rhino&#39;s", 100, 1500);
        t = 1500;
      } else {
        const sl = this.back.filter((e) => /polygon/.test(e.style.clipPath) && e.querySelector("img"));
        sl.forEach((e, i) => {
          const l = e.offsetLeft + e.offsetWidth / 2 < W / 2;
          this.go(
            e,
            [
              { transform: `translateX(${l ? -105 : 105}%)` },
              { transform: `translateX(${l ? 1.5 : -1.5}%)`, offset: 0.8 },
              { transform: "none" },
            ],
            560,
            t + (l ? 0 : 320),
          );
        });
        this.back
          .filter((e) => !sl.includes(e) && e.offsetWidth < W * 0.95)
          .forEach((e) => this.go(e, [{ opacity: 0 }, { opacity: 1 }], 300, t + 600));
        ["hbar", "hexh"].forEach((k) => this.land(this.q(k), t + 520, { dy: 0, dx: -40 }));
        ["vbar", "vatk", "vchips"].forEach((k) => this.land(this.q(k), t + 840, { dy: 0, dx: 40 }));
        this.cap(1, "Setting the table", "Peter Parker against Rhino", 100, 1500);
        t = 1500;
      }
      this.go(this.q("top"), [{ opacity: 0 }, { opacity: 1 }], 300, 150);
      // 2 villain, then main scheme
      this.cap(2, "Rhino, stage I", "14 health. Main scheme: The Break-In!", t, t + (L == "A" ? 3050 : 1650));
      if (L == "A") {
        this.show(this.q("01094"), t, 620);
        t += 1400;
      }
      if (!ph && L == "A") this.show(this.q("01097"), t, 620, 1);
      else this.scheme(t);
      [...this.pg.querySelectorAll('[data-k="nt1"]')].forEach((e) => this.land(e, t + 1300, { s: 1, dy: 0 }));
      t += 1650;
      // 3 your identity and the decks, the obligation shuffled in
      this.cap(3, "Shuffling the decks", "Eviction Notice goes into the encounter deck", t, t + 2250);
      if (!ph) this.land(this.q("01001b"), t, { dy: -50, s: 1.25 });
      ["ek", "ed"].forEach((k, i) => this.land(this.q(k), t + 100 + i * 90));
      ["pk", "pd"].forEach((k, i) => this.land(this.q(k), t + 200 + i * 90));
      const ek = p.ek,
        ob = this.put(
          card("01165", W / 2 - (ph ? 66 : 100), ph ? H * (L == "A" ? 0.3 : 0.4) : H * 0.27, ph ? 132 : 200, { z: 62 }),
        ),
        ox = ek[0] + ek[2] / 2 - W / 2,
        oy = ek[1] + ek[3] / 2 - (ob.offsetTop + ob.offsetHeight / 2);
      ob.style.opacity = 0;
      this.go(
        ob,
        [
          { opacity: 0, transform: "scale(.7)" },
          { opacity: 1, transform: "none", offset: 0.14 },
          { opacity: 1, transform: "scale(1.03)", offset: 0.62, easing: "cubic-bezier(.6,0,.8,.4)" },
          { opacity: 1, transform: `translate(${ox}px,${oy}px) scale(.28)`, offset: 0.96 },
          { opacity: 0, transform: `translate(${ox}px,${oy}px) scale(.2)` },
        ],
        1450,
        t + 350,
        "linear",
        "none",
      );
      this.go(
        this.q("ek"),
        [
          { transform: "none" },
          { transform: "translateX(-7px) rotate(-3deg)" },
          { transform: "translateX(7px) rotate(3deg)" },
          { transform: "translateX(-5px)" },
          { transform: "none" },
        ],
        420,
        t + 1790,
        "linear",
        "none",
      );
      t += 2250;
      if (ph && L == "B")
        ["ek", "ed"].forEach((k) => {
          const e = this.q(k);
          if (e) this.go(e, [{ opacity: 1 }, { opacity: 0 }], 160, t - 100, "linear", "forwards");
        });
      // 4 the opening hand, dealt from your deck
      this.cap(4, "Your opening hand", "Six cards for Peter Parker", t, t + 1500);
      const src = ph ? [W / 2 - 25, H - 70, 50] : p.pk;
      if (ph)
        this.put(
          box(
            12,
            this.htop - (L == "A" ? 0 : 0),
            W - 24,
            22,
            `z-index:38;${B};font-size:18px;line-height:24px;text-shadow:0 2px 0 ${INK}`,
            "Your opening hand",
            "div",
            'data-h="1"',
          ),
        );
      if (ph) this.go(this.pg.lastElementChild, [{ opacity: 0 }, { opacity: 1 }], 250, t);
      SHAND.forEach((c, i) => {
        const e = this.put(this.card(i, c, "c" + i)),
          [x, y, w] = this.big(i),
          dx = src[0] + src[2] / 2 - x - w / 2,
          dy = src[1] - y;
        const back = document.createElement("img");
        back.src = U("back-player");
        back.alt = "";
        back.style.cssText = "position:absolute;inset:0;width:100%;height:100%;border-radius:6px;opacity:0";
        e.appendChild(back);
        const D = 520,
          T = t + 150 + i * 130;
        this.go(
          e,
          [
            { opacity: 0, transform: `translate(${dx}px,${dy}px) scale(.4) rotate(12deg)` },
            { opacity: 1, offset: 0.1 },
            { transform: "translate(0,-8px) scaleX(1)", offset: 0.62 },
            { transform: "scaleX(.04)", offset: 0.8 },
            { transform: "none" },
          ],
          D,
          T,
          "linear",
        );
        this.go(
          back,
          [{ opacity: 1 }, { opacity: 1, offset: 0.795 }, { opacity: 0, offset: 0.8 }, { opacity: 0 }],
          D,
          T,
          "linear",
        );
      });
      this.skipBtn();
      this.after(() => this.choose());
      if (rm) this.skip();
    }
    choose() {
      this.clear();
      this.step = 1;
      this.pg.querySelector('[data-v="skip"]')?.remove();
      this.marks(1);
    }
    marks(first) {
      const { W, H, ph } = this,
        n = this.sw.size,
        f = document.activeElement?.dataset?.v;
      SHAND.forEach((c, i) => {
        const e = this.pg.querySelector(`[data-v="c${i}"]`),
          on = this.sw.has(i);
        e.setAttribute("aria-pressed", on);
        e.setAttribute("aria-label", `${N[c]}${on ? ", will be swapped" : ""}`);
        e.style.outline = on ? `4px solid ${RED}` : `3px solid ${AMB}`;
        e.style.outlineOffset = "1px";
        e.querySelector("img").style.filter = on ? "brightness(.5)" : "";
        e.querySelector("[data-t]")?.remove();
        if (on)
          e.insertAdjacentHTML(
            "beforeend",
            `<span data-t="1" style="position:absolute;left:50%;top:44%;transform:translate(-50%,-50%) rotate(-8deg);background:${RED};border:3px solid #fff;color:#fff;${B};font-size:${ph ? 20 : 28}px;line-height:1;padding:5px 12px;white-space:nowrap">Swap</span>`,
          );
      });
      this.pg.querySelector("[data-pr]")?.remove();
      const b = (id, t, red, off, w) =>
        `<button type="button" data-v="${id}" ${off ? 'aria-disabled="true"' : ""} style="height:${ph ? 46 : 52}px;flex:${w};border:3px solid ${INK};background:${red ? RED : PAPER};color:${red ? "#fff" : INK};${B};font-size:${ph ? 21 : 26}px;cursor:pointer;white-space:nowrap;${off ? "opacity:.42;" : ""}">${t}</button>`;
      const bs = b("keep", "Keep all 6", !n, 0, 1) + b("swap", n ? `Mulligan ${n}` : "Mulligan", n > 0, !n, 1);
      this.put(
        ph
          ? box(
              0,
              H - 62,
              W,
              62,
              `z-index:71;background:${AMB};box-shadow:0 -3px 0 ${INK};padding:8px 10px;display:flex;gap:8px`,
              bs,
              "div",
              'data-pr="1"',
            )
          : box(
              W / 2 - 330,
              H - 150,
              660,
              126,
              `z-index:71;background:${AMB};color:${INK};border:3px solid ${INK};box-shadow:0 10px 26px #000a;padding:12px 18px;display:flex;flex-direction:column;justify-content:space-between`,
              `<div><span style="${B};font-size:27px;line-height:1">Mulligan</span><span style="font-size:14.5px;font-weight:600;margin-left:12px">Pick any cards to discard, then draw that many.</span></div><div style="display:flex;gap:10px">${bs}</div>`,
              "div",
              'data-pr="1"',
            ),
      );
      const h = this.pg.querySelector("[data-h]");
      if (h)
        h.innerHTML = `Mulligan <span style="${P};letter-spacing:0;font-weight:700;font-size:12px">&nbsp;Tap any cards to swap for new ones</span>`;
      if (f) this.pg.querySelector(`[data-v="${f}"]`)?.focus();
      else if (first) this.pg.querySelector('[data-v="c0"]')?.focus({ preventScroll: true });
    }
    // the swapped cards go to the discard pile, new ones arrive, then the hand comes to you and the first turn starts
    finish() {
      this.clear();
      this.step = 2;
      const { ph, L, W, H } = this,
        sw = [...this.sw],
        n = sw.length,
        oldHand = [...SHAND];
      let k = 0;
      const hand = SHAND.map((c, i) => (this.sw.has(i) ? SDRAW[k++] : c));
      this.draw(
        this.state({
          hand,
          dk: [34 - n, n, n ? oldHand[sw[n - 1]] : "back-player"],
          log: "Round 1 begins",
          phase: "Your turn",
          actsOff: 1,
        }),
      );
      const p = this.pos;
      const src = ph ? [W / 2 - 25, H - 70, 50] : p.pk;
      let t = 120;
      sw.forEach((i, j) => {
        const [x, y, w] = this.big(i),
          e = this.put(card(oldHand[i], x, y, w, { z: 45 })),
          d = p.pd || p.pk;
        e.style.opacity = 0;
        this.go(
          e,
          [
            { opacity: 1, transform: "none" },
            {
              opacity: 1,
              transform: `translate(${d[0] + d[2] / 2 - x - w / 2}px,${(ph ? H - 60 : d[1] + d[3] / 2) - y - w / 0.697 / 2}px) scale(.35) rotate(-14deg)`,
              offset: 0.92,
            },
            {
              opacity: 0,
              transform: `translate(${d[0] + d[2] / 2 - x - w / 2}px,${(ph ? H - 60 : d[1] + d[3] / 2) - y - w / 0.697 / 2}px) scale(.3) rotate(-14deg)`,
            },
          ],
          430,
          t + j * 110,
          "cubic-bezier(.5,0,.8,.6)",
          "none",
        );
        this.go(e, [{ opacity: 1 }, { opacity: 1 }], t + j * 110 + 1, 0, "linear", "none");
      });
      const deal = t + (n ? n * 110 + 300 : 0),
        hold = n ? deal + n * 140 + 950 : t + 150;
      if (n)
        this.cap(
          4,
          `Drew ${n} new card${n > 1 ? "s" : ""}`,
          ph ? "The old ones are in your discard pile" : "The cards you swapped are in your discard pile",
          deal - 100,
          hold + 80,
        );
      hand.forEach((c, i) => {
        const e = this.q("h" + i);
        if (!e) return;
        const [x, y, w] = this.big(i),
          a = p["h" + i],
          rot = e.style.transform || "none",
          s = w / a[2],
          at = `translate(${x + w / 2 - a[0] - a[2] / 2}px,${y + w / 0.697 / 2 - a[1] - a[3] / 2}px) scale(${r(s * 100) / 100}) rotate(0deg)`,
          T = hold + i * 45 + 520,
          j = sw.indexOf(i);
        if (j < 0)
          this.go(
            e,
            [
              { transform: at, offset: 0 },
              { transform: at, offset: (hold + i * 45) / T, easing: "cubic-bezier(.5,0,.2,1)" },
              { transform: rot },
            ],
            T,
            0,
            "linear",
          );
        else {
          const T0 = deal + j * 140,
            D = T - T0,
            fr = `translate(${src[0] + src[2] / 2 - a[0] - a[2] / 2}px,${src[1] - a[1]}px) scale(.45) rotate(10deg)`;
          this.go(
            e,
            [
              { opacity: 0, transform: fr },
              { opacity: 1, offset: 60 / D },
              { opacity: 1, transform: at, offset: 380 / D },
              { transform: at, offset: (hold + i * 45 - T0) / D, easing: "cubic-bezier(.5,0,.2,1)" },
              { opacity: 1, transform: rot },
            ],
            D,
            T0,
            "linear",
          );
        }
      });
      t = hold + 620;
      if (ph) {
        ["pk", "pd"].forEach((k, i) => this.land(this.q(k), t + i * 80));
        if (L == "A") this.show(this.q("01001b"), t, 420);
        else ["ek", "ed"].forEach((k, i) => this.land(this.q(k), t + i * 80));
      }
      if (ph) t += L == "A" ? 1050 : 350;
      // first player, then round 1
      const hp = L == "A" ? p["01001b"] : p.hbar,
        S = ph ? (L == "A" ? 62 : 50) : 104,
        tx =
          L == "A"
            ? ph
              ? hp[0] + hp[2] - S * 0.62
              : hp[0] - S * 0.2
            : ph
              ? W / 2 - S / 2 - 2
              : hp[0] + hp[2] - S * 0.8,
        ty = L == "A" ? hp[1] - S * 0.2 : ph ? hp[1] - S * 0.45 : hp[1] - S - 70;
      const tok = this.put(
        box(
          tx,
          ty,
          S,
          S,
          "z-index:32;pointer-events:none",
          `<img src="${U("h-token")}" alt="First player token" style="width:100%;height:100%;display:block">`,
        ),
      );
      this.go(
        tok,
        [
          { opacity: 0, transform: "translateY(-120px) scale(2.2) rotate(-200deg)" },
          { opacity: 1, offset: 0.3 },
          { transform: "scale(.9)", offset: 0.8 },
          { transform: "none" },
        ],
        620,
        t,
        "cubic-bezier(.3,.6,.4,1)",
      );
      t += 700;
      const bw = ph ? W * 0.86 : 640,
        bh = bw * 0.62,
        sp = this.put(
          box(
            W / 2 - bw / 2,
            H * 0.42 - bh / 2,
            bw,
            bh,
            "z-index:75;pointer-events:none;opacity:0",
            box(0, 0, bw, bh, `${star(16, 50, 38)};background:${INK}`) +
              box(
                8,
                6,
                bw - 16,
                bh - 12,
                `${star(16, 50, 38)};background:${RED};display:flex;flex-direction:column;align-items:center;justify-content:center;${B};line-height:1`,
                `<span style="font-size:${ph ? 52 : 96}px;text-shadow:0 4px 0 ${INK}">Round 1</span><span style="font-size:${ph ? 23 : 38}px;color:${AMB};text-shadow:0 2px 0 ${INK}">Your turn</span>`,
              ),
          ),
        );
      this.go(
        sp,
        [
          { opacity: 0, transform: "scale(.3) rotate(-10deg)" },
          { opacity: 1, transform: "scale(1.08) rotate(-3deg)", offset: 0.16 },
          { opacity: 1, transform: "scale(1) rotate(-3deg)", offset: 0.24 },
          { opacity: 1, transform: "scale(1.03) rotate(-3deg)", offset: 0.8 },
          { opacity: 0, transform: "scale(1.25) rotate(-3deg)" },
        ],
        1350,
        t,
        "linear",
        "none",
      );
      t += 1150;
      ["acts", "end"].forEach((k) => {
        const e = this.q(k);
        this.go(
          e,
          [
            { opacity: 0, transform: "translateY(40px)" },
            { opacity: 1, transform: "none" },
          ],
          320,
          t,
        );
      });
      this.after(() => {
        this.clear();
        this.step = 3;
      });
    }
  }

  // Changing form: a hero with three sides (Ant-Man), one with a set of form cards (Spectrum), one whose form card flips (Vision).
  const FH = {
    ant: {
      t: "Ant-Man",
      mat: "m-ant",
      max: 12,
      v: 9,
      first: "tiny",
      allies: [al("12002", 3, 3, 2, 2)],
      ups: [{ c: "12007" }, { c: "12010" }, { c: "01091" }],
      hand: ["12003", "12004", "12005", "12006", "01088"],
      f: {
        tiny: {
          c: "12001a",
          im: "f-tiny",
          nm: "Ant-Man",
          tag: "Tiny",
          st: [2, 1, 2],
          say: "Remove 1 threat from a scheme",
          ask: "thr",
          ab: "Puny Pest",
          fx: "shrink",
          w: "Tiny!",
          col: "#2471b8",
          off: ["12003"],
        },
        giant: {
          c: "12001c",
          im: "f-giant",
          nm: "Ant-Man",
          tag: "Giant",
          st: [1, 3, 3],
          say: "Deal 1 damage to an enemy",
          ask: "dmg",
          ab: "Giant Nuisance",
          fx: "grow",
          w: "Giant!",
          col: RED,
          off: ["12004"],
        },
        ae: {
          c: "12001b",
          im: "f-scott",
          nm: "Scott Lang",
          rec: 3,
          say: "Heal 1 damage",
          ask: "heal",
          ab: "Time to Unwind",
          fx: "flip",
          w: "Scott Lang",
          col: "#8a6a1c",
          off: ["12003", "12004", "12005"],
        },
      },
    },
    spec: {
      t: "Spectrum",
      mat: "m-spectrum",
      max: 11,
      v: 8,
      first: "ae",
      cards: ["21002", "21003", "21004"],
      allies: [al("21005", 3, 3, 2, 2)],
      ups: [{ c: "21006" }, { c: "01091" }],
      hand: ["21007", "21008", "21009", "01088", "01091"],
      f: {
        ae: {
          c: "21001b",
          im: "f-monica",
          nm: "Monica Rambeau",
          rec: 3,
          say: "All energy forms turn facedown",
          fx: "flip",
          w: "Power down",
          col: "#5a4a86",
          off: ["21007", "21008", "21009"],
          up: -1,
        },
        gamma: {
          c: "21001a",
          im: "f-gamma",
          nm: "Spectrum",
          tag: "Gamma",
          st: [1, 3, 1],
          say: "+2 ATK. Deal 1 damage to an enemy",
          ask: "dmg",
          ab: "Gamma",
          fx: "energy",
          w: "Gamma!",
          col: "#2f9e3f",
          up: 0,
        },
        photon: {
          c: "21001a",
          im: "f-photon",
          nm: "Spectrum",
          tag: "Photon",
          st: [3, 1, 1],
          say: "+2 THW. Remove 1 threat from a scheme",
          ask: "thr",
          ab: "Photon",
          fx: "energy",
          w: "Photon!",
          col: "#2f8fd6",
          up: 1,
        },
        pulsar: {
          c: "21001a",
          im: "f-pulsar",
          nm: "Spectrum",
          tag: "Pulsar",
          st: [1, 1, 3],
          say: "+2 DEF. Heal 1 damage",
          ask: "heal",
          ab: "Pulsar",
          fx: "energy",
          w: "Pulsar!",
          col: "#d9941a",
          up: 2,
        },
      },
    },
    vis: {
      t: "Vision",
      mat: "m-vision",
      max: 11,
      v: 8,
      first: "ghost",
      allies: [al("26003", 2, 2, 1, 1)],
      ups: [{ c: "26005" }, { c: "26006" }, { c: "01091" }],
      hand: ["26008", "26009", "01088", "01091"],
      f: {
        ghost: {
          c: "26001a",
          im: "f-ghost",
          nm: "Vision",
          tag: "Intangible",
          st: [2, 0, 0],
          say: "Attacks hurt 2 less. No attacking or defending",
          fx: "phase",
          w: "Intangible",
          col: "#3a9d8f",
          card: "26002",
          off: ["26009"],
          ally: [3, 1],
        },
        dense: {
          c: "26001a",
          im: "f-dense",
          nm: "Vision",
          tag: "Dense",
          st: [2, 2, 2],
          say: "+2 ATK, +2 DEF. Draw 1 card",
          ask: "draw",
          ab: "Dense",
          fx: "dense",
          w: "Dense!",
          col: "#b8860b",
          card: "26002b",
          ally: [1, 3],
        },
        ae: {
          c: "26001b",
          im: "f-vis",
          nm: "Vision",
          rec: 3,
          say: "Your mass form stays as it is",
          fx: "flip",
          w: "Vision",
          col: "#8a6a1c",
          off: ["26008", "26009"],
        },
      },
    },
  };
  class FM {
    constructor(el, L, ph, W, H) {
      Object.assign(this, { el, L, ph, W, H, sm: ph && H < 700, an: [] });
      el.innerHTML = "";
      const mk = (t, h, bg) => {
        const d = document.createElement("div");
        d.style.cssText = `position:absolute;left:0;top:${t}px;width:${W}px;height:${h}px;overflow:hidden;${bg}`;
        el.appendChild(d);
        return d;
      };
      this.bar = mk(
        0,
        64,
        `background:${PAPER};color:${INK};${P};display:flex;align-items:center;gap:${ph ? 6 : 12}px;padding:0 ${ph ? 8 : 24}px;box-sizing:border-box`,
      );
      this.pg = mk(64, H, `background:#15110e;color:#fff;${P}`);
      el.addEventListener("click", (e) => {
        const b = e.target.closest("[data-v]");
        if (b) this.act(b.dataset.v);
      });
      this.hero("ant");
    }
    hero(h) {
      this.clear();
      this.h = h;
      const d = (this.d = FH[h]);
      this.cur = d.first;
      this.mass = "ghost";
      this.s = { v: d.v, vil: 9, thr: 4, m: [3, 4], tough: 1, side: 3, hand: [...d.hand], dk: 24 };
      this.ask = 0;
      this.bar.innerHTML =
        (this.ph
          ? ""
          : `<span style="font-size:15px;font-weight:700;margin-right:auto">Press Change form. Here you can change as often as you like.</span>`) +
        Object.entries(FH)
          .map(
            ([k, x]) =>
              `<button type="button" data-v="way:${k}" aria-pressed="${k == h}" style="height:46px;padding:0 ${this.ph ? 8 : 18}px;${this.ph ? "flex:1;" : ""}border:2px solid ${INK};background:${k == h ? INK : "#fff"};color:${k == h ? "#fff" : INK};${P};font-weight:800;font-size:14px;cursor:pointer;white-space:nowrap">${x.t}</button>`,
          )
          .join("");
      this.draw();
    }
    clear() {
      this.an.forEach((a) => {
        a.onfinish = null;
        a.cancel();
      });
      this.an = [];
    }
    state(o = {}) {
      const d = this.d,
        f = d.f[this.cur],
        S0 = this.s,
        b = base(),
        ae = !!f.rec,
        st = f.st && [
          ["THW", f.st[0], T],
          ["ATK", f.st[1], A],
          ["DEF", f.st[2], D],
        ];
      const forms = d.cards
        ? d.cards.map((c, i) => ({ c, up: f.up == i }))
        : this.h == "vis"
          ? [{ c: d.f[this.mass].card, up: 1 }]
          : null;
      const mf = this.h == "vis" ? d.f[this.mass] : null;
      const s = {
        ...b,
        mat: d.mat,
        hero: {
          c: f.c,
          nm: f.nm,
          v: S0.v,
          max: d.max,
          im: f.im,
          crop: 1,
          st: ae ? [["REC", 3 + (this.h == "vis" && this.mass == "dense" ? 2 : 0), "#8a6a1c"]] : st,
          tag: f.tag,
          tagbg: "#fff",
        },
        forms,
        vil: { v: S0.vil, max: 14 },
        thr: { v: S0.thr, max: 7 },
        sides: S0.side ? [{ c: "01107", v: S0.side }] : [],
        allies: d.allies.map((a) =>
          mf
            ? {
                ...a,
                atk: [
                  ["THW", mf.ally[0], T],
                  ["ATK", mf.ally[1], A],
                ],
              }
            : a,
        ),
        ups: d.ups,
        minions: [
          mi("01101", S0.m[0], 3, 1, { tag: "Guard", tagbg: "#fff", gone: S0.m[0] < 1 }),
          mi("01102", S0.m[1], 4, 3, S0.tough ? { tag: "Tough" } : { gone: S0.m[1] < 1 }),
        ],
        hand: S0.hand,
        dk: [S0.dk, 5, "back-player"],
        acts: ae
          ? [["Recover", 3 + (mf && this.mass == "dense" ? 2 : 0)]]
          : [
              ["Thwart", f.st[0]],
              ["Attack", f.st[1]],
              ["Defend", f.st[2]],
            ],
        flip: "Change<br>form",
        foot: ae
          ? [
              ["Recover", 3, "#8a6a1c"],
              ["Form", "&#8635;", "#3a332b"],
            ]
          : [
              ["Thwart", f.st[0], T],
              ["Attack", f.st[1], A],
              ["Form", "&#8635;", "#3a332b"],
            ],
        hs: Object.fromEntries(S0.hand.map((c, i) => [i, { dim: (f.off || []).includes(c) }])),
        log: ae ? `${f.nm}, alter-ego` : `${f.nm} is ${f.tag}`,
        ...o,
      };
      return s;
    }
    draw(o) {
      const d = F[this.L][this.ph ? "p" : "w"](this.state(o), this.W, this.H);
      this.pos = d.pos;
      this.pg.innerHTML = d.bg + d.cards + d.top;
      [...this.pg.querySelectorAll("button")].forEach((b) => {
        if (/^(Change\s*form|.*Form)$/.test(b.textContent.trim()) && !b.dataset.v) {
          b.dataset.v = "form";
          b.style.pointerEvents = "auto";
          b.style.cursor = "pointer";
          b.setAttribute("aria-label", "Change form");
        }
      });
      if (this.h == "vis" && !o && !this.d.f[this.cur].rec) {
        const p = this.pos.fm0,
          e = this.put(
            box(
              p[0],
              p[1],
              p[2],
              p[3],
              `z-index:12;background:none;border:0;border-radius:7px;cursor:pointer;outline:3px solid ${AMB};outline-offset:2px`,
              "",
              "button",
              'type="button" data-v="mass" aria-label="Flip your mass form"',
            ),
          );
      }
    }
    q(k) {
      return this.pg.querySelector(`[data-k="${k}"]`);
    }
    put(h) {
      this.pg.insertAdjacentHTML("beforeend", h);
      return this.pg.lastElementChild;
    }
    go(e, k, d, t = 0, ez = "cubic-bezier(.2,.8,.3,1)", fill = "backwards") {
      if (!e) return;
      const a = e.animate(k, { duration: d, delay: t, easing: ez, fill });
      this.an.push(a);
      return a;
    }
    after(f) {
      const end = Math.max(...this.an.map((a) => a.effect.getComputedTiming().endTime));
      const l = this.an.find((a) => a.effect.getComputedTiming().endTime == end);
      this.done = () => {
        if (!this.done) return;
        this.done = null;
        f();
      };
      l.onfinish = () => this.done && this.done();
    }
    skip() {
      const d = this.done;
      if (!d) return;
      this.an.forEach((a) => {
        a.onfinish = null;
        a.finish();
      });
      d();
    }
    padAct(a) {
      const x = a == "form" && !this.ask ? "form" : a == "back" && this.ask ? "no" : 0;
      if (!x || !this.pg.querySelector(`[data-v="${x}"]`)) return 0;
      this.act(x);
      return 1;
    }
    padDirect(S) {
      return this.ask ? S.filter((x) => /^v:(to|t):/.test(x.k)) : [];
    }
    act(a) {
      if (this.done) this.skip();
      if (a.startsWith("way:")) return this.hero(a.slice(4));
      if (a == "form") {
        const ae = !!this.d.f[this.cur].rec;
        if (this.h == "ant")
          return this.pick(
            Object.keys(this.d.f).filter((k) => k != this.cur),
            "Which form?",
          );
        if (this.h == "spec")
          return ae ? this.pick(["gamma", "photon", "pulsar"], "Which energy form?") : this.to("ae");
        return this.to(ae ? this.mass : "ae");
      }
      if (a == "mass") {
        this.mass = this.mass == "ghost" ? "dense" : "ghost";
        return this.to(this.mass);
      }
      if (a.startsWith("to:")) return this.to(a.slice(3));
      if (a == "no") {
        this.ask = 0;
        this.clear();
        return this.draw();
      }
      if (a.startsWith("t:")) return this.hit(a.slice(2));
    }
    // the choice sits where the action buttons were, never over the cards in play
    panel(t, sub, inner, h = 174) {
      const { W, H, ph, L } = this;
      return this.put(
        ph
          ? box(
              0,
              H - 182,
              W,
              182,
              `z-index:70;background:${AMB};color:${INK};box-shadow:0 -4px 0 ${INK};padding:9px 10px 10px;display:flex;flex-direction:column;gap:7px`,
              `<div style="display:flex;align-items:center;gap:8px"><div style="${B};font-size:23px;line-height:1.05;flex:1">${t}</div>${sub}</div>${inner}`,
              "div",
              'data-pn="1"',
            )
          : box(
              L == "A" ? W - 24 - 430 : W / 2 - 215,
              H - h - (L == "A" ? 6 : 8),
              430,
              h,
              `z-index:70;background:${AMB};color:${INK};border:3px solid ${INK};box-shadow:0 10px 26px #000a;padding:9px 12px 11px;display:flex;flex-direction:column;gap:7px`,
              `<div style="display:flex;align-items:center;gap:10px"><div style="${B};font-size:25px;line-height:1.05;flex:1">${t}</div>${sub}</div>${inner}`,
              "div",
              'data-pn="1"',
            ),
      );
    }
    no(t) {
      return `<button type="button" data-v="no" style="height:${this.ph ? 40 : 34}px;padding:0 14px;border:2px solid ${INK};background:transparent;color:${INK};${P};font-weight:800;font-size:13px;cursor:pointer">${t}</button>`;
    }
    pick(ks, t) {
      this.clear();
      this.ask = 1;
      this.draw(
        this.ph
          ? { drawer: 128, corner: 1 }
          : { corner: 1, flip: "", actsOff: 1, ...(this.L == "B" ? { hand: [] } : {}) },
      );
      const n = ks.length,
        ph = this.ph;
      this.panel(
        t,
        this.no("Cancel"),
        `<div style="display:flex;gap:7px;flex:1;min-height:0">${ks
          .map((k) => {
            const f = this.d.f[k],
              w = ((ph ? this.W - 20 : 400) - (n - 1) * 7) / n - 4,
              ih = ph ? 50 : 44;
            return `<button type="button" data-v="to:${k}" aria-label="${f.tag || f.nm}. ${f.say}" style="flex:1;min-width:0;background:${INK};border:2px solid ${INK};border-radius:6px;padding:0;overflow:hidden;color:#fff;text-align:left;cursor:pointer;display:flex;flex-direction:column;position:relative"><span style="display:block;position:relative;width:100%;height:${ih}px;overflow:hidden;flex:none">${faceImg(f.im, w, ih, 0.5, 0.42, 1.05)}<span style="position:absolute;left:5px;bottom:1px;${B};font-size:${n > 2 ? 20 : 22}px;line-height:1;text-shadow:0 0 3px ${INK},2px 2px 0 ${INK},-1px -1px 0 ${INK}">${f.tag || f.nm}</span></span><span style="display:block;padding:4px 6px 0;font-weight:700;font-size:${ph && n > 2 ? 10.5 : 11.5}px;line-height:1.22">${f.st ? `<span style="display:block;color:${AMB}">${this.h == "spec" ? f.say.split(".")[0] : `THW ${f.st[0]} &nbsp;ATK ${f.st[1]} &nbsp;DEF ${f.st[2]}`}</span>` : `<span style="display:block;color:${AMB}">REC ${f.rec}</span>`}${this.h == "spec" ? f.say.replace(/^[^.]*\. /, "") : f.say}</span></button>`;
          })
          .join("")}</div>`,
      );
    }
    // the hero's picture is what changes: the card on Playmat, the big picture on Face-off
    subject() {
      if (this.L == "A") return this.q(this.pos["01001a"] ? "01001a" : this.d.f[this.cur].c);
      return [...this.pg.children].find((e) => e.querySelector && e.querySelector(":scope > [data-pic]"));
    }
    to(k) {
      const { W, H, ph, L } = this;
      this.ask = 0;
      this.clear();
      this.draw(this.ph ? {} : {});
      const old = this.subject().cloneNode(true),
        oldFm = [0, 1, 2].map((i) => this.q("fm" + i)?.cloneNode(true));
      old.removeAttribute("data-k");
      if (this.h == "vis" && (k == "ghost" || k == "dense")) this.mass = k;
      const was = this.cur;
      this.cur = k;
      const f = this.d.f[k];
      this.draw();
      const nw = this.subject(),
        B_ = L == "B",
        zb = B_ ? nw.style.zIndex : null;
      const hr = B_
          ? [nw.offsetLeft, nw.offsetTop, nw.offsetWidth, nw.offsetHeight]
          : [nw.offsetLeft, nw.offsetTop, nw.offsetWidth, nw.offsetHeight],
        cx = B_ ? hr[2] * 0.42 : hr[0] + hr[2] / 2,
        cy = B_ ? (ph ? hr[3] * 0.55 : 300) : hr[1] + hr[3] / 2;
      if (B_) nw.after(old);
      else {
        old.style.zIndex = 58;
        this.pg.appendChild(old);
      }
      const oi = B_ ? old.querySelector("[data-pic]").firstElementChild : old,
        ni = B_ ? nw.querySelector("[data-pic]").firstElementChild : nw,
        bk = B_ ? old : null;
      if (B_) old.style.background = "transparent";
      const org = B_ ? (f.fx == "shrink" ? (ph ? "42% 62%" : "42% 58%") : "42% 100%") : "50% 100%";
      [oi, ni].forEach((e) => {
        if (B_) e.style.transformOrigin = org;
      });
      const Z = B_ ? {} : { zIndex: 59 };
      let slam = 0;
      const m = B_ ? 1.3 : ph ? 1.75 : 1.5;
      const gone = (t) => this.go(old, [{ opacity: 1 }, { opacity: 1 }], t, 0, "linear", "none");
      old.style.opacity = 0;
      if (f.fx == "grow") {
        gone(330);
        this.go(
          oi,
          [
            { transform: "none" },
            { transform: "translateX(-4px) scale(.96)" },
            { transform: "translateX(5px) scale(.94)" },
            { transform: "translateX(-5px) scale(.9)" },
            { transform: "scale(.82)" },
          ],
          330,
          0,
          "linear",
          "none",
        );
        slam = 760;
        this.go(
          ni,
          [
            { opacity: 0, transform: "scale(.5)", ...Z },
            { opacity: 1, transform: "scale(.6)", offset: 0.05, ...Z },
            { transform: "scale(.85)", offset: 0.2, ...Z },
            { transform: "scale(.78)", offset: 0.28, ...Z },
            { transform: `scale(${B_ ? 1.12 : 1.15})`, offset: 0.46, ...Z },
            { transform: "scale(1.05)", offset: 0.54, ...Z },
            { transform: `scale(${m})`, offset: 0.74, ...Z },
            { transform: `scale(${m})`, offset: 0.84, easing: "cubic-bezier(.7,0,1,.6)", ...Z },
            { opacity: 1, transform: "none", ...Z },
          ],
          720,
          300,
          "linear",
        );
      } else if (f.fx == "shrink") {
        gone(560);
        this.go(
          oi,
          [
            { transform: "none" },
            { transform: "scale(1.06)", offset: 0.16 },
            { transform: "scale(.5)", offset: 0.4 },
            { transform: "scale(.58)", offset: 0.5 },
            { transform: "scale(.2)", offset: 0.76 },
            { transform: "scale(.07)" },
          ],
          560,
          0,
          "linear",
          "none",
        );
        slam = 1080;
        this.go(
          ni,
          [
            { opacity: 0, transform: "scale(.07)", ...Z },
            { opacity: 1, transform: "scale(.07)", offset: 0.01, ...Z },
            { transform: `translate(${ph ? 16 : 40}px,${ph ? -26 : -60}px) scale(.09)`, offset: 0.2, ...Z },
            { transform: `translate(${ph ? 28 : 74}px,0) scale(.08)`, offset: 0.38, ...Z },
            { transform: `translate(${ph ? 14 : 36}px,${ph ? -16 : -34}px) scale(.09)`, offset: 0.52, ...Z },
            { transform: "scale(.08)", offset: 0.66, easing: "cubic-bezier(.2,1.4,.4,1)", ...Z },
            { opacity: 1, transform: "none", ...Z },
          ],
          760,
          560,
          "linear",
        );
      } else if (f.fx == "dense") {
        gone(260);
        slam = 620;
        this.go(
          ni,
          [
            { opacity: 0, transform: "translateY(-60px) scale(1.35)", ...Z },
            {
              opacity: 1,
              transform: "translateY(-60px) scale(1.35)",
              offset: 0.35,
              easing: "cubic-bezier(.8,0,1,.6)",
              ...Z,
            },
            { opacity: 1, transform: "none", ...Z },
          ],
          560,
          60,
          "linear",
        );
      } else if (f.fx == "phase") {
        gone(700);
        this.go(
          old,
          [{ opacity: 1 }, { opacity: 0.45, offset: 0.3 }, { opacity: 0.6, offset: 0.5 }, { opacity: 0 }],
          700,
          0,
          "linear",
          "none",
        );
        slam = 500;
        [
          [-1, 0],
          [1, 120],
        ].forEach(([d, t]) => {
          const g = (B_ ? nw : ni).cloneNode(true);
          g.removeAttribute("data-k");
          g.style.opacity = 0;
          g.style.zIndex = B_ ? "" : 57;
          (B_ ? old : this.pg.lastElementChild).after(g);
          this.go(
            g,
            [
              { opacity: 0, transform: "none" },
              { opacity: 0.5, transform: `translateX(${d * (ph ? 16 : 34)}px)`, offset: 0.4 },
              { opacity: 0, transform: "none" },
            ],
            900,
            t,
            "ease-in-out",
            "none",
          );
        });
        this.go(
          ni,
          [{ opacity: 0 }, { opacity: 0.35, offset: 0.35 }, { opacity: 0.2, offset: 0.5 }, { opacity: 1 }],
          1000,
          0,
          "linear",
        );
      } else if (f.fx == "flip" || was == "ae") {
        gone(230);
        slam = 360;
        const o3 = B_ ? old : oi,
          n3 = B_ ? nw : ni;
        if (B_) {
          this.go(
            o3,
            [{ transform: "none" }, { transform: "translateX(-104%)" }],
            240,
            0,
            "cubic-bezier(.6,0,1,.6)",
            "none",
          );
          this.go(
            n3,
            [{ transform: "translateX(-104%)" }, { transform: "translateX(1.5%)", offset: 0.8 }, { transform: "none" }],
            420,
            210,
          );
          slam = 540;
        } else {
          this.go(
            o3,
            [{ transform: "none" }, { transform: "translateY(-14px) scale(.02,1.1)" }],
            230,
            0,
            "cubic-bezier(.6,0,1,.6)",
            "none",
          );
          this.go(
            n3,
            [
              { transform: "translateY(-14px) scale(.02,1.1)", zIndex: 59 },
              { transform: "translateY(-14px) scale(1.06)", offset: 0.6, zIndex: 59 },
              { transform: "none", zIndex: 59 },
            ],
            420,
            230,
          );
        }
      }
      // the form card turns over and its color washes over the hero
      if (this.h != "ant")
        [0, 1, 2].forEach((i) => {
          const e = this.q("fm" + i),
            o = oldFm[i];
          if (!e || !o) return;
          const same = o.outerHTML == e.outerHTML;
          if (same) return;
          o.removeAttribute("data-k");
          o.style.opacity = 0;
          o.style.zIndex = 61;
          this.pg.appendChild(o);
          this.go(
            o,
            [
              { opacity: 1, transform: "none" },
              { opacity: 1, transform: "scale(.02,1.12)" },
            ],
            200,
            0,
            "cubic-bezier(.6,0,1,.6)",
            "none",
          );
          this.go(
            e,
            [
              { transform: "scale(.02,1.12)", zIndex: 61 },
              { transform: "scale(1.35)", offset: 0.5, zIndex: 61 },
              { transform: "scale(1.35)", offset: 0.7, zIndex: 61 },
              { transform: "none", zIndex: 61 },
            ],
            620,
            200,
          );
        });
      if (f.fx == "energy") {
        const p = this.pos["fm" + f.up],
          R = ph ? 150 : 360;
        slam = Math.max(slam, 520);
        const g = this.put(
            box(
              cx - R,
              cy - R,
              R * 2,
              R * 2,
              `z-index:56;pointer-events:none;opacity:0;border-radius:50%;background:radial-gradient(circle,#fff,${f.col}cc 24%,${f.col}66 46%,transparent 68%)`,
            ),
          ),
          x0 = p[0] + p[2] / 2 - cx,
          y0 = p[1] + p[3] / 2 - cy;
        this.go(
          g,
          [
            { opacity: 0, transform: `translate(${x0}px,${y0}px) scale(.05)` },
            { opacity: 0.95, transform: `translate(${x0 * 0.4}px,${y0 * 0.4}px) scale(.3)`, offset: 0.4 },
            { opacity: 0.9, transform: "scale(.9)", offset: 0.65 },
            { opacity: 0, transform: "scale(1.5)" },
          ],
          880,
          260,
          "linear",
          "none",
        );
      }
      // the landing: a ring, a jolt through the table, the word
      if (/grow|dense|shrink|phase/.test(f.fx)) {
        const heavy = /grow|dense/.test(f.fx),
          R = ph ? 90 : 210,
          by = B_ ? cy : hr[1] + hr[3] * (heavy ? 0.85 : 0.5);
        [0, 110, 220].slice(0, heavy ? 2 : 3).forEach((t, i) => {
          const g = this.put(
            box(
              cx - R,
              by - R * (heavy ? 0.45 : 1),
              R * 2,
              R * (heavy ? 0.9 : 2),
              `z-index:55;pointer-events:none;opacity:0;border-radius:50%;border:${ph ? 5 : 9}px solid ${heavy ? "#fff" : f.col}`,
            ),
          );
          this.go(
            g,
            heavy
              ? [
                  { opacity: 0.95, transform: "scale(.2)" },
                  { opacity: 0, transform: "scale(1.7)" },
                ]
              : [
                  { opacity: 0, transform: "scale(1.3)" },
                  { opacity: 0.9, transform: "scale(.7)", offset: 0.5 },
                  { opacity: 0, transform: "scale(.05)" },
                ],
            heavy ? 520 : 560,
            heavy ? slam + t : t,
            "cubic-bezier(.2,.6,.4,1)",
            "none",
          );
        });
        if (heavy)
          [...this.pg.querySelectorAll("[data-k]")].forEach((e) => {
            if (e == nw || /^(top|acts|end|fm\d|hbar)$/.test(e.dataset.k) || e.style.zIndex > 55) return;
            const x = e.offsetLeft + e.offsetWidth / 2,
              y = e.offsetTop + e.offsetHeight / 2,
              d = Math.hypot(x - cx, y - cy),
              b = e.style.transform && e.style.transform != "none" ? e.style.transform : "",
              up = Math.max(ph ? 3 : 5, (ph ? 11 : 20) - d / (ph ? 50 : 80));
            this.go(
              e,
              [
                { transform: b || "none" },
                { transform: `translateY(${-up}px) rotate(${x > cx ? 1.6 : -1.6}deg) ${b}`, offset: 0.35 },
                { transform: b || "none" },
              ],
              300,
              slam + d * (ph ? 0.35 : 0.22),
              "ease-out",
            );
          });
      }
      const small = k == "tiny",
        fs = ph ? (small ? 19 : 34) : small ? 34 : 78,
        ww = f.w.length * fs * 0.5 + fs * 1.3,
        wh = fs * 1.75,
        wx = B_
          ? Math.min(W - ww - 6, ph ? W * 0.5 - ww / 2 + 20 : hr[2] - ww * 0.25)
          : Math.max(6, Math.min(W - ww - 6, cx - ww / 2 + (ph ? ww * 0.3 : hr[2] * 0.55))),
        wy = B_ ? (ph ? hr[1] + hr[3] * 0.62 : 250) : hr[1] - wh * (ph ? 0.35 : 0.12);
      const wd = this.put(
        box(
          wx,
          wy,
          ww,
          wh,
          "z-index:66;pointer-events:none;opacity:0",
          box(0, 0, ww, wh, `${star(14, 50, 40)};background:${INK}`) +
            box(
              4,
              3,
              ww - 8,
              wh - 6,
              `${star(14, 50, 40)};background:${f.col};display:flex;align-items:center;justify-content:center;${B};font-size:${fs}px;line-height:1;color:#fff;text-shadow:0 ${ph ? 2 : 4}px 0 ${INK};white-space:nowrap`,
              f.w,
            ),
        ),
      );
      this.go(
        wd,
        [
          { opacity: 0, transform: `scale(${small ? 0.2 : 0.4}) rotate(-12deg)` },
          { opacity: 1, transform: "scale(1.12) rotate(-5deg)", offset: 0.16 },
          { opacity: 1, transform: "scale(1) rotate(-5deg)", offset: 0.26 },
          { opacity: 1, transform: "scale(1) rotate(-5deg)", offset: 0.82 },
          { opacity: 0, transform: "scale(1.12) rotate(-5deg)" },
        ],
        1050,
        slam,
        "linear",
        "none",
      );
      // the numbers that changed jump
      const ac = ph
        ? [...(this.q("end")?.children || [])].slice(0, 2)
        : [...(this.q("acts")?.querySelectorAll("button,div>div") || [])].filter(
            (e) => e.parentElement == this.q("acts"),
          );
      ac.forEach((e, i) =>
        this.go(
          e,
          [{ transform: "none" }, { transform: "scale(1.3)", offset: 0.4 }, { transform: "none" }],
          340,
          slam + 80 + i * 70,
        ),
      );
      this.after(() => {
        this.clear();
        this.draw();
        this.reply();
      });
      if (matchMedia("(prefers-reduced-motion: reduce)").matches) this.skip();
    }
    // what the new form does as it arrives
    reply() {
      const f = this.d.f[this.cur],
        s = this.s;
      if (!f.ask) return;
      if (f.ask == "heal") {
        if (s.v >= this.d.max) return;
        s.v++;
        this.draw();
        return this.pop(this.L == "A" ? f.c : "hbar", "+1", HEAL);
      }
      if (f.ask == "draw") {
        s.dk--;
        s.hand = [...s.hand, "01088"].slice(-7);
        this.draw();
        const i = s.hand.length - 1,
          e = this.q("h" + i),
          p = this.pos["h" + i],
          k = this.pos.pk;
        this.go(
          e,
          [
            { opacity: 0, transform: `translate(${k[0] - p[0]}px,${k[1] - p[1]}px) scale(.5)` },
            { opacity: 1, offset: 0.2 },
            { opacity: 1, transform: e.style.transform },
          ],
          480,
        );
        return this.after(() => {
          this.clear();
        });
      }
      const T_ =
        f.ask == "dmg"
          ? [
              ["01094", "Rhino"],
              ...(s.m[0] > 0 ? [["01101", "Hydra Mercenary"]] : []),
              ...(s.m[1] > 0 ? [["01102", "Sandman"]] : []),
            ]
          : [...(s.thr ? [["01097", "The Break-In!"]] : []), ...(s.side ? [["01107", "Breakin' & Takin'"]] : [])];
      if (!T_.length) return;
      this.ask = 1;
      this.draw({
        corner: 1,
        actsOff: 1,
        ...(this.ph ? {} : { flip: "" }),
        hs: Object.fromEntries(s.hand.map((c, i) => [i, { dim: 1 }])),
      });
      if (this.ph) {
        this.put(
          box(
            0,
            this.H - 74,
            this.W,
            74,
            `z-index:70;background:${AMB};color:${INK};box-shadow:0 -3px 0 ${INK};display:flex;align-items:center;gap:10px;padding:0 10px 0 14px`,
            `<div style="flex:1;min-width:0"><div style="${B};font-size:22px;line-height:1.05">${f.ab}</div><div style="font-size:12.5px;font-weight:600;line-height:1.25">${f.ask == "dmg" ? "Deal 1 damage to an enemy" : "Remove 1 threat from a scheme"}</div></div>${this.no("Skip")}`,
          ),
        );
      } else {
        this.panel(
          f.ab,
          this.no("Skip"),
          `<div style="font-size:15px;font-weight:600;line-height:1.35">${f.ask == "dmg" ? "Deal 1 damage to an enemy." : "Remove 1 threat from a scheme."} Pick a glowing card.</div>`,
          92,
        );
      }
      T_.forEach(([k, n]) => {
        const p = this.pos[k == "01094" && this.L == "B" ? "vbar" : k];
        this.put(
          box(
            p[0] - 3,
            p[1] - 3,
            p[2] + 6,
            p[3] + 6,
            `z-index:52;background:none;border:4px solid ${AMB};border-radius:${this.L == "B" && k == "01094" ? 0 : 9}px;cursor:pointer;box-shadow:0 0 14px ${AMB}`,
            "",
            "button",
            `type="button" data-v="t:${k}" aria-label="${n}"`,
          ),
        );
      });
    }
    hit(k) {
      const s = this.s,
        f = this.d.f[this.cur];
      this.ask = 0;
      let t = "-1";
      if (k == "01094") s.vil--;
      else if (k == "01101") s.m[0]--;
      else if (k == "01102") {
        if (s.tough) {
          s.tough = 0;
          t = "Tough off";
        } else s.m[1]--;
      } else if (k == "01097") s.thr--;
      else s.side--;
      this.clear();
      this.draw();
      this.pop(k == "01094" && this.L == "B" ? "vbar" : k, t, f.ask == "dmg" ? RED : "#2471b8");
    }
    pop(k, t, bg) {
      const p = this.pos[k],
        ph = this.ph,
        fs = t.length > 3 ? (ph ? 16 : 24) : ph ? 28 : 46,
        w = t.length > 3 ? fs * 6 : fs * 2.3,
        h = fs * 1.9;
      const e = this.put(
        box(
          Math.max(2, Math.min(this.W - w - 2, p[0] + p[2] / 2 - w / 2)),
          p[1] + p[3] * 0.4 - h / 2,
          w,
          h,
          `z-index:64;pointer-events:none;opacity:0;background:${bg};${star(12, 50, 40)};color:#fff;display:flex;align-items:center;justify-content:center;${B};font-size:${fs}px;white-space:nowrap`,
          t,
        ),
      );
      this.go(
        e,
        [
          { opacity: 0, transform: "scale(.4)" },
          { opacity: 1, transform: "scale(1.2)", offset: 0.18 },
          { opacity: 1, transform: "none", offset: 0.3 },
          { opacity: 1, transform: "none", offset: 0.8 },
          { opacity: 0, transform: "translateY(-14px)" },
        ],
        900,
        0,
        "linear",
        "none",
      );
      const q = this.q(k);
      if (q && bg == RED)
        this.go(
          q,
          [{ translate: "0" }, { translate: "-7px" }, { translate: "7px" }, { translate: "-4px" }, { translate: "0" }],
          260,
        );
      this.after(() => this.clear());
    }
  }

  // What the first drawings left out: notes on hand cards, extra decks, Deadpool's games, campaign cards, and the crowd around the table.
  Object.assign(N, {
    "16001a": "Groot",
    16007: "Fertile Ground",
    16008: "Entangling Vines",
    16009: "Lashing Vines",
    16010: "Vine Shield",
    16011: "Vine Spikes",
    16012: "Starhawk",
    16005: "Root Stomp",
    16100: "Barrel Roll",
    16070: "Collector",
    "16080a": "Collector",
    "16073b": "The Grand Collection",
    "16082b": "The Missing Milano",
    "16085a": "Library Labyrinth",
    16088: "Nebula",
    "16091b": "The Art of Evasion",
    16093: "Nebula's Ship",
    16094: "Cutthroat Ambition",
    16097: "Weapon Mastery",
    16099: "Lethal Intent",
    16142: "Milano",
    16163: "Heavy Cannon",
    16164: "Hyper Thrusters",
    16074: "Biogram Image",
    16075: "Monark Starstalker",
    21092: "Proxima Midnight",
    21095: "Corvus Glaive",
    "21098b": "Under Siege",
    "21099b": "The Armies of Thanos",
    21100: "Avengers Tower",
    21102: "Black Order Besieger",
    21103: "Proxima's Spear",
    21104: "Corvus's Glaive",
    27094: "Doctor Octopus",
    27095: "Electro",
    27096: "Hobgoblin",
    27097: "Kraven",
    27098: "Scorpion",
    27099: "Vulture",
    27100: "Sinister Synchronization",
    "27102a": "Light at the End",
    "09001a": "Doctor Strange",
    "09002": "Wong",
    "09009": "Cloak of Levitation",
    "09011": "The Eye of Agamotto",
    "09013": "Clea",
    "09032": "Crimson Bands",
    "09033": "Images of Ikonn",
    "09034": "Seven Rings",
    "09035": "Vapors of Valtorr",
    "09036": "Winds of Watoomb",
    36002: "Clear Skies",
    36003: "Hurricane",
    36004: "Thunderstorm",
    36005: "Blizzard",
    36006: "Storm's Crown",
    36008: "Ororo's Garden",
    59002: "Defeat the Hydra",
    59005: "Nemean Lion Skin",
    59008: "Amadeus Cho",
    59012: "Olympus",
    59013: "Gauntlets of Hercules",
    59014: "Golden Mace",
    60002: "Acute Tactility",
    60003: "Enhanced Olfaction",
    60004: "Heightened Hearing",
    60007: "Elektra",
    60013: "Foggy Nelson",
    63005: "Daredevil",
    63010: "Resurrection Altar",
    63012: "Elektra's Sai",
    63014: "Stealth Mastery",
    44002: "Cable",
    44009: "Armed to the Teeth",
    44010: "Deadpool's Katana",
    44056: "Rock, Paper, Scissors",
    44057: "Tic-Tac-Toe",
    44031: "Frenemies",
    21111: "Thanos",
    "21114b": "The Infinity Stones",
    21116: "Sanctuary",
    21117: "Thanos's Armor",
    21129: "Infinity Gauntlet",
    21130: "Mind Stone",
    21131: "Power Stone",
    21132: "Reality Stone",
    21133: "Soul Stone",
    21134: "Space Stone",
    21135: "Time Stone",
    32084: "Sentinel",
    "32087b": "Night of the Sentinels",
    32104: "Operation Zero Tolerance",
    32100: "Abduction Protocols",
    "32171b": "Metro P.D.",
    "32173b": "Rescue Captives",
    32089: "Rictor",
    "32088b": "Jubilee",
    32101: "Sentinel Mark II",
    32105: "Sentinel Mark V",
    32095: "Learning A.I.",
    "27182a": "Compact Darts",
    "27183a": "Impact-Dampening Suit",
    "27184a": "Laser Goggles",
    "27187a": "Shock Knuckles",
    "07001": "Breakout",
    "07002": "Wrecker",
    "07004": "Day of Reckoning",
    "07017": "Thunderball",
    "07019": "Thunderstruck",
    "07032": "Piledriver",
    "07034": "Pile It On!",
    "07046": "Bulldozer",
    "07048": "Clear the Road",
    "01129": "Radioactive Man",
    "01074": "Inspired",
    "01009": "Webbed Up",
  });
  [
    "16073b",
    "16082b",
    "16091b",
    "16099",
    "21098b",
    "21099b",
    "27100",
    "27102a",
    "21114b",
    "21116",
    "32087b",
    "32104",
    "32100",
    "07001",
    "07004",
    "07019",
    "07034",
    "07048",
  ].forEach((c) => {
    LAND.add(c);
    REG[c] = /16073b|16082b|16091b|21098b|21099b|21114b|32087b|07001|27100/.test(c)
      ? [0.5, 0.1, 1, 0.62]
      : [0, 0.12, 0.46, 0.9];
  });
  Object.assign(FOC, {
    "16001a": [0.6, 0.2],
    16012: [0.6, 0.2],
    16070: [0.62, 0.2],
    "16080a": [0.6, 0.25],
    "16073b": [0.75, 0.45],
    "16082b": [0.75, 0.4],
    "16091b": [0.75, 0.45],
    16088: [0.6, 0.25],
    16093: [0.5, 0.3],
    16094: [0.6, 0.12],
    16097: [0.6, 0.15],
    16099: [0.2, 0.4],
    16142: [0.5, 0.28],
    16163: [0.55, 0.22],
    16164: [0.55, 0.3],
    16074: [0.6, 0.2],
    16075: [0.5, 0.22],
    "16085a": [0.45, 0.3],
    27094: [0.32, 0.25],
    27095: [0.6, 0.27],
    27096: [0.4, 0.27],
    27097: [0.6, 0.25],
    27098: [0.62, 0.27],
    27099: [0.62, 0.27],
    "21098b": [0.8, 0.4],
    "21099b": [0.8, 0.45],
    27100: [0.8, 0.5],
    "27102a": [0.25, 0.5],
    21092: [0.53, 0.22],
    21095: [0.52, 0.27],
    21102: [0.55, 0.22],
    21103: [0.6, 0.2],
    21104: [0.62, 0.18],
    21100: [0.5, 0.3],
    "21114b": [0.8, 0.3],
    "32087b": [0.78, 0.4],
    "07001": [0.78, 0.5],
    32104: [0.24, 0.35],
    32100: [0.2, 0.5],
    21116: [0.25, 0.35],
    "07004": [0.18, 0.42],
    "07019": [0.2, 0.4],
    "07034": [0.2, 0.4],
    "07048": [0.2, 0.4],
    32084: [0.43, 0.17],
    21111: [0.6, 0.16],
    "07002": [0.55, 0.27],
    "07017": [0.55, 0.2],
    "07032": [0.55, 0.2],
    "07046": [0.55, 0.2],
    32101: [0.68, 0.17],
    32105: [0.55, 0.22],
    32089: [0.6, 0.17],
    "32088b": [0.5, 0.17],
    32095: [0.6, 0.08],
    44002: [0.6, 0.18],
    60007: [0.6, 0.18],
    63005: [0.55, 0.18],
    "09002": [0.6, 0.2],
    59008: [0.6, 0.18],
    "32171b": [0.45, 0.2],
    "32173b": [0.5, 0.22],
    "01129": [0.55, 0.18],
    "27183a": [0.5, 0.2],
    "27184a": [0.5, 0.25],
    "27187a": [0.55, 0.25],
    "27182a": [0.55, 0.3],
    21129: [0.62, 0.25],
  });
  Object.assign(FACE, {
    "h-groot": [0.52, 0.24, 794, 794],
    "v-nebula": [0.53, 0.12, 800, 902],
    "v-collector": [0.52, 0.2, 425, 1000],
    "v-escape": [0.38, 0.29, 500, 518],
    "v-proxima": [0.42, 0.23, 491, 400],
    "v-corvus": [0.41, 0.35, 492, 400],
    "v-ock": [0.14, 0.33, 490, 400],
    "v-electro": [0.5, 0.38, 490, 400],
    "v-hob": [0.24, 0.36, 490, 400],
    "v-kraven": [0.5, 0.25, 490, 400],
    "v-scorp": [0.55, 0.35, 490, 400],
    "v-vult": [0.52, 0.35, 490, 400],
    "h-strange": [0.49, 0.13, 485, 396],
    "h-deadpool": [0.63, 0.19, 466, 387],
    "h-elektrab": [0.43, 0.15, 483, 396],
    "h-storm": [0.6, 0.24, 474, 715],
    "h-hercules": [0.53, 0.14, 676, 596],
    "h-daredevil": [0.37, 0.26, 676, 476],
    "h-elektra": [0.57, 0.25, 588, 900],
    "v-thanos": [0.56, 0.27, 667, 1000],
    "v-wrecker": [0.45, 0.36, 490, 400],
    "v-thunder": [0.5, 0.3, 490, 400],
    "v-pile": [0.5, 0.3, 490, 400],
    "v-bull": [0.5, 0.3, 490, 400],
    "v-sentinel": [0.33, 0.15, 631, 960],
  });
  const st3 = (a, b, c) => [
      ["THW", a, T],
      ["ATK", b, A],
      ["DEF", c, D],
    ],
    hro = (c, nm, v, max, im, a, b, d, o = {}) => ({
      hero: { c, nm, v, max, im, crop: 1, st: st3(a, b, d), ...o },
      acts: [
        ["Thwart", a],
        ["Attack", b],
        ["Defend", d],
      ],
    });
  const RESW = { energy: ["Energy", "#c98a12"], mental: ["Mental", "#2f7fd6"], physical: ["Physical", "#c4302b"] };
  const SPID = () => ({ ...base(), phase: "Your turn" });
  const wide = () => ({
    ...base(),
    vc: "32084",
    vi: "v-sentinel",
    vm: "m-sentinel",
    ms: "32087b",
    vil: { v: 15, max: 18 },
    thr: { v: 3, max: 8 },
    sides: [
      { c: "32104", v: 3, held: [2, 4] },
      { c: "32100", v: 2 },
    ],
    envs: [{ c: "32173b", tag: "Campaign", tagbg: "#fff" }],
    atts: ["32095"],
    minions: [mi("32101", 3, 3, 2), mi("32105", 4, 4, 2)],
    allies: [al("32089", 1, 2, 1, 1), al("32088b", 2, 2, 1, 2)],
    perm: [{ c: "32171b" }],
    nohaz: 1,
    log: "Two allies are held",
  });
  const GT = {
    notes: {
      hero: {
        t: "Hero form",
        say: "Click a card with a note to see the whole reason.",
        st: (g) => ({ ...SPID(), hs: g.nh(["not an action", 0, 0, "not an action", "not an action"]) }),
        why: {
          0: ["Backflip", "Not an action. You can play it when an enemy attacks you."],
          3: ["Energy", "Not an action. Spend it to pay for another card."],
          4: ["Enhanced Spider-Sense", "Not an action. You can play it when a treachery is revealed."],
        },
      },
      ae: {
        t: "Alter-ego",
        say: "Click a card with a note to see the whole reason.",
        st: (g) => ({
          ...SPID(),
          hero: { c: "01001b", nm: "Peter Parker", v: 7, max: 10, im: "h-peter", st: [["REC", 3, "#8a6a1c"]] },
          acts: [["Recover", 3]],
          flip: "Flip to<br>Spider-Man",
          foot: [
            ["Recover", 3, "#8a6a1c"],
            ["Flip", "&#8635;", "#3a332b"],
          ],
          hs: g.nh(["wrong form", "wrong form", "wrong form", "not an action", "wrong form"]),
        }),
        why: {
          0: ["Backflip", "Wrong form. You need to be Spider-Man to play it."],
          1: ["Swinging Web Kick", "Wrong form. You need to be Spider-Man to play it."],
          2: ["For Justice!", "Wrong form. You need to be Spider-Man to play it."],
          3: ["Energy", "Not an action. Spend it to pay for another card."],
          4: ["Enhanced Spider-Sense", "Wrong form. You need to be Spider-Man to play it."],
        },
      },
      set: {
        t: "The switch",
        say: "Turn the notes off here. Cards you can't play stay darker.",
        st: (g) => ({ ...GT.notes.ae.st(g) }),
        over: (g) => g.setPanel(),
      },
    },
    decks: {
      elek: {
        t: "Elektra",
        say: "Change form: her top Ninja card goes into the encounter deck.",
        st: () => ({
          ...base(),
          mat: "m-elektra",
          hero: {
            c: "63001b",
            nm: "Elektra Natchios",
            v: 8,
            max: 9,
            im: "h-elektrab",
            crop: 1,
            st: [["REC", 3, "#8a6a1c"]],
          },
          acts: [["Recover", 3]],
          flip: "Change<br>form",
          foot: [
            ["Recover", 3, "#8a6a1c"],
            ["Form", "&#8635;", "#3a332b"],
          ],
          forms: [{ n: 6, t: "Ninja", back: "encounter" }],
          allies: [al("63005", 3, 3, 2, 2)],
          ups: [{ c: "63010" }, { c: "63012" }, { c: "63014" }],
          hand: ["63006", "63007", "63008", "63009", "01088"],
          log: "Change form to Elektra",
        }),
        form: (g) => g.ninja(),
      },
      dr: {
        t: (g) => (g.ph ? "Strange" : "Doctor Strange"),
        say: "Click the top Invocation card to cast it. The next one turns up.",
        st: () => ({
          ...base(),
          mat: "m-strange",
          ...hro("09001a", "Doctor Strange", 9, 10, "h-strange", 2, 1, 2),
          flip: "Flip to<br>Stephen",
          vil: { v: 14, max: 14 },
          thr: { v: 6, max: 7 },
          inv: ["09032", "09033", "09034", "09035", "09036"],
          used: 0,
          forms: [
            { n: 5, t: "Invocation", face: "09032" },
            { n: 0, t: "Used" },
          ],
          allies: [al("09002", 3, 3, 1, 1), al("09013", 2, 2, 1, 1)],
          ups: [{ c: "09009" }, { c: "09011" }, { c: "01091" }],
          hand: ["09003", "09004", "09005", "09006", "01088"],
          log: "Top Invocation: Crimson Bands",
        }),
        hot: { fm0: ["cast", "Cast the top Invocation card"] },
      },
      storm: {
        t: "Storm",
        say: "Click the Weather deck to change the weather.",
        st: () => ({
          ...base(),
          mat: "m-storm",
          ...hro("36001a", "Storm", 9, 10, "h-storm", 1, 2, 1),
          flip: "Flip to<br>Ororo",
          wx: "36004",
          forms: [
            { c: "36004", up: 1 },
            { n: 3, t: "Weather" },
          ],
          allies: [al("01084", 2, 3, 2, 1)],
          ups: [{ c: "36006" }, { c: "36008" }, { c: "01091" }],
          hand: ["36009", "36010", "36011", "01088", "01060"],
          log: "The weather is Thunderstorm",
        }),
        hot: { fm1: ["wx", "Change the weather"] },
      },
      herc: {
        t: "Hercules",
        say: "Beat the minion holding the Labor and a Gift arrives.",
        st: () => ({
          ...base(),
          mat: "m-hercules",
          ...hro("59001a", "Hercules", 12, 14, "h-hercules", 1, 3, 2),
          flip: "Flip to<br>Alter-ego",
          forms: [
            { n: 2, t: "Labor", back: "encounter" },
            { n: 3, t: "Gift" },
          ],
          minions: [mi("01129", 3, 13, 1, { att: "59002" })],
          allies: [al("59008", 2, 2, 1, 1)],
          ups: [{ c: "59012" }, { c: "59013" }, { c: "59014" }],
          hand: ["59009", "59010", "59011", "01088", "01060"],
          log: "Defeat the Hydra is on Radioactive Man",
        }),
        hot: { "01129": ["labor", "Attack Radioactive Man for 3"] },
      },
      dare: {
        t: "Daredevil",
        say: "Click the top Sense card, then the card it goes on.",
        st: () => ({
          ...base(),
          mat: "m-daredevil",
          ...hro("60001a", "Daredevil", 9, 10, "h-daredevil", 2, 2, 2),
          flip: "Flip to<br>Matt",
          sen: ["60002", "60003", "60004"],
          forms: [{ n: 5, t: "Sense", face: "60002" }],
          atts: ["01099"],
          allies: [al("60007", 3, 3, 1, 2)],
          ups: [{ c: "60013" }, { c: "01065" }, { c: "01091" }],
          hand: ["60008", "60009", "60010", "60011", "01088"],
          log: "Top Sense: Acute Tactility",
        }),
        hot: { fm0: ["sense", "Play the top Sense card"] },
      },
    },
    pool: {
      ttt: {
        t: "Tic-Tac-Toe",
        say: "Click Tic-Tac-Toe. The scene is the one in the game today.",
        st: () => g_pool({ hand: ["44003", "44010", "44006", "44005", "01088"] }),
        hot: { 44057: ["ttt", "Use Tic-Tac-Toe"] },
      },
      rps: {
        t: (g) => (g.ph ? "Rock, Paper" : "Rock, Paper, Scissors"),
        say: "Click Rock, Paper, Scissors, then a card in your hand.",
        st: () => g_pool({ hand: ["44010", "44003", "44006", "44005"] }),
        hot: { 44056: ["rps", "Use Rock, Paper, Scissors"] },
      },
    },
    extra: {
      up: {
        t: "Permanent",
        say: "Cards you keep all campaign have their own row beside your upgrades.",
        st: () => ({
          ...SPID(),
          perm: [{ c: "27182a" }, { c: "27183a" }, { c: "27184a" }, { c: "27187a" }],
          log: "Shock Knuckles: +1 damage",
        }),
        hot: { perm: ["fan", "See your 4 campaign cards"] },
      },
      jail: {
        t: "The prison",
        say: "Click an ally to see an enemy defeat them. Four captured allies lose the game.",
        st: wide,
        hot: { 32089: ["jail:32089", "Rictor is defeated"], "32088b": ["jail:32088b", "Jubilee is defeated"] },
      },
      gem: {
        t: "The Gauntlet",
        say: "Click the Infinity Gauntlet to see what happens after Thanos attacks.",
        st: () => ({
          ...base(),
          vc: "21111",
          vi: "v-thanos",
          vm: "m-thanos",
          ms: "21114b",
          vil: { v: 14, max: 16 },
          thr: { v: 3, max: 12 },
          atts: ["21117", "21129"],
          sides: [{ c: "21116", v: 4 }],
          stones: ["21131", "21130", "21135"],
          envs: [{ id: "sd", n: 6, t: "Stones", back: "encounter" }],
          nohaz: 1,
          minions: [mi("01101", 3, 3, 1)],
          log: "Thanos attacks you for 3",
        }),
        hot: { 21129: ["gem", "After Thanos attacks"] },
      },
      team: {
        t: "Team-up",
        say: "Play Cable: both are in play, so their team-up card can be used.",
        st: (g) =>
          g_pool({
            hand: ["44002", "44031", "44003", "44005", "01088"],
            allies: [],
            hs: {
              0: { ring: 1 },
              1: { dim: 1, note: "needs partner" },
              3: { dim: 1, note: "not an action" },
              4: { dim: 1, note: "not an action" },
            },
          }),
        hot: { h0: ["team", "Play Cable"] },
      },
    },
    galaxy: {
      neb: {
        t: (g) => (g.ph ? "Nebula's ship" : "Nebula's ship"),
        say: "Click the Milano to shoot the thrusters. Click it again for the next round.",
        st: () =>
          GMW({
            vc: "16088",
            vi: "v-nebula",
            vm: "m-nebula",
            ms: "16091b",
            vsch: 1,
            vatk: 2,
            vil: { v: 12, max: 14 },
            thr: { v: 2, max: 6 },
            atts: ["16094", "16097"],
            sides: [{ c: "16099", v: 3 }],
            envs: [{ c: "16093", tag: "3 evasion", tagbg: AMB }],
            ev: 3,
            perm: [{ c: "16142", tag: "Your ship", tagbg: "#fff" }, { c: "16163" }, { c: "16164" }],
            log: "3 evasion counters on Nebula's Ship",
          }),
        hot: {
          16142: ["milano", "Exhaust the Milano: shoot the thrusters"],
          perm: ["dock", "See the Milano and its upgrades"],
        },
      },
      coll: {
        t: "The Collection",
        say: "Click Starhawk to see him taken. Click the Collection to see what is in it and take one back.",
        st: () =>
          GMW({
            vc: "16070",
            vi: "v-collector",
            vm: "m-collector",
            ms: "16073b",
            vsch: 2,
            vatk: 1,
            vil: { v: 10, max: 13 },
            thr: { v: 5, max: 10 },
            atts: ["16074"],
            sides: [],
            took: ["16008", "16100", "16005"],
            envs: [{ id: "coll", face: "16005", n: "3 of 5", t: "Collection" }],
            minions: [mi("16075", 7, 7, 2)],
            log: "3 of 5 cards in the Collection",
          }),
        hot: { coll: ["coll", "Open the Collection"], 16012: ["lose", "Starhawk is defeated"] },
      },
      esc: {
        t: (g) => (g.ph ? "Escape" : "Museum escape"),
        say: "Here you win by emptying the main scheme. Click the location to use it.",
        st: () =>
          GMW({
            vc: "16080a",
            vi: "v-escape",
            vm: "m-collector",
            ms: "16082b",
            vsch: 2,
            vatk: 2,
            vil: { v: 6, max: 8 },
            thr: { v: 7, max: 11 },
            atts: [],
            sides: [],
            envs: [{ c: "16085a", tag: "Location", tagbg: "#fff" }],
            minions: [mi("16075", 5, 7, 2)],
            dl: 0,
            log: "Library Labyrinth: once a round",
          }),
        hot: { "16085a": ["maze", "This way? Remove 5 threat"] },
        over: (g) => g.s.dl && g.dealt(g.s.dl),
      },
    },
    foes: {
      crew: {
        t: (g) => (g.ph ? "Wreckers" : "Wrecking Crew"),
        say: "The active villain is large. The others keep their health and side scheme in view.",
        st: () => ({
          ...base(),
          vc: "07002",
          vi: "v-wrecker",
          vm: "m-wrecker",
          ms: "07001",
          vsch: 2,
          vatk: 2,
          vil: { v: 11, max: 14 },
          thr: { v: 2, max: 6 },
          sides: [
            { c: "07004", v: 8 },
            { c: "07019", v: 5 },
            { c: "07034", v: 3 },
            { c: "07048", v: 4 },
          ],
          vils: [
            { c: "07017", v: 12, max: 13 },
            { c: "07032", v: 7, max: 11 },
            { c: "07046", v: 10, max: 12 },
          ],
          atts: [],
          nohaz: 1,
          minions: [mi("01101", 3, 3, 1, { tag: "Guard", tagbg: "#fff" })],
          note: "+1 threat each round",
          log: "Wrecker is active: most threat",
        }),
        hot: {
          "07017": ["vil:07017", "Thunderball becomes active"],
          "07032": ["vil:07032", "Piledriver becomes active"],
          "07046": ["vil:07046", "Bulldozer becomes active"],
        },
      },
      six: {
        t: "Sinister Six",
        say: "All six at once. The number is the order they act in. Click one to make it active.",
        st: () => ({
          ...base(),
          vc: "27094",
          vi: "v-ock",
          vm: "m-six",
          ms: "27100",
          vsch: 2,
          vatk: 2,
          vil: { v: 6, max: 8, ord: 1 },
          thr: { v: 5, max: 8 },
          sides: [{ c: "27102a", v: 14 }],
          vils: [
            ["27095", 8, 8],
            ["27096", 5, 9],
            ["27097", 9, 9],
            ["27098", 10, 10],
            ["27099", 3, 7],
          ].map(([c, v, max], i) => ({ c, v, max, ord: i + 2 })),
          atts: [],
          nohaz: 1,
          minions: [mi("01101", 3, 3, 1, { tag: "Guard", tagbg: "#fff" })],
          note: "You win by escaping",
          log: "Doctor Octopus is active",
        }),
        hot: Object.fromEntries(
          ["27095", "27096", "27097", "27098", "27099"].map((c) => [c, ["vil:" + c, N[c] + " becomes active"]]),
        ),
      },
      tower: {
        t: (g) => (g.ph ? "The tower" : "Tower Defense"),
        say: "Proxima Midnight and Corvus Glaive share the villain's place. Both schemes and the tower stay in view.",
        st: () => ({
          ...base(),
          vc: "21092",
          vi: "v-proxima",
          vm: "m-tower",
          ms: "21098b",
          vsch: 1,
          vatk: 2,
          vil: { v: 6, max: 9 },
          thr: { v: 2, max: 6 },
          sides: [{ c: "21099b", v: 3, max: 6 }],
          vils: [{ c: "21095", v: 8, max: 8, att: "21104" }],
          atts: ["21103"],
          envs: [{ c: "21100", v: 4, max: 9, col: RED, label: "damage" }],
          nohaz: 1,
          minions: [mi("21102", 3, 3, 2)],
          log: "Proxima Midnight is active",
        }),
        hot: {},
      },
      two: {
        t: "Two left",
        say: "As villains fall, the rest get their room back.",
        st: () => ({
          ...GT.foes.six.st(),
          vc: "27096",
          vi: "v-hob",
          vsch: 2,
          vatk: 1,
          vil: { v: 5, max: 9, ord: 3 },
          vils: [{ c: "27098", v: 7, max: 10, ord: 5 }],
          log: "Hobgoblin is active",
        }),
        hot: { 27098: ["vil:27098", "Scorpion becomes active"] },
      },
    },
    more: {
      team: {
        t: (g) => (g.ph ? "Team" : "Teammates"),
        say: "Everyone's health and minions stay in view. Click a teammate to look at their mat.",
        st: () => ({ ...SPID(), mates: MATES, rolled: 1, log: "Iron Man played Pepper Potts" }),
        over: (g) => g.mates(),
      },
      att: {
        t: "Attached",
        say: "Attached cards show their title. Cards dealt to you say why they came.",
        st: () => ({
          ...SPID(),
          allies: [al("01002", 2, 2, 1, 1), al("01059", 3, 4, 2, 3, { att: "01074" })],
          minions: [mi("01101", 3, 3, 1, { tag: "Guard", tagbg: "#fff" }), mi("01102", 4, 4, 3, { att: "01009" })],
          log: "Sandman is Webbed Up",
        }),
        hot: {},
        over: (g) => g.dealt(),
      },
      big: {
        t: "Large cards",
        say: "With large cards, rows scroll. The edge says how many more there are.",
        st: () => ({
          ...crowd(),
          big: 1,
          allies: [al("01002", 2, 2, 1, 1), al("01059", 2, 3, 2, 2), al("01058", 3, 3, 2, 2, { exh: 1 })],
          minions: base().minions,
          sides: base().sides,
          atts: base().atts,
        }),
        over: (g) => g.sortBtn(),
      },
      last: {
        t: (g) => (g.ph ? "Last phase" : "Last villain phase"),
        say: "Open the last villain phase again at any time.",
        st: () => ({ ...SPID(), log: "Rhino attacked you for 2" }),
        over: (g) => g.handle(),
      },
    },
  };
  const g_pool = (o) => ({
    ...base(),
    mat: "m-deadpool",
    ...hro("44001a", "Deadpool", 6, 9, "h-deadpool", 2, 2, 1),
    flip: "Flip to<br>Wade",
    allies: [al("44002", 2, 3, 1, 2)],
    ups: [{ c: "44057" }, { c: "44056" }, { c: "44009" }, { c: "44010" }],
    cells: [1, 1, 0, 0, 0, 0, 0, 0, 0],
    log: "Tic-Tac-Toe has 2 damage on it",
    ...o,
  });
  const MATES = [
    { nm: "Captain Marvel", c: "01010a", im: "h-marvel", v: 9, max: 12, mn: 1, say: "Ready", mat: "m-marvel" },
    { nm: "She-Hulk", c: "01019a", im: "h-shehulk", v: 11, max: 15, mn: 0, say: "Choosing", mat: "m-shehulk" },
    { nm: "Iron Man", c: "01029a", im: "h-ironman", v: 4, max: 9, mn: 2, say: "Ready", mat: "m-ironman" },
  ];
  const VST = {
    "07002": [2, 2],
    "07017": [3, 1],
    "07032": [2, 2],
    "07046": [1, 3],
    27094: [2, 2],
    27095: [2, 1],
    27096: [2, 1],
    27097: [1, 2],
    27098: [0, 3],
    27099: [1, 2],
    21092: [1, 2],
    21095: [2, 1],
  };
  const GMW = (o) => ({
    ...base(),
    mat: "m-groot",
    ...hro("16001a", "Groot", 8, 10, "h-groot", 1, 2, 3, { tag: "6 growth", tagbg: "#b7e07a" }),
    flip: "Flip to<br>alter-ego",
    allies: [al("16012", 3, 3, 1, 2)],
    ups: [{ c: "16007" }, { c: "16009" }, { c: "16010" }, { c: "16011" }],
    hand: ["16002", "16003", "16004", "16006", "01088"],
    minions: [mi("01101", 3, 3, 1, { tag: "Guard", tagbg: "#fff" })],
    nohaz: 1,
    ...o,
  });
  class GX extends FM {
    constructor(el, L, ph, W, H, kind) {
      GX.k = kind;
      super(el, L, ph, W, H);
    }
    nh(a) {
      const on = this.on;
      return Object.fromEntries(a.map((n, i) => [i, n ? { dim: 1, note: on ? n : 0 } : {}]));
    }
    hero(h) {
      this.kind = this.kind || GX.k;
      this.on = this.on ?? 1;
      const G_ = GT[this.kind];
      h = G_[h] ? h : Object.keys(G_)[0];
      this.done = null;
      this.clear();
      this.h = h;
      this.cur = h;
      this.d = G_[h];
      this.ask = 0;
      this.s = this.d.st(this);
      const ph = this.ph,
        n = Object.keys(G_).length;
      this.bar.innerHTML =
        (ph ? "" : `<span style="font-size:15px;font-weight:700;margin-right:auto;min-width:0">${this.d.say}</span>`) +
        Object.entries(G_)
          .map(
            ([k, x]) =>
              `<button type="button" data-v="way:${k}" aria-pressed="${k == h}" style="height:46px;padding:0 ${ph ? 2 : 16}px;${ph ? "flex:1 1 auto;min-width:0;" : "flex:none;"}border:2px solid ${INK};background:${k == h ? INK : "#fff"};color:${k == h ? "#fff" : INK};${P};font-weight:800;font-size:${ph ? (n > 4 ? 11.5 : n > 3 ? 12 : 13.5) : 14}px;cursor:pointer;white-space:nowrap">${typeof x.t == "function" ? x.t(this) : x.t}</button>`,
          )
          .join("");
      this.draw();
    }
    draw(o) {
      const s = { ...this.s, ...o },
        d = F[this.L][this.ph ? "p" : "w"](s, this.W, this.H);
      this.pos = d.pos;
      this.pg.innerHTML = d.bg + d.cards + d.top;
      this.warn(s);
      if (s.pair) this.badge();
      if (this.d.form)
        [...this.pg.querySelectorAll("button")].forEach((b) => {
          if (/^(Change\s*form|.*Form)$/.test(b.textContent.trim())) {
            b.dataset.v = "form";
            b.style.pointerEvents = "auto";
            b.style.cursor = "pointer";
            b.style.outline = `3px solid ${AMB}`;
            b.style.outlineOffset = "2px";
          }
        });
      if (this.ask || (o && o.quiet)) return;
      if (this.kind == "foes")
        (this.s.vils || []).forEach((v) => this.hot(v.c, "vil:" + v.c, N[v.c] + " becomes active"));
      else if (this.d.hot) Object.entries(this.d.hot).forEach(([k, [v, l]]) => this.hot(k, v, l));
      if (this.d.why && this.on)
        Object.keys(this.d.why).forEach((i) => {
          const p = this.pos["h" + i];
          if (p)
            this.put(
              box(
                p[0],
                p[1],
                p[2] * 0.72,
                Math.min(p[3], this.H - p[1] - (this.ph ? 58 : 0)),
                "z-index:45;background:none;border:0;padding:0;cursor:pointer",
                "",
                "button",
                `type="button" data-v="why:${i}" aria-label="Why can't I play ${this.d.why[i][0]}?"`,
              ),
            );
        });
      if (this.d.over) this.d.over(this);
    }
    hot(k, v, l) {
      let p = this.pos[k];
      if (!p || (!this.q(k) && k[0] != "v")) return;
      if (this.L == "A" && !this.ph && (this.s.atts || []).includes(k)) p = [p[0], p[1], 43, p[3]];
      this.put(
        box(
          p[0] - 3,
          p[1] - 3,
          p[2] + 6,
          p[3] + (p[3] > 150 && k[0] != "h" ? 14 : 6),
          `z-index:52;background:none;border:4px solid ${AMB};border-radius:9px;cursor:pointer;box-shadow:0 0 14px ${AMB};padding:0;${k[0] == "h" && +k[1] >= 0 ? `transform:rotate(${(+k[1] - (this.s.hand.length - 1) / 2) * (this.ph ? 2.5 : 3)}deg);` : ""}`,
          "",
          "button",
          `type="button" data-v="${v}" aria-label="${l}"`,
        ),
      );
    }
    // ---- marks that sit in the top bar, at no cost to the table
    warn(s) {
      (s.marks || []).forEach(([k, t, bg = AMB, fg = INK]) => {
        const p = this.pos[k];
        if ((k == "vil" && this.L == "A") || (k == "perm" && !this.ph)) return;
        if (p)
          this.put(
            box(
              p[0] + (k == "vil" ? (this.ph ? p[2] - 88 : p[2] - 122) : this.ph ? 3 : 8),
              p[1] +
                (k == "vil"
                  ? this.ph
                    ? 4
                    : p[3] - 96
                  : k == "perm"
                    ? this.L == "A"
                      ? 3
                      : 15
                    : this.ph
                      ? p[3] < 60
                        ? -8
                        : 3
                      : this.L == "A" && p[3] > 100
                        ? 34
                        : 6),
              0,
              0,
              "z-index:24;pointer-events:none",
              `<span style="display:inline-block;white-space:nowrap;background:${bg};color:${fg};border:2px solid ${INK};border-radius:5px;padding:${this.ph ? "0 4px" : "1px 8px"};font-weight:800;font-size:${this.ph ? 10.5 : 13}px;line-height:1.5;box-shadow:0 2px 6px #000a">${t}</span>`,
            ),
          );
      });
      if (!s.warn) return;
      const { W, ph } = this;
      this.put(
        ph
          ? box(
              72,
              7,
              W - 72 - 94,
              27,
              `z-index:40;background:${RED};color:#fff;border:2px solid #fff;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:11.5px;white-space:nowrap;border-radius:6px`,
              s.warn[1],
            )
          : box(
              W / 2 - 230,
              8,
              460,
              32,
              `z-index:40;background:${RED};color:#fff;border:2px solid #fff;border-radius:16px;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:14px`,
              s.warn[0],
            ),
      );
    }
    pairPos() {
      const { W, ph } = this;
      return ph ? [W - 94 - 58, 6, 54, 28] : [W / 2 + 242, 7, 150, 34];
    }
    badge() {
      const p = this.pairPos(),
        f = (im, x, sz, z = 1) =>
          box(x, 2, sz, sz, `border-radius:50%;overflow:hidden;background:${INK};box-shadow:0 0 0 2px ${AMB}`, im);
      const s = p[3] - 4;
      this.put(
        box(
          ...p,
          `z-index:41;background:${INK};border-radius:${p[3] / 2}px;box-shadow:0 0 0 2px ${AMB};color:#fff`,
          f(faceImg("h-deadpool", s, s, 0.5, 0.5, 1.5), 3, s) +
            f(art("44002", 0, 0, s, s), s + 1, s) +
            (this.ph ? "" : txt(s * 2 + 10, 0, p[2] - s * 2 - 14, p[3], "font-weight:800;font-size:13.5px", "Team-up")),
          "div",
          'data-k="pair" aria-label="Team-up: Cable and Deadpool"',
        ),
      );
    }
    // ---- moving things
    big(land) {
      const { ph, sm } = this;
      const h = land ? (ph ? 150 : 240) : ph ? (sm ? 230 : 300) : 360;
      return land ? [h / 0.699, h] : [h * 0.697, h];
    }
    fly(c, a, b, { back, endBack, hold = 1, t = 0, all } = {}) {
      const { W, H } = this,
        land = c && LAND.has(c),
        [w, h] = this.big(land),
        x = (W - w) / 2,
        y = (H - h) * (this.ph ? 0.42 : 0.4);
      const tf = (p) =>
        `translate(${r(p[0] + p[2] / 2 - x - w / 2)}px,${r(p[1] + p[3] / 2 - y - h / 2)}px) scale(${r(Math.max(0.08, Math.min(p[2] / w, p[3] / h)) * 100) / 100})`;
      const im = (n) =>
        `<img src="${U(n)}" alt="" style="position:absolute;inset:0;width:100%;height:100%;border-radius:${this.ph ? 9 : 14}px;box-shadow:0 0 0 3px ${INK},0 18px 44px #000c">`;
      const e = this.put(
        box(
          x,
          y,
          w,
          h,
          "z-index:75;pointer-events:none;opacity:0",
          box(0, 0, w, h, "", (c ? im(c) : "") + (back ? im("back-" + back) : "")),
        ),
      );
      const d = hold ? 1500 : 720,
        i = e.firstElementChild,
        bk = back && i.lastElementChild,
        f1 = 0.12,
        f2 = 0.3;
      this.go(
        e,
        hold
          ? [
              { opacity: 1, transform: tf(a), easing: "cubic-bezier(.2,.8,.3,1)" },
              { opacity: 1, transform: "none", offset: 0.3 },
              { opacity: 1, transform: "none", offset: 0.74, easing: "cubic-bezier(.6,0,.8,.4)" },
              { opacity: 1, transform: tf(b) },
            ]
          : [
              { opacity: 1, transform: tf(a) },
              { opacity: 1, transform: tf(b) },
            ],
        d,
        t,
        hold ? "linear" : "cubic-bezier(.4,0,.3,1)",
        "none",
      );
      if (bk && !all && c) {
        if (endBack) {
          this.go(
            i,
            [
              { transform: "none" },
              { transform: "none", offset: 0.74 },
              { transform: "scaleX(.03)", offset: 0.82 },
              { transform: "none", offset: 0.9 },
              { transform: "none" },
            ],
            d,
            t,
            "linear",
            "none",
          );
          this.go(
            bk,
            [{ opacity: 0 }, { opacity: 0, offset: 0.82 }, { opacity: 1, offset: 0.8201 }, { opacity: 1 }],
            d,
            t,
            "linear",
            "both",
          );
        } else {
          this.go(
            i,
            [
              { transform: "none" },
              { transform: "none", offset: f1 },
              { transform: "scaleX(.03)", offset: (f1 + f2) / 2 },
              { transform: "none", offset: f2 },
              { transform: "none" },
            ],
            d,
            t,
            "linear",
            "none",
          );
          this.go(
            bk,
            [{ opacity: 1 }, { opacity: 1, offset: 0.21 }, { opacity: 0, offset: 0.2101 }, { opacity: 0 }],
            d,
            t,
            "linear",
            "both",
          );
        }
      }
      return t + d;
    }
    hide(k, ms) {
      const e = this.q(k);
      if (e) this.go(e, [{ opacity: 0 }, { opacity: 0 }], ms, 0, "linear", "none");
    }
    land(k, t) {
      const e = this.q(k);
      if (e) this.go(e, [{ scale: 1 }, { scale: 1.12, offset: 0.3 }, { scale: 1 }], 300, t, "ease-out", "none");
    }
    word(t, col, p, delay = 0, k = 1) {
      const { W, ph } = this,
        fs = (ph ? 30 : 62) * k,
        w = t.length * fs * 0.5 + fs * 1.4,
        h = fs * 1.75,
        x = Math.max(6, Math.min(W - w - 6, p[0] + p[2] / 2 - w / 2)),
        y = Math.max(44, p[1] + p[3] / 2 - h / 2);
      const e = this.put(
        box(
          x,
          y,
          w,
          h,
          "z-index:78;pointer-events:none;opacity:0",
          box(0, 0, w, h, `${star(14, 50, 40)};background:${INK}`) +
            box(
              4,
              3,
              w - 8,
              h - 6,
              `${star(14, 50, 40)};background:${col};display:flex;align-items:center;justify-content:center;${B};font-size:${r(fs)}px;line-height:1;color:#fff;text-shadow:0 ${ph ? 2 : 4}px 0 ${INK};white-space:nowrap`,
              t,
            ),
        ),
      );
      this.go(
        e,
        [
          { opacity: 0, transform: "scale(.4) rotate(-10deg)" },
          { opacity: 1, transform: "scale(1.12) rotate(-4deg)", offset: 0.16 },
          { opacity: 1, transform: "rotate(-4deg)", offset: 0.26 },
          { opacity: 1, transform: "rotate(-4deg)", offset: 0.82 },
          { opacity: 0, transform: "scale(1.1) rotate(-4deg)" },
        ],
        1000,
        delay,
        "linear",
        "none",
      );
    }
    end(f) {
      this.after(() => {
        this.clear();
        f && f();
        this.draw();
      });
      if (matchMedia("(prefers-reduced-motion: reduce)").matches) this.skip();
    }
    padAct(a) {
      if (a == "form" && this.d.form && !this.ask) {
        this.act("form");
        return 1;
      }
      if (a == "back" && this.pg.querySelector('[data-v="no"]')) {
        this.act("no");
        return 1;
      }
      return 0;
    }
    padDirect(S) {
      return this.ask ? S.filter((x) => /^v:(at|wx|c|f|w):/.test(x.k)) : [];
    }
    // the bottom strip on phones, the corner on desktop: where every other prompt goes
    tell(t, sub, right = this.no("Close"), h = 98) {
      return this.put(
        this.ph
          ? box(
              0,
              this.H - 78,
              this.W,
              78,
              `z-index:80;background:${AMB};color:${INK};box-shadow:0 -3px 0 ${INK};display:flex;align-items:center;gap:10px;padding:0 10px 0 14px`,
              `<div style="flex:1;min-width:0"><div style="${B};font-size:21px;line-height:1.05">${t}</div><div style="font-size:12.5px;font-weight:600;line-height:1.25">${sub}</div></div>${right}`,
            )
          : box(
              this.L == "A" ? this.W - 24 - 430 : this.W / 2 + 330,
              this.H - h - 6,
              this.L == "A" ? 430 : 370,
              h,
              `z-index:80;background:${AMB};color:${INK};border:3px solid ${INK};box-shadow:0 10px 26px #000a;padding:9px 14px;display:flex;gap:12px;align-items:center`,
              `<div style="flex:1;min-width:0"><div style="${B};font-size:24px;line-height:1.05">${t}</div><div style="font-size:14px;font-weight:600;line-height:1.3;margin-top:3px">${sub}</div></div>${right}`,
            ),
      );
    }
    // cards fanned out of a stack
    fan(t, sub, cs, extra = "", v) {
      const { W, H, ph } = this;
      this.ask = 1;
      const h = ph ? (this.sm ? 300 : 350) : 370;
      const cw = ph ? (this.sm ? 138 : 160) : 190;
      this.put(
        box(
          0,
          0,
          W,
          H,
          "z-index:76;background:#0c0908b0;border:0",
          "",
          "button",
          'type="button" data-v="no" tabindex="-1" aria-label="Close"',
        ),
      );
      this.put(
        box(
          0,
          H - h,
          W,
          h,
          `z-index:80;background:${PAPER};color:${INK};box-shadow:0 -4px 0 ${INK}`,
          `<div style="display:flex;align-items:center;gap:8px;padding:10px 12px 8px"><div style="flex:1;min-width:0"><div style="${B};font-size:23px;line-height:1.05">${t}</div><div style="font-size:12.5px;font-weight:600;line-height:1.25">${sub}</div></div>${extra}${this.no("Close")}</div><div data-lane="1" style="display:flex;gap:10px;overflow-x:auto;padding:4px 12px 12px;scrollbar-width:none">${cs
            .map((c, i) => {
              const im = `<img src="${U(c)}" alt="${N[c] || "Card"}" style="display:block;width:${cw}px;border-radius:8px;box-shadow:0 0 0 2px ${INK},0 6px 14px #0007">`,
                a = v && v(c, i);
              return a
                ? `<button type="button" data-fan="${i}" data-v="${a[0]}" aria-label="${N[c]}. ${a[1]}" style="flex:none;padding:0;border:0;background:none;cursor:pointer;position:relative;border-radius:8px;outline:4px solid ${AMB}">${im}<span style="position:absolute;left:6px;right:6px;bottom:8px;background:${INK};color:#fff;${P};font-weight:800;font-size:12.5px;padding:7px 4px;border-radius:6px">${a[1]}</span></button>`
                : `<span data-card="t" data-fan="${i}" style="flex:none">${im}</span>`;
            })
            .join("")}</div>`,
        ),
      );
      [...this.pg.querySelectorAll("[data-fan]")].forEach((e, i) =>
        this.go(
          e,
          [
            { transform: `translateX(${-i * (cw + 10)}px) rotate(${-4 + i * 2}deg)`, opacity: 0.4 },
            { transform: "none", opacity: 1 },
          ],
          320,
          i * 40,
        ),
      );
      if (cs.length) this.after(() => this.clear());
    }
    act(a) {
      if (this.done) this.skip();
      const [k, v] = a.split(":"),
        s = this.s,
        p = this.pos;
      if (k == "way") return this.hero(v);
      if (k == "no") {
        this.ask = 0;
        this.clear();
        if (this.look) {
          this.look = 0;
          this.s = this.d.st(this);
        }
        return this.draw();
      }
      if (k == "form") return this.d.form && this.d.form(this);
      const f = this["a_" + k];
      if (f) {
        f.call(this, v);
      }
    }
    // ---- notes on hand cards
    a_why(i) {
      this.ask = 1;
      this.clear();
      this.draw(this.ph ? {} : { corner: 1 });
      const w = this.d.why[i];
      this.tell(w[0], w[1]);
      const e = this.q("h" + i);
      if (e) {
        this.go(
          e,
          [{ translate: "0" }, { translate: `0 ${this.ph ? -10 : -18}px`, offset: 0.4 }, { translate: "0" }],
          320,
          0,
          "ease-out",
        );
        this.after(() => this.clear());
      }
    }
    setPanel() {
      const { W, H, ph } = this,
        w = ph ? W - 20 : 520,
        x = ph ? 10 : W - w - 40,
        y = ph ? 52 : 70;
      const row = (t, sub, c) =>
        `<div style="display:flex;align-items:center;gap:12px;padding:${ph ? 11 : 14}px 0;border-top:2px solid #14110e22"><div style="flex:1;min-width:0"><div style="font-weight:800;font-size:${ph ? 15 : 16.5}px">${t}</div><div style="font-size:${ph ? 12.5 : 13.5}px;font-weight:500;line-height:1.3;color:#4a4238">${sub}</div></div>${c}</div>`;
      const on = this.on;
      this.put(
        box(
          x,
          y,
          w,
          "",
          `height:auto;z-index:70;background:${PAPER};color:${INK};border:3px solid ${INK};box-shadow:0 18px 44px #000b;padding:${ph ? 12 : 18}px ${ph ? 14 : 20}px ${ph ? 6 : 10}px;box-sizing:border-box`,
          `<div style="display:flex;align-items:baseline;gap:12px;margin-bottom:${ph ? 8 : 12}px"><span style="${B};font-size:${ph ? 26 : 32}px;line-height:1">Settings</span><span style="font-weight:800;font-size:14px;color:${RED}">Table</span></div>` +
            row(
              "Notes on hand cards",
              "Say on the card why you can't play it now",
              `<button type="button" role="switch" aria-checked="${!!on}" aria-label="Notes on hand cards" data-v="sw" style="flex:none;width:92px;height:46px;border:2px solid ${INK};background:${on ? INK : "#fff"};color:${on ? "#fff" : INK};${B};font-size:21px;cursor:pointer;display:flex;align-items:center;justify-content:${on ? "flex-end" : "flex-start"};gap:8px;padding:0 9px;flex-direction:${on ? "row" : "row-reverse"}"><span>${on ? "On" : "Off"}</span><span style="width:26px;height:26px;background:${on ? AMB : INK}"></span></button>`,
            ) +
            row(
              "Darken cards I can't play",
              "Always on, so you can still tell at a glance",
              `<span style="font-weight:800;font-size:14px">Always</span>`,
            ) +
            row(
              "Card size",
              "Rows scroll when the cards get large",
              `<span style="flex:none;display:flex">${["S", "M", "L", "XL"].map((t) => `<span style="width:${ph ? 32 : 40}px;height:40px;display:flex;align-items:center;justify-content:center;border:2px solid ${INK};margin-left:-2px;font-weight:800;font-size:14px;background:${t == "M" ? INK : "#fff"};color:${t == "M" ? "#fff" : INK}">${t}</span>`).join("")}</span>`,
            ),
        ).replace(/height:px;/, ""),
      );
    }
    a_sw() {
      this.on = this.on ? 0 : 1;
      this.s = this.d.st(this);
      this.clear();
      this.draw();
      [...this.pg.querySelectorAll("[data-note]")].forEach((e, i) =>
        this.go(
          e,
          [{ transform: "scale(0)" }, { transform: "scale(1.2)", offset: 0.6 }, { transform: "none" }],
          260,
          i * 50,
        ),
      );
      if (this.an.length) this.after(() => this.clear());
    }
    // ---- extra decks
    ninja() {
      const s = this.s,
        to = s.hero.c == "63001b",
        p = this.pos;
      if (to && s.forms[0].n) {
        const a = p.fm0,
          b = p.ek || p.ed;
        s.forms = [{ ...s.forms[0], n: s.forms[0].n - 1 }];
        this.draw({ quiet: 1 });
        const t = this.fly(null, a, b, { back: "encounter", hold: 0, all: 1 });
        this.word("Ninja!", "#7a1f8a", b, t - 60, 0.8);
        this.land("ek", t);
        s.ek = [s.ek[0] + 1, s.ek[1], s.ek[2]];
      } else {
        this.draw({ quiet: 1 });
        this.go(this.pg, [{ opacity: 0.7 }, { opacity: 1 }], 220);
      }
      this.end(() => {
        Object.assign(
          s,
          to
            ? {
                ...hro("63001a", "Elektra", 8, 9, "h-elektra", 0, 1, 1),
                foot: [
                  ["Thwart", 0, T],
                  ["Attack", 1, A],
                  ["Form", "&#8635;", "#3a332b"],
                ],
                log: "A Ninja card joined the encounter deck",
              }
            : {
                hero: {
                  c: "63001b",
                  nm: "Elektra Natchios",
                  v: 8,
                  max: 9,
                  im: "h-elektrab",
                  crop: 1,
                  st: [["REC", 3, "#8a6a1c"]],
                },
                acts: [["Recover", 3]],
                foot: [
                  ["Recover", 3, "#8a6a1c"],
                  ["Form", "&#8635;", "#3a332b"],
                ],
                log: "Back to Elektra Natchios",
              },
        );
      });
    }
    vk() {
      return this.L == "B" ? "vbar" : VC(this.s);
    }
    a_cast() {
      const s = this.s,
        c = s.inv[0],
        p = this.pos,
        V = this.vk();
      const fx = {
        "09032": [
          "-7",
          RED,
          V,
          () => {
            s.vil = { ...s.vil, v: Math.max(1, s.vil.v - 7), tag: "Stunned", tagbg: "#7ed957" };
          },
        ],
        "09033": [
          "-4",
          "#2471b8",
          "01097",
          () => {
            s.thr = { ...s.thr, v: Math.max(0, s.thr.v - 4) };
            s.vil = { ...s.vil, tag: "Confused", tagbg: "#d9a4ff" };
          },
        ],
        "09034": [
          "Tough",
          HEAL,
          "01059",
          () => {
            s.allies = s.allies.map((a) => ({ ...a, tag: "Tough", tagbg: "#fff" }));
          },
        ],
        "09035": ["Swap", "#5a4a86", V, () => {}],
        "09036": ["+3 cards", "#5a4a86", "h2", () => {}],
      }[c];
      const rest = s.inv.slice(1),
        n = s.used + 1;
      s.forms = [
        { n: rest.length, t: "Invocation", face: rest[0] || c },
        { n, t: "Used", face: c },
      ];
      this.draw({ quiet: 1 });
      this.hide("fm1", 1500);
      const t = this.fly(c, p.fm0, p.fm1);
      const tp = p[fx[2]] || p.hero || p.fm0;
      this.word(fx[0], fx[1], tp, 900, 0.8);
      this.land("fm1", t);
      this.end(() => {
        fx[3]();
        s.inv = [...rest];
        s.used = n;
        if (!rest.length) {
          s.inv = ["09032", "09033", "09034", "09035", "09036"];
          s.used = 0;
          s.forms = [
            { n: 5, t: "Invocation", face: "09032" },
            { n: 0, t: "Used" },
          ];
          s.log = "The Invocation deck is shuffled";
        } else s.log = "Top Invocation: " + N[rest[0]];
      });
    }
    a_wx(v) {
      const s = this.s,
        W4 = ["36002", "36003", "36004", "36005"],
        eff = { 36002: "Draw 1 card", 36003: "Remove 2 threat", 36004: "Deal 2 damage", 36005: "Freeze a minion" };
      if (!v) {
        this.ask = 1;
        this.clear();
        this.draw(
          this.ph
            ? { drawer: 128, corner: 1 }
            : { corner: 1, flip: "", actsOff: 1, ...(this.L == "B" ? { hand: [] } : {}) },
        );
        return this.panel(
          "New weather?",
          this.no("Cancel"),
          this.tiles(
            W4.filter((c) => c != s.wx),
            "wx",
            eff,
          ),
        );
      }
      const p = this.pos,
        old = s.wx;
      this.ask = 0;
      s.wx = v;
      s.forms = [
        { c: v, up: 1 },
        { n: 3, t: "Weather" },
      ];
      s.log = "The weather is " + N[v];
      this.draw({ quiet: 1 });
      const q = this.pos;
      this.hide("fm0", 1500);
      this.fly(old, q.fm0, q.fm1, { back: "player", endBack: 1, hold: 0 });
      const t = this.fly(v, q.fm1, q.fm0, { back: "player" });
      this.land("fm0", t);
      const col = { 36002: "#c98a12", 36003: "#2471b8", 36004: "#5a4a86", 36005: "#4aa3c7" }[v];
      const g = this.put(
        box(
          0,
          0,
          this.W,
          this.H,
          `z-index:50;pointer-events:none;opacity:0;background:radial-gradient(circle at 50% 40%,${col}00,${col})`,
        ),
      );
      this.go(
        g,
        [
          { opacity: 0 },
          { opacity: 0.8, offset: 0.3 },
          { opacity: v == "36004" ? 0.15 : 0.5, offset: 0.36 },
          { opacity: 0.75, offset: 0.42 },
          { opacity: 0 },
        ],
        1300,
        150,
        "linear",
        "none",
      );
      this.end();
    }
    tiles(cs, k, sub) {
      const ph = this.ph,
        n = cs.length;
      return `<div style="display:flex;gap:7px;flex:1;min-height:0">${cs.map((c) => `<button type="button" data-v="${k}:${c}" aria-label="${N[c]}. ${sub[c] || ""}" style="flex:1;min-width:0;background:${INK};border:2px solid ${INK};border-radius:6px;padding:0;overflow:hidden;color:#fff;text-align:left;cursor:pointer;position:relative">${art(c, 0, 0, ((ph ? this.W - 20 : 400) - (n - 1) * 7) / n - 4, ph ? 64 : 62)}<span style="position:absolute;left:6px;right:4px;top:${ph ? 68 : 66}px;font-weight:800;font-size:${ph ? 12 : 13}px;line-height:1.15">${N[c]}<span style="display:block;color:${AMB};font-weight:700;font-size:${ph ? 11 : 12}px;margin-top:2px">${sub[c] || ""}</span></span></button>`).join("")}</div>`;
    }
    a_labor() {
      const s = this.s,
        p = this.pos,
        m = p["01129"];
      if (!s.minions.length) return;
      s.minions[0] = { ...s.minions[0], gone: 1 };
      const gift = s.ups.length;
      s.ups = [{ c: "59005" }, ...s.ups];
      s.forms = [s.forms[0], { ...s.forms[1], n: 2 }];
      this.draw({ quiet: 1 });
      const q = this.pos;
      const ms = 1150;
      this.hide("59005", ms + 1500);
      const e = this.put(card("01129", m[0], m[1], m[2] * (this.ph ? 0.8 : 1), { z: 60 }));
      this.go(
        e,
        [
          { opacity: 1, transform: "none" },
          { opacity: 1, transform: "translateX(-8px)", offset: 0.2 },
          { opacity: 1, transform: "translateX(8px)", offset: 0.35 },
          { opacity: 0, transform: "translateY(40px) rotate(12deg) scale(.8)" },
        ],
        520,
        200,
        "linear",
        "none",
      );
      e.style.opacity = 0;
      this.word("-3", RED, m, 100);
      this.fly("59002", m, [this.W - 90, -120, 60, 86], { t: 380, hold: 0 });
      this.word("Labor done!", "#8a6a1c", [this.W / 2 - 60, this.H * 0.36, 120, 40], 620, 0.8);
      const t = this.fly("59005", q.fm1, q["59005"], { back: "player", t: ms });
      this.land("59005", t);
      this.end(() => {
        s.minions = [];
        s.log = "Gift: Nemean Lion Skin. +2 health";
        s.hero = { ...s.hero, v: 14, max: 16 };
      });
    }
    a_sense() {
      this.ask = 1;
      this.clear();
      this.draw({
        corner: 1,
        actsOff: 1,
        ...(this.ph ? {} : { flip: "" }),
        hs: Object.fromEntries(this.s.hand.map((c, i) => [i, { dim: 1 }])),
      });
      const c = this.s.sen[0];
      this.tell(N[c], "Pick an enemy or a scheme for it", this.no("Cancel"));
      [
        [this.vk(), "v"],
        ["01097", "m"],
        ...this.s.minions.map((m, i) => [m.c, m.c]),
        ...this.s.sides.map((d) => [d.c, d.c]),
      ].forEach(([k, v]) => this.hot(k, "at:" + v, "Attach to " + (N[k] || "Rhino")));
    }
    a_at(v) {
      const s = this.s,
        c = s.sen[0],
        p = this.pos,
        k = v == "v" ? this.vk() : v == "m" ? "01097" : v,
        from = p.fm0;
      this.ask = 0;
      const set = () => {
        if (v == "v") s.atts = [...s.atts.slice(0, 1), c];
        else if (v == "m") s.thr = { ...s.thr, att: c };
        else {
          s.minions = s.minions.map((m) => (m.c == v ? { ...m, att: c } : m));
          s.sides = s.sides.map((m) => (m.c == v ? { ...m, att: c } : m));
        }
      };
      s.sen = [...s.sen.slice(1), c];
      s.forms = [{ n: s.forms[0].n > 1 ? s.forms[0].n - 1 : 5, t: "Sense", face: s.sen[0] }];
      this.draw({ quiet: 1 });
      const t = this.fly(c, from, p[k]);
      this.land(k, t);
      this.end(() => {
        set();
        s.log = "Top Sense: " + N[s.sen[0]];
      });
    }
    // ---- Deadpool's two games: the scenes the game already has, opened from the card's place in each layout
    a_ttt() {
      this.ask = 1;
      this.tt = { pick: -1, who: 0 };
      this.clear();
      this.draw({ quiet: 1 });
      this.ttDraw(1);
    }
    ttDraw(intro) {
      const { W, H, ph, sm, tt } = this,
        s = this.s;
      [...this.pg.querySelectorAll("[data-sc]")].forEach((e) => e.remove());
      if (tt.peek) {
        this.put(
          box(
            ph ? W / 2 - 90 : W / 2 - 110,
            ph ? H - 64 : H - 70,
            ph ? 180 : 220,
            50,
            `z-index:80;background:${AMB};border:3px solid ${INK};color:${INK};${B};font-size:22px;cursor:pointer`,
            "Back to the grid",
            "button",
            'type="button" data-sc="1" data-v="peek"',
          ),
        );
        return;
      }
      this.put(box(0, 0, W, H, "z-index:76;background:#0c0908b8", "", "div", 'data-sc="1"'));
      const w = ph ? W - 16 : 860,
        h = ph ? (sm ? 600 : 680) : 622,
        x = (W - w) / 2,
        y = ph ? (H - h) / 2 + (sm ? 20 : 0) : (H - h) / 2 + 10,
        gs = ph ? w - (sm ? 70 : 28) : 456,
        gh = (gs * 454) / 513;
      const X = [0.16, 0.49, 0.8],
        Y = [0.21, 0.52, 0.83],
        cz = gs * 0.27;
      const who = [
        ["Deadpool", s.hero.v, s.hero.max],
        ["Cable", 2, 3],
        ["Rhino", s.vil.v, s.vil.max],
      ];
      const bt = (t, v, o = "") =>
        `<button type="button" data-v="${v}" style="height:44px;padding:0 13px;border:2px solid ${INK};background:#fff;color:${INK};${P};font-weight:800;font-size:13px;cursor:pointer;${o}">${t}</button>`;
      const grid = (gx, gy) =>
        box(
          gx,
          gy,
          gs,
          gh,
          `border:3px solid ${INK};box-sizing:border-box;overflow:hidden;background:${INK}`,
          `<img src="${U("s-ttt")}" alt="" style="width:100%;height:100%;display:block">`,
        ) +
        X.flatMap((a, i) =>
          Y.map((b, j) => {
            const n = j * 3 + i,
              full = s.cells[n],
              on = tt.pick == n;
            return box(
              gx + a * gs - cz / 2,
              gy + b * gh - cz / 2,
              cz,
              cz,
              full || on
                ? `display:flex;align-items:center;justify-content:center;border-radius:50%;border:4px solid ${on ? AMB : "#fff"};background:${RED};color:#fff;${B};font-size:${r(cz * 0.62)}px;box-shadow:0 4px 10px #000a;padding:0;${on ? "cursor:pointer" : ""}`
                : `border-radius:10px;border:3px dashed #ffffffa0;background:#0000;padding:0;cursor:pointer`,
              full || on ? "1" : "",
              full ? "div" : "button",
              full
                ? 'data-tok="1"'
                : `type="button" data-v="c:${n}" aria-label="${["Energy", "Mental", "Physical"][j]}, ${["left", "middle", "right"][i]}"`,
            );
          }),
        ).join("");
      const type = ["Energy", "Mental", "Physical"][(tt.pick / 3) | 0];
      const ctl = `<div style="font-weight:800;font-size:${ph ? 13.5 : 15}px;margin-bottom:6px">${tt.pick < 0 ? "Tap a space. You spend the resource shown in it." : `Spend 1 ${type}. Whose damage moves?`}</div><div style="display:flex;gap:7px;${tt.pick < 0 ? "opacity:.4;pointer-events:none" : ""}">${who.map(([n, v, m], i) => `<button type="button" data-v="w:${i}" aria-pressed="${tt.who == i}" ${tt.pick < 0 ? "disabled" : ""} style="flex:1;min-width:0;height:50px;border:2px solid ${INK};background:${tt.who == i && tt.pick >= 0 ? INK : "#fff"};color:${tt.who == i && tt.pick >= 0 ? "#fff" : INK};${P};font-weight:800;font-size:13px;cursor:pointer;line-height:1.2">${n}<br><span style="font-weight:700;font-size:12px">${v} of ${m}</span></button>`).join("")}</div><button type="button" data-v="${tt.pick < 0 ? "" : "put"}" ${tt.pick < 0 ? "disabled" : ""} style="margin-top:9px;width:100%;height:50px;border:3px solid ${INK};background:${tt.pick < 0 ? "#ddd5c4" : RED};color:${tt.pick < 0 ? "#6d6558" : "#fff"};${B};font-size:25px;cursor:pointer">Confirm</button>`;
      const hd = `<div style="position:absolute;left:0;top:0;right:0;height:56px;background:${INK};color:#fff;display:flex;align-items:center;gap:8px;padding:0 8px 0 14px;box-sizing:border-box"><span style="${B};font-size:${ph ? 22 : 28}px;flex:1;white-space:nowrap">Tic-Tac-Toe</span>${bt(ph ? "Peek" : "Peek at table", "peek")}${bt("Back out", "no")}</div>`;
      const e = this.put(
        box(
          x,
          y,
          w,
          h,
          `z-index:80;background:${PAPER};color:${INK};box-shadow:0 0 0 3px ${INK},0 24px 60px #000`,
          hd +
            (ph
              ? grid((w - gs) / 2, 64) + box(12, 64 + gh + 10, w - 24, h - gh - 80, "", ctl)
              : box(
                  20,
                  76,
                  270,
                  270 / 0.697,
                  "border-radius:12px;overflow:hidden",
                  `<img src="${U("44057")}" alt="Tic-Tac-Toe" style="width:100%;height:100%;display:block">`,
                ) +
                grid(w - gs - 28, 72) +
                box(w - gs - 28, 72 + gh + 12, gs, h - gh - 92, "", ctl)),
          "div",
          'data-sc="1" role="dialog" aria-label="Tic-Tac-Toe"',
        ),
      );
      if (intro) {
        const c = this.pos["44057"];
        this.go(
          e,
          [
            {
              opacity: 0.4,
              transform: `translate(${c[0] + c[2] / 2 - W / 2}px,${c[1] + c[3] / 2 - H / 2}px) scale(.12)`,
            },
            { opacity: 1, transform: "scale(1.03)", offset: 0.75 },
            { opacity: 1, transform: "none" },
          ],
          420,
        );
        this.after(() => this.clear());
      }
    }
    a_peek() {
      this.tt.peek = !this.tt.peek;
      this.ttDraw();
    }
    a_c(n) {
      this.clear();
      this.tt.pick = +n;
      this.ttDraw();
    }
    a_w(i) {
      this.tt.who = +i;
      this.ttDraw();
    }
    a_put() {
      const s = this.s,
        tt = this.tt,
        n = tt.pick;
      if (n < 0) return;
      s.cells[n] = 1;
      tt.pick = -1;
      const w = tt.who;
      if (w == 0) s.hero = { ...s.hero, v: Math.min(s.hero.max, s.hero.v + 1) };
      else if (w == 1) s.allies = s.allies.map((a) => ({ ...a, v: 3 }));
      else s.vil = { ...s.vil, v: Math.min(s.vil.max, s.vil.v + 1) };
      const LN = [
          [0, 1, 2],
          [3, 4, 5],
          [6, 7, 8],
          [0, 3, 6],
          [1, 4, 7],
          [2, 5, 8],
          [0, 4, 8],
          [2, 4, 6],
        ],
        win = LN.find((l) => l.every((i) => s.cells[i]));
      this.ttDraw();
      const tk = [...this.pg.querySelectorAll("[data-tok]")],
        W = this.W,
        H = this.H;
      // tokens are laid out column by column
      const idx = [0, 3, 6, 1, 4, 7, 2, 5, 8].filter((i) => s.cells[i]),
        me = tk[idx.indexOf(n)];
      this.go(
        me,
        [
          { transform: `translateY(${this.ph ? -160 : -260}px) scale(2.2)`, opacity: 0 },
          { opacity: 1, offset: 0.3 },
          { transform: "scale(.86)", offset: 0.8 },
          { transform: "none", opacity: 1 },
        ],
        420,
      );
      if (!win) return this.after(() => this.clear());
      const tot = s.cells.filter(Boolean).length;
      win.forEach((i, k) => {
        const e = tk[idx.indexOf(i)];
        this.go(e, [{ scale: 1 }, { scale: 1.35, offset: 0.4 }, { scale: 1 }], 260, 460 + k * 130, "ease-out", "none");
      });
      const v = this.pos[this.vk()],
        sc = [...this.pg.querySelectorAll("[data-sc]")];
      sc.forEach((e) => this.go(e, [{ opacity: 1 }, { opacity: 0 }], 240, 1250, "linear", "forwards"));
      s.cells.forEach((f, i) => {
        if (!f) return;
        const o = tk[idx.indexOf(i)].getBoundingClientRect(),
          g = this.pg.getBoundingClientRect(),
          k = W / g.width,
          x = (o.left - g.left) * k,
          y = (o.top - g.top) * k,
          z = o.width * k;
        const e = this.put(
          box(
            x,
            y,
            z,
            z,
            `z-index:85;pointer-events:none;opacity:0;border-radius:50%;background:${RED};border:4px solid #fff;box-sizing:border-box;color:#fff;display:flex;align-items:center;justify-content:center;${B};font-size:${r(z * 0.6)}px`,
            "1",
          ),
        );
        this.go(
          e,
          [
            { opacity: 1, transform: "none" },
            {
              opacity: 1,
              transform: `translate(${v[0] + v[2] / 2 - x - z / 2}px,${v[1] + v[3] / 2 - y - z / 2}px) scale(.5)`,
            },
          ],
          460,
          1250 + i * 60,
          "cubic-bezier(.6,0,.9,.5)",
          "none",
        );
      });
      this.word("-" + tot, RED, v, 1700, 1.2);
      this.after(() => {
        this.clear();
        this.ask = 0;
        s.vil = { ...s.vil, v: Math.max(0, s.vil.v - tot) };
        s.cells = Array(9).fill(0);
        s.log = `Three in a line: ${tot} damage to Rhino`;
        this.draw();
      });
      if (matchMedia("(prefers-reduced-motion: reduce)").matches) this.skip();
    }
    a_rps() {
      this.ask = 1;
      this.clear();
      this.draw({
        corner: 1,
        actsOff: 1,
        ...(this.ph ? {} : { flip: "" }),
        hs: Object.fromEntries(this.s.hand.map((c, i) => [i, { ring: 1 }])),
      });
      this.tell("Rock, Paper, Scissors", "Choose a card from your hand", this.no("Back out"));
      this.s.hand.forEach((c, i) => {
        const p = this.pos["h" + i];
        this.put(
          box(
            p[0],
            p[1],
            p[2] * 0.75,
            p[3],
            "z-index:60;background:none;border:0;padding:0;cursor:pointer",
            "",
            "button",
            `type="button" data-v="f:${i}" aria-label="${N[c] || "Card " + (i + 1)}"`,
          ),
        );
      });
    }
    a_f(i) {
      const { W, H, ph, sm } = this,
        s = this.s,
        c = s.hand[i],
        R = { 44010: "physical", 44003: "mental", 44006: "energy", 44005: "mental" }[c] || "mental",
        O = "energy",
        top = "44009",
        beats = { energy: "mental", mental: "physical", physical: "energy" };
      const win = beats[R] == O,
        tie = R == O,
        p = this.pos;
      this.draw({ quiet: 1 });
      const cw = ph ? (sm ? 140 : 158) : 250,
        ch = cw / 0.697,
        y = ph ? H * 0.24 : H * 0.2,
        lx = W / 2 - cw - (ph ? 22 : 80),
        rx = W / 2 + (ph ? 22 : 80);
      const bg = this.put(
        box(
          0,
          0,
          W,
          H,
          "z-index:74;pointer-events:none;background:#0c0908e0;opacity:0",
          box(
            0,
            ph ? y - 60 : y - 86,
            W,
            50,
            `${B};font-size:${ph ? 28 : 46}px;color:#fff;text-align:center;line-height:1.1`,
            "Rock, Paper, Scissors",
          ),
        ),
      );
      const T0 = 2900;
      this.go(
        bg,
        [{ opacity: 0 }, { opacity: 1, offset: 0.1 }, { opacity: 1, offset: 0.93 }, { opacity: 0 }],
        T0,
        0,
        "linear",
        "none",
      );
      const one = (code, x, from, back, to, t) => {
        const type = code == top ? O : R,
          e = this.put(
            box(
              x,
              y,
              cw,
              ch + 44,
              "z-index:76;pointer-events:none;opacity:0",
              box(
                0,
                0,
                cw,
                ch,
                "",
                `<img src="${U(code)}" alt="" style="position:absolute;inset:0;width:100%;height:100%;border-radius:10px;box-shadow:0 0 0 3px #fff">${back ? `<img src="${U("back-player")}" alt="" style="position:absolute;inset:0;width:100%;height:100%;border-radius:10px">` : ""}`,
              ) +
                box(
                  0,
                  ch + 8,
                  cw,
                  32,
                  "display:flex;justify-content:center",
                  `<span style="background:${RESW[type][1]};border:2px solid #fff;color:#fff;${B};font-size:${ph ? 19 : 24}px;line-height:1;padding:4px 14px;transform:skewX(-8deg)">${RESW[type][0]}</span>`,
                ),
            ),
          );
        const tf = (q) =>
          `translate(${q[0] + q[2] / 2 - x - cw / 2}px,${q[1] + q[3] / 2 - y - ch / 2}px) scale(${r((q[2] / cw) * 100) / 100})`;
        this.go(
          e,
          [
            { opacity: 1, transform: tf(from) },
            { opacity: 1, transform: "none", offset: 0.17 },
            { opacity: 1, transform: "none", offset: 0.86 },
            { opacity: 1, transform: tf(to) },
          ],
          T0 - t,
          t,
          "linear",
          "none",
        );
        if (back) {
          const im = e.firstElementChild;
          this.go(
            im,
            [
              { transform: "none" },
              { transform: "none", offset: 0.2 },
              { transform: "scaleX(.03)", offset: 0.25 },
              { transform: "none", offset: 0.3 },
              { transform: "none" },
            ],
            T0 - t,
            t,
            "linear",
            "none",
          );
          this.go(
            im.lastElementChild,
            [{ opacity: 1 }, { opacity: 1, offset: 0.25 }, { opacity: 0, offset: 0.2501 }, { opacity: 0 }],
            T0 - t,
            t,
            "linear",
            "both",
          );
        }
        return e;
      };
      const pk = p.pk,
        pd = p.pd || p.pk;
      const a = one(c, lx, p["h" + i], 0, p["h" + i], 0),
        b = one(top, rx, pk, 1, win ? p["h" + (s.hand.length - 1)] : pd, 120);
      this.word("VS", AMB, [W / 2 - 20, y + ch * 0.4, 40, 40], 950, ph ? 0.9 : 1.2);
      [a, b].forEach((e, k) => {
        const w = (k == 0) == win && !tie;
        this.go(
          e.firstElementChild.firstElementChild,
          w
            ? [{ scale: 1 }, { scale: 1.1, offset: 0.3 }, { scale: 1 }]
            : tie
              ? [{ translate: "0" }, { translate: "6px" }, { translate: "-6px" }, { translate: "0" }]
              : [{ filter: "none" }, { filter: "grayscale(1) brightness(.5)" }],
          360,
          1450,
          "linear",
          w || tie ? "none" : "forwards",
        );
      });
      const v = this.put(
        box(
          0,
          y + ch + 56,
          W,
          70,
          `z-index:77;pointer-events:none;opacity:0;text-align:center;color:#fff`,
          `<div style="${B};font-size:${ph ? 28 : 42}px;line-height:1.1;color:${AMB}">${tie ? "Energy meets Energy" : win ? `${RESW[R][0]} beats Energy` : `Energy beats ${RESW[R][0]}`}</div><div style="font-weight:700;font-size:${ph ? 14 : 17}px">${win ? "Armed to the Teeth goes to your hand" : "Armed to the Teeth is discarded"}</div>`,
        ),
      );
      this.go(
        v,
        [
          { opacity: 0, transform: "translateY(10px)" },
          { opacity: 1, transform: "none", offset: 0.12 },
          { opacity: 1, offset: 0.85 },
          { opacity: 0 },
        ],
        T0 - 1450,
        1450,
        "linear",
        "none",
      );
      this.ask = 0;
      this.end(() => {
        s.ups = s.ups.map((u) => (u.c == "44056" ? { ...u, exh: 1 } : u));
        if (win && s.hand.length < 7) s.hand = [...s.hand, top];
        s.log = win ? "You drew Armed to the Teeth" : "Armed to the Teeth was discarded";
      });
    }
    // ---- campaign cards
    a_fan() {
      this.clear();
      this.fan("Your campaign cards", "They stay with you for the whole campaign", [
        "27182a",
        "27183a",
        "27184a",
        "27187a",
      ]);
    }
    a_jail(c) {
      const s = this.s,
        from = this.pos[c];
      s.allies = s.allies.filter((a) => a.c != c);
      const n = Math.min(4, s.sides[0].held[0] + 1);
      this.draw({ quiet: 1 });
      const to = this.pos["32104"];
      const t = this.fly(c, from, [to[0] + 4, to[1] + 4, this.ph ? 16 : 28, this.ph ? 22 : 40], {
        back: "player",
        endBack: 1,
      });
      this.land("32104", t);
      this.word(
        n > 3 ? "You lose!" : "Captured!",
        n > 3 ? RED : "#5a4a86",
        [this.W / 2 - 60, to[1] + to[3] + (this.ph ? 20 : 60), 120, 40],
        t - 80,
        this.ph ? 0.9 : 1,
      );
      this.end(() => {
        if (n > 3) {
          const w = wide();
          Object.assign(s, w, { warn: null });
          return;
        }
        s.sides = [{ ...s.sides[0], held: [n, 4] }, ...s.sides.slice(1)];
        s.log = n + " allies are held";
        s.warn = n == 3 ? ["One more captured ally and you lose the game", "1 more captured: you lose"] : null;
      });
    }
    a_gem() {
      const s = this.s,
        inn = s.envs[1];
      const d = this.pos;
      if (!inn) {
        const c = s.stones[0];
        s.envs = [
          { ...s.envs[0], n: s.envs[0].n - 1 },
          { c, tag: "In play", tagbg: "#fff" },
        ];
        const a = d.sd;
        this.draw({ quiet: 1 });
        this.hide(c, 1500);
        const t = this.fly(c, a, this.pos[c], { back: "encounter" });
        this.land(c, t);
        this.glow("21129", 300);
        this.end(() => {
          s.log = N[c] + " enters play";
        });
      } else {
        const c = inn.c,
          f = {
            21131: ["Stunned!", "#3aa655", "Stunned"],
            21130: ["Confused!", "#7a3fa8", "Confused"],
            21135: ["-4 cards", "#23875a", null],
          }[c];
        this.draw({ quiet: 1 });
        this.hide(c, 2400);
        const t = this.fly(c, d[c], this.L == "B" ? d.hbar : d[s.hero.c]);
        this.glow("21129", 200);
        this.word(f[0], f[1], this.L == "B" ? d.hbar : d[s.hero.c], t - 80);
        this.end(() => {
          s.envs = [s.envs[0]];
          s.stones = [...s.stones.slice(1), c];
          if (s.envs[0].n < 4) s.envs = [{ ...s.envs[0], n: 6 }];
          if (f[2]) s.hero = { ...s.hero, tag: f[2], tagbg: "#fff" };
          s.log = `${N[c]}: ${f[2] ? "you are " + f[2].toLowerCase() : "you discard 4 cards"}`;
        });
      }
    }
    // ---- Galaxy's Most Wanted
    a_dock() {
      this.clear();
      this.fan("The Milano", "Your ship and what you bought for it", ["16142", "16163", "16164"], "", (c) =>
        c == "16142" ? ["milano", this.s.perm[0].exh ? "Next round" : "Shoot the thrusters"] : 0,
      );
    }
    a_milano() {
      const s = this.s,
        m = s.perm[0];
      this.ask = 0;
      this.clear();
      if (m.exh) {
        s.perm = [{ ...m, exh: 0 }, ...s.perm.slice(1)];
        s.ev = Math.min(6, s.ev + 1);
        s.envs = [{ ...s.envs[0], tag: s.ev + " evasion" }];
        s.log = "The villain phase added 1 evasion";
        this.draw({ quiet: 1 });
        this.word("+1", RED, this.pos["16093"], 0, 0.7);
        return this.end();
      }
      const n = Math.min(2, s.ev);
      s.perm = [{ ...m, exh: 1 }, ...s.perm.slice(1)];
      this.draw({ quiet: 1 });
      const a = this.pos["16142"] || this.pos.perm,
        b = this.pos["16093"],
        w = this.ph ? 84 : 170;
      const e = this.put(
        box(
          a[0] + a[2] / 2 - w / 2,
          a[1] + a[3] / 2 - w * 0.35,
          w,
          w * 0.7,
          "z-index:75;pointer-events:none;opacity:0;border-radius:10px;overflow:hidden;box-shadow:0 0 0 3px #fff,0 10px 30px #000",
          art("16142", 0, 0, w, w * 0.7),
        ),
      );
      const dx = b[0] + b[2] / 2 - a[0] - a[2] / 2,
        dy = b[1] + b[3] / 2 - a[1] - a[3] / 2;
      this.go(
        e,
        [
          { opacity: 1, transform: "scale(.6)" },
          { opacity: 1, transform: "scale(1.25) rotate(-6deg)", offset: 0.25 },
          { opacity: 1, transform: `translate(${dx * 0.8}px,${dy * 0.8}px) scale(1.1) rotate(8deg)`, offset: 0.7 },
          { opacity: 0, transform: `translate(${dx * 1.3}px,${dy * 1.35}px) scale(.5) rotate(14deg)` },
        ],
        1000,
        0,
        "cubic-bezier(.5,0,.6,1)",
        "none",
      );
      this.word("-" + n, "#2471b8", b, 720);
      this.land("16093", 720);
      this.end(() => {
        s.ev -= n;
        s.envs = [{ ...s.envs[0], tag: s.ev + " evasion" }];
        s.log = `Thrusters: ${n} evasion removed`;
      });
    }
    setColl() {
      const s = this.s,
        n = s.took.length;
      s.envs = [{ id: "coll", face: s.took[n - 1], n: n + " of 5", t: "Collection", ring: n > 3 }];
      s.log = n + " of 5 cards in the Collection";
      s.warn = n > 3 ? ["One more card in the Collection and you lose the game", "1 more card taken: you lose"] : null;
    }
    a_lose() {
      const s = this.s,
        a = this.pos["16012"];
      s.allies = [];
      this.draw({ quiet: 1 });
      const t = this.fly("16012", a, this.pos.coll);
      this.word("Mine now!", "#1f7f86", this.pos.coll, t - 60, 0.8);
      this.land("coll", t);
      this.end(() => {
        s.took = [...s.took, "16012"];
        this.setColl();
      });
    }
    a_coll() {
      this.clear();
      this.fan("The Collection", "Exhaust your hero or spend 2 to take one back", this.s.took, "", (c, i) => [
        "take:" + i,
        "Take it back",
      ]);
    }
    a_take(i) {
      const s = this.s,
        c = s.took[i];
      this.ask = 0;
      this.clear();
      this.draw({ quiet: 1 });
      const p = this.pos,
        enc = c == "16100",
        b = enc ? p.ed || p.ek : p.pd || p.pk;
      const t = this.fly(c, p.coll, b || p.hero);
      this.end(() => {
        s.took = s.took.filter((x, k) => k != i);
        if (!s.took.length) s.took = ["16008", "16100", "16005"];
        if (c == "16012") s.allies = [al("16012", 3, 3, 1, 2)];
        this.setColl();
      });
    }
    a_maze() {
      const s = this.s;
      if (s.thr.v < 5) {
        s.thr = { ...s.thr, v: 0 };
        this.draw({ quiet: 1 });
        this.word("Escaped!", HEAL, [this.W / 2 - 60, this.H * 0.35, 120, 60], 100, 1.2);
        return this.end(() => {
          s.thr = { v: 7, max: 11 };
          s.dl = 0;
          s.log = "Library Labyrinth: once a round";
        });
      }
      this.draw({ quiet: 1 });
      const p = this.pos;
      this.word("-5", "#2471b8", p["16082b"], 250);
      const h = this.L == "B" ? p.hbar : p[s.hero.c];
      const t = this.fly(null, p.ek, [h[0] + h[2] - 40, h[1], 30, 44], { back: "encounter", hold: 0, all: 1, t: 500 });
      this.end(() => {
        s.thr = { ...s.thr, v: s.thr.v - 5 };
        s.dl++;
        s.log = "Library Labyrinth: -5 threat, 1 card dealt";
      });
    }
    glow(k, t) {
      const p = this.pos[k];
      if (!p) return;
      const e = this.put(
        box(
          p[0] - 8,
          p[1] - 8,
          p[2] + 16,
          p[3] + 16,
          `z-index:54;pointer-events:none;opacity:0;border-radius:14px;box-shadow:0 0 34px 12px #ffd24a,inset 0 0 26px #ffd24a`,
        ),
      );
      this.go(e, [{ opacity: 0 }, { opacity: 1, offset: 0.3 }, { opacity: 0 }], 800, t, "linear", "none");
    }
    a_team() {
      const { W, H, ph } = this,
        s = this.s,
        from = this.pos.h0;
      s.hand = s.hand.slice(1);
      s.allies = [al("44002", 3, 3, 1, 2)];
      s.hs = { 2: { dim: 1, note: "not an action" }, 3: { dim: 1, note: "not an action" } };
      s.log = "You played Cable";
      this.draw({ quiet: 1 });
      this.hide("44002", 1500);
      const t = this.fly("44002", from, this.pos["44002"]);
      const h = ph ? 210 : 330,
        y = H * 0.3,
        sp = this.put(
          box(
            0,
            y,
            W,
            h,
            `z-index:79;pointer-events:none;opacity:0;clip-path:polygon(0 8%,100% 0,100% 92%,0 100%);background:${AMB}`,
            box(
              0,
              8,
              W / 2 + 30,
              h - 16,
              `clip-path:polygon(0 0,100% 0,calc(100% - 60px) 100%,0 100%);overflow:hidden;background:${INK}`,
              faceImg("h-deadpool", W / 2 + 30, h - 16, 0.5, 0.4, 1),
            ) +
              box(
                W / 2 - 24,
                8,
                W / 2 + 24,
                h - 16,
                `clip-path:polygon(60px 0,100% 0,100% 100%,0 100%);overflow:hidden;background:${INK}`,
                art("44002", 0, 0, W / 2 + 24, h - 16),
              ),
          ),
        );
      const tx = this.put(
        box(
          0,
          y + h - (ph ? 66 : 104),
          W,
          ph ? 56 : 90,
          "z-index:80;pointer-events:none;opacity:0;text-align:center",
          `<div style="${B};font-size:${ph ? 44 : 80}px;line-height:1;color:#fff;-webkit-text-stroke:${ph ? 2 : 3}px ${INK};paint-order:stroke;text-shadow:3px 3px 0 ${INK}">Team-up!</div>`,
        ),
      );
      const b = this.pairPos();
      [
        [sp, -1],
        [tx, 1],
      ].forEach(([e, d]) =>
        this.go(
          e,
          [
            { opacity: 0, transform: `translateX(${d * W}px)` },
            { opacity: 1, transform: "none", offset: 0.2 },
            { opacity: 1, transform: "none", offset: 0.76 },
            { opacity: 1, transform: `translate(${b[0] + b[2] / 2 - W / 2}px,${b[1] - y - h / 2}px) scale(.06)` },
          ],
          1700,
          t + 60,
          "linear",
          "none",
        ),
      );
      this.after(() => {
        this.clear();
        s.pair = 1;
        s.hs = { ...s.hs, 0: { ring: 1 } };
        s.log = "Frenemies can be played";
        const h = this.d;
        this.draw({ quiet: 1 });
        this.land("pair", 0);
        this.go(
          this.q("h0"),
          [{ translate: "0" }, { translate: `0 ${ph ? -10 : -20}px`, offset: 0.4 }, { translate: "0" }],
          420,
          120,
          "ease-out",
          "none",
        );
        this.after(() => this.clear());
      });
      if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
        this.skip();
        this.skip();
      }
    }
    // ---- more on the table
    a_vil(c) {
      const s = this.s,
        p = this.pos,
        from = p[c],
        o = this.vk(),
        big = p[VC(s)];
      const i = s.vils.findIndex((v) => v.c == c),
        n = s.vils[i],
        old = { c: s.vc, ...s.vil, ...(s.vc == "21092" ? { att: "21103" } : s.vc == "21095" ? { att: "21104" } : {}) };
      s.vils = s.vils.map((v, k) => (k == i ? old : v)).sort((a, b) => (a.ord || 0) - (b.ord || 0));
      s.vc = c;
      s.vi = VI6[c];
      [s.vsch, s.vatk] = VST[c];
      if (c == "21092" || c == "21095") s.atts = [c == "21092" ? "21103" : "21104"];
      s.vil = { v: n.v, max: n.max, ord: n.ord };
      s.log = N[c] + " is active";
      this.clear();
      this.draw({ quiet: 1 });
      const e = this.q(c),
        to = this.pos[this.L == "B" ? "vil" : c];
      if (this.L == "A" && e) {
        this.go(
          e,
          [
            {
              transform: `translate(${from[0] + from[2] / 2 - to[0] - to[2] / 2}px,${from[1] + from[3] / 2 - to[1] - to[3] / 2}px) scale(${r((from[3] / to[3]) * 100) / 100})`,
              zIndex: 60,
            },
            { transform: "none", zIndex: 60 },
          ],
          460,
        );
      } else this.go(this.pg, [{ opacity: 0.6 }, { opacity: 1 }], 300);
      const w = this.q(old.c);
      if (w)
        this.go(
          w,
          [
            { opacity: 0, transform: "scale(1.6)" },
            { opacity: 1, transform: "none" },
          ],
          420,
          60,
        );
      this.word("My turn!", RED, to, 300, 0.7);
      this.end();
    }
    mates() {
      const { W, H, ph, L } = this,
        s = this.s;
      if (!s.mates || this.look) return;
      const st = (m, k) =>
          `<span style="background:${m.say == "Ready" ? HEAL : m.say == "Away" ? "#5d564d" : m.say == "Waiting" ? "#fff" : AMB};color:${m.say == "Ready" || m.say == "Away" ? "#fff" : INK};border-radius:4px;padding:0 5px;font-weight:800;font-size:${k}px;line-height:1.5">${m.say}</span>`,
        mn = (m, f) =>
          `<span style="background:${m.mn ? RED : "#4a443c"};border-radius:4px;padding:0 5px;font-weight:800;font-size:${f}px;line-height:1.5;color:#fff" aria-label="${m.mn} minions">${m.mn} minion${m.mn == 1 ? "" : "s"}</span>`;
      if (ph) {
        const n = 3,
          w = (W - 16 - 12 - (s.room ? 50 : 0)) / n;
        s.mates.forEach((m, i) =>
          this.put(
            box(
              8 + i * (w + 6),
              40,
              w,
              36,
              `z-index:20;background:${INK};border:${m.on ? `3px solid ${AMB}` : "1.5px solid #ffffff55"};box-sizing:border-box;border-radius:7px;color:#fff;padding:0;overflow:hidden;cursor:pointer`,
              box(0, 0, 30, 33, "overflow:hidden", faceImg(m.im, 30, 33, 0.5, 0.45, 1.25)) +
                bar(34, 2, w - 41, 15, m.v, m.max, HEAL) +
                box(34, 18, w - 38, 15, "display:flex;align-items:center", m.show ? st(m, 9.5) : mn(m, 9.5)),
              "button",
              `type="button" data-mt="${i}" data-v="mate:${i}" aria-label="${m.nm}: ${m.v} of ${m.max} health, ${m.mn} minions, ${m.say}. Look at their mat"`,
            ),
          ),
        );
      } else if (L == "A") {
        s.mates.forEach((m, i) => {
          const h = 104,
            y = 399 + i * (h + 7),
            x = W - 24 - 68;
          this.put(
            box(
              x,
              y,
              68,
              h,
              `z-index:20;background:url(${U(m.mat)}) center/cover;border:0;border-radius:12px;box-shadow:${m.on ? `0 0 0 4px ${AMB},` : ""}0 6px 14px #000b;color:#fff;padding:0;overflow:hidden;cursor:pointer`,
              box(
                0,
                0,
                68,
                h,
                "background:linear-gradient(90deg,#000b,transparent 30%,#ffffff22 42%,transparent 55%,#000c)",
              ) +
                box(
                  16,
                  5,
                  36,
                  36,
                  "border-radius:50%;overflow:hidden;box-shadow:0 0 0 2px #fff",
                  faceImg(m.im, 36, 36, 0.5, 0.48, 1.35),
                ) +
                bar(5, 46, 58, 19, m.v, m.max, HEAL) +
                box(0, 68, 68, 15, "display:flex;justify-content:center", mn(m, 10)) +
                box(0, 85, 68, 15, "display:flex;justify-content:center", st(m, 10)),
              "button",
              `type="button" data-mt="${i}" data-v="mate:${i}" aria-label="${m.nm}: ${m.v} of ${m.max} health, ${m.mn} minions, ${m.say}. Look at their mat"`,
            ),
          );
        });
      } else
        s.mates.forEach((m, i) => {
          const w = 94,
            x = W / 2 + 242 + i * (w + 5);
          this.put(
            box(
              x,
              4,
              w,
              40,
              `z-index:20;background:${INK};border:${m.on ? `3px solid ${AMB}` : "1.5px solid #ffffff55"};box-sizing:border-box;border-radius:7px;color:#fff;padding:0;overflow:hidden;cursor:pointer`,
              box(0, 0, 32, 37, "overflow:hidden", faceImg(m.im, 32, 37, 0.5, 0.45, 1.25)) +
                bar(36, 3, w - 44, 16, m.v, m.max, HEAL) +
                box(36, 20, w - 38, 15, "display:flex;align-items:center", m.show ? st(m, 9.5) : mn(m, 9.5)),
              "button",
              `type="button" data-mt="${i}" data-v="mate:${i}" aria-label="${m.nm}: ${m.v} of ${m.max} health, ${m.mn} minions, ${m.say}. Look at their mat"`,
            ),
          );
        });
    }
    a_mate(i) {
      const m = MATES[i];
      this.clear();
      const old = [...this.pg.children].map((e) => e.cloneNode(true));
      this.look = 1;
      this.ask = 1;
      const st = { 0: st3(2, 2, 3), 1: st3(1, 3, 2), 2: st3(2, 1, 1) }[i];
      this.s = {
        ...base(),
        mat: m.mat,
        hero: { c: m.c, nm: m.nm, v: m.v, max: m.max, im: m.im, st },
        allies: i == 2 ? [] : [al("01084", 2, 3, 2, 1)],
        ups: [{ c: "01091" }, { c: "01093" }, { c: "01092" }],
        minions: m.mn ? [mi("01103", 3, 3, 2), mi("01110", 2, 2, 1)].slice(0, m.mn) : [],
        hand: [1, 2, 3, 4, 5],
        backs: 1,
        corner: 1,
        actsOff: 1,
        flip: "",
        phase: m.nm.length > 9 && this.ph ? "Looking" : m.nm,
        log: "You are looking at " + m.nm + "'s mat",
        mates: this.ph ? MATES : null,
      };
      this.draw();
      this.tell(
        m.nm + "'s mat",
        m.say == "Ready" ? "They are ready for the villain phase" : "They are choosing a card",
        this.no("Back to mine"),
      );
      const my = [...this.pg.querySelectorAll("img")].find((e) => e.src.includes(U(m.mat).slice(-20)));
      const w = my && my.parentElement;
      if (w && this.L == "A") this.go(w, [{ clipPath: "inset(0 0 0 100%)" }, { clipPath: "inset(0 0 0 0)" }], 520);
      else
        this.go(
          this.pg,
          [
            { opacity: 0.3, transform: "translateX(24px)" },
            { opacity: 1, transform: "none" },
          ],
          280,
        );
      this.after(() => this.clear());
    }
    dealt(n = 2) {
      const { ph, L } = this,
        p = L == "B" ? this.pos.hbar : this.pos[this.s.hero.c];
      const w = ph ? (L == "B" ? 30 : 26) : 52,
        h = w / 0.697,
        x = L == "B" ? p[0] + p[2] - w + (ph ? 4 : 8) : p[0] + p[2] - w * (ph ? 1 : 0.55),
        y = L == "B" ? p[1] - h - (ph ? 34 : 96) : p[1] + (ph ? 24 : -8);
      const e = this.put(
        box(
          x,
          y,
          w,
          h,
          `z-index:30;padding:0;border:0;background:none;cursor:pointer`,
          `<img src="${U("back-encounter")}" alt="" style="position:absolute;left:-4px;top:-3px;width:100%;height:100%;border-radius:4px;box-shadow:0 0 0 1.5px #fff"><img src="${U("back-encounter")}" alt="" style="position:absolute;inset:0;width:100%;height:100%;border-radius:4px;box-shadow:0 0 0 1.5px #fff,0 4px 10px #000a"><span style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;${B};font-size:${ph ? 20 : 32}px;color:#fff;text-shadow:0 0 4px ${INK},2px 2px 0 ${INK},-1px -1px 0 ${INK}">${n}</span>`,
          "button",
          'type="button" data-v="why2" aria-label="' + n + ' facedown encounter cards. Why?"',
        ),
      );
      if (!ph)
        this.put(
          box(
            x - 20,
            y + h + 3,
            w + 40,
            20,
            `z-index:30;display:flex;justify-content:center;pointer-events:none`,
            `<span style="background:#fff;color:${INK};border:2px solid ${INK};font-weight:800;font-size:11.5px;padding:0 6px;white-space:nowrap">Dealt to you</span>`,
          ),
        );
      if (ph && this.h == "att") ["01059", "01102"].forEach((k) => this.hot(k, "atf:" + k, "What is attached"));
    }
    a_why2() {
      this.ask = 1;
      this.draw({ corner: this.ph ? 0 : 1 });
      this.ask = 1;
      this.h == "esc"
        ? this.tell("Dealt to you", "From Library Labyrinth. You reveal it in the villain phase.")
        : this.tell("2 cards dealt to you", "Hazard on Breakin' & Takin' and Gang-Up. Revealed in the villain phase.");
    }
    a_atf(k) {
      this.clear();
      this.fan(N[k], "What is attached to it", [k, k == "01059" ? "01074" : "01009"]);
    }
    sortBtn() {
      const { W, H, ph, L } = this;
      if (ph) {
        const y = this.pos.h0[1];
        this.put(
          box(
            W / 2 - 46,
            y - (this.sm ? 2 : 8),
            92,
            28,
            `z-index:58;background:${INK};border:2px solid ${AMB};border-radius:14px;color:#fff;${P};font-weight:800;font-size:12px;cursor:pointer;padding:0`,
            "Open hand",
            "button",
            'type="button" data-v="hand" aria-label="Open your hand"',
          ),
        );
        return;
      }
      this.put(
        box(
          L == "A" ? 1134 : 1096,
          H - 124,
          L == "A" ? 94 : 66,
          46,
          `z-index:40;background:#1f1b17;border:2px solid #ffffff40;color:#fff;transform:skewX(-8deg);${P};font-weight:800;font-size:13px;cursor:pointer;padding:0`,
          L == "A" ? (this.by ? "Sort: type" : "Sort: cost") : "Sort",
          "button",
          'type="button" data-v="sort" aria-label="Sort your hand"',
        ),
      );
    }
    a_hand() {
      this.clear();
      this.fan(
        "Your hand",
        this.by ? "Sorted by type" : "Sorted by cost",
        this.s.hand,
        `<button type="button" data-v="sort" style="height:40px;padding:0 14px;border:2px solid ${INK};background:${INK};color:#fff;${P};font-weight:800;font-size:13px;cursor:pointer">Sort</button>`,
      );
    }
    a_sort() {
      this.by = !this.by;
      const s = this.s,
        o = this.by
          ? ["01005", "01005", "01060", "01003", "01004", "01061", "01088"]
          : ["01088", "01003", "01004", "01061", "01060", "01005", "01005"];
      const was = [...s.hand];
      s.hand = o;
      if (this.ph) return this.a_hand();
      const pp = { ...this.pos };
      this.clear();
      this.draw();
      const u = [];
      o.forEach((c, i) => {
        const j = was.findIndex((x, k) => x == c && !u.includes(k));
        u.push(j);
        const a = pp["h" + j],
          b = this.pos["h" + i];
        if (j != i)
          this.go(
            this.q("h" + i),
            [
              { translate: `${a[0] - b[0]}px ${a[1] - b[1]}px` },
              { translate: `${(a[0] - b[0]) / 2}px -26px`, offset: 0.5 },
              { translate: "0" },
            ],
            380,
            i * 20,
            "ease-in-out",
          );
      });
      this.after(() => this.clear());
    }
    handle() {
      const { W, H, ph } = this;
      if (ph)
        return this.put(
          box(
            60,
            2,
            104,
            36,
            `z-index:42;background:${INK};border:2px solid ${AMB};border-radius:8px;color:#fff;${P};font-weight:800;font-size:12px;line-height:1.1;cursor:pointer;padding:0`,
            "Your turn &#9662;",
            "button",
            'type="button" data-v="last" aria-label="Your turn. Open the last villain phase"',
          ),
        );
      this.put(
        box(
          W - 34,
          this.L == "A" ? 146 : 110,
          34,
          150,
          `z-index:42;background:${INK};border:2px solid ${AMB};border-right:0;border-radius:10px 0 0 10px;color:#fff;cursor:pointer;padding:0`,
          `<span style="writing-mode:vertical-rl;transform:rotate(180deg);font:800 13px 'Public Sans',Arial,sans-serif">Last villain phase</span>`,
          "button",
          'type="button" data-v="last" aria-label="Open the last villain phase"',
        ),
      );
    }
    a_last() {
      const { W, H, ph, sm } = this;
      this.ask = 1;
      const st = [
        ["01097", "1 threat on The Break-In!", "It has 4 of 7"],
        ["01094", "Rhino attacked you for 2", "You defended. Backflip stopped 2"],
        ["01101", "Hydra Mercenary attacked", "Black Cat blocked it"],
        ["01102", "Sandman attacked you for 3", "You took 3 damage"],
        ["01104", "Hard to Keep Down", "Rhino healed 4 damage"],
      ];
      const w = ph ? W : 400,
        h = ph ? (sm ? 470 : 520) : H - 48;
      const e = this.put(
        box(
          W - w,
          ph ? H - h : 48,
          w,
          h,
          `z-index:80;background:${PAPER};color:${INK};box-shadow:${ph ? "0 -4px 0" : "-4px 0 0"} ${INK},0 0 40px #000b;box-sizing:border-box;padding:${ph ? "12px 12px" : "18px 18px"};display:flex;flex-direction:column;gap:${ph ? 8 : 11}px`,
          `<div style="display:flex;align-items:center;gap:10px"><div style="flex:1"><div style="${B};font-size:${ph ? 24 : 30}px;line-height:1.05">Last villain phase</div><div style="font-size:13px;font-weight:600">Round 2</div></div>${this.no("Close")}</div>${st.map(([c, t, u], i) => `<div data-st="1" style="display:flex;gap:10px;align-items:center;background:#fff;border:2px solid ${INK};padding:5px 8px 5px 5px"><span style="position:relative;flex:none;width:${ph ? 64 : 78}px;height:${ph ? 54 : 66}px;overflow:hidden">${art(c, 0, 0, ph ? 64 : 78, ph ? 54 : 66)}</span><span style="flex:1;min-width:0"><b style="display:block;font-weight:800;font-size:${ph ? 14 : 15.5}px;line-height:1.2">${i + 1}. ${t}</b><span style="font-weight:500;font-size:${ph ? 12.5 : 13.5}px">${u}</span></span></div>`).join("")}`,
        ),
      );
      this.go(e, [{ transform: ph ? "translateY(100%)" : "translateX(100%)" }, { transform: "none" }], 300);
      [...e.querySelectorAll("[data-st]")].forEach((x, i) =>
        this.go(
          x,
          [
            { opacity: 0, transform: "translateX(20px)" },
            { opacity: 1, transform: "none" },
          ],
          220,
          180 + i * 50,
        ),
      );
      this.after(() => this.clear());
    }
  }

  // ---- every campaign box: the pieces no other board shows
  Object.assign(N, {
    "04076": "Absorbing Man",
    "04079b": "None Shall Pass",
    "04080": "Dense Forest",
    "04081": "Snowy Hillside",
    "04082": "Rocky Outcrop",
    "04083": "Abandoned Facility",
    21071: "Ebony Maw",
    "21074b": "Attack on Knowhere",
    21077: "Manipulation",
    21078: "Pacification",
    21079: "Rubblestorm",
    "21136a": "Hela",
    "21138b": "Odin's Torment",
    "21139a": "Odin",
    21140: "Gnipahellir",
    21141: "Hall of Nastrond",
    21142: "Gjallerbru",
    21144: "Skurge",
    21146: "Nightsword",
    27113: "Venom Goblin",
    "27117a": "Lower Manhattan",
    "27118a": "Midtown Manhattan",
    "27119a": "Upper Manhattan",
    27120: "We Are One",
    27073: "Venom",
    "27076b": "Leave Us Alone!",
    "27077a": "Bell Tower",
    "27077b": "Bell Tower, ringing",
    27078: "Now We're Angry!",
    40163: "Stryfe",
    "40166b": "Uncontrollable Power",
    "40168a": "Stryfe's Grasp",
    40130: "Hope Summers",
    40174: "Zero",
    "40190b": "Team Assembled",
    45060: "Unus",
    "45062b": "Hunting Gene Traitors",
    45071: "Gene Pool",
    "45166a": "Liberate the Seattle Core",
    "45171a": "Mission Team",
    45172: "Destiny",
    45173: "Blink",
    45175: "X-Man",
    "45182b": "Sugar Man",
    45069: "Infinite Soldier",
    "50103a": "M.O.D.O.K.",
    "50104b": "Upgrading Adaptoids",
    "50105a": "Holding Cell",
    "50106a": "Holding Cell",
    "50107a": "Holding Cell",
    "50108a": "Holding Cell",
    "50105b": "Flying Inhuman",
    "50106b": "Psionic Inhuman",
    "50107b": "Sarah Garza",
    "50108b": "Strong Inhuman",
    50113: "Adaptoid",
    50114: "Automated Mobile Unit",
    "65001b": "A Barricade of Blades",
    "65003a": "The Streets Below",
    "65003b": "Atop the Tenshu",
    "65004a": "The Streets Below",
    "65004b": "Atop the Tenshu",
    "65013a": "Daredevil",
    "65014a": "Elektra",
    "65015a": "Gorgon",
    "60159a": "Kingpin",
    "60159b": "Kingpin",
    "60161b": "The King's Gambit",
    "60162b": "Endgame",
    "60163a": "Public Support",
    "60163b": "Public Support",
    60153: "Ben Urich",
    60154: "Betty Brant",
    60156: "Robbie Robertson",
    39022: "Mojo",
    "39025b": "MojoMania",
    "39026b": "Wheel of Genres",
    39053: "Mojo Runner",
    39066: "Wild Wild Mojo",
    39035: "Dial M for Mojo",
    39041: "A Game of Mojo's",
    55001: "Enchantress",
    "55004b": "Prime Real Estate",
    "55007a": "Hypnotic Gaze",
    "55007b": "Trance of Envy",
    55017: "Enthralled Lackey",
  });
  [
    "04079b",
    "21074b",
    "21138b",
    "27117a",
    "27118a",
    "27119a",
    "27076b",
    "40166b",
    "45062b",
    "50104b",
    "65001b",
    "60161b",
    "60162b",
    "39025b",
    "55004b",
  ].forEach((c) => {
    LAND.add(c);
    REG[c] = [0.5, 0.1, 1, 0.62];
  });
  ["21140", "21141", "21142", "40168a", "45071", "45166a"].forEach((c) => {
    LAND.add(c);
    REG[c] = [0, 0.12, 0.46, 0.9];
  });
  Object.assign(FOC, {
    "04076": [0.62, 0.2],
    "04080": [0.5, 0.25],
    "04081": [0.5, 0.25],
    "04082": [0.5, 0.3],
    "04083": [0.5, 0.3],
    21071: [0.6, 0.22],
    21077: [0.55, 0.25],
    21078: [0.55, 0.25],
    21079: [0.5, 0.25],
    "21136a": [0.55, 0.25],
    "21139a": [0.55, 0.2],
    21144: [0.55, 0.25],
    27113: [0.55, 0.3],
    27120: [0.5, 0.2],
    27073: [0.55, 0.25],
    "27077a": [0.5, 0.28],
    "27077b": [0.5, 0.28],
    40163: [0.55, 0.2],
    40130: [0.55, 0.18],
    40174: [0.5, 0.25],
    "40190b": [0.5, 0.25],
    45060: [0.55, 0.2],
    "45171a": [0.5, 0.22],
    45172: [0.58, 0.18],
    45173: [0.55, 0.24],
    45175: [0.55, 0.17],
    "45182b": [0.55, 0.22],
    45069: [0.55, 0.2],
    "50103a": [0.5, 0.22],
    "50105a": [0.5, 0.28],
    "50106a": [0.5, 0.28],
    "50107a": [0.45, 0.28],
    "50108a": [0.5, 0.28],
    "50105b": [0.6, 0.22],
    "50106b": [0.55, 0.2],
    "50107b": [0.55, 0.2],
    "50108b": [0.55, 0.2],
    50113: [0.5, 0.2],
    "65003a": [0.5, 0.25],
    "65004a": [0.5, 0.25],
    "65003b": [0.5, 0.2],
    "65004b": [0.5, 0.2],
    "65013a": [0.55, 0.2],
    "65014a": [0.5, 0.2],
    "65015a": [0.5, 0.2],
    "60159a": [0.6, 0.17],
    "60159b": [0.6, 0.2],
    "60163a": [0.5, 0.25],
    "60163b": [0.5, 0.25],
    60153: [0.5, 0.2],
    60154: [0.5, 0.2],
    60156: [0.5, 0.2],
    39022: [0.55, 0.2],
    "39026b": [0.35, 0.27],
    39053: [0.45, 0.25],
    39066: [0.5, 0.22],
    39035: [0.5, 0.25],
    39041: [0.5, 0.25],
    55001: [0.55, 0.22],
    "55007a": [0.5, 0.22],
    "55007b": [0.6, 0.2],
    55017: [0.55, 0.2],
  });
  Object.assign(FACE, {
    "v-absorb": [0.44, 0.17, 800, 800],
    "v-maw": [0.51, 0.12, 745, 1000],
    "v-hela": [0.41, 0.21, 667, 1000],
    "v-goblin": [0.25, 0.32, 556, 720],
    "v-venom": [0.38, 0.24, 474, 657],
    "v-stryfe": [0.5, 0.22, 659, 1000],
    "v-unus": [0.49, 0.1, 644, 840],
    "v-modok": [0.36, 0.26, 733, 1000],
    "v-kingpin": [0.51, 0.32, 700, 500],
    "v-shadow": [0.52, 0.22, 700, 500],
    "v-mojo": [0.42, 0.4, 474, 761],
    "v-enchant": [0.54, 0.34, 647, 1000],
  });
  const BX = (vc, vi, vm, ms, vsch, vatk, o) => ({
    ...base(),
    vc,
    vi,
    vm,
    ms,
    vsch,
    vatk,
    atts: [],
    sides: [],
    nohaz: 1,
    minions: [mi("01101", 3, 3, 1, { tag: "Guard", tagbg: "#fff" })],
    note: "",
    ...o,
  });
  const CELL = {
    "50105a": ["50105b", 2, 1],
    "50106a": ["50106b", 1, 1],
    "50107a": ["50107b", 2, 2],
    "50108a": ["50108b", 1, 3],
  };
  const spellTag = (s) => {
    s.perm = s.sp.map(([c, n]) => ({
      c,
      tag: n + " left",
      tagbg: n < 2 ? RED : "#fff",
      ...(n < 2 ? { tagfg: "#fff" } : {}),
    }));
    s.marks = s.sp.length ? [["perm", Math.min(...s.sp.map((x) => x[1])) + " left", RED, "#fff"]] : [];
  };
  Object.assign(GT, {
    boxa: {
      place: {
        t: "Places",
        say: "The Rise of Red Skull: Absorbing Man takes on the place he is in. Click the place for the next one.",
        st: () =>
          BX("04076", "v-absorb", "m-absorb", "04079b", 1, 2, {
            vil: { v: 9, max: 12 },
            thr: { v: 3, max: 9 },
            envs: [{ c: "04080", tag: "Where he is", tagbg: "#fff" }],
            dl: 4,
            marks: [["04079b", "4 delay"]],
            log: "Dense Forest: undefended hits cost 1 more",
          }),
        hot: Object.fromEntries(
          ["04080", "04081", "04082", "04083"].map((c) => [c, ["do:next", "A new place enters play"]]),
        ),
        do: {
          next(g) {
            const s = g.s,
              p = g.pos,
              L4 = ["04080", "04081", "04082", "04083"],
              o = s.envs[0].c,
              c = L4[(L4.indexOf(o) + 1) % 4];
            s.dl = s.dl > 5 ? 4 : s.dl + 1;
            s.envs = [{ c, tag: "Where he is", tagbg: "#fff" }];
            s.marks = [
              [
                "04079b",
                s.dl + " delay" + (s.dl > 4 && !g.ph ? ": places hit twice as hard" : ""),
                s.dl > 4 ? RED : AMB,
                s.dl > 4 ? "#fff" : INK,
              ],
            ];
            g.draw({ quiet: 1 });
            g.hide(c, 1500);
            g.fly(o, p[o], p.ek || p.ed, { hold: 0 });
            const t = g.fly(c, p.ed || p.ek, g.pos[c], { back: "encounter", t: 200 });
            g.land(c, t);
            g.end(() => {
              s.log = N[c] + " replaces " + N[o];
            });
          },
        },
      },
      spell: {
        t: "Spells",
        say: "The Mad Titan's Shadow: Ebony Maw's spells count down in front of you. Click Ebony Maw to activate him.",
        st: () => {
          const s = BX("21071", "v-maw", "m-maw", "21074b", 2, 1, {
            vil: { v: 11, max: 14 },
            thr: { v: 2, max: 8 },
            sp: [
              ["21079", 2],
              ["21078", 3],
              ["21077", 1],
            ],
            log: "Manipulation is about to go off",
          });
          spellTag(s);
          return s;
        },
        hot: {
          vil: ["do:tick", "Ebony Maw activates"],
          21071: ["do:tick", "Ebony Maw activates"],
          perm: ["do:see", "See the 3 spells"],
        },
        do: {
          see(g) {
            g.clear();
            g.fan(
              "Spells on you",
              "Each loses a counter when Ebony Maw activates",
              g.s.sp.map((x) => x[0]),
            );
          },
          tick(g) {
            const s = g.s;
            if (!s.sp.length) {
              Object.assign(s, g.d.st(g));
              return g.draw();
            }
            const p = { ...g.pos },
              off = s.sp.filter((x) => x[1] < 2),
              src = off[0] && (p[off[0][0]] || p.perm);
            s.sp = s.sp.map(([c, n]) => [c, n - 1]).filter((x) => x[1] > 0);
            spellTag(s);
            g.draw({ quiet: 1 });
            const me = g.L == "B" ? g.pos.hbar : g.pos[s.hero.c];
            s.sp.forEach(([c]) => g.pos[c] && g.land(c, 200));
            if (off[0]) {
              const c = off[0][0],
                w = { 21077: ["Confused!", "#7a3fa8"], 21079: ["-2 each!", RED], 21078: ["Stunned!", "#3aa655"] }[c];
              const t = g.fly(c, src, me);
              g.word(w[0], w[1], me, t - 80);
            }
            g.end(() => {
              s.log = off[0] ? N[off[0][0]] + " goes off" : "Every spell loses 1 counter";
            });
          },
        },
      },
      odin: {
        t: "Odin",
        say: "The Mad Titan's Shadow: Hela holds Odin under the main scheme. Click Hall of Nastrond to clear it and free him.",
        st: () =>
          BX("21136a", "v-hela", "m-hela", "21138b", 1, 2, {
            vil: { v: 10, max: 13 },
            thr: { v: 4, max: 10 },
            atts: ["21146"],
            sides: [{ c: "21141", v: 2 }],
            envs: [{ c: "21139a", tag: "Held captive", tagbg: RED, tagfg: "#fff" }],
            minions: [mi("21144", 5, 5, 3)],
            log: "Hela can't be beaten while she holds Odin",
          }),
        hot: { 21141: ["do:free", "Clear Hall of Nastrond"], "21139a": ["do:look", "Why Odin is here"] },
        do: {
          look(g) {
            if (g.s.free) return;
            g.ask = 1;
            g.clear();
            g.draw({ corner: 1 });
            g.tell("Odin is captive", "Clear the side schemes to free him. If he leaves play, you lose.");
          },
          free(g) {
            const s = g.s,
              p = { ...g.pos };
            s.sides = [];
            s.envs = [];
            s.free = 1;
            s.allies = [al("21139a", 6, 6, 2, 3, { tag: "Protect", tagbg: "#fff" }), ...s.allies.slice(0, 1)];
            g.draw({ quiet: 1 });
            g.hide("21139a", 1900);
            g.word("-2", "#2471b8", p["21141"], 0);
            const t = g.fly("21139a", p["21139a"], g.pos["21139a"], { t: 400 });
            g.word("Free!", HEAL, g.pos["21139a"], t - 60);
            g.end(() => {
              s.log = "Odin fights beside you";
            });
          },
        },
      },
      sky: {
        t: "The glider",
        say: "Sinister Motives: three main schemes at once. The glider shows where he is. Click Venom Goblin to move it.",
        st: () =>
          BX("27113", "v-goblin", "m-goblin", "27118a", 2, 2, {
            vil: { v: 13, max: 16 },
            thr: { v: 5, max: 12 },
            sides: [
              { c: "27117a", v: 4, max: 11 },
              { c: "27119a", v: 2, max: 10 },
            ],
            atts: ["27120"],
            gl: "27118a",
            marks: [["27118a", "Glider"]],
            log: "The glider is over Midtown",
          }),
        hot: { vil: ["do:glide", "Venom Goblin flies on"], 27113: ["do:glide", "Venom Goblin flies on"] },
        do: {
          glide(g) {
            const s = g.s,
              A3 = [["27118a", s.thr.v], ...s.sides.map((d) => [d.c, d.v])],
              to = A3.sort((a, b) => a[1] - b[1])[0][0],
              a = g.pos[s.gl],
              b = g.pos[to];
            if (A3[2][1] > 9) {
              Object.assign(s, g.d.st(g));
              return g.draw();
            }
            s.marks = [];
            g.draw({ quiet: 1 });
            const z = g.ph ? 54 : 92,
              e = g.put(
                box(
                  a[0] + a[2] / 2 - z / 2,
                  a[1] + a[3] / 2 - z / 2,
                  z,
                  z,
                  `z-index:60;border-radius:50%;overflow:hidden;box-shadow:0 0 0 3px ${AMB},0 10px 24px #000`,
                  faceImg("v-goblin", z, z, 0.5, 0.5, 1.5),
                ),
              );
            const dx = b[0] + b[2] / 2 - a[0] - a[2] / 2,
              dy = b[1] + b[3] / 2 - a[1] - a[3] / 2;
            g.go(
              e,
              [
                { transform: "none" },
                {
                  transform: `translate(${dx / 2}px,${dy / 2 - (g.ph ? -46 : -70)}px) rotate(-14deg) scale(1.2)`,
                  offset: 0.5,
                },
                { transform: `translate(${dx}px,${dy}px)`, offset: 0.88 },
                { transform: `translate(${dx}px,${dy}px) scale(.3)`, opacity: 0 },
              ],
              900,
              0,
              "ease-in-out",
              "forwards",
            );
            g.word("+2", RED, b, 820, 0.8);
            g.end(() => {
              s.gl = to;
              if (to == "27118a") s.thr = { ...s.thr, v: s.thr.v + 2 };
              else s.sides = s.sides.map((d) => (d.c == to ? { ...d, v: d.v + 2 } : d));
              s.marks = [[to, "Glider"]];
              s.log = "The glider is over " + N[to].replace(" Manhattan", "");
            });
          },
        },
      },
      bell: {
        t: (g) => (g.ph ? "The bell" : "The Bell Tower"),
        say: "Sinister Motives: put damage on the Bell Tower until it rings. Click the tower, then Venom.",
        st: () =>
          BX("27073", "v-venom", "m-venom", "27076b", 1, 3, {
            vil: { v: 15, max: 18 },
            thr: { v: 2, max: 10 },
            atts: ["27078"],
            envs: [{ c: "27077a", v: 2, max: 3, col: AMB, label: "chimes" }],
            log: "1 more chime and the bell rings",
          }),
        hot: {
          "27077a": ["do:ring", "Put 1 damage on the Bell Tower"],
          27073: ["do:hit", "Attack Venom"],
          vil: ["do:hit", "Attack Venom"],
        },
        do: {
          ring(g) {
            const s = g.s,
              b = g.pos["27077a"];
            s.envs = [{ c: "27077b", v: 3, max: 3, col: AMB, label: "chimes" }];
            g.draw({ quiet: 1 });
            g.spin("27077b", 200);
            g.glow("27077b", 420);
            g.word("Dong!", "#c98a12", b, 420, 1.1);
            g.end(() => {
              s.log = "The bell is ringing: Venom takes 1 more";
            });
          },
          hit(g) {
            const s = g.s,
              b = g.pos.vil || g.pos["27073"],
              r = s.envs[0].c == "27077b",
              n = r ? 3 : 2;
            g.draw({ quiet: 1 });
            g.word("-" + n, RED, b, 100);
            if (r) g.spin("27077b", 900);
            g.end(() => {
              s.vil = { ...s.vil, v: s.vil.v - n < 1 ? 18 : s.vil.v - n };
              if (r) s.envs = [{ c: "27077a", v: 2, max: 3, col: AMB, label: "chimes" }];
              s.log = r ? "Extra damage. The bell falls quiet" : "Venom takes 2";
            });
          },
        },
      },
      hope: {
        t: "Hope",
        say: "NeXt Evolution: a story ally to protect, and rewards you use once. Click Team Assembled to use it.",
        st: () =>
          BX("40163", "v-stryfe", "m-stryfe", "40166b", 2, 1, {
            vil: { v: 12, max: 15 },
            thr: { v: 5, max: 12 },
            sides: [{ c: "40168a", v: 6 }],
            minions: [mi("40174", 4, 4, 2, { tag: "Guard", tagbg: "#fff" })],
            allies: [al("40130", 3, 3, 2, 2, { tag: "Protect", tagbg: "#fff" })],
            envs: [{ c: "40190b", tag: "1 use left", tagbg: "#fff" }],
            log: "If Hope leaves play, you lose",
          }),
        hot: { "40190b": ["do:call", "Use Team Assembled"], 40130: ["do:why", "About Hope"] },
        do: {
          why(g) {
            g.ask = 1;
            g.clear();
            g.draw({ corner: 1 });
            g.tell("Hope Summers", "Her Thwart and Attack match yours. If she leaves play, you lose.");
          },
          call(g) {
            const s = g.s,
              p = { ...g.pos };
            s.envs = [];
            s.allies = [...s.allies, al("01084", 3, 3, 2, 1)];
            g.draw({ quiet: 1 });
            g.hide("01084", 1500);
            const t = g.fly("01084", p.pd || p.pk, g.pos["01084"], { back: "player" });
            g.word("Team up!", HEAL, p["40190b"], 0, 0.8);
            g.land("01084", t);
            g.end(() => {
              s.log = "Team Assembled is used up";
            });
          },
        },
      },
    },
    boxb: {
      miss: {
        t: "Missions",
        say: "Age of Apocalypse: allies can go on a side mission. Click Blink in your hand, or the mission itself.",
        st: () =>
          BX("45060", "v-unus", "m-unus", "45062b", 1, 2, {
            vil: { v: 13, max: 16 },
            thr: { v: 3, max: 8 },
            sides: [
              { c: "45071", v: 4 },
              { c: "45166a", v: 12 },
            ],
            at: ["45172"],
            tr: 1,
            marks: [["45166a", "1 ally · try 1 of 4"]],
            minions: [mi("45069", 2, 2, 2, { tag: "Guard", tagbg: "#fff" })],
            perm: [{ c: "45171a", tag: "Ready", tagbg: "#fff" }],
            hand: ["45173", "01003", "01005", "01061", "01088"],
            log: "Destiny is at the mission",
          }),
        hot: { h0: ["do:ask", "Play Blink"], "45166a": ["do:open", "Open the mission"] },
        do: {
          ask(g) {
            if (g.s.hand[0] != "45173") return;
            g.ask = 1;
            g.clear();
            g.draw({ corner: 1, actsOff: 1, ...(g.ph ? {} : { flip: "" }) });
            const b = (t, v) =>
              `<button type="button" data-v="do:${v}" style="height:46px;padding:0 12px;border:2px solid ${INK};background:${v == "go" ? INK : "#fff"};color:${v == "go" ? "#fff" : INK};${P};font-weight:800;font-size:13.5px;cursor:pointer">${t}</button>`;
            g.tell(
              "Send Blink?",
              g.ph ? "" : "Her card text is off at the mission",
              `<span style="display:flex;gap:6px;flex:none">${b("Mission", "go")}${b("With you", "stay")}</span>`,
            );
          },
          stay(g) {
            const s = g.s,
              p = g.pos.h0;
            g.ask = 0;
            s.hand = s.hand.slice(1);
            s.allies = [al("45173", 3, 3, 2, 2), ...s.allies.slice(0, 1)];
            g.draw({ quiet: 1 });
            g.hide("45173", 1500);
            const t = g.fly("45173", p, g.pos["45173"]);
            g.land("45173", t);
            g.end(() => {
              s.log = "Blink stays with you";
            });
          },
          go(g) {
            const s = g.s,
              p = g.pos.h0;
            g.ask = 0;
            s.hand = s.hand.slice(1);
            s.at = [...s.at, "45173"];
            g.draw({ quiet: 1 });
            const t = g.fly("45173", p, g.pos["45166a"]);
            g.land("45166a", t);
            g.end(() => {
              s.marks = [["45166a", s.at.length + ` allies · try ${s.tr} of 4`]];
              s.log = "Blink joins the mission";
            });
          },
          open(g) {
            g.clear();
            g.fan(
              "The mission",
              g.ph
                ? `Try ${g.s.tr} of 4. Sugar Man guards it`
                : `Try ${g.s.tr} of 4. Sugar Man guards it, and nobody can thwart it from the table`,
              ["45182b", ...g.s.at],
              `<button type="button" data-v="do:try" style="height:46px;padding:0 12px;border:2px solid ${INK};background:${RED};color:#fff;${P};font-weight:800;font-size:13px;cursor:pointer">${g.ph ? "Try it" : "Make an attempt"}</button>`,
            );
          },
          try(g) {
            const s = g.s;
            g.ask = 0;
            g.clear();
            const n = s.at.length * 3;
            g.draw({ quiet: 1 });
            g.word("-" + n, "#2471b8", g.pos["45166a"], 200);
            g.end(() => {
              const m = s.sides[1];
              if (m.v - n < 1 || s.tr > 3) {
                Object.assign(s, g.d.st(g));
                return;
              }
              s.sides = [s.sides[0], { ...m, v: m.v - n }];
              s.tr++;
              s.marks = [
                [
                  "45166a",
                  `${s.at.length} all${s.at.length > 1 ? "ies" : "y"} · try ${s.tr} of 4`,
                  s.tr > 3 ? RED : AMB,
                  s.tr > 3 ? "#fff" : INK,
                ],
              ];
              s.log = `The mission: ${n} threat removed`;
            });
          },
        },
      },
      cell: {
        t: "Cells",
        say: "Agents of S.H.I.E.L.D.: four holding cells, each with its locks. Click a cell to remove one.",
        st: () =>
          BX("50103a", "v-modok", "m-modok", "50104b", 1, 2, {
            vil: { v: 7, max: 10 },
            thr: { v: 3, max: 7 },
            envs: ["50105a", "50106a", "50107a", "50108a"].map((c, i) => ({
              c,
              v: [1, 2, 2, 1][i],
              max: 2,
              col: AMB,
              label: "",
            })),
            minions: [mi("50113", 5, 5, 1)],
            allies: [al("01002", 2, 2, 1, 1)],
            log: "Open every cell to beat M.O.D.O.K.",
          }),
        hot: Object.fromEntries(Object.keys(CELL).map((c) => [c, ["do:" + c, "Remove 1 lock"]])),
        do: Object.fromEntries(
          Object.keys(CELL).map((c) => [
            c,
            (g) => {
              const s = g.s,
                p = { ...g.pos },
                e = s.envs.find((x) => x.c == c);
              if (e.v > 1) {
                s.envs = s.envs.map((x) => (x == e ? { ...x, v: 1 } : x));
                g.draw({ quiet: 1 });
                g.word("Click!", "#c98a12", p[c], 0, 0.7);
                return g.end(() => {
                  s.log = "1 lock left on that cell";
                });
              }
              const [n, t, a] = CELL[c];
              s.envs = s.envs.filter((x) => x != e);
              s.allies = [...s.allies.slice(-2), al(n, 5, 5, t, a)];
              g.draw({ quiet: 1 });
              g.hide(n, 1500);
              const d = g.fly(n, p[c], g.pos[n]);
              g.word("Free!", HEAL, g.pos[n], d - 60, 0.9);
              g.end(() => {
                s.log = N[n] + " joins you";
                if (!s.envs.length) Object.assign(s, g.d.st(g));
              });
            },
          ]),
        ),
      },
      roof: {
        t: (g) => (g.ph ? "Rooftops" : "Street and rooftop"),
        say: "Shadowland: you and the villain are each on the street or the rooftop. Click your place to move.",
        st: () =>
          BX("65013a", "v-shadow", "m-shadow", "65001b", 2, 2, {
            vil: { v: 10, max: 13 },
            thr: { v: 4, max: 7 },
            envs: [
              { c: "65003b", tag: "Villain", tagbg: RED, tagfg: "#fff" },
              { c: "65004a", tag: "You", tagbg: HEAL, tagfg: "#fff" },
            ],
            marks: [["65001b", "Locked", RED, "#fff"]],
            minions: [mi("01101", 3, 3, 1)],
            log: "Apart: the main scheme can't be thwarted",
          }),
        hot: { "65004a": ["do:up", "Climb to the rooftop"], "65004b": ["do:up", "Drop to the street"] },
        do: {
          up(g) {
            const s = g.s,
              up = s.envs[1].c == "65004a",
              c = up ? "65004b" : "65004a";
            s.envs = [s.envs[0], { ...s.envs[1], c }];
            s.marks = up ? [] : [["65001b", "Locked", RED, "#fff"]];
            g.draw({ quiet: 1 });
            g.spin(c, 0);
            g.word(up ? "Up!" : "Down!", up ? HEAL : "#5a4a86", g.pos[c], 260, 0.9);
            g.end(() => {
              s.log = up ? "Same place: everyone gets +1 attack" : "Apart: the main scheme can't be thwarted";
            });
          },
        },
      },
      bugle: {
        t: (g) => (g.ph ? "Kingpin" : "Public Support"),
        say: "Fear No Evil: Kingpin can't be hurt until the city turns on him. Click the minion to beat it.",
        st: () =>
          BX("60159a", "v-kingpin", "m-kingpin", "60161b", 2, 1, {
            vil: { v: 14, max: 14 },
            thr: { v: 6, max: 15 },
            envs: [{ c: "60163a", v: 3, max: 4, col: AMB, label: "support" }],
            marks: [
              ["60159a", "Can't be hurt", "#fff"],
              ["vil", "Can't be hurt", "#fff"],
              ["perm", "8 left", "#fff"],
            ],
            perm: [
              { c: "60153", tag: "3 left", tagbg: "#fff" },
              { c: "60154", tag: "2 left", tagbg: "#fff" },
              { c: "60156", tag: "3 left", tagbg: "#fff" },
            ],
            log: "1 more support and Kingpin is exposed",
          }),
        hot: { "01101": ["do:beat", "Beat the Hydra Mercenary"], perm: ["do:staff", "See your Daily Bugle staff"] },
        do: {
          staff(g) {
            g.clear();
            g.fan("Daily Bugle staff", "Each has a few uses. They come with you through the campaign", [
              "60153",
              "60154",
              "60156",
            ]);
          },
          beat(g) {
            const s = g.s,
              m = g.pos["01101"];
            if (!s.minions.length) return;
            s.minions = [{ ...s.minions[0], gone: 1 }];
            s.envs = [{ ...s.envs[0], v: 4 }];
            g.draw({ quiet: 1 });
            g.word("-3", RED, m, 0);
            g.word("+1", "#c98a12", g.pos["60163a"], 650, 0.8);
            g.after(() => {
              g.clear();
              s.minions = [];
              s.vc = "60159b";
              s.ms = "60162b";
              s.thr = { v: 0, max: 9 };
              s.vatk = 3;
              s.envs = [{ c: "60163b", tag: "High", tagbg: "#fff" }];
              s.marks = [["perm", "8 left", "#fff"]];
              s.log = "The city turns on Kingpin. Now he can be hurt";
              g.draw({ quiet: 1 });
              ["60159b", "60162b", "60163b"].forEach((k, i) => g.spin(k, i * 160));
              g.word("Exposed!", RED, g.pos["60159b"] || g.pos.vil, 420, 1);
              g.after(() => {
                g.clear();
                g.draw();
              });
            });
            if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
              g.skip();
              g.skip();
            }
          },
        },
      },
      show: {
        t: "The show",
        say: "MojoMania: the show in play changes the rules. Click the wheel to spin for the next one.",
        st: () =>
          BX("39022", "v-mojo", "m-mojo", "39025b", 1, 2, {
            vil: { v: 12, max: 15 },
            thr: { v: 4, max: 10 },
            hero: { ...base().hero, tag: "2 threat", tagbg: AMB },
            envs: [
              { c: "39066", tag: "On now", tagbg: "#fff" },
              { c: "39026b", tag: "Next show", tagbg: AMB },
            ],
            allies: [al("01002", 2, 2, 1, 1, { tag: "1 threat", tagbg: AMB }), al("01059", 3, 3, 2, 2)],
            log: "Western: every hit does 1 more damage",
          }),
        hot: { "39026b": ["do:spin", "Spin the wheel"] },
        do: {
          spin(g) {
            const s = g.s,
              L5 = ["39066", "39053", "39035", "39041"],
              o = s.envs[0].c,
              c = L5[(L5.indexOf(o) + 1) % 4],
              p = { ...g.pos },
              w = p["39026b"];
            s.envs = [{ c, tag: "On now", tagbg: "#fff" }, s.envs[1]];
            g.draw({ quiet: 1 });
            g.hide(c, 2300);
            const z = g.ph ? 150 : 260,
              e = g.put(
                box(
                  g.W / 2 - z / 2,
                  g.H * 0.36 - z / 2,
                  z,
                  z,
                  `z-index:74;border-radius:50%;opacity:0;pointer-events:none;overflow:hidden;box-shadow:0 0 0 5px ${INK},0 0 0 9px ${AMB},0 24px 60px #000`,
                  art("39026b", 0, 0, z, z),
                ),
              );
            g.go(
              e,
              [
                { opacity: 0, transform: "scale(.2) rotate(0)" },
                { opacity: 1, transform: "scale(1) rotate(300deg)", offset: 0.3 },
                { opacity: 1, transform: "scale(1) rotate(1080deg)", offset: 0.85 },
                { opacity: 0, transform: "scale(1.2) rotate(1080deg)" },
              ],
              1300,
              0,
              "cubic-bezier(.2,.6,.3,1)",
              "none",
            );
            const t = g.fly(c, [g.W / 2 - 40, g.H * 0.36 - 50, 80, 110], g.pos[c], { t: 1050 });
            g.land(c, t);
            g.end(() => {
              s.log = {
                39066: "Western: every hit does 1 more damage",
                39053: "Sci-fi: minions and allies start tough",
                39035: "Crime: your side gets +1 thwart",
                39041: "Fantasy: you hold 1 more card",
              }[c];
            });
          },
        },
      },
      charm: {
        t: "Charms",
        say: "Trickster Takeover: a card on you fills up and flips. Click it to add the fifth charm.",
        st: () =>
          BX("55001", "v-enchant", "m-enchant", "55004b", 2, 1, {
            vil: { v: 11, max: 14 },
            thr: { v: 3, max: 8 },
            hero: { ...base().hero, tag: "Defiant", tagbg: "#fff" },
            perm: [{ c: "55007a", tag: "4 of 5", tagbg: AMB }],
            minions: [mi("55017", 3, 3, 1)],
            log: "1 more charm and you are enthralled",
          }),
        hot: Object.fromEntries(["perm", "55007a", "55007b"].map((k) => [k, ["do:one", "Add 1 charm"]])),
        do: {
          one(g) {
            const s = g.s;
            if (s.perm[0].c == "55007b") {
              Object.assign(s, g.d.st(g));
              return g.draw();
            }
            s.perm = [{ c: "55007b", tag: "Flipped", tagbg: "#7be07a" }];
            s.hero = { ...s.hero, tag: "Enthralled", tagbg: "#7be07a" };
            g.draw({ quiet: 1 });
            const k = g.pos.perm ? "perm" : "55007b",
              v = g.put(
                box(
                  0,
                  0,
                  g.W,
                  g.H,
                  "z-index:50;pointer-events:none;opacity:0;background:radial-gradient(circle,#0000 30%,#2f9a3acc)",
                ),
              );
            g.go(v, [{ opacity: 0 }, { opacity: 1, offset: 0.4 }, { opacity: 0 }], 1200, 0, "linear", "none");
            g.spin(k, 120);
            g.word("Enthralled!", "#2f8a3a", [g.W / 2 - 60, g.H * 0.4, 120, 60], 250, g.ph ? 0.8 : 1);
            g.end(() => {
              s.log = "Enthralled: her cards hit you harder";
            });
          },
        },
      },
    },
  });
  GX.prototype.a_do = function (k) {
    const f = this.d.do && this.d.do[k];
    f && f(this);
  };
  GX.prototype.spin = function (k, t) {
    const e = this.q(k);
    if (e)
      this.go(
        e,
        [
          { transform: "none" },
          { transform: "scaleX(.03)", offset: 0.45 },
          { transform: "scaleX(.03)", offset: 0.55 },
          { transform: "none" },
        ],
        420,
        t,
        "linear",
        "none",
      );
  };

  // ---- playing online: whose turn, chat, ready check, requests, host change, replay
  const RM = (a = [], on = -1, show = 0) => MATES.map((m, i) => ({ ...m, say: a[i] || "Waiting", on: i == on, show }));
  const WHO = ["Ava", "Ben", "Cal"];
  const ON = (o) => ({ ...SPID(), room: 1, rolled: 1, mates: RM(), log: "Cal played Pepper Potts", unread: 0, ...o });
  const RPS = [
      ["Round 3 begins", 14, 5, 10, "Your turn"],
      ["Black Cat thwarted The Break-In! for 1", 14, 4, 10, "Your turn"],
      ["You attacked Rhino for 2", 12, 4, 10, "Your turn"],
      ["Jessica Jones attacked Rhino for 3", 9, 4, 10, "Your turn"],
      ["The villain phase begins", 9, 5, 10, "Villain phase"],
      ["Rhino attacked you for 3", 9, 5, 7, "Villain phase"],
      ["Round 4 begins", 9, 5, 7, "Your turn"],
      ["You attacked Rhino for 2", 7, 5, 7, "Your turn"],
    ],
    RPM = [0, 4, 6];
  GT.online = {
    turn: {
      t: (g) => (g.ph ? "Turn" : "Whose turn"),
      say: "Press End turn. The next player lights up, and the top bar says who everyone waits for.",
      st: () => ON({}),
      over: (g) => {
        g.room();
        g.endHot();
      },
    },
    ready: {
      t: (g) => (g.ph ? "Ready" : "Ready check"),
      say: "A question from the table goes where the log is, so it never covers a card.",
      st: () => ON({}),
      over: (g) => {
        g.room();
        if (!g.ans)
          g.strip(
            "Ava asks: ready to play?",
            "30 seconds to answer",
            [
              ["yes", "Ready", 1],
              ["nyet", "Not yet"],
            ],
            30,
          );
      },
    },
    ask: {
      t: (g) => (g.ph ? "Ask" : "Requests"),
      say: "You are the host here. A teammate asks to take a move back.",
      st: () =>
        ON({
          log: "She-Hulk attacked Rhino for 3",
          mates: RM(["Waiting", "Their turn"], 1),
          phase: "Ben's turn",
          actsOff: 1,
          end: "Waiting",
        }),
      over: (g) => {
        g.room();
        g.quietEnd();
        if (!g.ans)
          g.strip("Ben asks to undo", "The attack on Rhino", [
            ["allow", "Allow", 1],
            ["deny", "No"],
          ]);
      },
    },
    chat: {
      t: "Chat",
      say: "A new message shows for a moment. Open the chat to answer. Drag it anywhere.",
      st: () =>
        ON({
          unread: 1,
          msgs: [
            ["Ava", "I can take the next attack"],
            ["You", "Thanks, I need one more turn"],
            ["Cal", "I have a stun ready for Sandman"],
          ],
        }),
      over: (g) => {
        g.room();
        if (!g.ans) g.strip("Cal wrote", "I have a stun ready for Sandman", [["chat", "Open", 1]]);
      },
    },
    host: {
      t: (g) => (g.ph ? "Host" : "Host leaves"),
      say: "If the host leaves, anyone seated can take over and the game carries on.",
      st: () => ON({ mates: RM(["Away"], -1, 1), phase: "Host away", actsOff: 1, end: "Waiting" }),
      over: (g) => {
        g.room();
        g.quietEnd();
        if (!g.ans) g.strip("The host left", "Take over within 12 seconds", [["take", "Host", 1]], 12);
      },
    },
    replay: {
      t: "Replay",
      say: "Watching a game back. The buttons sit where your action buttons were.",
      st: (g) => g.rs(g.ri ?? 3),
      over: (g) => g.rbar(),
    },
  };
  const ICO = (d, k = 20) =>
    `<svg width="${k}" height="${k}" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" style="display:block">${d}</svg>`;
  const IC = {
    chat: '<path d="M2 3h16v11H9l-5 4v-4H2z"/>',
    eye: '<path d="M10 4C5 4 2 10 2 10s3 6 8 6 8-6 8-6-3-6-8-6zm0 9.5A3.5 3.5 0 1 1 10 6.500a3.500 3.500 0 0 1 0 7z"/>',
    pm: '<path d="M3 3h3v14H3zM17 3v14L7 10z"/>',
    nm: '<path d="M14 3h3v14h-3zM3 3v14l10-7z"/>',
    bk: '<path d="M14 3v14L4 10z"/>',
    fw: '<path d="M6 3v14l10-7z"/>',
    play: '<path d="M4 2v16l14-8z"/>',
    pause: '<path d="M4 3h4v14H4zM12 3h4v14h-4z"/>',
  };
  const hero0 = GX.prototype.hero;
  Object.assign(GX.prototype, {
    hero(h) {
      clearTimeout(this.tm);
      this.ans = 0;
      this.playing = 0;
      this.ri = 3;
      this.chatOn = 0;
      return hero0.call(this, h);
    },
    room() {
      const { W, ph } = this,
        s = this.s;
      this.mates();
      const u = s.unread,
        bd = u
          ? `<span style="position:absolute;right:${ph ? -2 : -7}px;top:${ph ? -6 : -5}px;min-width:19px;height:19px;border-radius:10px;background:${RED};color:#fff;font:800 12px/19px 'Public Sans',Arial,sans-serif;text-align:center;box-shadow:0 0 0 2px ${INK}">${u}</span>`
          : "";
      this.put(
        box(
          ph ? W - 52 : 346,
          ph ? 40 : 7,
          ph ? 44 : 82,
          ph ? 36 : 34,
          `z-index:43;background:${INK};border:${ph ? 1.5 : 2}px solid #ffffff66;border-radius:7px;color:#fff;${P};font-weight:800;font-size:13px;display:flex;align-items:center;justify-content:center;gap:6px;cursor:pointer;padding:0`,
          ICO(IC.chat, ph ? 19 : 16) + (ph ? "" : "Chat") + bd,
          "button",
          `type="button" data-k="chat" data-v="chat" aria-label="Chat${u ? ", " + u + " new" : ""}"`,
        ),
      );
      if (!ph)
        this.put(
          box(
            436,
            7,
            48,
            34,
            "z-index:20;display:flex;align-items:center;gap:5px;color:#fff;font-weight:800;font-size:13px",
            ICO(IC.eye, 17) + "2",
            "div",
            'role="img" aria-label="2 people watching"',
          ),
        );
    },
    // questions and news: where the log is on desktop, over the teammates' tags on phones
    strip(t, sub, bs = [], secs) {
      const { W, ph } = this;
      const b = bs
        .map(
          ([v, l, m]) =>
            `<button type="button" data-v="${v}" style="flex:none;height:${ph ? 36 : 30}px;padding:0 ${ph ? 10 : 13}px;border:2px solid ${INK};background:${m ? INK : "transparent"};color:${m ? "#fff" : INK};${P};font-weight:800;font-size:13px;cursor:pointer;white-space:nowrap">${l}</button>`,
        )
        .join("");
      const e = this.put(
        box(
          ph ? 6 : W / 2 - 230,
          ph ? 37 : 4,
          ph ? W - 64 : 460,
          ph ? 43 : 40,
          `z-index:44;background:${AMB};color:${INK};border:2px solid ${INK};box-shadow:0 0 0 2px ${AMB};box-sizing:border-box;display:flex;align-items:center;gap:6px;padding:0 ${ph ? 3 : 5}px 0 ${ph ? 8 : 12}px;overflow:hidden`,
          `<div style="flex:1;min-width:0;line-height:1.15"><b style="display:block;font-weight:800;font-size:${ph ? 13 : 14}px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${t}</b><span style="display:block;font-weight:600;font-size:${ph ? 11.5 : 12}px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${sub}</span></div>${b}${secs ? `<i data-cd="1" style="position:absolute;left:0;bottom:0;height:4px;width:100%;background:${RED};transform-origin:0 50%"></i>` : ""}`,
          "div",
          'data-k="strip" role="status"',
        ),
      );
      if (secs) {
        const a = e
          .querySelector("[data-cd]")
          .animate([{ transform: "none" }, { transform: "scaleX(0)" }], { duration: secs * 1e3, fill: "forwards" });
        a.onfinish = () => {
          if (e.isConnected) this.news("Time's up", "Nobody answered");
        };
      }
      if (!this.shown || this.shown != t) {
        this.shown = t;
        e.animate([{ transform: "translateY(-120%)" }, { transform: "none" }], {
          duration: matchMedia("(prefers-reduced-motion: reduce)").matches ? 1 : 260,
          easing: "cubic-bezier(.2,.8,.3,1)",
        });
      }
      return e;
    },
    news(t, sub, bs, secs) {
      this.ans = 1;
      this.shown = 0;
      this.clear();
      this.draw();
      this.strip(t, sub, bs);
    },
    endB() {
      return (
        [...(this.q("end")?.querySelectorAll("button") || [])].pop() &&
        [...this.q("end").querySelectorAll("button")].find((b) => /^(End|Waiting)/.test(b.textContent.trim()))
      );
    },
    endHot() {
      const b = this.endB();
      if (!b || this.s.end == "Waiting") return this.quietEnd();
      Object.assign(b.style, {
        pointerEvents: "auto",
        cursor: "pointer",
        outline: `3px solid ${AMB}`,
        outlineOffset: "2px",
      });
      b.dataset.v = "et";
    },
    quietEnd() {
      const b = this.endB();
      if (b) {
        b.style.filter = "grayscale(1) brightness(.6)";
        b.setAttribute("aria-disabled", "true");
      }
    },
    pass(i, then) {
      const s = this.s;
      s.mates = RM(i < 0 ? [] : [0, 1, 2].map((j) => (j == i ? "Their turn" : "Waiting")), i);
      s.phase = i < 0 ? "Your turn" : WHO[i] + "'s turn";
      s.actsOff = i >= 0;
      s.end = i < 0 ? "End turn" : "Waiting";
      this.clear();
      this.draw();
      const e = i < 0 ? this.endB() : this.pg.querySelector(`[data-mt="${i}"]`);
      this.go(e, [{ scale: 1 }, { scale: 1.25, offset: 0.35 }, { scale: 1 }], 480, 0, "ease-out", "none");
      this.after(() => {
        this.clear();
        then && then();
      });
      this.rm();
    },
    rm() {
      if (matchMedia("(prefers-reduced-motion: reduce)").matches) this.skip();
    },
    wait(ms, f) {
      this.go(this.pg, [{ opacity: 1 }, { opacity: 1 }], ms, 0, "linear", "none");
      this.after(() => {
        this.clear();
        f();
      });
    },
    a_et() {
      this.s.log = "You ended your turn";
      this.pass(0, () =>
        this.wait(700, () => {
          this.s.vil = { ...this.s.vil, v: 7 };
          this.s.log = "Captain Marvel attacked Rhino for 2";
          this.draw();
          this.word("-2", RED, this.pos.vil, 0, 0.7);
          this.after(() => {
            this.clear();
            this.s.log = "Ava ended their turn";
            this.pass(1, () =>
              this.wait(700, () => {
                this.s.log = "Ben ended their turn";
                this.pass(2);
              }),
            );
          });
          this.rm();
        }),
      );
    },
    a_yes() {
      const s = this.s;
      this.ans = 1;
      s.mates = RM(["Ready", "Waiting", "Ready"], -1, 1);
      s.log = "3 of 4 ready";
      this.clear();
      this.draw();
      this.wait(900, () => {
        s.mates = RM(["Ready", "Ready", "Ready"], -1, 1);
        s.log = "Everyone is ready";
        this.draw();
        const e = this.pg.querySelector('[data-mt="1"]');
        this.go(e, [{ scale: 1 }, { scale: 1.2, offset: 0.4 }, { scale: 1 }], 380, 0, "ease-out", "none");
        this.after(() => this.clear());
      });
    },
    a_nyet() {
      this.s.mates = RM(["Ready", "Ready", "Ready"], -1, 1);
      this.s.log = "You said Not yet";
      this.news("You said: Not yet", "3 of 4 ready", [["yes2", "Ready now", 1]]);
    },
    a_yes2() {
      this.ans = 1;
      this.s.log = "Everyone is ready";
      this.clear();
      this.draw();
    },
    a_allow() {
      const s = this.s;
      this.ans = 1;
      s.vil = { ...s.vil, v: 12 };
      s.log = "Ben's attack was taken back";
      this.clear();
      this.draw();
      this.word("+3", HEAL, this.pos.vil, 0, 0.7);
      this.after(() => this.clear());
      this.rm();
    },
    a_deny() {
      this.ans = 1;
      this.s.log = "You said no to Ben";
      this.clear();
      this.draw();
    },
    a_take() {
      const s = this.s;
      s.mates = RM(["Away"], -1, 1);
      s.phase = "Your turn";
      s.actsOff = 0;
      s.end = "End turn";
      s.log = "You are hosting now";
      this.ans = 1;
      this.clear();
      this.draw();
      this.go(this.q("top"), [{ opacity: 0.4 }, { opacity: 1 }], 300);
      this.after(() => this.clear());
    },
    a_chat() {
      const { W, H, ph, sm } = this,
        s = this.s,
        o = this.chatOn;
      this.ans = 1;
      s.unread = 0;
      this.clear();
      this.draw();
      this.ask = 1;
      this.chatOn = 1;
      s.msgs = s.msgs || [["Ava", "Ready when you are"]];
      const w = ph ? W : 360,
        h = ph ? (sm ? 330 : 400) : 420;
      const e = this.put(
        box(
          ph ? 0 : 24,
          ph ? H - h : H - h - 8,
          w,
          h,
          `z-index:80;background:${PAPER};color:${INK};border:3px solid ${INK};box-shadow:0 10px 30px #000b;box-sizing:border-box;display:flex;flex-direction:column`,
          `<div data-hd="1" style="${ph ? "" : "cursor:move;touch-action:none;"}display:flex;align-items:center;gap:8px;padding:8px 8px 8px 12px;border-bottom:2px solid ${INK}"><b style="${B};font-weight:400;font-size:24px;flex:1">Chat</b><span style="display:flex;gap:5px;align-items:center;font-weight:700;font-size:13px">${ICO(IC.eye, 16)}2 watching</span>${ph ? "" : `<button type="button" data-v="chatx" style="height:34px;padding:0 10px;border:2px solid ${INK};background:transparent;color:${INK};${P};font-weight:800;font-size:13px;cursor:pointer">Pop out</button>`}<button type="button" data-v="chatx" style="height:${ph ? 40 : 34}px;padding:0 14px;border:2px solid ${INK};background:transparent;color:${INK};${P};font-weight:800;font-size:13px;cursor:pointer">Close</button></div><div style="flex:1;overflow:auto;padding:10px 12px;display:flex;flex-direction:column;gap:8px;justify-content:flex-end">${s.msgs.map(([a, m]) => `<div style="align-self:${a == "You" ? "flex-end" : "flex-start"};max-width:82%;background:${a == "You" ? INK : "#fff"};color:${a == "You" ? "#fff" : INK};border:2px solid ${INK};border-radius:8px;padding:5px 10px;font-weight:600;font-size:14.5px;line-height:1.3"><b style="display:block;font-size:12px;font-weight:800">${a}</b>${m.replace(/[<&]/g, (c) => (c == "<" ? "&lt;" : "&amp;"))}</div>`).join("")}</div><form style="display:flex;gap:6px;padding:8px;border-top:2px solid ${INK};margin:0"><input aria-label="Message" placeholder="Say something" maxlength="200" style="flex:1;min-width:0;height:42px;border:2px solid ${INK};background:#fff;color:${INK};padding:0 10px;font:600 16px 'Public Sans',Arial,sans-serif;box-sizing:border-box"><button type="submit" style="height:42px;padding:0 16px;border:0;background:${INK};color:#fff;${P};font-weight:800;font-size:14px;cursor:pointer">Send</button></form>`,
          "div",
          'role="dialog" aria-label="Chat"',
        ),
      );
      if (!ph) {
        const at = this.cp;
        if (at) {
          e.style.left = at[0] + "px";
          e.style.top = at[1] + "px";
        }
        const hd = e.querySelector("[data-hd]");
        hd.addEventListener("pointerdown", (v) => {
          if (v.target.closest("button")) return;
          const k = W / this.pg.getBoundingClientRect().width,
            x0 = e.offsetLeft - v.clientX * k,
            y0 = e.offsetTop - v.clientY * k;
          hd.setPointerCapture(v.pointerId);
          hd.onpointermove = (m) => {
            this.cp = [
              Math.max(0, Math.min(W - w, x0 + m.clientX * k)),
              Math.max(48, Math.min(H - h, y0 + m.clientY * k)),
            ];
            e.style.left = this.cp[0] + "px";
            e.style.top = this.cp[1] + "px";
          };
          hd.onpointerup = () => {
            hd.onpointermove = null;
          };
        });
      }
      e.querySelector("input").addEventListener("keydown", (v) => {
        if (v.key == "Escape") this.act("chatx");
      });
      e.querySelector("form").addEventListener("submit", (v) => {
        v.preventDefault();
        const t = e.querySelector("input").value.trim();
        if (t) {
          s.msgs = [...s.msgs, ["You", t]].slice(-5);
          this.a_chat();
          this.pg.querySelector("form input")?.focus();
        }
      });
      if (!o) {
        this.go(
          e,
          [
            { transform: ph ? "translateY(100%)" : "translateY(30px)", opacity: ph ? 1 : 0 },
            { transform: "none", opacity: 1 },
          ],
          260,
        );
        this.after(() => this.clear());
        this.rm();
      }
    },
    a_chatx() {
      this.chatOn = 0;
      this.ask = 0;
      this.clear();
      this.draw();
    },
    // ---- watching a game back
    rs(i) {
      const [log, v, t, hv, phase] = RPS[i],
        b = SPID();
      return {
        ...b,
        hero: { ...b.hero, v: hv },
        vil: { ...b.vil, v },
        thr: { ...b.thr, v: t },
        phase,
        log,
        corner: 1,
        acts: [],
        flip: "",
        rd: i > 5 ? 4 : 3,
      };
    },
    rbar() {
      const { W, H, ph, sm } = this,
        i = this.ri,
        n = RPS.length - 1,
        z = ph ? 84 : 58,
        x = (v, l, ic, w) =>
          `<button type="button" data-v="${v}" aria-label="${l}" style="flex:none;width:${w}px;height:${ph ? 44 : 42}px;border:2px solid ${v == "rp" ? "#fff" : "#ffffff55"};border-radius:7px;background:${v == "rp" ? RED : "#2a2521"};color:#fff;display:flex;align-items:center;justify-content:center;padding:0;cursor:pointer;${P};font-weight:800;font-size:13px">${ic}</button>`,
        w = ph ? (sm ? 41 : 46) : 46;
      const L_ =
          x("rj:-1", "Previous round or phase", ICO(IC.pm), w) +
          x("rk:-1", "Back one step", ICO(IC.bk), w) +
          x("rp", this.playing ? "Pause" : "Play", ICO(this.playing ? IC.pause : IC.play), ph ? w + 8 : 60) +
          x("rk:1", "Forward one step", ICO(IC.fw), w) +
          x("rj:1", "Next round or phase", ICO(IC.nm), w) +
          x("rv", "Speed " + (this.sp || 1) + " times", (this.sp || 1) + "x", w),
        R_ = ph
          ? x("rx", "Exit", "Exit", sm ? 54 : 60)
          : x("rq", "Share", "Share", 74) + x("rq", "Export replay", "Export", 74) + x("rx", "Exit", "Exit", 62);
      const seek = `<div data-seek="1" style="flex:1;min-width:0;height:${ph ? 26 : 42}px;position:relative;cursor:pointer;${ph ? "width:100%;" : ""}"><div style="position:absolute;left:0;right:0;top:50%;margin-top:-4px;height:8px;border-radius:4px;background:#5d564d"></div><div style="position:absolute;left:0;top:50%;margin-top:-4px;height:8px;border-radius:4px;background:${AMB};width:${(i / n) * 100}%"></div>${RPM.map((m) => `<span style="position:absolute;left:calc(${(m / n) * 100}% - 2px);top:50%;margin-top:-9px;width:4px;height:18px;background:#fff;border-radius:2px"></span>`).join("")}<span style="position:absolute;left:calc(${(i / n) * 100}% - 9px);top:50%;margin-top:-9px;width:18px;height:18px;border-radius:50%;background:${AMB};box-shadow:0 0 0 3px ${INK}"></span></div>`,
        lb = `<span style="flex:none;font-weight:800;font-size:13px;white-space:nowrap">Step ${i + 1} of ${n + 1}</span>`;
      const e = this.put(
        box(
          0,
          H - z,
          W,
          z,
          `z-index:60;background:${INK};color:#fff;border-top:3px solid ${AMB};box-sizing:border-box;display:flex;${ph ? "flex-direction:column;justify-content:center;gap:3px;padding:0 10px" : "align-items:center;gap:7px;padding:0 24px"}`,
          ph
            ? `<div style="display:flex;gap:16px;align-items:center;padding-left:9px">${seek}${lb}</div><div style="display:flex;gap:5px">${L_}<span style="flex:1"></span>${R_}</div>`
            : L_ + `<span style="width:14px"></span>${seek}<span style="width:10px"></span>${lb}` + R_,
          "div",
          'data-k="rbar" role="toolbar" aria-label="Replay"',
        ),
      );
      const k = e.querySelector("[data-seek]"),
        at = (v) => {
          const b = k.getBoundingClientRect();
          this.playing = 0;
          this.seek(Math.round(Math.max(0, Math.min(1, (v.clientX - b.left) / b.width)) * n));
        };
      k.addEventListener("click", at);
    },
    seek(i, anim) {
      clearTimeout(this.tm);
      const n = RPS.length - 1,
        o = this.ri;
      this.ri = i = Math.max(0, Math.min(n, i));
      if (i == n) this.playing = 0;
      this.clear();
      this.s = this.rs(i);
      this.draw();
      if (anim && i == o + 1) {
        const a = RPS[o],
          b = RPS[i];
        if (a[1] != b[1]) this.word("-" + (a[1] - b[1]), RED, this.pos.vil, 0, 0.7);
        else if (a[3] != b[3])
          this.word(
            "-" + (a[3] - b[3]),
            RED,
            this.pos[this.L == "B" ? "hero" : this.s.hero.c] || this.pos.hero,
            0,
            0.7,
          );
        else if (a[2] != b[2])
          this.word(
            (b[2] > a[2] ? "+" : "-") + Math.abs(a[2] - b[2]),
            b[2] > a[2] ? RED : "#2471b8",
            this.pos["01097"],
            0,
            0.7,
          );
        if (this.an.length) {
          this.after(() => this.clear());
          this.rm();
        }
      }
      if (this.playing)
        this.tm = setTimeout(
          () => {
            if (this.h == "replay" && this.playing && this.pg.isConnected) this.seek(this.ri + 1, 1);
          },
          1500 / (this.sp || 1),
        );
    },
    a_rp() {
      this.playing = !this.playing;
      if (this.playing) return this.seek(this.ri >= RPS.length - 1 ? 0 : this.ri + 1, 1);
      this.seek(this.ri);
    },
    a_rk(d) {
      this.playing = 0;
      this.seek(this.ri + +d, 1);
    },
    a_rj(d) {
      this.playing = 0;
      this.seek(
        d > 0 ? (RPM.find((m) => m > this.ri) ?? RPS.length - 1) : ([...RPM].reverse().find((m) => m < this.ri) ?? 0),
      );
    },
    a_rv() {
      this.sp = { 1: 2, 2: 4, 4: 1 }[this.sp || 1];
      this.seek(this.ri);
    },
    a_rx() {
      this.playing = 0;
      this.seek(0);
    },
    a_rq() {
      this.playing = 0;
      this.seek(this.ri);
    },
  });

  // ---- a very full play area: Iron Man with everything out
  Object.assign(N, {
    "01030": "War Machine",
    "01031": "Repulsor Blast",
    "01032": "Supersonic Punch",
    "01033": "Pepper Potts",
    "01034": "Stark Tower",
    "01035": "Arc Reactor",
    "01036": "Mark V Armor",
    "01037": "Mark V Helmet",
    "01038": "Powered Gauntlets",
    "01039": "Rocket Boots",
    "01066": "Hawkeye",
    "01068": "Vision",
    "01083": "Mockingbird",
    "01073": "The Triskelion",
    "03024": "Avengers Tower",
    "01091": "Avengers Mansion",
    "01092": "Helicarrier",
    "08023": "Quincarrier",
    "05023": "Endurance",
    "01093": "Tenacity",
    "06034": "Enhanced Physique",
    "05033": "Down Time",
    16024: "Deft Focus",
    "01069": "Get Ready",
    "01070": "Lead from the Front",
    "01072": "The Power of Leadership",
    "01188": "Caught Off Guard",
  });
  Object.assign(FOC, {
    "01030": [0.55, 0.2],
    "01033": [0.55, 0.2],
    "01034": [0.5, 0.25],
    "01035": [0.6, 0.25],
    "01036": [0.62, 0.2],
    "01037": [0.57, 0.2],
    "01038": [0.6, 0.28],
    "01039": [0.55, 0.25],
    "01066": [0.5, 0.17],
    "01068": [0.5, 0.2],
    "01083": [0.6, 0.2],
    "01073": [0.4, 0.25],
    "03024": [0.5, 0.25],
    "08023": [0.5, 0.25],
    "05023": [0.6, 0.2],
    "06034": [0.6, 0.2],
    "05033": [0.55, 0.2],
    16024: [0.45, 0.18],
  });
  ["01035", "01036", "01037", "01038", "01039", "05023", "01093", "06034", "05033", "16024"].forEach(
    (c) => (REG[c] = [0.2, 0.05, 1, 0.56]),
  );
  ["01033", "01034", "01073", "03024", "01091", "01092", "08023"].forEach((c) => (REG[c] = [0.03, 0.17, 0.97, 0.55]));
  ["01030", "01068", "01083"].forEach((c) => (REG[c] = [0.2, 0.12, 1, 0.56]));
  const X_ = (...a) => a.map((c) => (typeof c == "string" ? { c } : { c: c[0], exh: 1 }));
  const IM = (o) => ({
    ...base(),
    pk: 1,
    mat: "m-ironman",
    ...hro("01029a", "Iron Man", 17, 20, "h-ironman", 2, 1, 1),
    flip: "Flip to<br>Tony",
    perm: [],
    allies: [],
    ups: [],
    hand: ["01031", "01032", "01031", "01088", "01069", "01070", "01072"],
    dk: [6, 3, "01031"],
    log: "You played Deft Focus",
    use: { "01038": 1, "01037": 1 },
    al: [
      al("01030", 4, 4, 1, 2),
      al("01066", 2, 3, 1, 1),
      al("01068", 3, 3, 1, 2, { exh: 1 }),
      al("01083", 3, 3, 1, 1),
    ],
    up: X_(
      "01035",
      "01036",
      "01037",
      "01038",
      ["01038"],
      "01039",
      ["01039"],
      "05023",
      "01093",
      "01093",
      "01093",
      ["06034"],
      "05033",
      "16024",
    ),
    su: X_("01033", "01034", "01073", ["03024"], ["01091"], "01092", ["08023"]),
    ...o,
  });
  const FULL = () => {
    const c = crowd();
    return IM({ minions: c.minions, sides: c.sides, note: c.note, log: "Vulture hit you for 3" });
  };
  GT.stress = {
    some: {
      t: "13 cards",
      say: "13 cards, the amount a player reported. Everything still fits.",
      st: () =>
        IM({
          ...hro("01029a", "Iron Man", 13, 16, "h-ironman", 2, 1, 1),
          al: [al("01030", 4, 4, 1, 2), al("01066", 2, 3, 1, 1), al("01083", 3, 3, 1, 1)],
          up: X_("01035", "01036", "01037", "01038", ["01038"], "01039", "05023", "01093"),
          su: X_("01033", ["01091"]),
          log: "You played Rocket Boots",
        }),
      over: (g) => g.lanes(),
    },
    every: {
      t: (g) => (g.ph ? "25 cards" : "Everything, 25 cards"),
      say: "Glowing cards can be used. Press a group name to see every card large.",
      st: () => IM({}),
      over: (g) => g.lanes(),
    },
    both: {
      t: "Both sides",
      say: "Everything out against 4 minions and 3 side schemes.",
      st: FULL,
      over: (g) => g.lanes(),
    },
    pick: {
      t: (g) => (g.ph ? "Choose" : "Choose a card"),
      say: "When you must choose a card and some are out of sight, all of them open at once.",
      st: (g) =>
        IM({
          log: "Caught Off Guard is revealed",
          phase: g.ph && g.W < 700 ? "Villain" : "Villain phase",
          actsOff: 1,
          corner: 0,
          use: {},
        }),
      over: (g) => {
        g.lanes();
        if (!g.s.lost && !g.ask) {
          g.ask = 1;
          g.sheetAll("up", 1);
        }
      },
    },
  };
  const TARGETS = (g) => [VC(g.s), ...g.s.minions.map((m) => m.c)];
  Object.assign(GX.prototype, {
    // counts on the edges follow the scrolling
    lanes() {
      [...this.pg.querySelectorAll("[data-pk]")].forEach((l) => {
        const box_ = l.parentElement,
          k = l.dataset.pk,
          it = [...l.querySelectorAll("[data-k]")];
        const mr = box_.querySelector('[data-more="r"]'),
          ml = box_.querySelector('[data-more="l"]');
        if (!mr) return;
        const S = k == "al" ? this.s.al : stk(this.s[k]),
          raw = this.s[k];
        const up = () => {
          const a = l.scrollLeft,
            b = a + l.clientWidth,
            W1 = [...it].map((e) => {
              const d = e.firstElementChild;
              return [d.offsetLeft, d.offsetWidth];
            });
          const R = [],
            Q = [];
          W1.forEach(([x, w], i) => {
            if (x + w * 0.6 > b) R.push(S[i].c);
            else if (x + w * 0.4 < a) Q.push(S[i].c);
          });
          const set = (e, L, f) => {
            const cs = raw.filter((u) => L.includes(u.c)),
              rd = cs.filter((u) => !u.exh).length,
              on = cs.length > 0;
            e.style.display = on ? "block" : "none";
            box_.querySelector(`[data-fade="${f}"]`).style.display = on ? "block" : "none";
            e.innerHTML = `${cs.length} more<br><span style="color:${AMB}">${rd} ready</span>`;
            e.setAttribute("aria-label", `${cs.length} more, ${rd} ready. Scroll`);
          };
          set(mr, R, "r");
          set(ml, Q, "l");
        };
        l.scrollLeft = (this.scr || {})[k] || 0;
        up();
        l.onscroll = () => {
          (this.scr = this.scr || {})[k] = l.scrollLeft;
          up();
        };
        l.onwheel = (e) => {
          if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
            l.scrollLeft += e.deltaY;
            e.preventDefault();
          }
        };
      });
    },
    a_pgr(k) {
      this.page(k, 1);
    },
    a_pgl(k) {
      this.page(k, -1);
    },
    page(k, d) {
      const l = this.pg.querySelector(`[data-pk="${k}"]`);
      if (l)
        l.scrollBy({
          left: d * l.clientWidth * 0.8,
          behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
        });
    },
    a_all(k) {
      this.ask = 1;
      this.clear();
      this.sheetAll(k);
    },
    // every card in play, large, in groups. The villain's side stays in view above it
    rectAll() {
      const { W, H, ph, L, pos } = this;
      if (!ph) return L == "A" ? [24, 391, W - 48, H - 391] : [332, 424, W - 664, H - 424];
      const y = L == "A" ? pos.hero[1] - 12 : pos.hbar[1] + 34 + (this.sm ? 58 : 70);
      return [0, y, W, H - y];
    },
    sheetAll(k, pick) {
      const { W, H, ph, sm, s } = this,
        [x, y, w, h] = this.rectAll(),
        old = this.pg.querySelector("[data-all]"),
        sc = old ? old.querySelector("[data-sc]").scrollTop : 0;
      if (old) old.remove();
      const wide = W >= 800 && ph;
      this.pickOn = pick;
      this.grp = k;
      const cols = ph ? (wide ? 6 : 3) : this.L == "A" ? 10 : 6,
        gp = ph ? 8 : 12,
        pad = ph ? 10 : 18,
        cw = (w - 2 * pad - (cols - 1) * gp - (ph && !wide ? 0 : 16)) / cols,
        rdy = this.rdy && !pick;
      const bt = (t, v, on, l) =>
        `<button type="button" data-v="${v}" ${on != null ? `aria-pressed="${!!on}"` : ""} aria-label="${l || t}" style="flex:none;height:44px;padding:0 ${ph ? 11 : 16}px;border:2px solid ${INK};background:${on ? INK : "#fff"};color:${on ? "#fff" : INK};${P};font-weight:800;font-size:13.5px;cursor:pointer">${t}</button>`;
      const ks = pick ? ["up", "su"] : ["al", "up", "su"],
        tot = ks.reduce((n, q) => n + s[q].length, 0),
        rd = ks.reduce((n, q) => n + s[q].filter((u) => !u.exh).length, 0);
      const cell = (u, q, i) => {
        const use = !pick && s.use[u.c] && !u.exh,
          v = pick ? `lose:${q}.${i}` : use ? `use:${u.c}` : "";
        const inner = `<img src="${U(u.c)}" alt="${N[u.c]}" style="display:block;width:100%;aspect-ratio:.697;border-radius:7px;box-shadow:0 0 0 2px ${INK}${use || pick ? `,0 0 0 5px ${AMB}` : ""};${u.exh ? "filter:brightness(.55) saturate(.6)" : ""}">${u.max ? box(6, cw / 0.697 - 26, cw - 12, 21, "", bar(0, 0, cw - 12, 21, u.v, u.max, HEAL)) : ""}${u.exh ? box(0, (cw / 0.697) * 0.42, cw, 24, "text-align:center", `<span style="background:#fff;color:${INK};border:2px solid ${INK};padding:1px 7px;font-weight:800;font-size:12px">Exhausted</span>`) : ""}`;
        return `<${v ? `button type="button" data-v="${v}" aria-label="${pick ? "Discard" : "Use"} ${N[u.c]}"` : `div data-card="${u.c}"`} data-al="${q}.${i}" style="position:relative;width:${r(cw)}px;padding:0;border:0;background:none;${v ? "cursor:pointer" : ""}">${inner}</${v ? "button" : "div"}>`;
      };
      const sec = ks
        .map((q) => {
          const L = s[q].map((u, i) => [u, i]).filter(([u]) => !rdy || !u.exh);
          return L.length
            ? `<div data-sec="${q}" style="font-weight:800;font-size:15px;margin:${ph ? "10px 0 8px" : "12px 0 10px"}">${GN[q]} ${s[q].length} <span style="color:#6a5f50">${s[q].filter((u) => !u.exh).length} ready</span></div><div style="display:flex;flex-wrap:wrap;gap:${gp + 3}px ${gp}px">${L.map(([u, i]) => cell(u, q, i)).join("")}</div>`
            : "";
        })
        .join("");
      if (!pick)
        this.put(
          box(
            0,
            0,
            W,
            H,
            "z-index:74;background:none;border:0",
            "",
            "button",
            'type="button" data-all="1" data-v="no" tabindex="-1" aria-label="Close"',
          ).replace('data-all="1"', 'data-veil="1"'),
        );
      const e = this.put(
        box(
          x,
          y,
          w,
          h,
          `z-index:80;background:${PAPER};color:${INK};box-shadow:0 -4px 0 ${INK},0 -14px 34px #000a;display:flex;flex-direction:column;box-sizing:border-box`,
          `<div style="flex:none;display:flex;align-items:center;gap:8px;padding:9px ${pad}px;background:${pick ? AMB : PAPER};border-bottom:3px solid ${INK}"><div style="flex:1;min-width:0"><div style="${B};font-size:${ph && !wide ? 22 : 27}px;line-height:1.05">${pick ? "Caught Off Guard" : "Your cards in play"}</div><div style="font-size:${ph && !wide ? 12.5 : 14}px;font-weight:600;line-height:1.25">${pick ? "Choose an upgrade or support to discard" : `${tot} cards, ${rd} ready`}</div></div>${pick ? bt(ph && !wide ? "Table" : "See the table", "peek2") : bt("Ready only", "rdy", rdy ? 1 : 0) + bt("Close", "no")}</div><div data-sc="1" tabindex="0" style="flex:1;min-height:0;overflow-y:auto;padding:0 ${pad}px 14px;scrollbar-width:thin">${sec}</div>`,
          "div",
          'data-all="1" role="dialog" aria-label="Your cards in play"',
        ),
      );
      const S = e.querySelector("[data-sc]"),
        t = e.querySelector(`[data-sec="${k}"]`);
      S.scrollTop = old ? sc : t && k != ks[0] ? t.offsetTop - S.offsetTop - 10 : 0;
      if (!old) {
        this.go(e, [{ transform: `translateY(${h}px)` }, { transform: "none" }], 260);
        this.after(() => this.clear());
      }
    },
    a_rdy() {
      this.rdy = !this.rdy;
      this.sheetAll(this.grp);
    },
    a_peek2() {
      this.clear();
      this.draw({ corner: 1 });
      this.tell(
        "Caught Off Guard",
        "Choose an upgrade or support to discard",
        `<button type="button" data-v="back2" style="height:46px;padding:0 14px;border:2px solid ${INK};background:${INK};color:#fff;${P};font-weight:800;font-size:13.5px;cursor:pointer">Choose</button>`,
      );
      this.lanes();
    },
    a_back2() {
      this.clear();
      this.draw();
      this.sheetAll("up", 1);
    },
    a_lose(v) {
      const [k, i] = v.split("."),
        s = this.s,
        u = s[k][+i],
        e = this.pg.querySelector(`[data-al="${v}"]`),
        a = e.getBoundingClientRect(),
        b = this.pg.getBoundingClientRect(),
        z = b.width / this.W;
      const from = [(a.x - b.x) / z, (a.y - b.y) / z, a.width / z, a.height / z];
      this.ask = 0;
      this.clear();
      s[k] = s[k].filter((_, j) => j != i);
      s.dk = [s.dk[0], s.dk[1] + 1, u.c];
      s.lost = 1;
      s.log = `${N[u.c]} is discarded`;
      this.draw({ quiet: 1 });
      this.lanes();
      const to = this.pos.pd;
      const t = this.fly(u.c, from, to, { hold: 1 });
      this.word("Discarded", RED, to, t - 250, this.ph ? 0.7 : 0.6);
      this.end();
    },
    // use a card straight from the table: a stack always uses a ready copy
    a_use(c) {
      const s = this.s;
      this.clear();
      if (c == "01037") {
        this.ask = 0;
        this.spend(c);
        s.thr = { ...s.thr, v: Math.max(0, s.thr.v - 1) };
        s.log = "Mark V Helmet removed 1 threat";
        return this.shoot(c, s.ms || "01097", "-1", T);
      }
      this.ask = 1;
      this.draw({ corner: 1, actsOff: 1, ...(this.ph ? {} : { flip: "" }) });
      this.lanes();
      this.tell("Powered Gauntlets", "Choose an enemy: 1 damage", this.no("Back out"));
      TARGETS(this).forEach((k) => {
        const p = k == VC(s) ? this.pos.vil : this.pos[k];
        if (p)
          this.put(
            box(
              p[0] - 3,
              p[1] - 3,
              p[2] + 6,
              p[3] + 6,
              `z-index:60;background:none;border:4px solid ${AMB};border-radius:9px;cursor:pointer;box-shadow:0 0 14px ${AMB};padding:0`,
              "",
              "button",
              `type="button" data-v="hit:${k}" aria-label="${N[k]}"`,
            ),
          );
      });
    },
    spend(c) {
      const l = this.s.up,
        i = l.findIndex((u) => u.c == c && !u.exh);
      this.s.up = l.map((u, j) => (j == i ? { ...u, exh: 1 } : u));
    },
    shoot(c, k, t, col) {
      this.draw({ quiet: 1 });
      this.lanes();
      const vis = this.q(c) || this.q("up");
      const a = this.pos[c],
        b = k == VC(this.s) ? this.pos.vil : this.pos[k];
      const e = this.fly(c, a, b, { hold: 1 });
      this.word(t, col, b, e - 380, 0.8);
      this.end();
    },
    a_hit(k) {
      const s = this.s;
      this.ask = 0;
      this.clear();
      this.spend("01038");
      if (k == VC(s)) s.vil = { ...s.vil, v: s.vil.v - 1 };
      else
        s.minions = s.minions
          .map((m) => (m.c == k ? { ...m, v: m.v - 1 } : m))
          .filter((m) => m.v > 0 || 1)
          .map((m) => (m.v < 1 ? { ...m, gone: 1 } : m));
      s.log = `Powered Gauntlets hit ${N[k]} for 1`;
      this.shoot("01038", k, "-1", RED);
    },
  });

  // ---- which side of the villain's mat the schemes lie on
  const NOHOT = (k) => (g) => ({ ...GT.foes[k].st(g) });
  GT.side = {
    turn: {
      t: (g) => (g.ph ? "Turn" : "A turn"),
      say: "The villain's mat mirrors. Your own mat never moves.",
      st: () => ({ ...base(), log: "Black Cat thwarted for 1" }),
    },
    tower: {
      t: (g) => (g.ph ? "Tower" : "Two villains"),
      say: "Proxima Midnight and Corvus Glaive, with two schemes and the tower.",
      st: NOHOT("tower"),
    },
    crew: {
      t: (g) => (g.ph ? "Crew" : "Four villains"),
      say: "The Wrecking Crew: four villains and four side schemes.",
      st: NOHOT("crew"),
    },
    six: {
      t: (g) => (g.ph ? "Six" : "Six villains"),
      say: "The Sinister Six still read in the order they act.",
      st: NOHOT("six"),
    },
    full: {
      t: (g) => (g.ph ? "Full" : "Very full"),
      say: "25 of your cards, 4 minions and 3 side schemes.",
      st: FULL,
      over: (g) => g.lanes(),
    },
  };
  const RMO = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  // every card slides to its new place
  const glide = (find, a, b) => {
    if (RMO()) return;
    for (const k in b) {
      const p = a[k],
        n = b[k];
      if (!p || !n || k == "vil" || k == "hero") continue;
      const dx = p[0] + p[2] / 2 - n[0] - n[2] / 2,
        dy = p[1] + p[3] / 2 - n[1] - n[3] / 2;
      if (Math.abs(dx) + Math.abs(dy) < 2) continue;
      const e = find(k);
      if (e)
        e.animate([{ translate: `${r(dx)}px ${r(dy)}px` }, { translate: "0px 0px" }], {
          duration: 460,
          easing: "cubic-bezier(.3,.75,.2,1)",
        });
    }
  };
  const sideBtns = (ph, h = 46) =>
    `<span role="group" aria-label="Schemes on the" style="display:flex;align-items:center;flex:none;margin-left:${ph ? 4 : 14}px">${ph ? "" : `<span style="font-size:14px;font-weight:800;margin-right:8px">Schemes</span>`}${["Left", "Right"].map((t, i) => `<button type="button" data-v="side:${i}" aria-label="Schemes on the ${t.toLowerCase()}" aria-pressed="${i == SIDE.r}" style="height:${h}px;padding:0 ${ph ? 6 : 14}px;border:2px solid ${INK};${i ? "border-left:0;" : ""}background:${i == SIDE.r ? AMB : "#fff"};color:${INK};${P};font-weight:800;font-size:${ph ? 12 : 14}px;cursor:pointer">${t}</button>`).join("")}</span>`;
  class SD extends GX {
    constructor(...a) {
      SIDE.r = 1;
      super(...a, "side");
    }
    hero(h) {
      if (h == "panel") return;
      super.hero(h);
      this.bar.insertAdjacentHTML("beforeend", sideBtns(this.ph));
    }
    act(a) {
      if (!a.startsWith("side:")) return super.act(a);
      if (this.done) this.skip();
      const v = +a[5];
      if (v == SIDE.r) return;
      const old = this.pos;
      SIDE.r = v;
      this.hero(this.h);
      glide((k) => this.q(k), old, this.pos);
      if (this.pad && this.pad.sync) this.pad.sync();
    }
  }
  // the villain phase you drive, with the same switch
  class SV {
    constructor(el, L, ph, W, H, man) {
      SIDE.r = 1;
      el.innerHTML = `<div data-b style="position:absolute;left:0;top:0;width:${W}px;height:64px;box-sizing:border-box;background:${PAPER};color:${INK};${P};display:flex;align-items:center;gap:${ph ? 6 : 10}px;padding:0 ${ph ? 8 : 24}px;z-index:99"></div><div data-t style="position:absolute;left:0;top:64px;width:${W}px;height:${H}px;overflow:hidden"></div>`;
      this.b = el.querySelector("[data-b]");
      this.ph = ph;
      this.v = new (ph ? VP : VD)(el.querySelector("[data-t]"), L, ph, W, H, man);
      this.tk = this.v;
      if (!ph) this.v.press("o0");
      this.bar();
      this.b.addEventListener("click", (e) => {
        const x = e.target.closest("[data-v]");
        if (x) this.act(x.dataset.v);
      });
    }
    bar() {
      const { ph } = this,
        b = (k, t) =>
          `<button type="button" data-v="${k}" style="height:46px;padding:0 ${ph ? 8 : 16}px;border:2px solid ${INK};background:#fff;color:${INK};${P};font-weight:800;font-size:${ph ? 12.5 : 14}px;cursor:pointer;white-space:nowrap">${t}</button>`;
      this.b.innerHTML = `${ph ? "" : `<span style="font-size:15px;font-weight:700">You drive this one. Click the buttons and the glowing cards.</span>`}<span style="margin-left:auto"></span>${b("back", ph ? "Back" : "Go back one choice")}${b("over", "Start over")}${sideBtns(ph)}`;
    }
    act(a) {
      const v = this.v;
      if (a == "back") return v.back();
      if (a == "over") return v.reset();
      if (a.startsWith("side:")) {
        if (v.busy) v.commit();
        const n = +a[5];
        if (n == SIDE.r) return;
        const old = v.o && v.o.pos;
        SIDE.r = n;
        v.draw();
        if (old && v.o) glide((k) => v.stage.querySelector(`[data-k="${k}"]`), old, v.o.pos);
        this.bar();
      }
    }
    // the villain phase itself takes the keyboard and controller
    skip() {
      this.v.skip && this.v.skip();
    }
  }

  // Keyboard and controller for every board: one focus ring, the same keys and buttons as today's table, hints on the controls.
  const PF = {
    xbox: {
      n: "Xbox",
      a: ["A", "#3aa655"],
      b: ["B", "#d23b3b"],
      x: ["X", "#2f7fd6"],
      y: ["Y", "#e0a91b"],
      lb: "LB",
      rb: "RB",
      lt: "LT",
      rt: "RT",
      view: "View",
      menu: "Menu",
    },
    ps: {
      n: "PlayStation",
      a: ["&#10005;", "#6f9be8"],
      b: ["&#9675;", "#e0564f"],
      x: ["&#9633;", "#d77fc0"],
      y: ["&#9651;", "#45b79a"],
      lb: "L1",
      rb: "R1",
      lt: "L2",
      rt: "R2",
      view: "Create",
      menu: "Options",
    },
    sw: {
      n: "Switch",
      a: ["A", "#fff"],
      b: ["B", "#fff"],
      x: ["X", "#fff"],
      y: ["Y", "#fff"],
      lb: "L",
      rb: "R",
      lt: "ZL",
      rt: "ZR",
      view: "&minus;",
      menu: "+",
    },
  };
  const cap = (t, f = 13) =>
    `<span style="display:inline-flex;align-items:center;justify-content:center;min-width:${r(f * 1.62)}px;height:${r(f * 1.62)}px;padding:0 ${r(f * 0.38)}px;box-sizing:border-box;background:#fff;color:${INK};border:2px solid ${INK};border-radius:${r(f * 0.38)}px;box-shadow:0 0 0 1px #fff9;font:800 ${f}px/1 'Public Sans',Arial,sans-serif;letter-spacing:0;white-space:nowrap">${t}</span>`;
  const face = (fam, b, f = 13) => {
    const g = PF[fam][b];
    if (Array.isArray(g))
      return `<span style="display:inline-flex;align-items:center;justify-content:center;width:${r(f * 1.7)}px;height:${r(f * 1.7)}px;box-sizing:border-box;background:${INK};color:${g[1]};border:2px solid #fff;border-radius:50%;box-shadow:0 0 0 1.5px ${INK};font:900 ${r(f * (fam == "ps" ? 1.3 : 1.02))}px/1 'Public Sans',Arial,sans-serif">${g[0]}</span>`;
    return `<span style="display:inline-flex;align-items:center;justify-content:center;height:${r(f * 1.62)}px;padding:0 ${r(f * 0.45)}px;box-sizing:border-box;background:#fff;color:${INK};border:2px solid ${INK};border-radius:${b[0] == "l" || b[0] == "r" ? "9px 9px 4px 4px" : "12px"};box-shadow:0 0 0 1px #fff9;font:800 ${f}px/1 'Public Sans',Arial,sans-serif;white-space:nowrap">${g || b}</span>`;
  };
  // what each action is called, its key (left hand, right hand) and its buttons
  const KEY = {
    select: ["Space", "Enter"],
    back: ["Q", "U"],
    inspect: ["E", "O"],
    zprev: ["R", "P"],
    znext: ["F", ";"],
    attack: ["Z", "M"],
    thwart: ["X", ","],
    recover: ["C", "."],
    form: ["V", "/"],
    end: ["Shift+Space", "Shift+Enter"],
    undo: ["Ctrl+Z", "Ctrl+Z"],
    confirm: ["P", "G"],
    recap: ["B", "N"],
    log: ["Shift+B", "Shift+N"],
    view: ["Shift+V", "Shift+/"],
    menu: ["Esc", "Esc"],
    guide: ["G", "H"],
  };
  const BTN = {
    select: ["a"],
    back: ["b"],
    inspect: ["y"],
    zprev: ["lb"],
    znext: ["rb"],
    attack: ["lt", "a"],
    thwart: ["lt", "x"],
    recover: ["lt", "y"],
    form: ["lt", "b"],
    end: ["lt", "rb"],
    undo: ["lt", "lb"],
    confirm: ["menu"],
    recap: ["view"],
    log: ["Hold", "view"],
    view: ["lt", "view"],
    menu: ["menu"],
    guide: ["x"],
  };
  const DK = [
      ["1", "2", "3", "4", "5", "6", "7", "8", "9"],
      ["7", "8", "9", "0", "1", "2", "3", "4", "5"],
    ],
    DB = [
      ["rt", "a"],
      ["rt", "b"],
      ["rt", "x"],
      ["rt", "y"],
      ["lt", "a"],
      ["lt", "b"],
      ["lt", "x"],
      ["lt", "y"],
      ["rb", "a"],
    ];
  const CODES = [
    {
      KeyW: "up",
      KeyS: "down",
      KeyA: "left",
      KeyD: "right",
      Space: "select",
      KeyQ: "back",
      KeyE: "inspect",
      KeyR: "zprev",
      KeyF: "znext",
      KeyZ: "attack",
      KeyX: "thwart",
      KeyC: "recover",
      KeyV: "form",
      KeyP: "confirm",
      KeyB: "recap",
      KeyG: "guide",
    },
    {
      KeyI: "up",
      KeyK: "down",
      KeyJ: "left",
      KeyL: "right",
      KeyU: "back",
      KeyO: "inspect",
      KeyP: "zprev",
      Semicolon: "znext",
      KeyM: "attack",
      Comma: "thwart",
      Period: "recover",
      Slash: "form",
      KeyG: "confirm",
      KeyN: "recap",
      KeyH: "guide",
    },
  ];
  const ANY = {
    ArrowUp: "up",
    ArrowDown: "down",
    ArrowLeft: "left",
    ArrowRight: "right",
    Enter: "select",
    Escape: "esc",
    BracketLeft: "zprev",
    BracketRight: "znext",
  };
  const SEL = "button,input,[data-do],[data-v],[data-c],[data-e],[data-i],[data-w],[data-card],[data-zoom]";
  class PAD {
    constructor(root, host, o = {}) {
      Object.assign(this, {
        root,
        host,
        o,
        W: o.W,
        on: 0,
        dev: o.dev || "kb",
        hand: 0,
        cur: null,
        open: [],
        held: {},
        hints: o.hints ?? 1,
      });
      if (getComputedStyle(root).position == "static") root.style.position = "relative";
      this.ov = document.createElement("div");
      this.ov.dataset.pad = "1";
      this.ov.style.cssText = "position:absolute;inset:0;z-index:9000;pointer-events:none;overflow:hidden";
      root.appendChild(this.ov);
      if (o.still) return;
      PAD.all = PAD.all || [];
      PAD.all.push(this);
      const w = window;
      w.addEventListener(
        "pointerdown",
        (e) => {
          const p = e.composedPath ? e.composedPath() : [e.target];
          const inn = p.includes(o.outer || root);
          if (inn) PAD.act = this;
          else if (PAD.act == this) {
            PAD.act = null;
            this.hide();
          }
          if (inn && !p.some((x) => x.dataset && x.dataset.vk)) this.hide();
        },
        true,
      );
      root.addEventListener("pointerenter", () => {
        PAD.act = PAD.act || this;
      });
      w.addEventListener(
        "keydown",
        (e) => {
          if (PAD.act == this && this.key(e, 1)) {
            e.preventDefault();
            e.stopImmediatePropagation();
          }
        },
        true,
      );
      w.addEventListener(
        "keyup",
        (e) => {
          if (PAD.act == this && this.key(e, 0)) {
            e.preventDefault();
            e.stopImmediatePropagation();
          }
        },
        true,
      );
      this.pv = {};
      const loop = (t) => {
        if (!root.isConnected) {
          if (this.was) return;
        } else this.was = 1;
        if (PAD.act == this) this.poll(t);
        if (this.on && (!this.lt_ || t - this.lt_ > 90)) {
          this.lt_ = t;
          this.sync();
        }
        requestAnimationFrame(loop);
      };
      requestAnimationFrame(loop);
    }
    // ---- input
    key(e, dn) {
      const tx = e.composedPath && e.composedPath()[0];
      if (tx && tx.tagName == "INPUT" && !/^(checkbox|range|radio)$/.test(tx.type) && e.code != "Tab") return 0;
      if (e.altKey || (e.metaKey && e.code != "KeyZ")) return 0;
      const c = e.code;
      let a;
      if (e.ctrlKey || e.metaKey) a = c == "KeyZ" ? "undo" : null;
      else if (e.shiftKey) {
        const h = this.hand;
        a =
          (c == "Space" && !h) || c == "Enter"
            ? "end"
            : c == (h ? "KeyN" : "KeyB")
              ? "log"
              : c == (h ? "Slash" : "KeyV")
                ? "view"
                : c == "Tab"
                  ? "tabp"
                  : null;
      } else {
        a = c == "Tab" ? "tabn" : CODES[this.hand][c] || ANY[c];
        const m = /^Digit(\d)$/.exec(c);
        if (m) a = "d" + (this.direct().length ? DK[0] : DK[this.hand]).indexOf(m[1]);
      }
      if (!a || a == "d-1") return 0;
      this.use("kb");
      this.fire(a, dn, e.repeat);
      return 1;
    }
    use(d) {
      if (this.dev != d && !(d == "pad" && this.dev != "kb")) {
        this.dev = d == "pad" ? this.fam || "xbox" : d;
        this.o.changed && this.o.changed();
      }
      if (!this.on) {
        this.on = 1;
        this.sync(1);
      }
    }
    // a controller button, by its Xbox place: lt, rt and the bumpers change what the face buttons do while held
    btn(b, dn) {
      this.use("pad");
      const H = this.held;
      if (dn) {
        H[b] = 1;
        H["u" + b] = 0;
      } else H[b] = 0;
      this.o.lit && this.o.lit();
      const F = {
        a: "select",
        b: "back",
        x: "guide",
        y: "inspect",
        lb: "zprev",
        rb: "znext",
        view: "recap",
        menu: "start",
        up: "up",
        down: "down",
        left: "left",
        right: "right",
      };
      const mod = ["rt", "lt", "rb"].find((m) => m != b && H[m]);
      const di = mod ? DB.findIndex((d) => d[0] == mod && d[1] == b) : -1;
      if (b == "lt" || b == "rt") {
        return this.paint();
      }
      if (dn && mod) {
        const tg = this.direct();
        if (di >= 0 && tg.length) {
          H["u" + mod] = 1;
          H.q = b;
          return this.fire("d" + di, 1);
        }
        if (mod == "rt" && "axyb".includes(b)) {
          H.q = b;
          return this.fire("q" + "axyb".indexOf(b), 1);
        }
        if (mod == "lt") {
          const L = { a: "attack", x: "thwart", y: "recover", b: "form", lb: "undo", rb: "end", view: "view" }[b];
          if (L) {
            H.q = b;
            return this.fire(L, 1);
          }
        }
      }
      if (!dn && H.q == b) {
        H.q = 0;
        return;
      }
      if (b == "rb") {
        if (!dn && !H.urb) this.fire("znext", 1);
        return;
      }
      if (b == "view") {
        if (dn) {
          H.vt = setTimeout(() => {
            H.vt = 0;
            this.fire("log", 1);
          }, 420);
        } else if (H.vt) {
          clearTimeout(H.vt);
          H.vt = 0;
          this.fire("recap", 1);
        }
        return;
      }
      if (F[b]) this.fire(F[b], dn);
    }
    poll(t) {
      let G = [];
      try {
        G = [...navigator.getGamepads()].filter(Boolean);
      } catch {}
      const g = G[0];
      if (!g) return;
      const id = g.id.toLowerCase();
      this.fam = /054c|dualshock|dualsense|playstation/.test(id)
        ? "ps"
        : /057e|pro controller|joy-con/.test(id)
          ? "sw"
          : "xbox";
      const n = ["a", "b", "x", "y", "lb", "rb", "lt", "rt", "view", "menu", "l3", "r3", "up", "down", "left", "right"],
        now = {};
      if (this.fam == "sw") [n[0], n[1], n[2], n[3]] = ["b", "a", "y", "x"];
      n.forEach((k, i) => (now[k] = !!(g.buttons[i] && g.buttons[i].pressed)));
      const [x = 0, y = 0, , ry = 0] = g.axes;
      if (Math.abs(x) > 0.55 || Math.abs(y) > 0.55)
        now[Math.abs(x) > Math.abs(y) ? (x > 0 ? "right" : "left") : y > 0 ? "down" : "up"] = true;
      for (const k in now) {
        const was = this.pv[k];
        if (now[k] && !was) {
          this.pv[k] = t + 380;
          this.btn(k, 1);
        } else if (!now[k] && was) {
          this.pv[k] = 0;
          this.btn(k, 0);
        } else if (was && t > was && /up|down|left|right/.test(k)) {
          this.pv[k] = t + 110;
          this.fire(k, 1);
        }
      }
      if (Math.abs(ry) > 0.3) this.scroll(ry * 14);
    }
    scroll(d) {
      let e = this.el;
      while (e && e != this.root) {
        if (e.scrollHeight > e.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(e).overflowY)) {
          e.scrollTop += d;
          return this.sync();
        }
        e = e.parentElement;
      }
    }
    fire(a, dn, rep) {
      if (a == "inspect") {
        if (dn) {
          if (rep || this.ht || this.zm) return;
          const e = this.el;
          this.ht = setTimeout(() => {
            this.ht = 0;
            this.zm = 1;
            this.zoom(this.el);
          }, 260);
          return;
        }
        if (this.ht) {
          clearTimeout(this.ht);
          this.ht = 0;
          return this.go("inspect");
        }
        if (this.zm) {
          this.zm = 0;
          this.zoom(null);
        }
        return;
      }
      if (!dn) return;
      if (rep && !/up|down|left|right|tab/.test(a)) return;
      this.go(a);
    }
    zoom(e) {
      const h =
        this.o.zoom ||
        (this.host && this.host.hover && ((x) => (x ? this.host.hover({ target: x }) : this.host.zoom(null))));
      if (!h) return;
      h(e || null);
    }
    // ---- what can be reached
    loc(e) {
      const R = this.root.getBoundingClientRect(),
        k = R.width / this.root.offsetWidth || 1,
        b = e.getBoundingClientRect();
      return [(b.left - R.left) / k, (b.top - R.top) / k, b.width / k, b.height / k];
    }
    hit(x, y) {
      const n = this.root.getRootNode();
      return (n.elementFromPoint ? n : document).elementFromPoint(x, y);
    }
    stops() {
      const R = this.root.getBoundingClientRect(),
        k = R.width / this.root.offsetWidth || 1,
        out = [],
        sc_ = this.scope() || this.root,
        all = [...sc_.querySelectorAll(SEL)];
      for (const e of all) {
        if (
          (this.host && this.host.busy && !e.dataset.do) ||
          this.ov.contains(e) ||
          e.closest("[data-vk]") ||
          e.disabled ||
          e.dataset.do === "" ||
          e.closest("[data-off]")
        )
          continue;
        const pr = e.parentElement.closest(SEL);
        if (pr && this.root.contains(pr) && !this.big(pr)) continue;
        if ((!e.dataset.card && !e.dataset.zoom) || e.dataset.card != "p") {
          if (this.big(e) && e.tagName != "BUTTON") continue;
        }
        const b = e.getBoundingClientRect();
        if (b.width < 6 * k || b.height < 6 * k) continue;
        let sc = e.parentElement,
          cl = null;
        while (sc && sc != this.root) {
          const s = getComputedStyle(sc);
          if (
            /auto|scroll/.test(s.overflowY + s.overflowX) &&
            (sc.scrollHeight > sc.clientHeight + 2 || sc.scrollWidth > sc.clientWidth + 2)
          ) {
            cl = sc;
            break;
          }
          sc = sc.parentElement;
        }
        const pts = [
          [0.5, 0.5],
          [0.5, 0.22],
          [0.22, 0.3],
          [0.78, 0.3],
          [0.12, 0.12],
          [0.12, 0.7],
          [0.88, 0.7],
          [0.5, 0.85],
        ];
        let ok = 0,
          off = 0;
        for (const [u, v] of pts) {
          const x = b.left + b.width * u,
            y = b.top + b.height * v;
          if (cl) {
            const c = cl.getBoundingClientRect();
            if (x < c.left || x > c.right || y < c.top || y > c.bottom) {
              off = 1;
              continue;
            }
          }
          if (x < R.left + 1 || x > R.right - 1 || y < R.top + 1 || y > R.bottom - 1) continue;
          if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) {
            ok = 1;
            break;
          }
          const t = this.hit(x, y);
          if (t && (t == e || e.contains(t))) {
            ok = 1;
            break;
          }
        }
        if (!ok && off) {
          const c = cl.getBoundingClientRect(),
            t = this.hit(c.left + c.width / 2, c.top + c.height / 2);
          ok = !t || cl.contains(t) || (t.contains(cl) && t != this.root);
        }
        if (ok)
          out.push({
            e,
            k: this.id(e, out),
            b: [(b.left - R.left) / k, (b.top - R.top) / k, b.width / k, b.height / k],
            cl,
          });
      }
      return out;
    }
    scope() {
      return (
        (this.o.scope && this.o.scope()) ||
        [...this.root.querySelectorAll('[data-p="ins"],[data-p="sheet"],[data-all]')].pop()
      );
    }
    big(e) {
      return (
        e.offsetWidth * e.offsetHeight > this.root.offsetWidth * this.root.offsetHeight * 0.55 &&
        !/^(BUTTON|IMG)$/.test(e.tagName)
      );
    }
    id(e, out) {
      const d = e.dataset,
        w = e.closest('[data-k]:not([data-k="board"])');
      let s =
        ["do", "v", "c", "e", "i", "w", "k"].map((k) => (d[k] ? k + ":" + d[k] : "")).join("") ||
        (d.card && d.card != "p" ? "card:" + d.card : d.zoom ? "card:" + d.zoom : "") ||
        (w ? "w:" + w.dataset.k : "") +
          (e.getAttribute("aria-label") || e.textContent.trim().slice(0, 24) || e.alt || "");
      if (w && !/^(do|v|c|e|i|w):/.test(s)) s += "@" + w.dataset.k;
      let n = s,
        i = 1;
      while (out.some((o) => o.k == n)) n = s + "#" + ++i;
      return n;
    }
    get el() {
      const s = this.S && this.S.find((x) => x.k == this.cur);
      return s && s.e;
    }
    // keep the ring on something real: the same thing if it is still there, back where you were when a panel closes, the panel's main choice when one opens
    sync(first) {
      const old = this.S || [],
        S = (this.S = this.stops());
      if (!S.length) {
        return this.paint();
      }
      let c = S.find((x) => x.k == this.cur);
      const dg = this.direct()
        .map((x) => x.k)
        .join();
      if (dg && !this.dg && c && !/^do:t/.test(this.cur) && !first) {
        this.open.push(this.cur);
        c = this.direct()[0];
        this.cur = c.k;
      }
      this.dg = dg;
      const bz = !!(this.host && this.host.busy);
      if (this.bz && !bz && !first && !dg) {
        const f = this.find("confirm", S);
        if (f) {
          c = f;
          this.cur = f.k;
          this.open.length = 0;
        }
      }
      this.bz = bz;
      if (!c) {
        const kept = old.filter((o) => S.some((s) => s.k == o.k)).length;
        const o = this.open;
        let i = o.length - 1;
        while (i >= 0 && !S.some((s) => s.k == o[i])) i--;
        if (i >= 0 && !first) {
          c = S.find((s) => s.k == o[i]);
          o.length = i;
        } else {
          const nw = S.filter((s) => !old.some((o) => o.k == s.k));
          if (this.cur && old.length && kept < old.length * 0.5) o.push(this.cur);
          const p = this.last;
          c =
            !first && p && kept >= old.length * 0.5
              ? S.reduce((a, b) => (this.far(b.b, p) < this.far(a.b, p) ? b : a))
              : this.start(nw.length && !first ? nw : S);
        }
        this.cur = c.k;
      }
      this.last = c.b;
      this.paint();
    }
    far(a, b) {
      return Math.hypot(a[0] + a[2] / 2 - b[0] - b[2] / 2, a[1] + a[3] / 2 - b[1] - b[3] / 2);
    }
    start(S) {
      const w = this.o.start && this.o.start(S);
      if (w) return w;
      const d = this.direct();
      if (d.length) return d[0];
      return (
        this.find("confirm", S) ||
        S.find((x) => x.e.getAttribute("aria-pressed") == "true" && !/^v:(way|tab)/.test(x.k)) ||
        S.find((x) => x.k.includes("@h0")) ||
        S[0]
      );
    }
    set(s) {
      this.cur = s.k;
      if (s.cl) {
        s.e.scrollIntoView({ block: "nearest", inline: "nearest" });
      }
      this.sync();
      if (this.zm) this.zoom(this.el);
    }
    move(d) {
      this.sync();
      const c = this.S.find((x) => x.k == this.cur);
      if (!c) return;
      const v = d == "up" || d == "down",
        sg = d == "right" || d == "down" ? 1 : -1,
        [x, y, w, h] = c.b,
        cx = x + w / 2,
        cy = y + h / 2;
      let best = null,
        bs = 1e9,
        row = null,
        rs = 1e9;
      const zn = this.o.zone && this.zones().z.find((g) => g.includes(c));
      const mine = v && c.cl ? this.S.filter((s) => s.cl == c.cl && s != c && (s.b[1] + s.b[3] / 2 - cy) * sg > 3) : [];
      if (v && c.cl && !mine.length) {
        const e = c.cl,
          room = sg > 0 ? e.scrollHeight - e.clientHeight - e.scrollTop : e.scrollTop;
        if (room > 4) {
          e.scrollTop += sg * Math.min(room, e.clientHeight * 0.6);
          return this.sync();
        }
      }
      for (const s of mine.length ? mine : this.S) {
        if (s == c) continue;
        const [a, b, p, q] = s.b,
          sx = a + p / 2,
          sy = b + q / 2;
        const main = v ? (sy - cy) * sg : (sx - cx) * sg;
        if (main <= 3) continue;
        const gap = v
          ? Math.max(0, sg > 0 ? b - (y + h) : y - (b + q))
          : Math.max(0, sg > 0 ? a - (x + w) : x - (a + p));
        const ov = v ? Math.min(x + w, a + p) - Math.max(x, a) : Math.min(y + h, b + q) - Math.max(y, b);
        const cr = ov > 0 ? 0 : -ov;
        const sc = gap + main * 0.35 + cr * 2.6 + Math.abs(v ? sx - cx : sy - cy) * 0.28;
        if (cr > main * 1.7 + 30) continue;
        const z = zn && (v ? 1 : zn.includes(s) ? 0.4 : 1);
        if (!v && ov > Math.min(h, q) * 0.45 && (!zn || zn.includes(s)) && sc < rs) {
          rs = sc;
          row = s;
        }
        if (sc * (z || 1) < bs) {
          bs = sc * (z || 1);
          best = s;
        }
      }
      if (row) best = row;
      if (this.o.edge && this.o.edge(d, c, best)) return this.sync();
      if (best) return this.set(best);
      const z = this.zones().z;
      const zi = z.findIndex((g) => g.includes(c));
      if (v && z.length > 1) {
        const n = z[zi + (sg > 0 ? 1 : -1)];
        if (n) this.set(n.reduce((a, b) => (this.far(b.b, c.b) < this.far(a.b, c.b) ? b : a)));
      }
    }
    // zones: the table says which, everything else goes by rows
    zones() {
      const S = this.S,
        f = this.o.zone;
      if (f) {
        const m = new Map();
        for (const s of S) {
          const z = f(s);
          if (z == null) continue;
          m.has(z) ? m.get(z).push(s) : m.set(z, [s]);
        }
        if (m.size > 1) {
          const k = [...m.keys()].sort((a, b) => a - b);
          return { z: k.map((x) => m.get(x)), n: k };
        }
      }
      const z = [];
      for (const s of [...S].sort((a, b) => a.b[1] + a.b[3] / 2 - b.b[1] - b.b[3] / 2)) {
        const g = z[z.length - 1],
          m = s.b[1] + s.b[3] / 2;
        if (g && m < g.y + Math.max(26, g.h * 0.6)) g.push(s);
        else {
          const n = [s];
          n.y = m;
          n.h = s.b[3];
          z.push(n);
        }
      }
      return { z };
    }
    jump(n) {
      this.sync();
      const { z } = this.zones();
      if (z.length < 2) return;
      const c = this.S.find((x) => x.k == this.cur);
      let i = z.findIndex((g) => g.includes(c));
      i = (i + n + z.length) % z.length;
      const g = z[i],
        m = (this.mem = this.mem || {});
      const key = g[0].k;
      this.set(g.find((s) => s.k == m[i]) || g.slice().sort((a, b) => a.b[0] - b.b[0] + (a.b[1] - b.b[1]) * 3)[0]);
    }
    // the cards a choice is waiting on, in reading order
    direct() {
      const S = this.S || this.stops();
      if (this.o.direct) {
        const d = this.o.direct(S);
        if (d) return d.slice(0, 9);
      }
      const d = S.filter((s) => /^do:t\d+$/.test(s.k));
      return d.sort((a, b) => +a.k.slice(4) - +b.k.slice(4)).slice(0, 9);
    }
    txt(e) {
      return (e.getAttribute("aria-label") || e.textContent || "").trim();
    }
    find(a, S = this.S) {
      if (!S) return null;
      const w = this.o.find && this.o.find(a, S);
      if (w !== undefined) return w;
      const t = (re) => S.find((s) => s.e.tagName == "BUTTON" && re.test(this.txt(s.e)));
      if (a == "confirm")
        return (
          S.filter(
            (s) =>
              s.e.tagName == "BUTTON" &&
              getComputedStyle(s.e).backgroundColor == "rgb(200, 16, 46)" &&
              !/end turn|close|done|^back/i.test(this.txt(s.e)),
          ).pop() || null
        );
      if (a == "back") return t(/^(cancel|back|no one|close|done|resume|\u2715)/i) || null;
      if (a == "end") return t(/^end turn/i) || null;
      if (a == "undo") return t(/^(undo|\u21b6)/i) || null;
      if (a == "menu") return t(/^menu/i) || null;
      if (a == "view")
        return (
          S.find((s) => /table view/i.test(this.txt(s.e)) && s.e.tagName == "BUTTON") || t(/change playmat/i) || null
        );
      if (a == "log") return t(/^(game )?log/i) || null;
      return null;
    }
    press(e) {
      if (!e) return;
      const s = this.S.find((x) => x.e == e);
      this.cur = s ? s.k : this.cur;
      if (this.o.press && this.o.press(e, s)) {
      } else if (e.tagName == "INPUT" && e.type == "checkbox") e.click();
      else e.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, composed: true }));
      this.sync();
    }
    go(a) {
      this.sync();
      this.o.lit && this.o.lit(a);
      if (/^(up|down|left|right)$/.test(a)) return this.move(a);
      if (a == "tabn" || a == "tabp") {
        const i = this.S.findIndex((x) => x.k == this.cur),
          n = this.S.length;
        return this.set(this.S[(i + (a == "tabn" ? 1 : -1) + n) % n]);
      }
      if (a == "zprev") return this.jump(-1);
      if (a == "znext") return this.jump(1);
      if (a[0] == "d" && a.length == 2) {
        const d = this.direct()[+a[1]];
        if (d) return this.press(d.e);
        a = "q" + a[1];
      }
      if (this.o.act && this.o.act(a, this.el)) return this.sync();
      if (a == "select") return this.press(this.el);
      if (a == "inspect" && this.o.inspect) return (this.o.inspect(this.el), this.sync());
      if (a == "inspect") return this.el && (this.el.dataset.card || this.el.dataset.zoom) && this.press(this.el);
      if (a == "start") {
        const f = this.find("confirm");
        return f ? this.press(f.e) : this.go("esc");
      }
      if (a == "back" || a == "esc") {
        const f = this.find("back");
        if (f) return this.press(f.e);
        const m = this.find("menu");
        return m && this.press(m.e);
      }
      const f = this.find(a);
      if (f) this.press(f.e);
    }
    hide() {
      this.on = 0;
      this.ov.innerHTML = "";
      this.drawn = "";
      this.o.off && this.o.off();
    }
    // ---- drawing: the ring is today's (Hero Red with a white edge); hints hang on the edge of what they press
    glyph(a, f) {
      if (this.dev == "kb") {
        const k = /^[dq]\d$/.test(a) ? DK[a[0] == "d" ? 0 : this.hand][+a[1]] : (KEY[a] || [])[this.hand];
        return k
          ? k
              .split("+")
              .map((x) => cap(x, f))
              .join("")
          : "";
      }
      const b =
        a[0] == "d" && a.length == 2 ? DB[+a[1]] : a[0] == "q" && a.length == 2 ? ["rt", "axyb"[+a[1]]] : BTN[a];
      return b
        ? b
            .map((x) =>
              x == "Hold"
                ? `<b style="font:800 ${f}px 'Public Sans',Arial;color:#fff;text-shadow:0 1px 2px #000">Hold</b>`
                : face(this.dev, x, f),
            )
            .join("")
        : "";
    }
    paint() {
      if (!this.on) return;
      const S = this.S || [],
        W = this.root.offsetWidth,
        H = this.root.offsetHeight,
        ph = W < 600,
        f = ph ? 10.5 : 13;
      let h = "";
      const c = S.find((x) => x.k == this.cur);
      const at = (s, g, m = "tl") => {
        if (!g) return;
        const [x, y, w, hh] = s.b;
        const n = (g.match(/inline-flex/g) || [1]).length,
          gw = n * f * 1.9;
        let X = x + (m == "tc" ? w / 2 - gw / 2 : m == "tr" ? w - gw - 4 : -3),
          Y = m == "in" ? y + hh / 2 - f * 0.85 : y - f * 0.95;
        if (m == "br") {
          X = x + w - gw - 1;
          Y = y + hh - f * 0.95;
        }
        if (m == "bc") {
          X = x + w / 2 - gw / 2;
          Y = y + hh - f * 0.8;
        }
        X = Math.max(2, Math.min(W - gw - 3, X));
        Y = Math.max(2, Math.min(H - f * 1.9, Y));
        h += `<div data-h="1" style="position:absolute;left:${r(X)}px;top:${r(Y)}px;display:flex;gap:2px;align-items:center">${g}</div>`;
      };
      let vis = 1;
      if (c && c.cl) {
        const l = this.loc(c.cl);
        vis = c.b[1] + c.b[3] > l[1] + 6 && c.b[1] < l[1] + l[3] - 6;
      }
      if (c && vis) {
        let [x, y, w, hh] = c.b;
        const g = 4;
        x = Math.max(3, x - g);
        y = Math.max(3, y - g);
        const R_ = Math.min(W - 3, c.b[0] + w + g),
          B_ = Math.min((this.o.floor && this.o.floor(c)) || H - 3, c.b[1] + hh + g);
        h += `<div data-ring2="1" style="position:absolute;left:${r(x)}px;top:${r(y)}px;width:${r(R_ - x)}px;height:${r(B_ - y)}px;box-sizing:border-box;border:3px solid ${RED};border-radius:5px;box-shadow:0 0 0 2.5px #fff,inset 0 0 0 2px #fff,0 0 0 5px ${RED}66"></div>`;
      }
      if (this.hints) {
        const used = new Set();
        const D = this.direct();
        D.forEach((s, i) => {
          used.add(s.k);
          at(s, this.glyph("d" + i, f), "br");
        });
        const L = (this.o.layer && this.o.layer(S)) || [];
        if (!D.length)
          L.forEach(([s, a]) => {
            if (s && !used.has(s.k)) {
              used.add(s.k);
              at(s, this.glyph(a, f), "br");
            }
          });
        for (const a of [
          "confirm",
          "back",
          "end",
          "undo",
          "attack",
          "thwart",
          "recover",
          "form",
          "view",
          "menu",
          "log",
          "guide",
        ]) {
          const s = this.find(a);
          if (s && !used.has(s.k)) {
            used.add(s.k);
            if (ph && s.b[2] < 30) continue;
            const small = s.b[1] < 44 && this.o.table;
            at(
              s,
              this.glyph(a == "menu" && this.dev != "kb" && this.find("confirm") ? "back" : a, small ? f * 0.86 : f),
              small ? "bc" : "tl",
            );
          }
        }
      }
      if (this.o.legend) h += this.o.legend(c);
      if (h != this.drawn) {
        this.drawn = h;
        this.ov.innerHTML = h;
      }
      this.o.painted && this.o.painted();
    }
  }
  // the other boards: same keys, with each board's own way to look at a card
  const padFor = (el, v, W) => {
    const h = () => v.tk || v;
    const tv = v instanceof TV;
    return new PAD(
      tv ? v.pg : el,
      {
        get busy() {
          const x = h();
          return x.busy;
        },
        hover: (e) => h().hover && h().hover(e),
        zoom: (c) => h().zoom && h().zoom(c),
      },
      {
        W,
        table: 1,
        outer: el,
        ...(v.padDirect ? { direct: (S) => v.padDirect(S) } : {}),
        ...(v.padAct ? { act: (a) => v.padAct(a) } : {}),
        ...(tv ? { scope: () => (v.scr != "table" ? v.ov : null) } : {}),
        zoom: (e) => {
          const x = h();
          if (!x.zoom) return;
          const c = e && (e.dataset.zoom || e.dataset.card);
          x.zoom(null);
          if (c && N[c]) x.ph ? x.peek(c) : x.zoom(c, e);
        },
        inspect: (e) => {
          const x = h(),
            c = e && (e.dataset.zoom || e.dataset.card);
          if (c && c != "p" && IN[c] && !x.ins && x.s) openInspect(x, c);
        },
      },
    );
  };

  // A whole turn on the new tables with the keyboard or a controller.
  const HERO = (s) => ({
      c: "01001a",
      nm: "Spider-Man",
      max: 10,
      im: "h-spider",
      st: [
        ["THW", 2, T],
        ["ATK", 2, A],
        ["DEF", 3, D],
      ],
      v: s.hero.v,
      exh: s.hero.exh,
    }),
    PETER = (s) => ({
      c: "01001b",
      nm: "Peter Parker",
      max: 10,
      im: "h-peter",
      st: [["REC", 3, "#8a6a1c"]],
      v: s.hero.v,
      exh: s.hero.exh,
    });
  const COST = { "01005": 3, "01060": 2 };
  const who_ = (s, k) => (k == "hero" ? s.hero : s.allies.find((a) => a.c == k));
  const rdy = (s) => [...(s.hero.exh ? [] : ["hero"]), ...s.allies.filter((a) => !a.exh).map((a) => a.c)];
  const pwr = (s, k, m) =>
    k == "hero"
      ? 2
      : { "01002": [1, 1], "01059": [2, 2] }[k][m == "attack" ? 1 : 0] +
        (k == "01059" && m == "thwart" ? s.sides.length - 1 : 0);
  const strike = (q, src, to, n, m, ev) => {
    const s0 = q.s;
    let h;
    if (ev) {
      h = flyEv(q, ev, to, q.t);
      q.hit(
        to,
        h - 150,
        s0.minions.find((x) => x.c == to && x.tag == "Tough") ? "Tough!" : "-" + n,
        m == "thwart" ? T : RED,
      );
      h -= 150;
      q.t = h + 800;
    } else {
      const tough = m == "attack" && s0.minions.find((x) => x.c == to && x.tag == "Tough");
      h = q.lunge(src, to, q.t, { near: 0.55 });
      q.hit(to, h, tough ? "Tough!" : "-" + n, m == "thwart" ? T : RED);
      q.t = h + 780;
    }
    let dead;
    q.set((s) => {
      if (!ev) {
        who_(s, src).exh = 1;
        if (src != "hero") who_(s, src).v--;
      }
      if (m == "thwart") {
        const x = to == "01097" ? s.thr : s.sides.find((d) => d.c == to);
        x.v = Math.max(0, x.v - n);
        dead = to != "01097" && !x.v;
        s.log = `${N[to]}: ${x.v} threat left|${x.v} threat left`;
      } else {
        const x = to == "vil" ? s.vil : s.minions.find((d) => d.c == to);
        if (x.tag == "Tough") {
          x.tag = "";
          s.log = `${nm(to)} loses Tough|Loses Tough`;
        } else {
          x.v = Math.max(0, x.v - n);
          dead = to != "vil" && !x.v;
          s.log =
            to == "vil" ? `Rhino: ${x.v} health left` : x.v ? `${nm(to)}: ${x.v} health left` : `${nm(to)} is defeated`;
        }
      }
    }, h + 60);
    const z =
      m == "thwart"
        ? to != "01097" && s0.sides.find((d) => d.c == to).v <= n
        : to != "vil" && ((x) => x.tag != "Tough" && x.v <= n)(s0.minions.find((d) => d.c == to));
    if (z) {
      q.out(to, "ed", q.t);
      q.set((s) => {
        s.sides = s.sides.filter((x) => x.c != to);
        s.minions = s.minions.filter((x) => x.c != to);
        s.ek = [s.ek[0], s.ek[1] + 1, to];
      }, q.t + 480);
      q.t += 620;
    }
    if (!ev && src != "hero" && who_(s0, src).v <= 1) {
      q.out(src, "pd", q.t);
      q.set((s) => {
        s.allies = s.allies.filter((x) => x.c != src);
      }, q.t + 480);
      q.t += 600;
    }
    return "kt";
  };
  const foes = (s, m) =>
    m == "thwart"
      ? ["01097", ...s.sides.map((d) => d.c)]
      : [...s.minions.map((d) => d.c), ...(s.minions.some((d) => d.tag == "Guard") ? [] : ["vil"])];
  N_.kt = () => ({ title: "", text: "", free: 1, opts: [] });
  N_.kwho = (s, v) => ({
    title: v.m == "thwart" ? "Who thwarts?" : "Who attacks?",
    text: "Pick a glowing character",
    free: 1,
    opts: [{ t: "Cancel", fn: () => v.home() }],
    hot: rdy(s).map((k) => ({
      k,
      a: `${nm(k)} ${v.m}s`,
      chip: `${v.m == "thwart" ? "Thwart" : "Attack"} ${pwr(s, k, v.m)}`,
      fn: () => {
        v.src = k;
        v.node = "ktgt";
        v.draw();
      },
    })),
  });
  N_.ktgt = (s, v) => {
    const n = v.ev ? (v.ev == "01005" ? 8 : 3) : pwr(s, v.src, v.m);
    return {
      title: v.ev ? N[v.ev] : v.m == "thwart" ? `Thwart for ${n}` : `Attack for ${n}`,
      text:
        v.m == "thwart"
          ? "Pick a glowing scheme"
          : s.minions.some((d) => d.tag == "Guard")
            ? "Hydra Mercenary guards Rhino"
            : "Pick a glowing enemy",
      free: 1,
      opts: v.ev ? [] : [{ t: "Cancel", fn: () => v.home() }],
      hot: foes(s, v.m).map((k) => {
        const x = k == "vil" ? s.vil : k == "01097" ? s.thr : [...s.minions, ...s.sides].find((d) => d.c == k);
        return {
          k,
          a: `${k == "vil" ? "Rhino" : N[k]}`,
          chip:
            v.ph && s.minions.length + s.sides.length > 3
              ? ""
              : x.tag == "Tough"
                ? "Loses Tough"
                : v.m == "thwart"
                  ? `Leaves ${Math.max(0, x.v - n)}`
                  : x.v <= n
                    ? "Defeated"
                    : `Leaves ${x.v - n}`,
          go: (q) => strike(q, v.src || "hero", k, n, v.m, v.ev),
        };
      }),
    };
  };
  N_.kpay = (s, v) => {
    const C_ = COST[v.ev],
      p = v.paid(),
      h = s.hand.map((c, i) => [c, i]).filter(([c, i]) => i != v.play);
    const tg = (k) => () => {
      v.pay = v.pay.includes(k) ? v.pay.filter((x) => x != k) : [...v.pay, k];
      v.draw();
    };
    return {
      title: `${p} of ${C_} paid`,
      text:
        p >= C_
          ? `Ready to play ${N[v.ev]}`
          : v.ph
            ? "Pick glowing cards. Energy pays 2"
            : `Pick glowing cards to pay for ${N[v.ev]}. Energy pays 2.`,
      free: 1,
      opts: [{ t: "Cancel", fn: () => v.home() }, ...(p >= C_ ? [{ t: "Play it", red: 1, fn: () => v.playIt() }] : [])],
      hot: [
        ...h.map(([c, i]) => ({ k: "h" + i, a: `Pay with ${N[c]}`, fn: tg("h" + i) })),
        ...s.ups
          .map((u, i) => [u, i == 1 ? u.c + "b" : u.c])
          .filter(([u]) => u.c == "01008" && !u.exh)
          .map(([u, k]) => ({ k, a: "Pay with Web-Shooter", fn: tg(k) })),
      ],
    };
  };
  N_.kend = (s, v) => ({
    title: "You ended your turn",
    text: "The villain phase comes in from here. It has its own page.",
    free: 1,
    opts: [
      {
        t: "Next turn",
        red: 1,
        fn: () => {
          [s.hero, ...s.allies, ...s.ups].forEach((x) => (x.exh = 0));
          s.rd = (s.rd || 3) + 1;
          s.log = "Everyone is ready again|All ready again";
          v.home();
        },
      },
    ],
  });
  class KT extends VP {
    constructor(el, L, ph, W, H, man) {
      el.innerHTML = "";
      const mk = (t, h, x) => {
        const d = document.createElement("div");
        d.style.cssText = `position:absolute;left:0;top:${t}px;width:${W}px;height:${h}px;overflow:hidden;box-sizing:border-box;${P};${x}`;
        el.appendChild(d);
        return d;
      };
      const bar = mk(
          0,
          64,
          `background:${PAPER};color:${INK};display:flex;align-items:center;gap:${ph ? 6 : 10}px;padding:0 ${ph ? 8 : 24}px`,
        ),
        tb = mk(64, H, "background:#15110e"),
        vk = mk(64 + H, ph ? 238 : 206, `background:${INK};color:#fff;border-top:4px solid ${PAPER}`);
      bar.dataset.vk = vk.dataset.vk = "1";
      const wrap = document.createElement("div");
      wrap.style.cssText = `position:absolute;left:0;top:0;width:${W}px;height:${H}px;overflow:hidden;transform-origin:0 0`;
      tb.appendChild(wrap);
      super(wrap, L, ph, W, H, man);
      Object.assign(this, { bar, tb, vk, wrap });
      this.insDone = (id, c) => {
        const i = this.s.hand.indexOf(c);
        if (id == "act" && i >= 0 && COST[c]) this.startPay(i);
      };
      wrap.addEventListener("click", (e) => {
        const b = e.target.closest("button");
        if (!b || b.dataset.do || b.closest('[data-p="ins"]') || this.node != "kt" || this.busy) return;
        const t = (b.getAttribute("aria-label") || b.textContent).trim();
        const a = /^\d*attack/i.test(t)
          ? "attack"
          : /^\d*thwart/i.test(t)
            ? "thwart"
            : /recover/i.test(t)
              ? "recover"
              : /flip/i.test(t)
                ? "form"
                : /end turn/i.test(t)
                  ? "end"
                  : /^(undo|\u21b6)/i.test(t)
                    ? "undo"
                    : /playmat|table view/i.test(t)
                      ? "view"
                      : /menu/i.test(t)
                        ? "menu"
                        : /log/i.test(t)
                          ? "log"
                          : "";
        if (a) this.do(a);
      });
      const o = {
        W,
        outer: el,
        table: 1,
        scope: () => (this.tv && this.tv.scr != "table" ? this.tv.ov : null),
        dev: "kb",
        legend: (c) => this.legend(c),
        zone: (s) => this.zone(s),
        find: (a, S) => this.find(a, S),
        act: (a, e) => this.key(a, e),
        layer: (S) => this.abil().map(([k, f], i) => [S.find((s) => s.k.endsWith("@" + k)), "q" + i]),
        zoom: (e) => this.look(e),
        inspect: (e) => {
          const c = e && (e.dataset.zoom || e.dataset.card);
          if (c && IN[c]) {
            this.zoom(null);
            openInspect(this, c);
          }
        },
        floor: (c) =>
          ph &&
          !this.tv &&
          !this.ins &&
          (/@h\d/.test(c.k) || (/^do:t/.test(c.k) && /^h/.test((this.nd.hot[+c.k.slice(4)] || {}).k || "")))
            ? H - (this.node == "kt" ? 56 : 77)
            : 0,
        changed: () => this.panel_(),
        lit: (a) => this.lit(a),
        start: (S) => null,
        off: () => {
          this.zoom(null);
        },
      };
      this.pad = new PAD(tb, this, o);
      PAD.act = PAD.act || this.pad;
      this.panel_();
      vk.addEventListener("pointerdown", (e) => {
        const b = e.target.closest("[data-b]");
        if (!b) return;
        e.preventDefault();
        PAD.act = this.pad;
        this.pad.on = 1;
        const id = b.dataset.b;
        if (this.pad.dev == "kb") {
          this.pad.fire(id, 1);
          if (id == "inspect") {
            const u = () => {
              this.pad.fire(id, 0);
              window.removeEventListener("pointerup", u);
            };
            window.addEventListener("pointerup", u);
          }
          return;
        }
        if (id == "lt" || id == "rt") {
          this.pad.held[id] = !this.pad.held[id];
          this.pad.paint();
          return this.panel_();
        }
        this.pad.btn(id, 1);
        const u = () => {
          window.removeEventListener("pointerup", u);
          this.pad.btn(id, 0);
        };
        window.addEventListener("pointerup", u);
      });
      bar.addEventListener("click", (e) => {
        const b = e.target.closest("[data-d]");
        if (!b) return;
        const [d, h] = b.dataset.d.split(":");
        this.pad.dev = d;
        this.pad.hand = +h || 0;
        this.pad.held = {};
        this.pad.on = 1;
        PAD.act = this.pad;
        this.panel_();
        this.pad.sync();
      });
      this.pad.on = 1;
      this.pad.sync();
    }
    reset() {
      clearTimeout(this.tm);
      this.busy = null;
      this.free = 1;
      const s = base();
      s.f = { step: 0, todo: [], dealt: [], rows: [] };
      s.hs = {};
      s.hero.exh = 0;
      s.log = "Your turn. Move with the keys or a controller|Your turn";
      this.s = s;
      this.hist = [];
      this.pay = [];
      this.node = "kt";
      this.last = null;
      this.sheet = "";
      this.draw();
    }
    home() {
      this.node = "kt";
      this.ev = this.src = null;
      this.pay = [];
      this.play = null;
      this.draw();
    }
    back() {
      if (!this.hist.length) {
        this.s.log = "Nothing to undo";
        return this.draw();
      }
      const h = this.hist.pop();
      this.s = h.s;
      this.s.log = "Undone";
      this.home();
    }
    save() {
      this.hist.push({ s: C(this.s), node: "kt" });
    }
    draw() {
      const s = this.s,
        t = this.node == "kt";
      s.corner = t ? 0 : 1;
      s.actsOff = (t && !rdy(s).length) || !t ? 1 : 0;
      const nd = N_[this.node](s, this),
        h = new Set((nd.hot || []).map((x) => x.k));
      s.vil.dim = this.node == "ktgt" && this.m == "attack" && !h.has("vil") ? 1 : 0;
      const g = (o, k) => {
        o.ring = h.has(k) ? 1 : 0;
      };
      g(s.hero, "hero");
      g(s.vil, "vil");
      g(s.thr, "01097");
      s.allies.forEach((a) => g(a, a.c));
      s.minions.forEach((a) => g(a, a.c));
      s.sides.forEach((a) => g(a, a.c));
      s.ups.forEach((u, i) => g(u, i == 1 ? u.c + "b" : u.c));
      s.hs = Object.fromEntries(
        s.hand.map((c, i) => [
          i,
          t
            ? {}
            : this.node == "kpay"
              ? i == this.play
                ? { dim: 1 }
                : {
                    ring: 1,
                    up: this.pay.includes("h" + i) ? (this.ph ? 10 : 24) : 0,
                    check: this.pay.includes("h" + i),
                  }
              : { dim: 1 },
        ]),
      );
      super.draw();
      [...this.stage.querySelectorAll("button")].forEach((b) => (b.style.pointerEvents = "auto"));
      [...this.stage.querySelectorAll('[aria-label="Change playmat"]')].forEach((b) =>
        b.setAttribute("aria-label", "Table view"),
      );
      if (this.pad) {
        this.pad.sync();
        this.panel_();
      }
    }
    dock(run) {
      let c = "";
      const nd = this.nd,
        { ph, W, H, o } = this;
      if (!run && this.node != "kt") {
        const bt = (x, i) =>
            `<button type="button" data-do="o${i}" style="pointer-events:auto;height:46px;padding:0 ${x.red ? 20 : 16}px;border:${x.red ? 3 : 2}px solid ${INK};background:${x.red ? RED : "#fff"};color:${x.red ? "#fff" : INK};${x.red ? B + ";font-size:22px" : P + ";font-weight:800;font-size:14px"};cursor:pointer;white-space:nowrap">${x.t}</button>`,
          b = nd.opts.map(bt).join("");
        (nd.hot || []).forEach((x, i) => {
          let p = this.rect(x.k);
          const hand = /^h\d$/.test(x.k);
          if (hand)
            p = [p[0], p[1], p[2] * (i == this.s.hand.length - 2 ? 1 : 0.72), Math.min(p[3], H - p[1] - (ph ? 74 : 0))];
          c += `<button type="button" data-do="t${i}" data-zoom="${zc(this.s, x.k)}" aria-label="${x.a}" style="pointer-events:auto;position:absolute;left:${r(p[0])}px;top:${r(p[1])}px;width:${r(p[2])}px;height:${r(p[3])}px;border:0;background:transparent;cursor:pointer;padding:0"></button>`;
          if (x.chip) c += chip(o, x.k, x.chip).replace("z-index:70", "z-index:3");
        });
        c += ph
          ? `<div style="pointer-events:auto;position:absolute;left:0;top:${H - 74}px;width:${W}px;height:74px;box-sizing:border-box;background:${AMB};color:${INK};box-shadow:0 -3px 0 ${INK};display:flex;align-items:center;gap:8px;padding:0 10px"><div style="flex:1;min-width:0"><div style="${B};font-size:${nd.title.length > 17 ? 18 : 21}px;line-height:1.05">${nd.title}</div><div style="font-size:12.5px;font-weight:600;line-height:1.25;margin-top:2px">${nd.text}</div></div>${b}</div>`
          : corner(
              o,
              nd.title,
              nd.text,
              `<div style="display:flex;gap:10px;justify-content:flex-end">${b}</div>`,
            ).replace("z-index:70;", "z-index:70;pointer-events:auto;");
      }
      if (!run && this.sheet == "log")
        c += this.panel(
          this.sheetT || "Game log",
          `<div style="display:flex;flex-direction:column">${[
            ["01002", "Black Cat thwarted The Break-In! for 1", "-1", T],
            ["01059", "Jessica Jones attacked Sandman", "Tough", RED],
            ["01107", "Breakin' & Takin' came into play", "+3", AMB],
            ["01094", "Rhino hit you for 3", "-3", RED],
          ]
            .map((x) => row(x[0], x[1], num(x[2], x[3], x[3] == AMB ? INK : "#fff")))
            .join("")}</div>`,
          this.pb("Back to the table", "log", 1),
        );
      this.over.innerHTML = fast(c);
    }
    press(id) {
      if (id == "log") {
        this.sheet = this.sheet ? "" : "log";
        return this.dock();
      }
      if (this.busy) return;
      const nd = this.nd,
        a = id[0] == "o" ? nd.opts[+id.slice(1)] : id[0] == "t" ? nd.hot[+id.slice(1)] : null;
      if (!a) return;
      if (a.fn) return a.fn();
      if (!this.ev) this.save();
      this.run(a.go);
    }
    paid() {
      return this.pay.reduce((n, k) => n + (k[0] == "h" && this.s.hand[+k[1]] == "01088" ? 2 : 1), 0);
    }
    startPay(i) {
      const c = this.s.hand[i],
        s = this.s;
      const can =
        s.hand.reduce((n, x, j) => n + (j == i ? 0 : x == "01088" ? 2 : 1), 0) +
        s.ups.filter((u) => u.c == "01008" && !u.exh).length;
      if (s.hero.c == "01001b") {
        s.log = "Flip to Spider-Man to play this|Hero only";
        return this.draw();
      }
      if (can < COST[c]) {
        s.log = `Not enough to pay for ${N[c]}|Not enough to pay`;
        return this.draw();
      }
      this.ev = c;
      this.play = i;
      this.pay = [];
      this.node = "kpay";
      this.draw();
    }
    playIt() {
      this.save();
      const s = this.s,
        out = this.pay.filter((k) => k[0] == "h").map((k) => +k[1]);
      this.pay
        .filter((k) => k[0] != "h")
        .forEach((k) => {
          const u = s.ups[k.endsWith("b") ? 1 : 0];
          u.exh = 1;
          u.count--;
        });
      s.dk = [s.dk[0], s.dk[1] + out.length, out.length ? s.hand[out[0]] : s.dk[2]];
      s.hand = s.hand.filter((_, i) => !out.includes(i));
      s.ups = s.ups.filter((u) => u.count !== 0);
      this.pay = [];
      this.m = this.ev == "01005" ? "attack" : "thwart";
      this.src = null;
      this.node = "ktgt";
      s.log = `Playing ${N[this.ev]}`;
      this.draw();
    }
    commit() {
      super.commit();
      if (this.node == "kt" && !this.busy) {
        this.home();
      }
    }
    // ---- what the keys do on the table
    abil() {
      const s = this.s;
      if (this.node != "kt" || this.busy || this.sheet) return [];
      const m = s.ups.find((u) => u.c == "01091"),
        a = s.ups.find((u) => u.c == "01006");
      return [
        ...(m && !m.exh
          ? [
              [
                "01091",
                () => {
                  this.save();
                  m.exh = 1;
                  s.hand.push("01061");
                  s.dk = [s.dk[0] - 1, s.dk[1], s.dk[2]];
                  s.log = "Avengers Mansion: you draw 1 card|You draw 1 card";
                  this.draw();
                },
              ],
            ]
          : []),
        ...(a && !a.exh && s.hero.c == "01001b" && s.hero.v < 10
          ? [
              [
                "01006",
                () => {
                  this.save();
                  a.exh = 1;
                  s.hero.v = Math.min(10, s.hero.v + 4);
                  s.log = "Aunt May heals Peter for 4|Aunt May heals 4";
                  this.draw();
                },
              ],
            ]
          : []),
      ];
    }
    do(a) {
      const s = this.s,
        no = (t) => {
          s.log = t;
          this.draw();
        };
      if (this.busy) return;
      if (a == "attack" || a == "thwart") {
        if (s.hero.c == "01001b" && !s.allies.some((x) => !x.exh)) return no(`Flip to Spider-Man to ${a}`);
        const R_ = rdy(s).filter((k) => k != "hero" || s.hero.c != "01001b");
        if (!R_.length) return no("Everyone is exhausted");
        this.m = a;
        this.ev = null;
        if (R_.length == 1) {
          this.src = R_[0];
          this.node = "ktgt";
        } else this.node = "kwho";
        return this.draw();
      }
      if (a == "recover") {
        if (s.hero.c != "01001b") return no("Flip to Peter Parker to recover|Flip to recover");
        if (s.hero.exh) return no("Peter is exhausted");
        this.save();
        s.hero.v = Math.min(10, s.hero.v + 3);
        s.hero.exh = 1;
        return no("Peter recovers 3");
      }
      if (a == "form") {
        this.save();
        const p = s.hero.c == "01001a";
        s.hero = p ? PETER(s) : HERO(s);
        s.acts = p ? [["Recover", 3]] : base().acts;
        s.flip = p ? "Flip to<br>Spider-Man" : base().flip;
        s.foot = p
          ? [
              ["Recover", 3, "#8a6a1c"],
              ["Flip", "&#8635;", "#3a332b"],
            ]
          : null;
        return no(p ? "You flip to Peter Parker" : "You flip to Spider-Man");
      }
      if (a == "end") {
        this.save();
        this.node = "kend";
        return this.draw();
      }
      if (a == "undo") return this.back();
      if (a == "log" || a == "recap") {
        this.sheetT = a == "log" ? "Game log" : "Rhino's last turn";
        return this.press("log");
      }
      if (a == "view") return this.openTV("panel");
      if (a == "menu") return this.openTV("menu");
    }
    key(a, e) {
      if (this.tv || this.ins || (this.z && this.ph)) return a == "view" && this.tv ? (this.tv.act("close"), 1) : 0;
      if (this.sheet) return /^(back|esc|start|log|recap)$/.test(a) ? (this.press("log"), 1) : 0;
      const t = this.node == "kt";
      if (t && /^(attack|thwart|recover|form|end|undo|log|recap|view)$/.test(a)) {
        this.do(a);
        return 1;
      }
      if (!t && /^(view|log|recap)$/.test(a)) {
        this.do(a);
        return 1;
      }
      if (t && /^(back|esc|start|menu|confirm)$/.test(a)) {
        if (a != "confirm") this.do("menu");
        return 1;
      }
      if (/^q\d$/.test(a)) {
        const x = this.abil()[+a[1]];
        if (x) x[1]();
        return 1;
      }
      if (a == "select" && t && e && e.dataset.card) {
        const w = e.closest("[data-k]"),
          k = w && w.dataset.k;
        if (/^h\d$/.test(k) && COST[this.s.hand[+k[1]]]) {
          this.startPay(+k[1]);
          return 1;
        }
        const x = this.abil().find((x) => x[0] == k);
        if (x) {
          x[1]();
          return 1;
        }
        if (/^h\d$/.test(k) || IN[e.dataset.card]) return 0;
        return 1;
      }
      return 0;
    }
    find(a, S) {
      if (this.tv || this.ins || this.sheet) return undefined;
      const t = (re) => S.find((s) => s.e.tagName == "BUTTON" && re.test(this.pad.txt(s.e))) || null;
      return {
        attack: () => t(/^\d*attack/i),
        thwart: () => t(/^\d*thwart/i),
        recover: () => t(/^\d*recover/i),
        form: () => t(/flip/i),
        undo: () => t(/^(undo|\u21b6)/i),
        end: () => t(/^end turn/i),
      }[a]?.();
    }
    zone(s) {
      const k = (s.e.closest('[data-k]:not([data-k="board"])') || { dataset: {} }).dataset.k,
        d = s.e.dataset.do;
      if (this.tv || this.ins || this.sheet) return null;
      let id = k;
      if (d && d[0] == "t") {
        id = this.nd.hot[+d.slice(1)]?.k;
      } else if (d) return 4;
      if (!id) return s.b[1] < 48 ? 0 : 4;
      if (id == "top") return 0;
      if (/^h\d$/.test(id)) return 3;
      if (/^(acts|end)$/.test(id)) return 4;
      const q = this.s;
      return id == "hero" ||
        /^p[kd]$|^01001|^h(bar|exh)/.test(id) ||
        [...q.allies, ...q.ups].some((u) => u.c == id.slice(0, 5))
        ? 2
        : s.b[1] > this.H * 0.52 && this.L == "A"
          ? 2
          : 1;
    }
    look(e) {
      this.zoom(null);
      const c = e && (e.dataset.zoom || e.dataset.card);
      if (!c || !N[c]) return;
      if (this.ph) {
        const w = LAND.has(c) ? 300 : 210,
          h = LAND.has(c) ? w * 0.699 : w / 0.697,
          b = this.pad.loc(e),
          up = b[1] + b[3] / 2 > this.H * 0.5;
        const d = document.createElement("div");
        d.style.cssText = `position:absolute;left:${(this.W - w) / 2}px;top:${up ? Math.max(46, b[1] - h - 10) : Math.min(this.H - h - 70, b[1] + b[3] + 10)}px;width:${w}px;height:${h}px;z-index:99;pointer-events:none;border-radius:11px;overflow:hidden;box-shadow:0 0 0 3px ${INK},0 20px 50px #000`;
        d.innerHTML = `<img src="${U(c)}" alt="" style="width:100%;height:100%;display:block">`;
        this.el.appendChild(d);
        this.z = d;
        return;
      }
      this.zoom(c, e);
    }
    legend(c) {
      const p = this.pad,
        f = this.ph ? 10.5 : 13;
      if (this.tv || this.ins || this.sheet || this.busy) return "";
      const k = c && (c.e.closest("[data-k]") || { dataset: {} }).dataset.k,
        hand = /^h\d$/.test(k),
        card = c && (c.e.dataset.card || c.e.dataset.zoom),
        cd = card && card != "p";
      const verb =
        c && /^do:t/.test(c.k)
          ? "Pick"
          : hand && COST[card]
            ? "Play"
            : c && c.e.tagName == "BUTTON"
              ? "Press"
              : this.abil().some((x) => x[0] == k)
                ? "Use"
                : cd
                  ? "Inspect"
                  : "";
      const it = [
        ...(verb ? [["select", verb]] : []),
        ...(cd ? [["inspect", this.ph ? (verb == "Inspect" ? "Zoom" : "Inspect") : "Inspect, hold to zoom"]] : []),
      ];
      const [x, w] = this.ph ? [136, this.W - 136 - 92] : [956, 306];
      return `<div style="position:absolute;left:${x}px;top:${this.ph ? 5 : 9}px;width:${w}px;height:30px;display:flex;align-items:center;gap:${this.ph ? 6 : 12}px;background:${INK};border-radius:8px;padding:0 ${this.ph ? 3 : 6}px;box-sizing:border-box;overflow:hidden;font:700 ${this.ph ? 11.5 : 13.5}px 'Public Sans',Arial,sans-serif;color:#fff;white-space:nowrap">${it.map(([a, t]) => `<span style="display:flex;align-items:center;gap:${this.ph ? 3 : 5}px">${p.glyph(a, f)}${t}</span>`).join("")}</div>`;
    }
    // ---- the table view panel, the menu and Settings, over this table
    openTV(scr) {
      if (this.tv || this.busy) return;
      const me = this,
        ov = document.createElement("div");
      ov.style.cssText = "position:absolute;inset:0;z-index:95;pointer-events:none";
      this.tb.appendChild(ov);
      const tv = (this.tv = Object.create(TV.prototype));
      Object.assign(tv, {
        el: ov,
        ov,
        tb: this.wrap,
        bar: document.createElement("div"),
        pg: this.tb,
        ph: this.ph,
        W: this.W,
        H: this.H,
        sm: this.ph && this.H < 700,
        lay: this.L,
        mat: this.s.mat,
        match: this.s.mat == "m-spider" ? 1 : 0,
        roll: 1,
        way: 2,
        scr: "table",
        tab: "Display",
        from: "",
        seen: 1,
      });
      tv.table = () => {
        me.L = tv.lay;
        me.R = me.ph ? (s) => F[me.L].p(s, me.W, me.H) : (s) => F[me.L].w(s);
        me.s.mat = tv.mat;
        me.draw();
      };
      tv.paint = function (old) {
        TV.prototype.paint.call(this, old);
        [...ov.querySelectorAll('[data-v="lay:C"]')].forEach((b) => {
          b.disabled = true;
          b.style.opacity = 0.45;
        });
        if (this.scr == "table") {
          ov.remove();
          me.tv = null;
        }
        if (me.pad) {
          me.pad.sync();
          me.panel_();
        }
      };
      ov.addEventListener("click", (e) => {
        const b = e.target.closest("[data-v]");
        if (b) tv.act(b.dataset.v);
      });
      ov.addEventListener("change", (e) => {
        const k = e.target.dataset.k;
        if (k) tv[k] = e.target.checked ? 1 : 0;
      });
      tv.act(scr);
    }
    // ---- the drawn keyboard or controller under the table
    lit(a) {
      if (!a) {
        return this.panel_();
      }
      const b = this.vk && this.vk.querySelector(`[data-b="${a}"]`);
      if (b && b.animate)
        b.animate([{ background: AMB, color: INK }, { background: AMB, color: INK, offset: 0.6 }, {}], {
          duration: 420,
        });
    }
    panel_() {
      if (!this.vk || !this.pad) return;
      const { ph, W } = this,
        p = this.pad,
        d = p.dev;
      const opt = ph
        ? [
            ["kb", "Keys"],
            ["xbox", "Xbox"],
            ["ps", "PlayStation"],
            ["sw", "Switch"],
          ]
        : [
            ["kb:0", "Keyboard, left hand"],
            ["kb:1", "Keyboard, right hand"],
            ["xbox", "Xbox"],
            ["ps", "PlayStation"],
            ["sw", "Switch"],
          ];
      const now = d == "kb" ? (ph ? "kb" : "kb:" + p.hand) : d;
      const bh = `${ph ? "" : `<span style="font-weight:700;font-size:16px;margin-right:auto">Click the table, then use your own keys or controller, or press the ones drawn below.</span>`}${opt.map(([k, t]) => `<button type="button" data-d="${k}" aria-pressed="${k == now}" style="height:44px;${ph ? "flex:1 1 auto;padding:0 4px" : "padding:0 14px"};border:2px solid ${INK};background:${k == now ? INK : "#fff"};color:${k == now ? "#fff" : INK};font:800 ${ph ? 13.5 : 14}px 'Public Sans',Arial,sans-serif;cursor:pointer;white-space:nowrap">${t}</button>`).join("")}`;
      if (this.bar.h_ != bh) {
        this.bar.h_ = bh;
        this.bar.innerHTML = bh;
      }
      const h = d == "kb" ? this.keys_() : this.pad_();
      if (this.vk.h_ != h) {
        this.vk.h_ = h;
        this.vk.innerHTML = h;
      }
    }
    keys_() {
      const { ph, W } = this,
        h = this.pad.hand,
        f = ph ? 12 : 15;
      const c = (id, t, w) =>
        `<button type="button" data-b="${id}" style="min-width:${ph ? 30 : 44}px;${w ? `width:${w}px;` : ""}height:${ph ? 30 : 42}px;padding:0 ${ph ? 5 : 9}px;background:#fff;color:${INK};border:2px solid ${INK};border-radius:6px;box-shadow:0 3px 0 #8f8674;font:800 ${f}px 'Public Sans',Arial,sans-serif;cursor:pointer;white-space:nowrap">${t}</button>`;
      const mv = h ? ["I", "J", "K", "L"] : ["W", "A", "S", "D"];
      const g = (t, b) =>
        `<div style="display:flex;flex-direction:column;align-items:center;gap:${ph ? 3 : 7}px"><div style="display:flex;gap:${ph ? 3 : 5}px">${b}</div><div style="font-size:${ph ? 11.5 : 13.5}px;font-weight:700;white-space:nowrap">${t}</div></div>`;
      const k = (a, t) => g(t, c(a, KEY[a][h].replace("+", " + ")));
      const move = `<div style="display:grid;grid-template-columns:repeat(3,auto);gap:${ph ? 3 : 5}px;justify-items:center"><span></span>${c("up", mv[0])}<span></span>${c("left", mv[1])}${c("down", mv[2])}${c("right", mv[3])}<span style="grid-column:1/-1;font-size:${ph ? 11.5 : 13.5}px;font-weight:700">Move, or the arrows</span></div>`;
      const a = [
          k("select", "Select"),
          k("inspect", ph ? "Inspect" : "Inspect, hold to zoom"),
          k("back", "Back"),
          g("Zone up, down", c("zprev", KEY.zprev[h]) + c("znext", KEY.znext[h])),
          k("attack", "Attack"),
          k("thwart", "Thwart"),
          k("recover", "Recover"),
          k("form", "Flip"),
        ],
        b = [
          g(
            ph ? "Abilities, choices" : "Abilities, or pick a glowing card",
            [0, 1, 2, 3].map((i) => c("d" + i, DK[h][i])).join(""),
          ),
          k("confirm", "Confirm"),
          k("end", "End turn"),
          k("undo", "Undo"),
          k("recap", "Villain recap"),
          k("log", "Log"),
          k("view", "Table view"),
          k("menu", "Menu"),
        ];
      return ph
        ? `<div style="padding:8px 8px;display:flex;flex-wrap:wrap;gap:7px 9px;justify-content:center;align-items:flex-end">${[...a.slice(0, 3), a[3], ...a.slice(4), b[0], ...b.slice(1, 4), b[6], b[7]].join("")}</div>`
        : `<div style="height:100%;display:flex;align-items:center;gap:44px;padding:0 34px"><div>${move}</div><div style="flex:1;display:flex;flex-direction:column;gap:18px"><div style="display:flex;justify-content:space-between">${a.join("")}</div><div style="display:flex;justify-content:space-between">${b.join("")}</div></div></div>`;
    }
    pad_() {
      const { ph, W } = this,
        p = this.pad,
        fam = p.dev,
        H = p.held,
        t = (this.nd && this.nd.hot && this.nd.hot.length) || 0;
      const cp =
        H.lt && !t
          ? {
              a: "Attack",
              b: "Flip",
              x: "Thwart",
              y: "Recover",
              lb: "Undo",
              rb: "End turn",
              view: "Table view",
              menu: "Confirm",
            }
          : t && (H.lt || H.rt)
            ? { a: "Pick", b: "Pick", x: "Pick", y: "Pick", lb: "", rb: "", view: "Recap", menu: "Confirm" }
            : H.rt
              ? {
                  a: "Ability 1",
                  x: "Ability 2",
                  y: "Ability 3",
                  b: "Ability 4",
                  lb: "",
                  rb: "",
                  view: "Recap",
                  menu: "Confirm",
                }
              : {
                  a: "Select",
                  b: "Back",
                  x: "Guide",
                  y: "Inspect",
                  lb: "Zone up",
                  rb: "Zone down",
                  view: "Recap",
                  menu: "Confirm, or menu",
                };
      const s = ph ? 40 : 46;
      const fb = (b, x, y) =>
        `<button type="button" data-b="${b}" aria-label="${b}" style="position:absolute;left:${x}px;top:${y}px;width:${s}px;height:${s}px;border-radius:50%;background:#2b2621;color:${PF[fam][b][1]};border:3px solid ${PF[fam][b][1]};font:900 ${ph ? 18 : 21}px/1 'Public Sans',Arial,sans-serif;cursor:pointer;padding:0">${PF[fam][b][0]}</button>`;
      const cl = (t, x, y, al = "center", w = 90) =>
        `<span style="position:absolute;left:${x}px;top:${y}px;width:${w}px;text-align:${al};font-size:${ph ? 11.5 : 13.5}px;font-weight:700;line-height:1.1;pointer-events:none">${t}</span>`;
      const sh = (b, x, y, w, on) =>
        `<button type="button" data-b="${b}" style="position:absolute;left:${x}px;top:${y}px;width:${w}px;height:${ph ? 34 : 38}px;border-radius:${b[0] == "l" || b[0] == "r" ? "12px 12px 5px 5px" : "19px"};background:${on ? AMB : "#fff"};color:${INK};border:2px solid ${INK};box-shadow:0 3px 0 #8f8674;font:800 ${ph ? 12.5 : 14.5}px 'Public Sans',Arial,sans-serif;cursor:pointer;padding:0">${PF[fam][b]}</button>`;
      const ar = (b, x, y, g) =>
        `<button type="button" data-b="${b}" aria-label="${b}" style="position:absolute;left:${x}px;top:${y}px;width:${ph ? 34 : 38}px;height:${ph ? 34 : 38}px;background:#fff;color:${INK};border:2px solid ${INK};border-radius:6px;font-size:16px;font-weight:800;cursor:pointer;padding:0">${g}</button>`;
      // the right-hand cluster: Switch swaps the places, the words stay with the letters
      const pos = fam == "sw" ? { a: "r", b: "d", x: "u", y: "l" } : { a: "d", b: "r", x: "l", y: "u" };
      const cx = ph ? W - 84 : 1010,
        cy = ph ? 142 : 96,
        o = ph ? 36 : 42;
      const P_ = { u: [0, -o], d: [0, o], l: [-o - 4, 0], r: [o + 4, 0] };
      let c = "";
      for (const b of "abxy") {
        const [dx, dy] = P_[pos[b]];
        c += fb(b, cx + dx - s / 2, cy + dy - s / 2);
      }
      for (const b of "abxy") {
        const q = pos[b],
          [dx, dy] = P_[q];
        c +=
          q == "u"
            ? cl(cp[b], cx - 60, cy + dy - s / 2 - (ph ? 15 : 19), "center", 120)
            : q == "d"
              ? cl(cp[b], cx - 60, cy + dy + s / 2 + 3, "center", 120)
              : q == "l"
                ? ph
                  ? cl(cp[b], cx + dx - s / 2 - 20, cy + s / 2 + 3, "center", 62)
                  : cl(cp[b], cx + dx - s / 2 - 98, cy - 7, "right")
                : ph
                  ? cl(cp[b], cx + dx - s / 2 + 2, cy + s / 2 + 3, "center", 62)
                  : cl(cp[b], cx + dx + s / 2 + 8, cy - 7, "left");
      }
      const dx = ph ? 64 : 400,
        dy = ph ? 142 : 96,
        q = ph ? 33 : 37,
        z = ph ? 17 : 19;
      c +=
        ar("up", dx - z, dy - q - z, "&#9650;") +
        ar("down", dx - z, dy + q - z, "&#9660;") +
        ar("left", dx - q - z, dy - z, "&#9664;") +
        ar("right", dx + q - z, dy - z, "&#9654;") +
        cl("Move", dx - 45, dy + q + z + 4);
      if (ph) {
        c +=
          sh("lt", 8, 8, 62, H.lt) +
          sh("lb", 76, 8, 62) +
          sh("rb", W - 138, 8, 62) +
          sh("rt", W - 70, 8, 62, H.rt) +
          cl(cp.lb || "", 72, 46, "center", 70) +
          cl("Hold", 8, 46, "center", 62) +
          cl("Hold", W - 70, 46, "center", 62) +
          cl(cp.rb || "", W - 142, 46, "center", 70) +
          sh("view", W / 2 - 45, 84, 66) +
          cl(cp.view, W / 2 - 62, 122, "center", 100) +
          sh("menu", W / 2 - 45, 158, 66) +
          cl(cp.menu, W / 2 - 57, 196, "center", 90);
      } else
        c +=
          sh("lt", 60, 34, 120, H.lt) +
          sh("lb", 60, 114, 120) +
          cl(H.lt ? "Held. Press it again to let go" : "Hold for actions", 30, 77, "center", 180) +
          cl(cp.lb || "", 60, 157, "center", 120) +
          sh("rt", 1260, 34, 120, H.rt) +
          sh("rb", 1260, 114, 120) +
          cl(H.rt ? "Held. Press it again to let go" : "Hold for abilities and targets", 1210, 77, "center", 220) +
          cl(cp.rb || "", 1260, 157, "center", 120) +
          sh("view", 590, 72, 104) +
          cl(cp.view + (cp.view == "Recap" ? ", hold for the log" : ""), 552, 115, "center", 180) +
          sh("menu", 742, 72, 104) +
          cl(cp.menu, 704, 115, "center", 180);
      return c;
    }
  }

  return (el, L, ph, W, H, man, kind) => {
    if (kind == "camp" || kind == "run") skinOn();
    if (kind == "keys") return new KT(el, L, ph, W, H, man);
    const v =
      kind == "side"
        ? new SD(el, L, ph, W, H)
        : kind == "sidevp"
          ? new SV(el, L, ph, W, H, man)
          : kind == "setup"
            ? new SU(el, L, ph, W, H)
            : kind == "form"
              ? new FM(el, L, ph, W, H)
              : GT[kind]
                ? new GX(el, L, ph, W, H, kind)
                : kind == "view"
                  ? new TV(el, L, ph, W, H, man)
                  : kind == "run"
                    ? new CP(el, L, ph, W, H, man)
                    : kind == "insp"
                      ? new IS(el, L, ph, W, H, man)
                      : kind
                        ? new TK(el, L, ph, W, H, man, kind)
                        : new (ph ? VP : VD)(el, L, ph, W, H, man);
    v.pad = padFor(el, v, W);
    return v;
  };
})();
