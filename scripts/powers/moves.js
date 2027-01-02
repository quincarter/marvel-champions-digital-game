/**
 * What powers are built from: the parts they share (`parts`), and ready-made moves that need only a figure, its colors
 * and where things land (`moves`). Places are in the drawing's pixels (`G` is the middle of what is hit, `F` the card
 * the power comes from), points on a figure in its scan's, and times in ms from the hit.
 */

/** `kit`, the drawing tools of `effects.js`, with the parts below added. */
export function parts(kit) {
  const { G, F, FIG, frame, cl, lerpA } = kit;
  /** From 0 to 1, fast at first. */
  const ease = (u) => 1 - Math.pow(1 - cl(u), 3);
  /** A number for a shader: one below 0 in brackets, or `t-` before it would read as `t--`. */
  const fx = (v) => (v < 0 ? `(${v.toFixed(3)})` : v.toFixed(3));
  /** From 0 to 1, slow at both ends. */
  const smooth = (u) => u * u * (3 - 2 * u);
  /** Blurred over all the time since the last frame, or a fast figure would show twice in between. */
  const smear = () => Math.max(18, frame.gap);
  const at2 = ([x, y]) => `vec2(${fx(x)},${fx(y)})`;
  const ON = "(1.-P(900.,1400.))";
  /** While frames are few (until `way`, and from `out`) a figure is blurred over all the time between two of them. */
  const between = (t, out, way = -999) => (t > out || t < way ? 77 : undefined);

  /** A leap from the card that lands with its `px` on `to` at 0, hangs there and springs back at `off`. */
  const leap = ({ from = [60, -40], to, s, r, arc = 80, lead = -440, pace = 2.4, off = 300, back = [-170, 110] }) => ({
    at: (q) => {
      const u = cl((q - lead) / -lead),
        k = Math.pow(u, pace),
        b = Math.pow(cl((q - off) / 320), 2);
      return {
        x: lerpA(F.x + from[0], G.x + to[0], k) + b * back[0],
        y: lerpA(F.y + from[1], G.y + to[1], k) - Math.sin(Math.PI * k) * arc + b * back[1],
        s: lerpA(s[0], s[1], Math.pow(u, 1.6)) * (1 - 0.4 * b),
        r: lerpA(r[0], r[1], k),
      };
    },
    al: (q) => Math.min(cl((q - lead) / 80), 1 - cl((q - off - 30) / 240)),
  });

  /** Where a thing thrown is at `q`, on its way past each `[when, where]`; the last stretch bends up by `arc`. */
  const along = (q, path, arc) => {
    const last = path.length - 2,
      i = Math.min(
        last,
        Math.max(
          0,
          path.findLastIndex(([when]) => q >= when),
        ),
      ),
      [a, [ax, ay]] = path[i],
      [c, [cx, cy]] = path[i + 1],
      k = cl((q - a) / (c - a));
    return [lerpA(ax, cx, k), lerpA(ay, cy, k) - (i === last ? Math.sin(Math.PI * k) * arc : 0)];
  };
  /** A cut's points, further out from the middle of what is hit: an edge goes past the card, its mark does not. */
  const far = (points, by) => points.map((at) => at.map((v) => v * by));

  /** The flash of an edge through the air, from one point to another round what is hit, at `q`. */
  const slash = (q, from, to, { col = "vec3(.75,.85,1.)", w = 7, bow = 26, quick = 75 } = {}) => `
    if(t>${fx(q - 60)}&&t<${fx(q + 210)}){
      vec2 a=G+${at2(from)},c=G+${at2(to)},d=normalize(c-a);
      float k=P(${fx(q - 50)},${fx(q - 50 + quick)}),l=P(${fx(q)},${fx(q + 170)}),L=length(c-a),x=dot(p-a,d)/L;
      float n=sin(3.1416*clamp(x,0.,1.)),y=dot(p-a,vec2(-d.y,d.x))+n*${fx(bow)},z=${fx(w)}*n;
      float e=smoothstep(l-.05,l+.3,x)*smoothstep(k+.01,k-.04,x)*step(0.,x)*step(x,1.);
      b+=(vec3(1.5)*exp(-y*y/(z*z+.5))+${col}*exp(-abs(y)/(z*2.+1.))*.75)*e;
    }`;
  /** A cut left in the card by that edge. */
  const mark = (q, from, to, { col = "vec3(1.,.7,.4)", w = 8, hot = 200 } = {}) =>
    `gouge(b,p,G+${at2(from)},G+${at2(to)},${fx(w)},P(${fx(q - 30)},${fx(q + 45)})*1.15,
      exp(-max(t-${fx(q)},0.)/${fx(hot)}),${col},${ON});`;
  /** The same for a hand of claws: `n` edges side by side, `gap` apart. */
  const rake = (how, n, gap, q, from, to, opts) =>
    Array.from({ length: n }, (_, i) => {
      const len = Math.hypot(to[0] - from[0], to[1] - from[1]),
        k = (i - (n - 1) / 2) * gap,
        nx = (-(to[1] - from[1]) / len) * k,
        ny = ((to[0] - from[0]) / len) * k;
      return how(q + i * 7, [from[0] + nx, from[1] + ny], [to[0] + nx, to[1] + ny], opts);
    }).join("");
  const SPARKS = (q, seed, col, v = 250, at = [0, 0], fade = "") =>
    `b+=sparks(p,G+${at2(at)},(t-${fx(q)})/1000.,${fx(seed)},${fx(v)},${col},.75,300.)${fade && `*${fade}`};`;
  /** Marks fade out inside the card: one that ran to its edge would stop there in a straight line. */
  const EDGE = (none = 4, all = 28) =>
    `b=mix(base(p),b,smoothstep(${fx(none)},${fx(all)},min(104.-abs(p.x-G.x),145.-abs(p.y-G.y))));`;
  const LIT = (col, rest = 0.14) => FIG(col, `exp(-max(t,0.)/170.)*smoothstep(-70.,0.,t)+${rest}`);
  /** Rings of light going out from a point, from `q` on. */
  const RING = (q, c, col, R = 150, w = 3, long = 420) => `
    {
      float e=P(${fx(q)},${fx(q + long)});
      if(e>0.&&e<1.){
        float r=length(p-${c})-eo(e)*${fx(R)};
        b+=${col}*(exp(-sq(r/${fx(w)}))+.35*exp(-abs(r)/${fx(w * 4)}))*pow(1.-e,1.4);
      }
    }`;
  /** Air torn along the way in. */
  const RUSH = (col, w = 110) => `
    if(t<0.){
      vec2 m=normalize(G-F);
      float al=dot(p-F,m),ac=abs(dot(p-F,vec2(-m.y,m.x)));
      b+=${col}*.3*smoothstep(.62,.95,ns(vec2(ac*.11,floor(t/33.)+al*.0016)))*exp(-ac*ac/(${w}.*${w}.))
        *P(-260.,-60.)*smoothstep(0.,200.,al)*smoothstep(0.,-25.,t);
    }`;
  /** Dust that rolls out from the blow. */
  const DUST = (k = 0.7) => `
    {
      float e=P(0.,720.),r=length((p-G-vec2(0.,40.))/vec2(1.,.72));
      ov(b,mix(vec3(.3,.29,.28),vec3(.62,.58,.52),fbm(p*.02)),exp(-sq((r-60.-eo(e)*250.)/60.))
        *smoothstep(.3,.7,fbm(p*.016+t*.0007))*(1.-e)*step(0.,t)*${k.toFixed(2)});
    }`;
  /** `n` stones thrown up, in two colors. */
  const ROCKS = (n, a, c) => `rocks(b,p,G+vec2(0.,60.),s,1.,${n}.,${a},${c},1.-P(850.,1060.));`;
  return {
    ...kit,
    ease,
    smooth,
    smear,
    EDGE,
    fx,
    at2,
    ON,
    between,
    leap,
    along,
    far,
    slash,
    mark,
    rake,
    SPARKS,
    LIT,
    RING,
    RUSH,
    DUST,
    ROCKS,
  };
}

/**
 * The ready-made moves. Each gives a whole power, to go in `effects.js`'s list under its clip's name; `name` only has
 * to be different from every other power's. What a hero has of their own goes in `behind` (drawn under the figure),
 * `front` (over it) and `marks` (on the card), and `figure` draws them another way, as a ghost say: shader code, with
 * `p` the pixel, `t` the time and `b` the color so far.
 */
export function moves(kit) {
  const { G, G2, SHK, BOOM, FLASH, FIG, pin, pt, stand, cl } = kit;
  const { fx, at2, smear, ON, leap, along, far, slash, mark, rake, SPARKS, RING } = kit;
  const TAU = Math.PI * 2;
  const STEEL = "vec3(.8,.9,1.)";
  const SPARK = "vec3(1.,.8,.5)";
  /** Lit from what is hit as each blow lands. */
  const lit = (col, hits) => FIG(col, `.14${hits.map(({ q }) => `+.5*exp(-abs(t-${fx(q)})/90.)`).join("")}`);

  /**
   * They leap out of the card, strike, and spring back: claws, blades, fists and feet. Each of `hits` is a cut from one
   * point to another round `G` (`from`, `to`; `n` claws `gap` apart) or, without those, a blow that lands `at` a point
   * and dents the card, `R` wide.
   */
  const strike = ({
    name,
    art,
    px,
    way,
    turn = (_, a) => a,
    hits,
    col = STEEL,
    spark = SPARK,
    behind = "",
    figure,
    front = "",
    marks = "",
    shake = [22, 400],
    ...more
  }) => {
    const path = leap({ off: Math.max(...hits.map(({ q }) => q)) + 170, ...way });
    const at = (q) => turn(q, path.at(q));
    const middle = ({ from, to, at: c }) => c ?? [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2];
    const cut = (how, hit, by, opts) => {
      const [a, c] = far([hit.from, hit.to], by);
      return hit.n ? rake(how, hit.n, hit.gap ?? 24, hit.q, a, c, opts) : how(hit.q, a, c, opts);
    };
    return {
      card(t) {
        if (t < Math.min(...hits.map(({ q }) => q)) - 40) return;
        const left = hits.map((hit, i) =>
          hit.from
            ? cut(mark, hit, 1, { w: hit.w ?? 8, col: spark })
            : `dent(b,p,G+${at2(hit.at)},${fx(hit.R ?? 44)}*eo(P(${fx(hit.q)},${fx(hit.q + 60)})),${fx(i + 2)},${ON});`,
        );
        G2(name + "c", left.join("") + marks, t);
      },
      over(t) {
        const air = hits.map((hit, i) =>
          [
            hit.from
              ? cut(slash, hit, 1.5, { col, w: hit.w ?? 7 })
              : RING(hit.q, `(G+${at2(hit.at)})`, col, 190, 5, 420),
            SPARKS(hit.q, i + 1, spark, 250, middle(hit)),
            FLASH(spark, `(G+${at2(middle(hit))})`, `(t-${fx(hit.q)})`),
          ].join(""),
        );
        const A = at(t);
        G2(name + "o", SHK(...shake) + behind + (figure ?? lit(col, hits)) + air.join("") + front, t, {
          art,
          pin: pin(art, ...px),
          at,
          blur: smear(),
          al: path.al(t),
          q: [A.x, A.y, 0, 0],
        });
      },
      ...more,
    };
  };

  /**
   * They lean out of the card, take aim with the hand at `hand` on their scan, and fire: `beam` (held for `hold`),
   * `bullet` or `bolt`. Each of `shots` lands `to` a point round `G` at `q`.
   */
  const shoot = ({
    name,
    art,
    hand,
    place = [440, 390],
    s,
    kind = "beam",
    shots,
    col,
    w = 24,
    hold = 300,
    wound,
    kick = 14,
    out,
    behind = "",
    figure,
    front = "",
    marks = "",
    shake = [20, 420],
    ...more
  }) => {
    const first = shots[0].q,
      last = shots.at(-1).q,
      beam = kind === "beam",
      flight = beam ? 90 : 60;
    const S = stand(...place, s, { out: out ?? last + (beam ? hold + 100 : 260) });
    // The hand that fires jumps back with each shot
    const at = (q) => {
      const a = S.at(q);
      let back = 0;
      for (const { q: when } of shots) if (q > when - flight) back += kick * Math.exp(-(q - when + flight) / 70);
      return { ...a, x: a.x - back, y: a.y + back * 0.35 };
    };
    const hole = wound ?? (kind === "bullet" ? "hole" : "scorch");
    const left = ({ q, to }, i) => {
      const c = `G+${at2(to)}`,
        since = `t-${fx(q)}`;
      if (hole === "hole") return `if(t<1700.)hole(b,p,${c},(${since})/1000.,${fx(i + 1)});`;
      if (hole === "dent") return `dent(b,p,${c},46.*eo(P(${fx(q)},${fx(q + 60)})),${fx(i + 2)},${ON});`;
      const R = (beam ? 62 : 40) + w * 0.2;
      return `scorch(b,p,${c},${fx(R)}*P(${fx(q - 60)},${fx(q + 260)}),exp(-max(${since},0.)/380.),
        (1.-P(850.,1300.))*step(${fx(q - 60)},t),${col});`;
    };
    /** What a beam does where it lands. */
    const burst = (q, to) => {
      const c = `(G+${at2(to)})`;
      const since = `(t-${fx(q)})`;
      return BOOM(Math.round(w * 5.5), col, "false", 0.8, c, `${since}/1000.`) + FLASH("vec3(1.1)", c, since);
    };
    const ray = ({ q, to }, i) => {
      const go = `P(${fx(q - flight)},${fx(q)})`;
      if (beam)
        return `
          {
            float hd=${go},tl=ei(P(${fx(q + hold)},${fx(q + hold + 130)}));
            if(hd>0.&&tl<1.)b+=beam(p,uQ.xy,G+${at2(to)},${fx(w)}*(1.+.5*exp(-max(t-${fx(q)},0.)/60.)),hd,tl,${col},
              ${fx(i + 3)});
          }`;
      const from = `mix(uQ.xy,e,max(0.,k-.3))`;
      return `
        {
          vec2 e=G+${at2(to)};
          float k=${go};
          if(k>0.&&k<1.){
            ${
              kind === "bolt"
                ? `for(int i=0;i<3;i++)
                    b+=bolt(p,uQ.xy,mix(uQ.xy,e,k),float(i)*3.+${fx(i)},46.,${fx(w / 12)},${col})*.7;`
                : `vec2 g=seg(p,${from},mix(uQ.xy,e,k));
            b+=(vec3(1.4)*exp(-g.x*g.x/5.)+${col}*exp(-g.x/${fx(w / 3)})*.7)*g.y;`
            }
          }
          b+=flare(p,uQ.xy,${fx(w * 1.5)},${col},exp(-max(t-${fx(q - flight)},0.)/45.)*step(${fx(q - flight)},t))*uAl;
        }`;
    };
    return {
      card(t) {
        if (t > first - 60) G2(name + "c", shots.map(left).join("") + marks, t);
      },
      over(t) {
        const pn = pin(art, ...hand),
          A = at(t);
        G2(
          name + "o",
          SHK(...shake) +
            behind +
            (figure ??
              FIG(
                col,
                `.14+.7*P(${fx(first - 300)},${fx(first - 90)})*(1.-P(${fx(last + 60)},${fx(last + 300)}))`,
                "uQ.xy",
              )) +
            (beam
              ? `b+=gather(p,uQ.xy,P(${fx(first - 420)},${fx(first - 90)}),${col});
                 b+=flare(p,uQ.xy,${fx(w * 2)},${col},
                   P(${fx(first - 400)},${fx(first - 80)})
                     *(1.-P(${fx(last + hold - 10)},${fx(last + hold + 100)}))*uAl);`
              : "") +
            shots.map(ray).join("") +
            shots
              .map(
                ({ q, to }, i) =>
                  SPARKS(q, i + 1, col, beam ? 240 : 200, to) +
                  (beam ? burst(q, to) : RING(q, `(G+${at2(to)})`, col, 90, 3, 280)),
              )
              .join("") +
            front,
          t,
          { art, pin: pn, at, blur: smear(), al: S.al(t), q: [A.x, A.y, 0, 0] },
        );
      },
      ...more,
    };
  };

  /**
   * They throw the cut-out `thing` by its point `hold` from the hand at `hand`. It strikes each of `stops`, `[when,
   * where]`, the one at 0 on what is hit, and is back in the hand at `home`; without that it stays where it ended.
   * `held` is how far it is turned in the hand, and it goes round `turns` times on its way.
   */
  const toss = ({
    name,
    art,
    px,
    hand,
    place = [318, 388],
    s,
    thing,
    hold,
    size,
    leaves = -230,
    stops = [[0, [G.x, G.y]]],
    home,
    turns = 1,
    held: angle = 0,
    bend = 50,
    col = STEEL,
    spark = SPARK,
    R = 48,
    behind = "",
    figure,
    front = "",
    marks = "",
    shake = [34, 500],
    ...more
  }) => {
    const end = home ?? stops.at(-1)[0];
    const S = stand(...place, s, { d: 220, out: end + 140 });
    return {
      card(t) {
        if (t > 0) G2(name + "c", `dent(b,p,G,${fx(R)}*eo(P(0.,60.)),3.,${ON});` + marks, t);
      },
      over(t) {
        const pn = pin(art, ...px),
          held = (q) => pt(art, S.at(q), pn, ...hand);
        const at = (q) => {
          const [x, y] = along(
            q,
            [[leaves, held(q)], ...stops, ...(home ? [[home, held(q)]] : [])],
            home ? -bend : bend,
          );
          // As large as they are, while they have it
          const mine = q < leaves ? S.at(q).s / S.at(leaves).s : home && q > home ? S.at(q).s / S.at(home).s : 1;
          return { x, y, s: size * mine, r: angle + turns * TAU * cl((q - leaves) / (end - leaves)) };
        };
        const A = at(t),
          B = at(t - 40);
        G2(name + "o", SHK(...shake) + behind + (figure ?? FIG(col, ".16")), t, {
          art,
          pin: pn,
          at: S.at,
          blur: smear(),
          al: S.al(t),
          q: [...held(t), 0, 0],
        });
        G2(
          name + "t",
          `
            {
              // where it has been
              vec2 g=seg(p,uQ.xy,uQ.zw);
              b+=${col}*exp(-g.x*g.x/160.)*(1.-g.y)*.5*uAl*step(2.,length(uQ.xy-uQ.zw));
            }` +
            FIG("vec3(1.,.95,.9)", ".22") +
            stops
              .map(
                ([q, [X, Y]], i) =>
                  RING(q, `vec2(${fx(X)},${fx(Y)})`, col, q === 0 ? 210 : 110, 4, 360) +
                  SPARKS(q, i + 1, spark, q === 0 ? 280 : 160, [X - G.x, Y - G.y]),
              )
              .join("") +
            front +
            FLASH("vec3(1.4)"),
          t,
          {
            art: thing,
            pin: pin(thing, ...hold),
            at,
            blur: smear(),
            al: home ? S.al(t) : cl((t + 560) / 90) * (1 - cl((t - end - 380) / 240)),
            q: [A.x, A.y, B.x, B.y],
          },
        );
      },
      ...more,
    };
  };

  /** They come down on it with their `px`, and the table cracks round it, `R` wide. Its clip is `upright`. */
  const slam = ({
    name,
    art,
    px,
    way = {},
    turn = (_, a) => a,
    col = "vec3(1.,.75,.45)",
    glow = col,
    R = 390,
    hole = 60,
    behind = "",
    figure,
    front = "",
    marks = "",
    shake = [44, 540],
    ...more
  }) => {
    // `from` is where its clip has it stand (`stands: { x: 250, y: 175 }`), which the table puts on the card
    const from = [287, -253];
    const path = leap({ from, arc: 120, pace: 2.8, off: 330, to: [0, 10], s: [0.05, 0.33], r: [-0.9, 0], ...way });
    const at = (q) => turn(q, path.at(q));
    return {
      mat(t) {
        if (t > 0)
          G2(
            name + "m",
            `b=slabs(p,G+vec2(0.,40.),eo(P(0.,200.))*${fx(R)},20.*eo(P(0.,110.)),${glow},exp(-t/240.)*.3,
              1.-smoothstep(1000.,1500.,t));`,
            t,
          );
      },
      card(t) {
        if (t > 0) G2(name + "c", `dent(b,p,G+vec2(0.,20.),${fx(hole)}*eo(P(0.,60.)),5.,${ON});` + marks, t);
      },
      over(t) {
        const A = at(t);
        G2(
          name + "o",
          SHK(...shake) +
            BOOM(130, col, "false", 0.55) +
            behind +
            `rocks(b,p,G+vec2(0.,70.),s,1.,12.,vec3(.45,.43,.42),vec3(.3,.29,.3),1.-P(850.,1060.));` +
            (figure ?? lit(col, [{ q: 0 }])) +
            SPARKS(0, 1, col, 290, [0, 40]) +
            front +
            FLASH("vec3(1.4,1.2,1.)"),
          t,
          { art, pin: pin(art, ...px), at, blur: smear(), al: path.al(t), q: [A.x, A.y, 0, 0] },
        );
      },
      ...more,
    };
  };

  return { strike, shoot, toss, slam };
}

/** One of each move with a figure already cut, for `render.mjs --look`: what it looks like before anything is added. */
export function samples(kit) {
  const { strike, shoot, toss, slam } = moves(kit);
  const way = { to: [-78, 62], s: [0.05, 0.2], r: [-0.7, 0.16] };
  const X = [
    { q: 0, from: [-100, -110], to: [88, 112], n: 3 },
    { q: 190, from: [104, -110], to: [-90, 112], n: 3 },
  ];
  const gun = { art: "fury", hand: [512, 236], s: 0.24 };
  const SHOTS = [
    { q: -150, to: [-40, -60] },
    { q: 0, to: [30, 0] },
    { q: 150, to: [-20, 70] },
  ];
  return {
    strike: strike({ name: "s1", art: "laura", px: [380, 330], way, hits: X }),
    punch: strike({ name: "s2", art: "laura", px: [380, 330], way, hits: [{ q: 0, at: [0, 0], R: 60 }] }),
    beam: shoot({ ...gun, name: "s3", shots: [{ q: 0, to: [0, 0] }], col: "vec3(.35,1.1,.4)" }),
    bullet: shoot({ ...gun, name: "s4", kind: "bullet", shots: SHOTS, col: "vec3(1.,.6,.25)" }),
    bolt: shoot({ ...gun, name: "s5", kind: "bolt", shots: SHOTS, col: "vec3(.5,.6,1.3)" }),
    toss: toss({
      name: "s6",
      art: "steve",
      px: [330, 300],
      hand: [565, 215],
      s: 0.19,
      thing: "shield",
      hold: [268.5, 208],
      size: 0.17,
      stops: [
        [0, [kit.G.x, kit.G.y]],
        [220, [520, 118]],
      ],
      home: 560,
    }),
    slam: slam({ name: "s7", art: "hulk", px: [250, 165] }),
  };
}
