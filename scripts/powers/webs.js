/** Powers of webs: those of the spiders. */

export function webs(kit) {
  const { G, F, G2, SHK, FIG, FLASH, frame, pin, pt, stand, cl, fx, at2, SPARKS, RING, lerpA } = kit;
  const blur = () => Math.max(18, frame.gap);
  const ease = (u) => 1 - Math.pow(1 - cl(u), 3);
  /** The same numbers every render, from 0 to 1. */
  const dice = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  /** Marks fade out inside the card: one that ran to its edge would stop there in a straight line. */
  const EDGE = `b=mix(base(p),b,smoothstep(4.,28.,min(104.-abs(p.x-G.x),145.-abs(p.y-G.y))));`;

  return { miles: miles(), ...ghostSpider(), ...silk(), ...spiderWoman(), ...spdr() };

  /**
   * Miles Morales: he comes into view out of thin air above his card, the camouflage leaving him from his open hand
   * outward, lets the venom gather there and throws it. It crawls over what it hits and leaves the branching burn
   * lightning leaves. Then he is gone the way he came.
   */
  function miles() {
    // The raised, open hand.
    const HAND = [338, 128];
    const HOLD = 420;
    const VENOM = "vec3(1.3,.92,.08)";
    const at = (q) => {
      const k = ease((q + 560) / 320);
      const kick = Math.max(0, Math.min(1, (q + 60) / 60)) * (1 - cl((q - HOLD) / 220));
      return {
        x: lerpA(402, 452, k) - 12 * kick,
        y: lerpA(282, 236, k) + 4 * Math.sin(q / 170) + 5 * kick,
        s: 0.29,
        r: lerpA(-0.16, -0.04, k) - 0.03 * kick,
      };
    };

    // The burn: limbs that wander out from where it struck, each with its twigs.
    const roll = dice(6151);
    const burn = [];
    const limb = (x, y, angle, steps, width, deep) => {
      for (let i = 0; i < steps; i++) {
        angle += (roll() - 0.5) * 1.15;
        const len = 11 + 11 * roll();
        const nx = Math.max(-94, Math.min(94, x + Math.cos(angle) * len));
        const ny = Math.max(-132, Math.min(132, y + Math.sin(angle) * len));
        const w = Math.max(0.6, width * (1 - i / (steps + 0.6)));
        burn.push(`d=min(d,(seg(q,vec2(${fx(x)},${fx(y)}),vec2(${fx(nx)},${fx(ny)})).x)/${fx(w)});`);
        if (deep > 0 && roll() < 0.55)
          limb(nx, ny, angle + (roll() < 0.5 ? -1 : 1) * (0.6 + 0.5 * roll()), 2 + deep, w * 0.6, deep - 1);
        [x, y] = [nx, ny];
      }
    };
    [-2.75, -1.75, -0.8, 0.15, 1.1, 2.05, 2.9].forEach((a, i) => limb(0, 0, a, 6 + (i % 3), 4.6, 1));

    /** A bolt that shows on a pale card too: an amber edge painted under the light. */
    const arc = (a, c, seed, amp, w, on) => `
      {
        vec3 l=bolt(p,${a},${c},${fx(seed)},${fx(amp)},${fx(w)},${VENOM});
        float m=clamp(max(l.r,l.g)*(${on}),0.,1.);
        ov(b,vec3(1.,.62,.02),smoothstep(.08,.5,m)*.9);
        ov(b,vec3(1.,.93,.3),smoothstep(.45,.85,m));
        ov(b,vec3(1.,1.,.9),smoothstep(.85,1.,m));
        b+=l*(${on})*.35;
      }`;

    // Short arcs over the card, jumping from place to place.
    const crawl = Array.from({ length: 7 }, (_, i) => {
      const spot = () => `G+vec2(${fx((roll() - 0.5) * 170)},${fx((roll() - 0.5) * 240)})`;
      return arc(
        spot(),
        spot(),
        i * 5.3 + 1,
        46,
        1.5,
        `step(${fx(i * 22)},t)*(1.-P(${fx(420 + i * 55)},${fx(520 + i * 55)}))
          *step(.35,h1(floor(t/68.)+${fx(i * 9)}))`,
      );
    }).join("");

    // The charge in his hand: forks that leap out of it.
    const charge = Array.from({ length: 7 }, (_, i) => {
      const a = (i / 7) * Math.PI * 2 + 0.4;
      const r = 46 + 38 * roll();
      return arc(
        "uQ.xy",
        `uQ.xy+vec2(${fx(Math.cos(a) * r)},${fx(Math.sin(a) * r)})*(.35+.65*P(-390.,-60.))`,
        i * 3.7,
        22,
        1.3,
        `P(-370.,-300.)*(1.-P(${fx(HOLD)},${fx(HOLD + 60)}))*step(.3,h1(floor(t/34.)+${fx(i * 13)}))*uAl`,
      );
    }).join("");

    const blast = [
      [0, 30, 4.6],
      [11, 66, 2.1],
      [23, 92, 1.4],
    ]
      .map(([seed, amp, w], i) =>
        arc(
          "uQ.xy",
          "mix(uQ.xy,G,max(.03,P(-70.,0.)))",
          seed,
          amp,
          w,
          `step(-70.,t)*(1.-P(${fx(HOLD - 30 * i)},${fx(HOLD + 70)}))`,
        ),
      )
      .join("");

    // His own mark, sprayed on after the blast: the red spider of his chest. Each limb is a stroke that thins to a
    // point, `[from, to, width there, width at the end]`, one side only: the other is its mirror.
    const LEGS = [
      [[6, -24], [32, -48], 6.5, 5.5],
      [[32, -48], [34, -100], 5.5, 0.4],
      [[8, -13], [54, -27], 6.5, 5.5],
      [[54, -27], [72, -70], 5.5, 0.4],
      [[8, 2], [55, 20], 6.5, 5.5],
      [[55, 20], [72, 66], 5.5, 0.4],
      [[6, 13], [34, 47], 6.5, 5.5],
      [[34, 47], [36, 106], 5.5, 0.4],
    ];
    const BODY = [
      [[0, -34], [0, -23], 4, 8],
      [[0, -23], [0, -4], 8, 10],
      [[0, -4], [0, 20], 7, 13],
      [[0, 20], [0, 72], 13, 0.6],
      [[3, -36], [9, -48], 3, 0.5],
    ];
    const stroke = ([a, b, w0, w1], side) => `
      {
        vec2 g=seg(m,vec2(${fx(a[0] * side)},${fx(a[1])}),vec2(${fx(b[0] * side)},${fx(b[1])}));
        d=min(d,g.x-mix(${fx(w0)},${fx(w1)},g.y));
      }`;
    const emblem = [...LEGS, ...BODY].flatMap((limb) => [stroke(limb, 1), stroke(limb, -1)]).join("");
    // Where the wet paint runs, `[x, y, how far, when]`, in the emblem's own units.
    const DRIPS = [
      [-38, 90, 30, 520],
      [1, 68, 52, 470],
      [55, 22, 34, 600],
      [-68, 60, 22, 660],
    ]
      .map(
        ([x, y, far, when]) => `
        {
          float go=eo(P(${fx(when)},${fx(when + 560)}));
          vec2 e=vec2(${fx(x)},${fx(y)}+${fx(far)}*go);
          vec2 g=seg(m+vec2(sin(m.y*.09)*1.1,0.),vec2(${fx(x)},${fx(y - 6)}),e);
          float w=mix(3.1,1.5,smoothstep(0.,.7,g.y));
          float dd=min(g.x-w,length(m-e)-3.4);
          if(go>0.)d2=min(d2,dd);
        }`,
      )
      .join("");
    const TAG = `
      {
        vec2 c=G+vec2(3.,-4.);
        vec2 m=rot(.13)*(p-c)/.86;
        // the can is drawn across it from one corner to the other
        float sweep=P(330.,600.)*1.25-(dot(m,vec2(.0036,.0028))+.5)-(fbm(m*.03)-.5)*.35;
        float on=(1.-P(1260.,1490.))*smoothstep(-.06,.06,sweep);
        vec2 mm=m;
        m+=(vec2(ns(m*.11),ns(m*.11+5.))-.5)*3.2;
        float d=1e3;
        ${emblem}
        float d2=1e3;
        ${DRIPS}
        m=mm;
        float grain=h2(floor(p*1.3));
        // a black pass behind, off to one side, as a tagger lays it
        float sd=1e3;
        {
          vec2 q=m;
          m=q-vec2(6.,7.);
          float d=1e3;
          ${emblem}
          sd=d;
          m=q;
        }
        float black=max(smoothstep(7.,-2.,sd),exp(-max(sd,0.)/13.)*step(.62,grain)*.75);
        ov(b,vec3(.02,.012,.016),black*.86*on);
        // a thin pale edge so that it reads on dark art
        ov(b,vec3(.94,.9,.86),smoothstep(4.6,1.6,d)*(.6+.4*grain)*on*.9);
        // overspray: a mist of dots that thins out, and a soft bloom
        float mist=exp(-max(d,0.)/11.);
        ov(b,vec3(.9,.03,.08),mist*mist*.42*on);
        ov(b,vec3(.88,.02,.07),step(1.-mist*.5,h2(floor(p*.9)+7.))*.9*smoothstep(1.,7.,d)*on);
        float body=smoothstep(1.9,-1.3,d);
        vec3 red=mix(vec3(.62,0.,.05),vec3(.98,.07,.11),smoothstep(.3,.75,fbm(m*.028+3.)));
        red*=.9+.2*grain;
        red=mix(red,vec3(.45,0.,.04),smoothstep(-6.,-.5,d)*.35);
        ov(b,red,body*(.93+.07*ns(p*.5))*on);
        float wet=smoothstep(1.,-.8,d2)*(1.-P(1260.,1490.));
        ov(b,vec3(.72,0.,.05),wet);
        ov(b,vec3(1.,.55,.55),smoothstep(1.4,0.,abs(d2+2.4))*wet*.45);
        // the paint's shine
        b+=vec3(.34,.2,.22)*exp(-sq((m.x*.6+m.y+34.)/7.))*body*ns(p*.09)*on;
        // what the can throws while it paints
        float puff=P(320.,390.)*(1.-P(570.,700.));
        vec2 at=c+vec2(-80.,-92.)+vec2(150.,176.)*P(330.,600.);
        float r=length(p-at);
        ov(b,vec3(.95,.1,.16),exp(-r*r/1700.)*smoothstep(.35,.8,fbm(p*.07+t*.02))*puff*.8);
      }`;

    return {
      card(t) {
        if (t < 0) return;
        G2(
          "milesc",
          `
          {
            vec2 q=p-G+(vec2(ns(p*.09),ns(p*.09+7.))-.5)*7.+(vec2(ns(p*.3),ns(p*.3+3.))-.5)*2.5;
            float d=1e3;
            ${burn.join("\n")}
            float on=1.-P(1260.,1490.),r=length(q),R=34.+eo(P(0.,170.))*170.;
            float shown=step(r,R),hot=exp(-max(t-120.,0.)/300.);
            // the skin of the card, browned round each limb and black along it
            ov(b,vec3(.16,.08,.02),smoothstep(6.5,1.,d)*.5*shown*on);
            ov(b,vec3(.045,.022,.012),smoothstep(1.7,.65,d)*.94*shown*on);
            float core=smoothstep(.9,.1,d)*shown;
            b+=(vec3(1.5,1.35,.6)*core*hot*hot+${VENOM}*exp(-d*1.1)*.55*hot*shown)*on;
            // struck through in the middle
            float c=r+(fbm(p*.07)-.5)*22.;
            ov(b,vec3(.03,.015,.01),smoothstep(25.,10.,c)*on*P(0.,40.));
            b+=(vec3(1.5,1.3,.6)*exp(-sq((c-20.)/3.5)))*hot*on;
          }
          ${TAG}
          ${crawl}
          ${EDGE}`,
          t,
        );
      },
      over(t) {
        const A = at(t);
        G2(
          "mileso",
          SHK(24, 420) +
            `
          {
            float in_=P(-545.,-290.),gone=P(470.,690.);
            float here=smoothstep(0.,.16,in_)*(1.-smoothstep(.82,1.,gone));
            float wob=1.-smoothstep(.35,1.,in_)+smoothstep(0.,.6,gone);
            vec2 sl=vec2((ns(vec2(p.y*.07,floor(t/45.)*3.1))-.5)*26.*wob,0.);
            // it leaves him from the hand outward, and comes back the same way
            float m=clamp(length(p-uQ.xy)/380.,0.,1.)*.6+fbm(p*.024)*.62-.08;
            float f1=in_*1.28-.12,f2=gone*1.28-.12;
            float k=smoothstep(m-.05,m+.05,f1)*(1.-smoothstep(m-.05,m+.05,f2));
            vec4 a=artB(p+sl);
            float sh=art(p-vec2(16.,26.),NOW,5.).a;
            ov(b,vec3(.01,.01,.03),sh*.5*uAl*k);
            // what is not there yet: only its edge, split into two colors, and a breath of the shape
            float gx=art(p+sl+vec2(5.,0.),NOW,1.5).a-art(p+sl-vec2(5.,0.),NOW,1.5).a;
            float gy=art(p+sl+vec2(0.,5.),NOW,1.5).a-art(p+sl-vec2(0.,5.),NOW,1.5).a;
            float g=clamp(length(vec2(gx,gy)),0.,1.);
            float ghost=(1.-k)*here*uAl;
            float band=.55+.45*sin(p.y*.22-t*.05);
            ov(b,a.rgb/max(a.a,.01)*.7+vec3(.05,.22,.4),a.a*ghost*.3*band);
            ov(b,mix(vec3(.25,.75,1.),vec3(1.,.25,.45),step(0.,gx)),g*ghost*.85);
            // there
            float charge=P(-390.,-80.)*(1.-P(${fx(HOLD)},${fx(HOLD + 160)}));
            float near=exp(-length(uQ.xy-p)/170.)*charge;
            vec2 l=normalize(uQ.xy-p+.01);
            float rim=clamp(a.a-art(p+sl+l*7.,NOW,3.).a,0.,1.);
            vec3 c=a.rgb*(1.14+vec3(1.3,.9,.1)*near*.8)+${VENOM}*rim*charge*(.2+near*1.);
            float vein=pow(rdg(p*.045+vec2(t*.006,-t*.004)),11.)*a.a*charge;
            c+=${VENOM}*vein*1.7;
            float ka=k*uAl;
            b=b*(1.-a.a*ka)+c*ka;
            // the seam between the two
            float seam=(exp(-sq((m-f1)/.022))*step(.01,in_)*step(in_,.99)
              +exp(-sq((m-f2)/.022))*step(.01,gone)*step(gone,.99));
            b+=vec3(.45,.85,1.2)*seam*a.a*uAl*.8;
          }
          {
            float on=P(-400.,-100.)*(1.-P(${fx(HOLD)},${fx(HOLD + 90)}))*uAl;
            float r=length(p-uQ.xy),n=.75+.5*ns(vec2(t*.07,2.));
            ov(b,vec3(1.,.72,.02),smoothstep(34.,12.,r+(fbm(p*.08+t*.01)-.5)*26.)*on*.85);
            b+=(vec3(1.4,1.35,.8)*exp(-r*r/200.)+${VENOM}*(exp(-r/26.)*.8+exp(-r/80.)*.22))*on*n;
          }
          ${charge}
          ${blast}
          {
            float f=step(0.,t)*(1.-P(${fx(HOLD - 80)},${fx(HOLD + 60)})),r=length(p-G);
            b+=(vec3(1.5,1.4,.9)*exp(-r*r/700.)+${VENOM}*(exp(-r/30.)*.7+exp(-r*r/9000.)*.2))
              *f*(.7+.6*ns(vec2(t*.06,5.)));
          }` +
            RING(0, "G", "vec3(1.3,1.,.2)", 200, 4, 380) +
            SPARKS(0, 1, "vec3(1.2,.85,.1)", 250) +
            SPARKS(140, 2, "vec3(1.2,.85,.1)", 190) +
            FLASH("vec3(1.5,1.4,.7)"),
          t,
          {
            art: "miles",
            pin: pin("miles", ...HAND),
            at,
            blur: blur(),
            al: cl((t + 560) / 50) * (1 - cl((t - 690) / 60)),
            q: [A.x, A.y, 0, 0],
          },
        );
      },
    };
  }

  /**
   * Ghost-Spider: she swings in under a strand of white web, one leg thrown out like a dancer's, and her toe lands
   * on it. Pink light follows her, a few bright notes fly off the blow (she plays the drums), and the webbing she
   * dragged across the card stays on it.
   */
  function ghostSpider() {
    const TOE = [596, 286];
    const GRIP = [436, 138];
    const PINK = "vec3(1.25,.28,.72)";
    // Out of her card, round to a poised stop short of the other one, and then the kick itself.
    const P0 = [F.x + 90, F.y - 130];
    const P1 = [420, 500];
    const READY = [G.x - 96, G.y + 52];
    const POISED = -150;
    // The blow, and two more on the drum.
    const BEATS = [0, 185, 370];
    const at = (q) => {
      const u = cl((q + 520) / (520 + POISED));
      const k = 1 - Math.pow(1 - u, 1.9);
      const kick = Math.pow(cl((q - POISED) / -POISED), 2);
      const back = Math.pow(cl((q - 440) / 340), 2);
      // Her toe comes off the card and down on it again with each beat.
      let recoil = 0;
      BEATS.forEach((when, i) => {
        const next = BEATS[i + 1] ?? 1e9;
        const span = Math.min(next, when + 150);
        if (q > when && q < span) recoil = Math.sin((Math.PI * (q - when)) / (span - when)) * (2 - i * 0.35);
      });
      const swing = (i) => (1 - k) * (1 - k) * P0[i] + 2 * (1 - k) * k * P1[i] + k * k * READY[i];
      const bez = (i) => lerpA(swing(i), [G.x - 2, G.y + 10][i], kick);
      return {
        x: bez(0) - 15 * recoil - 175 * back,
        y: bez(1) + 5 * recoil - 34 * back,
        s: lerpA(0.08, 0.276, ease(u * 1.1)) * (1 - 0.3 * back),
        r: lerpA(-1.05, -0.06, ease(u)) - 0.18 * kick + 0.045 * recoil + 0.42 * back + 0.015 * Math.sin(q / 110),
      };
    };
    const al = (q) => Math.min(cl((q + 540) / 110), 1 - cl((q - 600) / 200));

    // Threads pulled across the card, each sagging its own way.
    const roll = dice(977);
    const threads = [
      [-100, 112, 98, -86],
      [-98, -20, 100, 58],
      [-70, -138, 62, 130],
      [-102, 60, 30, -140],
      [-20, 138, 100, -10],
      [-96, -104, 96, -44],
    ];
    const strands = threads
      .map(([x0, y0, x1, y1], i) => {
        const sag = (roll() - 0.5) * 38;
        const len = Math.hypot(x1 - x0, y1 - y0);
        const nx = -(y1 - y0) / len;
        const ny = (x1 - x0) / len;
        const points = Array.from({ length: 7 }, (_, n) => {
          const u = n / 6;
          const bow = Math.sin(Math.PI * u) * sag;
          return [lerpA(x0, x1, u) + nx * bow, lerpA(y0, y1, u) + ny * bow];
        });
        const path = points
          .slice(1)
          .map((c, n) => `g=min(g,seg(q,${at2(points[n])},${at2(c)}).x);`)
          .join("");
        const w = fx(i < 3 ? 4 : 2.6);
        return `
          {
            vec2 q0=q;
            // plucked: it swings across itself after every beat, most in its middle
            float along=clamp(dot(q-${at2([x0, y0])},${at2([(x1 - x0) / len, (y1 - y0) / len])})/${fx(len)},0.,1.);
            q+=${at2([nx, ny])}*sin(3.1416*along)*pluck*${fx(i < 3 ? 9 : 12)}
              *sin(t*${fx(0.07 + i * 0.006)}+${fx(i * 1.3)});
            float g=1e3;
            ${path}
            float sh=1e3;
            {
              vec2 q=q-vec2(4.,6.);
              ${path.replaceAll("g=min(g,", "sh=min(sh,")}
            }
            float w=${w}*(.75+.5*ns(q*.13+${fx(i)}));
            ov(b,vec3(.08,.03,.1),smoothstep(w+3.5,w*.4,sh)*.55*on*shown);
            ov(b,mix(vec3(.62,.64,.74),vec3(1.),smoothstep(w,0.,g)),smoothstep(w+.8,w-.6,g)*on*shown);
            // stuck down at either end
            float e=min(length(q-${at2(points[0])}),length(q-${at2(points[6])}))+(ns(q*.25)-.5)*9.;
            ov(b,vec3(.95,.95,1.),smoothstep(${w}*3.4,${w},e)*.9*on*shown);
            b+=${PINK}*exp(-g/6.)*pluck*.5*on*shown;
            q=q0;
          }`;
      })
      .join("");

    const notes = [
      // where to, how far, how large, when, beamed: two on each beat
      [-2.15, 170, 1.35, 0, 1],
      [-0.2, 180, 1.2, 0, 0],
      [-0.85, 170, 1.45, 185, 0],
      [-2.75, 170, 1.15, 185, 1],
      [0.5, 175, 1.25, 370, 1],
      [-1.6, 135, 1.2, 370, 0],
    ]
      .map(([a, far, size, late, beamed], i) => {
        const head = (x, y) => `
          {
            vec2 h=rot(-.45)*(q-vec2(${fx(x)},${fx(y)}));
            d=min(d,(length(h/vec2(11.,8.))-1.)*8.);
          }`;
        const line = (x0, y0, x1, y1, w) =>
          `d=min(d,seg(q,vec2(${fx(x0)},${fx(y0)}),vec2(${fx(x1)},${fx(y1)})).x-${fx(w)});`;
        const shape = beamed
          ? head(-15, 12) +
            head(15, 7) +
            line(-5, 11, -5, -22, 1.9) +
            line(25, 6, 25, -27, 1.9) +
            line(-5, -22, 25, -27, 4.2)
          : head(-3, 13) + line(7, 11, 7, -24, 2) + line(7, -24, 18, -12, 3.2) + line(18, -12, 16, 1, 2);
        return `
          {
            float u=clamp((t-${fx(late)})/720.,0.,1.);
            if(u>0.&&u<1.){
              float go=1.-pow(1.-u,3.2);
              vec2 c=G+vec2(${fx(Math.cos(a) * far)},${fx(Math.sin(a) * far)})*go
                +vec2(sin(u*9.+${fx(i * 2)})*9.,-14.*u*u);
              vec2 q=rot(sin(u*7.+${fx(i * 1.7)})*.35)*(p-c)/(${fx(size)}*(.5+.5*smoothstep(0.,.18,u)));
              if(dot(q,q)<3600.){
                float d=1e3;
                ${shape}
                float fade=(1.-smoothstep(.62,1.,u))*smoothstep(0.,.05,u)*(1.-P(880.,1030.));
                b+=${PINK}*exp(-max(d,0.)/8.)*.6*fade;
                ov(b,vec3(.5,.02,.28),smoothstep(3.8,2.,d)*fade);
                ov(b,mix(vec3(1.,.5,.84),vec3(1.,.97,.99),smoothstep(0.,-3.5,d)),smoothstep(1.4,0.,d)*fade);
              }
            }
          }`;
      })
      .join("");

    /** Waves of sound from a beat: pink rings that ripple as they go, three close on each other. */
    const waves = (c, reach, strong) =>
      BEATS.map(
        (when, i) => `
        {
          for(int j=0;j<3;j++){
            float e=P(${fx(when)}+float(j)*34.,${fx(when + 330)}+float(j)*34.);
            if(e<=0.||e>=1.)continue;
            vec2 d=p-${c};
            float an=atan(d.y,d.x);
            float R=18.+eo(e)*(${fx(reach * (1 - i * 0.08))}-float(j)*17.);
            float r=length(d)-R+sin(an*14.+float(j)*2.+t*.03)*5.*(1.-e);
            float w=(6.5-float(j)*1.6)*(1.-e*.5);
            float k=pow(1.-e,1.25)*${fx(strong * (1 - i * 0.12))}*(1.-float(j)*.22);
            ov(b,vec3(1.,.25,.68),exp(-sq(r/w))*k);
            ov(b,vec3(1.,.9,.97),exp(-sq(r/(w*.34)))*k);
            b+=${PINK}*exp(-abs(r)/(w*3.))*.3*k;
          }
        }`,
      ).join("");
    const pluck = BEATS.map((when) => `+step(${fx(when)},t)*exp(-max(t-${fx(when)},0.)/95.)`).join("");

    return {
      "ghost-spider": {
        card(t) {
          if (t < 0) return;
          G2(
            "ghsc",
            `
            {
              float on=1.-P(900.,1330.);
              vec2 q=p-G+(vec2(ns(p*.05),ns(p*.05+9.))-.5)*3.;
              float shown=smoothstep(0.,-14.,length(q)-eo(P(0.,190.))*240.);
              float pluck=0.${pluck};
              ${waves("G", 88, 0.9)}
              b+=${PINK}*exp(-dot(q,q)/2600.)*exp(-t/260.)*.75;
              ${strands}
              float r=length(q)+(fbm(p*.08)-.5)*24.;
              ov(b,vec3(.96,.95,1.),smoothstep(22.,8.,r)*on*shown*.92);
              ov(b,vec3(.72,.7,.82),smoothstep(22.,8.,r)*pow(ns(p*.22),3.)*on);
            }
            ${EDGE.replace("4.,28.", "6.,32.")}`,
            t,
          );
        },
        over(t) {
          const pn = pin("gwen", ...TOE);
          const A = at(t);
          const held = pt("gwen", at(Math.min(t, 420)), pn, ...GRIP);
          G2(
            "ghso",
            SHK(22, 400) +
              `
              {
                // the strand she swings on, let go of after the blow
                float let_=P(330.,600.);
                vec2 h=uWas.zw+vec2(0.,let_*let_*60.);
                vec2 top=vec2(mix(h.x,560.,.75),-40.);
                vec2 d=top-h;
                float L=length(d);
                d/=L;
                float x=dot(p-h,d),y=dot(p-h,vec2(-d.y,d.x))-sin(3.1416*clamp(x/L,0.,1.))*(16.+let_*46.);
                float fade=P(-500.,-400.)*(1.-let_)*smoothstep(4.,120.,p.y)*step(0.,x)*step(x,L);
                for(int i=0;i<2;i++){
                  float f=float(i);
                  float yy=y-sin(x*.085+f*3.1416)*3.6;
                  ov(b,vec3(.45,.1,.3),smoothstep(5.,1.5,abs(yy-2.5))*.4*fade);
                  ov(b,vec3(.97,.95,1.),smoothstep(2.9,1.1,abs(yy))*fade);
                }
                // (the glow starts softly at her hand, or it would end there in a straight line)
                b+=${PINK}*exp(-abs(y)/15.)*.34*fade*smoothstep(0.,40.,x)*smoothstep(0.,40.,L-x);
              }
              {
                // pink light where her toe has just been
                float on=(1.-P(20.,210.))*P(-500.,-380.);
                for(int i=0;i<2;i++){
                  vec2 a=i==0?uQ.xy:uQ.zw,c=i==0?uQ.zw:uWas.xy;
                  vec2 g=seg(p,a,c);
                  float age=(float(i)+g.y)*.5;
                  float w=30.*(1.-age)+3.;
                  float n=.55+.9*fbm(p*.03+vec2(0.,t*.004));
                  float k=exp(-sq(g.x/(w*.75)))*(1.-age)*n*on*step(3.,length(a-c));
                  ov(b,vec3(1.,.32,.7),k*.55);
                }
              }
              ${waves("G", 190, 0.85)}
              if(uAl>0.)figure(b,p,vec3(1.35,.35,.85),G,.3+.5*exp(-abs(t)/90.));` +
              // sparks of all three beats, gone before the clip is
              [
                [0, 3, PINK, 180],
                [BEATS[1], 4, "vec3(.95,.8,1.)", 150],
                [BEATS[2], 6, PINK, 140],
              ]
                .map((spark) => SPARKS(...spark).replace(/;$/, "*(1.-P(850.,1020.));"))
                .join("") +
              notes +
              BEATS.map((when, i) => FLASH(i ? "vec3(1.,.45,.8)" : "vec3(1.5,.9,1.25)", "G", `(t-${fx(when)})`)).join(
                "",
              ),
            t,
            {
              art: "gwen",
              pin: pn,
              at,
              // a little longer than a frame on the way in, where she crosses the most table
              blur: t < -200 ? blur() * 1.3 : blur(),
              al: al(t),
              q: [A.x, A.y, at(t - 60).x, at(t - 60).y],
              was: [at(t - 130).x, at(t - 130).y, held[0], held[1]],
            },
          );
        },
      },
    };
  }

  /**
   * Silk: she comes out of her card with both hands thrown wide, and a thread leaves every finger. They find the
   * other card and go round and round it until it is a cocoon, which stays on it.
   */
  function silk() {
    const HAND = [512, 252];
    const base = stand(500, 272, 0.3, { d: 250, out: 640, r: -0.08 });
    // The one sharp tug, once the cocoon has closed: she throws her weight back from it.
    const TUG = 450;
    const yank = (q) => (q < TUG - 50 ? 0 : q < TUG ? ease((q - TUG + 50) / 50) : Math.exp(-(q - TUG) / 130));
    const S = {
      at: (q) => {
        const a = base.at(q);
        const y = yank(q);
        return { ...a, x: a.x - 34 * y, y: a.y + 12 * y, r: a.r - 0.1 * y };
      },
      al: base.al,
    };
    const al = (q) => S.al(q);
    // Fingertips of the near hand, and of the far one, whose threads pass behind her.
    const NEAR = [
      [506, 243],
      [517, 246],
      [521, 261],
      [510, 268],
      [498, 263],
    ];
    const FAR = [
      [106, 288],
      [112, 299],
      [123, 293],
    ];
    const strand = ([x, y], [ex, ey], i, bow, behind) => {
      const lead = -250 + i * 17;
      return `
        {
          vec2 o=uQ.xy+rot(uQ.w)*vec2(${fx((x - HAND[0]) * 3)},${fx((y - HAND[1]) * 3)})*uQ.z;
          vec2 e=G+vec2(${fx(ex)},${fx(ey)});
          vec2 d=e-o;
          float L=length(d);
          d/=L;
          float x=dot(p-o,d)/L;
          float hd=eo(P(${fx(lead)},${fx(lead + 170)})),tl=ei(P(${fx(TUG + 55 + i * 5)},${fx(TUG + 140 + i * 5)}));
          float taut=P(${fx(TUG - 60)},${fx(TUG)});
          if(x>-.02&&x<1.02&&hd>0.&&tl<1.){
            float wave=sin(x*${fx(15 + i * 1.7)}-t*.03+${fx(i * 2)})*7.
              *(1.-smoothstep(${fx(lead + 120)},${fx(lead + 260)},t));
            float arch=sin(3.1416*clamp(x,0.,1.));
            float y=dot(p-o,vec2(-d.y,d.x))-arch*(${fx(bow)}*(1.-taut)+wave);
            // pulled tight it hums
            y+=sin(3.1416*clamp(x,0.,1.))*4.*sin(t*.12+${fx(i)})*step(${fx(TUG)},t)*exp(-max(t-${fx(TUG)},0.)/60.);
            float on=step(tl,x)*smoothstep(hd+.01,hd-.01,x)*step(0.,x)*uAl${behind ? "*(1.-art(p,NOW,0.).a)" : ""};
            float w=1.25+.5*x+.35*sin(x*L*.21+${fx(i)});
            ov(b,vec3(.1,.12,.2),smoothstep(w+3.,w,abs(y-2.5))*.38*on);
            ov(b,mix(vec3(.72,.76,.87),vec3(1.),clamp(.6-y/w*.5,0.,1.)),smoothstep(w+.7,w-.5,abs(y))*on);
            b+=vec3(.5,.55,.75)*exp(-abs(y)/7.)*.22*on;
            // light running back along it from the card
            float run=exp(-sq((x-(1.-P(${fx(TUG - 25)},${fx(TUG + 75)})))/.09))
              *step(${fx(TUG - 25)},t)*step(t,${fx(TUG + 95)});
            b+=(vec3(1.4)*exp(-sq(y/2.4))+vec3(.7,.8,1.2)*exp(-abs(y)/7.))*run*on;
          }
          // the wet end of it
          vec2 tip=mix(o,e,hd)+vec2(-d.y,d.x)*sin(3.1416*hd)*${fx(bow)}*(1.-taut);
          float g=length(p-tip)+(ns(p*.2+t*.03)-.5)*6.;
          ov(b,vec3(.97,.98,1.),smoothstep(8.,3.,g)*step(.01,hd)*step(hd,.98)*uAl);
        }`;
    };
    const near = NEAR.map((tip, i) =>
      strand(
        tip,
        [
          [-46, -108],
          [-66, -54],
          [-74, 4],
          [-62, 62],
          [-40, 112],
        ][i],
        i,
        [-42, -24, -2, 22, 44][i],
        false,
      ),
    ).join("");
    const far = FAR.map((tip, i) =>
      strand(
        tip,
        [
          [-22, -128],
          [16, -118],
          [40, -92],
        ][i],
        i + 5,
        [-168, -140, -112][i],
        true,
      ),
    ).join("");

    // Turns of silk round the card, each its own slant, laid one over another.
    const roll = dice(41);
    const order = Array.from({ length: 30 }, (_, i) => [((i * 11) % 30) / 30, roll()]);
    const turns = order
      .map(([h], i) => {
        const y = -138 + h * 276 + (roll() - 0.5) * 10;
        const slant = (roll() - 0.5) * 0.9;
        const belly = 12 + 22 * roll();
        const wide = 3.2 + 6.5 * roll();
        const start = -75 + i * 10;
        const dir = i % 2 ? 1 : -1;
        return `
          {
            float x=q.x/88.,k=eo(P(${fx(start)},${fx(start + 130)}));
            float yy=q.y-(${fx(y)}+${fx(slant)}*q.x+${fx(belly)}*(1.-x*x));
            float sw=smoothstep(k*2.2-1.1+.06,k*2.2-1.1-.06,x*${fx(dir)});
            float w=${fx(wide)}*(.8+.4*ns(vec2(q.x*.05,${fx(i)})));
            float a=smoothstep(w+1.,w-1.5,abs(yy))*sw*step(.001,k);
            ov(b,vec3(.18,.2,.3),smoothstep(w+6.,w,abs(yy-4.))*.34*sw*step(.001,k)*inside*on);
            float fib=ns(vec2(q.x*.035+${fx(i * 3)},yy*1.1));
            vec3 c=mix(vec3(.74,.77,.86),vec3(1.,1.,.99),smoothstep(w,-w,yy)*.6+fib*.5)*light;
            ov(b,c,a*(.72+.28*fib)*inside*on);
          }`;
      })
      .join("");
    const threads = Array.from({ length: 26 }, (_, i) => {
      const side = () => {
        const a = roll() * Math.PI * 2;
        return [Math.cos(a) * (80 + 18 * roll()), Math.sin(a) * (124 + 18 * roll())];
      };
      const a = side();
      const c = side();
      return `fine=min(fine,seg(q,${at2(a)},${at2(c)}).x+1e3*step(t,${fx(-40 + i * 13)}));`;
    }).join("\n");

    // The bow it leaves: a band round the middle, two loops, two tails and the knot, in her red satin.
    /** A smooth line through the points. */
    const curve = (points) =>
      points.slice(1).flatMap((c, n) => {
        const b = points[n];
        const a = points[n - 1] ?? b;
        const d = points[n + 2] ?? c;
        return Array.from({ length: 5 }, (_, j) => {
          const u = (j + (n ? 1 : 0)) / (n ? 5 : 4);
          return [0, 1].map(
            (i) =>
              0.5 *
              (2 * b[i] +
                (c[i] - a[i]) * u +
                (2 * a[i] - 5 * b[i] + 4 * c[i] - d[i]) * u * u +
                (3 * b[i] - a[i] - 3 * c[i] + d[i]) * u * u * u),
          );
        });
      });
    const ribbon = (through, w0, w1, belly = 0) => {
      const points = curve(through);
      return points
        .slice(1)
        .map((c, n) => {
          const a = points[n];
          const len = Math.max(0.01, Math.hypot(c[0] - a[0], c[1] - a[1]));
          const u = (v) => lerpA(w0, w1, v) + belly * Math.sin(Math.PI * v);
          const w = [u(n / (points.length - 1)), u((n + 1) / (points.length - 1))];
          return `
          {
            vec2 g=seg(k,${at2(a)},${at2(c)});
            float w=mix(${fx(w[0])},${fx(w[1])},g.y),v=g.x-w;
            if(v<d){
              d=v;
              across=dot(k-${at2(a)},${at2([-(c[1] - a[1]) / len, (c[0] - a[0]) / len])})/w;
              along=${fx(n / points.length)}+g.y*${fx(1 / points.length)};
            }
          }`;
        })
        .join("");
    };
    /** A flat band of it: light where it turns up, a hem down each side, and a fishtail where `end` says. */
    const satin = (code, lift, end) => `
      {
        float d=1e3,across=0.,along=0.;
        ${code}
        ${
          end
            ? `{
                 vec2 u=${at2(end[1])},f=k-${at2(end[0])};
                 d=max(d,13.-abs(dot(f,vec2(-u.y,u.x)))*1.5+dot(f,u));
               }`
            : ""
        }
        float a=smoothstep(.7,-.7,d)*tied;
        ov(b,vec3(.13,.07,.15),smoothstep(11.,-1.,d)*(1.-a)*.42*tied);
        float x=clamp(across,-1.,1.);
        float turn=.5+.5*sin(along*9.+x*.7+${fx(lift)});
        vec3 c=mix(vec3(.38,.01,.07),vec3(.76,.07,.12),smoothstep(.1,.75,turn));
        c=mix(c,vec3(.93,.36,.34),smoothstep(.72,1.,turn)*(1.-x*x)*.75);
        c*=.9+.2*ns(vec2(x*14.+${fx(lift)},along*3.));
        c=mix(c,vec3(.9,.28,.28),exp(-sq((abs(x)-.74)/.06))*.55);
        c*=1.-.3*smoothstep(.84,1.,abs(x));
        ov(b,c,a);
        ov(b,vec3(.2,0.,.06),smoothstep(1.,0.,abs(d))*.55*tied);
      }`;
    const tail = (points) => {
      const [a, c] = points.slice(-2);
      const len = Math.hypot(c[0] - a[0], c[1] - a[1]);
      return [c, [(c[0] - a[0]) / len, (c[1] - a[1]) / len]];
    };
    const LEFT = [
      [-4, 5],
      [-13, 23],
      [-26, 40],
      [-31, 62],
    ];
    const RIGHT = [
      [4, 5],
      [17, 21],
      [23, 42],
      [37, 58],
    ];
    const loop = (side) => [
      [0, 0],
      [19 * side, -19],
      [42 * side, -27],
      [56 * side, -16],
      [50 * side, 2],
      [28 * side, 8],
      [0, 3],
    ];
    const BOW =
      satin(
        ribbon(
          [
            [-90, -11],
            [-62, 2],
            [-30, 8],
            [0, 9],
            [32, 7],
            [64, -1],
            [89, -15],
          ],
          3,
          3,
          4,
        ),
        2,
      ) +
      satin(ribbon(LEFT, 5, 12), 1, tail(LEFT)) +
      satin(ribbon(RIGHT, 5, 12), 3.4, tail(RIGHT)) +
      satin(ribbon(loop(-1), 5, 5, 8), 0.4) +
      satin(ribbon(loop(1), 5, 5, 8), 2.6) +
      satin(
        ribbon(
          [
            [-4, -4],
            [0, 1],
            [4, 5],
          ],
          11,
          11,
        ),
        4,
      );

    return {
      silk: {
        card(t) {
          if (t < -110) return;
          G2(
            "silkc",
            `
            {
              float on=1.-P(950.,1380.);
              vec2 q=p-G+(vec2(ns(p*.04),ns(p*.04+5.))-.5)*5.;
              // the tug: it is drawn in hard at the waist and stays a little tighter
              float pull=P(${fx(TUG - 20)},${fx(TUG + 30)});
              float jolt=step(${fx(TUG)},t)*exp(-max(t-${fx(TUG)},0.)/110.);
              float waist=exp(-sq((q.y-10.)/34.));
              q.x*=1.+(.1*pull+.07*jolt)*waist+.03*pull;
              vec2 m=q/vec2(86.,128.);
              float e=pow(pow(abs(m.x),2.6)+pow(abs(m.y),2.6),1./2.6)+(fbm(p*.045)-.5)*.14;
              float inside=smoothstep(1.04,.95,e);
              float full=P(-40.,430.);
              float light=clamp(1.06-.3*sq(max(e,0.))-.14*(m.x*.7+m.y*.5),0.,1.1);
              // the card goes dim round it, then the first haze of silk closes
              ov(b,vec3(.05,.06,.12),smoothstep(1.22,.92,e)*.5*full*on);
              ov(b,vec3(.8,.83,.9)*light,inside*(.5+.32*fbm(q*.09))*full*on);
              ${turns}
              float fine=1e3;
              ${threads}
              ov(b,vec3(1.),smoothstep(1.7,.4,fine)*.85*smoothstep(1.16,1.,e)*on);
              // a wet shine down one side
              float sh=exp(-sq((m.x+.45)/.17))*exp(-sq((m.y+.2)/.6))*ns(q*vec2(.05,.35));
              b+=vec3(.8,.85,1.)*sh*.5*inside*full*on;
              float rim=exp(-sq((e-.99)/.035))*full;
              ov(b,vec3(.5,.53,.68),rim*.45*on*step(0.,m.x+m.y));
              // creases that run into the knot
              vec2 f=p-G-vec2(0.,10.);
              float r=length(f*vec2(.8,1.)),an=atan(f.y,f.x);
              float crease=pow(ns(vec2(an*8.,3.)),3.)*exp(-sq((r-50.)/34.))*pull;
              float ridge=pow(ns(vec2(an*8.+.45,3.)),3.)*exp(-sq((r-50.)/34.))*pull;
              ov(b,vec3(.34,.36,.52),crease*1.1*inside*on);
              ov(b,vec3(1.),ridge*.8*inside*on);
              // light going out along the threads from where she pulls
              float wave=exp(-sq((r-eo(P(${fx(TUG)},${fx(TUG + 260)}))*82.)/11.))
                *step(${fx(TUG)},t)*(1.-P(${fx(TUG + 150)},${fx(TUG + 260)}));
              b+=vec3(.9,.95,1.3)*wave*(.35+1.6*smoothstep(3.,.4,fine))*inside*on;
              float tied=eo(P(${fx(TUG - 10)},${fx(TUG + 60)}))*on;
              vec2 k=(p-G-vec2(0.,10.))/(.86+.14*eo(P(${fx(TUG - 10)},${fx(TUG + 90)}))+.1*jolt);
              ${BOW}
            }
            ${EDGE}`,
            t,
          );
        },
        over(t) {
          const pn = pin("silk", ...HAND);
          const A = S.at(t);
          G2(
            "silko",
            SHK(14, 360) +
              far +
              `if(uAl>0.)figure(b,p,vec3(.95,.9,1.15),G,.16+.35*exp(-abs(t+180.)/110.));` +
              near +
              `
              {
                // the turns as they are thrown round it, seen going by
                for(int i=0;i<4;i++){
                  float f=float(i),a=P(-40.+f*70.,230.+f*70.);
                  if(a<=0.||a>=1.)continue;
                  vec2 c=G+vec2(0.,-84.+f*56.);
                  vec2 d=(p-c)/vec2(1.,.3+.05*f);
                  d=rot((h1(f+3.)-.5)*.6)*d;
                  float r=length(d),an=atan(d.y,d.x)/TAU+.5;
                  float head=a*1.7,u=fract(an*(mod(f,2.)<1.?1.:-1.)+f*.23);
                  float tail=clamp((u-head+.65)/.65,0.,1.)*step(u,head);
                  float y=r-116.+6.*sin(an*TAU*3.+f);
                  ov(b,vec3(.15,.17,.28),smoothstep(6.,2.,abs(y-4.))*tail*.35);
                  ov(b,vec3(1.),smoothstep(3.2,.8,abs(y))*tail*(1.-smoothstep(.85,1.,a)));
                  b+=vec3(.6,.65,.9)*exp(-abs(y)/9.)*tail*.25*(1.-a);
                }
              }` +
              FLASH("vec3(1.,1.,1.2)"),
            t,
            {
              art: "silk",
              pin: pn,
              at: S.at,
              blur: t < -330 ? blur() * 1.6 : blur(),
              al: al(t),
              q: [A.x, A.y, A.s, A.r],
            },
          );
        },
      },
    };
  }

  /**
   * SP//dr: the suit comes down out of the air with all its weight and slams its hand on the card, denting it with
   * its fingers while its hydraulics blow off steam. The dome on its back is Peni's screen: it wakes with a face set
   * on the blow, and once it has landed the face is delighted.
   */
  function spdr() {
    // The middle of the slamming hand, which is pinned.
    const HAND = [540, 430];
    const REST = { x: G.x + 34, y: G.y + 82 };
    const S = {
      at: (q) => {
        // up out of its card to hang over the other one, still; then all at once down on it
        const up = ease((q + 520) / 220);
        const fall = Math.pow(cl((q + 100) / 100), 2);
        // it gives on landing and comes up again, and at the end springs off the way it came
        const give = q > 0 ? 15 * Math.exp(-q / 130) * Math.sin(q / 55) : 0;
        const off = cl((q - 780) / 220);
        const hang = { x: REST.x - 38, y: REST.y - 44 };
        return {
          x: lerpA(lerpA(hang.x - 30, hang.x, up), REST.x, fall) - 70 * off,
          y: lerpA(lerpA(hang.y - 30, hang.y, up), REST.y, fall) + give - 200 * off * off,
          s: lerpA(lerpA(0.16, 0.27, up), 0.31, fall) * (1 - 0.3 * off * off),
          r: lerpA(-0.1, 0, fall) - 0.08 * off,
        };
      },
      al: (q) => Math.min(cl((q + 560) / 110), 1 - cl((q - 830) / 140)),
    };
    const v = ([x, y]) => `vec2(${fx(x)},${fx(y)})`;
    // worked out on the first draw: the cut-out's sizes are not loaded yet when the powers are gathered
    let made;
    const geo = () => (made ??= build());
    const build = () => {
      const pn = pin("spdr", ...HAND);
      const rest = { ...REST, s: 0.31, r: 0 };
      const at = (X, Y) => pt("spdr", rest, pn, X, Y);
      // The print of the hand it came down on: a palm, and four claws as fingers, each with a knuckle and a point.
      const PALM = [Math.min(at(540, 400)[0], 806), Math.min(at(540, 400)[1], 298)];
      const FINGERS = [
        [
          [-34, 4],
          [-48, 30],
        ],
        [
          [-18, 30],
          [-22, 58],
        ],
        [
          [8, 34],
          [13, 62],
        ],
        [
          [30, 22],
          [45, 45],
        ],
      ].map(([knuckle, tip]) => [knuckle, tip].map(([x, y]) => [PALM[0] + x, PALM[1] + y]));
      // How deep inside the print a point is: nothing outside it, one well inside.
      const bones = FINGERS.map(
        ([k, e]) => `
          d=min(d,seg(z,${v(PALM)},${v(k)}).x-9.);
          {
            vec2 g=seg(z,${v(k)},${v(e)});
            d=min(d,g.x-mix(9.,2.5,g.y*g.y));
          }`,
      ).join("");
      const cracks = FINGERS.map(([k, e], i) => {
        const way = Math.atan2(e[1] - k[1], e[0] - k[0]);
        return `
        for(int j=0;j<2;j++){
          float f=float(j)+${fx(i * 3 + 1)},an=${fx(way)}+(float(j)-.5)*1.1+(h1(f)-.5)*.5;
          vec2 d=vec2(cos(an),sin(an)),q=p-${v(e)};
          float x=dot(q,d),y=dot(q,vec2(-d.y,d.x))+(ns(vec2(x*.16,f*7.))-.5)*6.;
          float len=12.+20.*h1(f+.4);
          split=max(split,smoothstep(1.5*(1.-x/len)+.2,.1,abs(y))*step(0.,x)*step(x,len));
        }`;
      }).join("");
      const dents = `
        {
          float here=0.,lit=0.;
          for(int n=0;n<3;n++){
            vec2 z=p+(n==0?vec2(0.):n==1?vec2(2.,3.2):-vec2(2.,3.2));
            float d=length((z-${v(PALM)})/vec2(1.15,1.))-22.;${bones}
            float deep=smoothstep(3.,-6.,d);
            if(n==0)here=deep;
            else lit+=(n==1?-1.:1.)*deep;
          }
          float split=0.;${cracks}
          ov(b,vec3(.07,.05,.05),split*.85*a);
          // pressed in: darker the deeper, its near wall in shade and the far one catching the light
          ov(b,vec3(.17,.14,.13),here*.6*a);
          ov(b,vec3(.04,.02,.02),clamp(-lit,0.,1.)*.85*a);
          b+=vec3(.6,.56,.48)*clamp(lit,0.,1.)*a;
        }`;

      const jets = [
        [at(522, 335), [0.75, -0.6], 0],
        [at(232, 282), [-0.95, -0.35], 25],
        [at(160, 300), [-0.8, 0.45], 70],
        [at(316, 385), [0.25, 1], 45],
      ]
        .map(
          ([o, [dx, dy], late], j) => `
        for(int i=0;i<6;i++){
          float f=float(i)+${fx(j * 6)};
          float a=P(${fx(late)}+float(i)*38.,${fx(late)}+float(i)*38.+430.);
          if(a<=0.||a>=1.)continue;
          vec2 c=${v(o)}+vec2(${fx(dx)},${fx(dy)})*eo(a)*(95.+40.*h1(f))+vec2((h1(f+2.)-.5)*30.*a,-46.*a*a);
          float R=13.+40.*a;
          float n=fbm((p-c)*.07+f*3.1+vec2(0.,t*.004));
          float d=smoothstep(R,R*.15,length(p-c)+(n-.5)*R*1.5);
          ov(b,mix(vec3(.6,.64,.72),vec3(1.),smoothstep(.35,.75,n+(c.y-p.y)/R*.25)),d*(1.-a*a)*1.1);
        }`,
        )
        .join("");
      return { pn, at, dents, jets };
    };

    return {
      "sp-dr": {
        card(t) {
          if (t <= 0) return;
          const { dents } = geo();
          G2(
            "spdrC",
            `{
              float a=P(0.,50.)*(1.-P(1250.,1490.));` +
              dents +
              EDGE +
              `}`,
            t,
          );
        },
        over(t) {
          const { pn, at, jets } = geo();
          const A = S.at(t);
          G2(
            "spdrO",
            SHK(38, 520) +
              `
              {
                // its shadow, gathering under it as it comes
                float u=.25*P(-440.,-300.)+.75*ei(P(-110.,0.));
                vec2 d=(p-${v([REST.x + 6, REST.y + 22])})/(vec2(110.,38.)*(2.-u));
                ov(b,vec3(0.),exp(-dot(d,d))*.6*u*(1.-.7*P(0.,120.))*(1.-P(780.,880.)));
                // and the ring the blow drives out across the table
                if(t>0.&&t<600.){
                  float e=P(0.,600.);
                  vec2 q=(p-${v(at(550, 450))})/vec2(1.,.55);
                  float r=length(q)-(30.+eo(e)*230.);
                  float n=fbm(q*.045+vec2(e*2.,0.));
                  ov(b,mix(vec3(.5,.48,.47),vec3(.88,.85,.8),n),exp(-sq((r+(n-.5)*70.)/(16.+38.*e)))*(1.-e)*1.1);
                  b+=vec3(1.,.93,.8)*exp(-sq(r/4.))*(1.-e)*(1.-e)*.8;
                }
              }
              vec3 was=b;` +
              FIG("vec3(1.,.72,.35)", ".14+.4*exp(-abs(t)/130.)") +
              `
              // in the air it comes out of, and goes into, nothing: no straight edge at the top of the picture
              float air=max(1.-P(-420.,-330.),P(780.,820.));
              float soft=mix(1.,smoothstep(0.,95.,p.y),air);
              b=mix(was,b,soft);
              {
                // the screen in the dome, wherever the painting's own glass shows between the legs
                mat2 turn=rot(uQ.w);
                vec2 q=(p-uQ.xy)*turn/uQ.z;
                vec2 d=(q-vec2(-831.,-516.))/vec2(215.,198.);
                float rr=length(d);
                float boot=P(-420.,-310.);
                if(rr<1.1&&boot>0.&&uAl>0.){
                  vec4 a=artB(p);
                  float glass=smoothstep(.36,.6,a.g)*smoothstep(1.06,.9,rr)*a.a;
                  vec2 f=(q-vec2(-798.,-558.))/160.*rot(.22);
                  f*=1.+.16*dot(f,f);
                  float happy=step(140.,t);
                  float jolt=max(0.,1.-abs(t-140.)/75.);
                  f.x+=(h1(floor(f.y*7.)+floor(t/28.))-.5)*.7*jolt;
                  const float N=10.;
                  vec2 cell=(floor(f*N)+.5)/N,in_=fract(f*N)-.5;
                  float on=0.,glow=0.,pink=0.;
                  for(int k=0;k<2;k++){
                    vec2 z=k==0?cell:f;
                    vec2 m=vec2(abs(z.x),z.y);
                    float face;
                    if(happy<.5){
                      face=min(seg(m,vec2(.15,-.25),vec2(.65,-.55)).x-.1,seg(m,vec2(.25,.05),vec2(.55,.05)).x-.12);
                      face=min(face,seg(m,vec2(0.,.45),vec2(.25,.45)).x-.09);
                    }else{
                      vec2 e=m-vec2(.38,-.13);
                      face=max(abs(length(e)-.2)-.085,e.y-.04);
                      face=min(face,max(length(z-vec2(0.,.14))-.46,.16-z.y));
                      if(length((m-vec2(.66,.18))/vec2(1.5,1.))<.12&&k==0)pink=1.;
                    }
                    if(k==0)on=step(face,.01);
                    else glow=exp(-max(face,0.)*11.);
                  }
                  float led=smoothstep(.5,.34,max(abs(in_.x),abs(in_.y)));
                  vec3 sc=mix(vec3(.2,.11,.015),vec3(.06,.03,.01),smoothstep(0.,.9,rr));
                  sc+=vec3(.14,.09,.015)*led;
                  sc=mix(sc,vec3(1.35,1.2,.55),on*led);
                  sc=mix(sc,vec3(1.25,.32,.42),pink*led*(1.-on));
                  sc+=vec3(.65,.4,.05)*glow*.4;
                  sc*=1.-.3*step(.55,fract(p.y/3.4));
                  sc+=vec3(.5,.4,.12)*exp(-sq((f.y-(fract(t/620.)*3.-1.5))/.13))*.35;
                  // its edge keeps the painted glow, and the glass over it all catches the light
                  sc=mix(sc,a.rgb,smoothstep(.74,1.,rr));
                  float arc=smoothstep(.13,0.,abs(length(d-vec2(.1,.12))-.8))*smoothstep(.3,1.,-d.x-d.y);
                  vec2 spot=(d-vec2(-.34,-.55))*rot(.7);
                  sc+=vec3(1.)*(arc*.55+exp(-dot(spot/vec2(.2,.075),spot/vec2(.2,.075)))*.6);
                  float wake=step(abs(f.y),boot*2.);
                  sc+=vec3(1.,.95,.7)*exp(-sq((abs(f.y)-boot*2.)/.1))*(1.-boot);
                  ov(b,sc,glass*wake*soft*uAl);
                  b+=vec3(1.,.9,.5)*glass*(jolt*.2+exp(-abs(t-140.)/90.)*.08)*uAl;
                }
              }` +
              jets +
              SPARKS(0, 4, "vec3(1.,.7,.2)", 360, [at(550, 458)[0] - G.x, at(550, 458)[1] - G.y]).replace(
                /;$/,
                "*(1.-P(500.,620.));",
              ) +
              FLASH("vec3(1.,.75,.45)"),
            t,
            {
              art: "spdr",
              pin: pn,
              at: S.at,
              // smeared only as it comes up, as it falls and as it goes: sharp while it hangs and once it has landed
              blur: t < -320 || t > 780 ? blur() : t > -70 && t < 45 ? blur() * 1.2 : 1,
              al: S.al(t),
              q: [A.x, A.y, A.s, A.r],
            },
          );
        },
      },
    };
  }

  /**
   * Spider-Woman: she glides in on her web wings along a curve and, going by, draws one long stroke of venom across
   * the card from her hands. It stays there, bubbling, and eats its way in.
   */
  function spiderWoman() {
    const SWEEP = 430;
    // The stroke she draws: an S from the card's upper left to its lower right.
    const stroke = (w) => [
      G.x - 74 + 146 * w + 30 * Math.sin(w * 2 * Math.PI),
      G.y - 106 + 208 * w - 10 * Math.sin(w * 2 * Math.PI),
    ];
    const N = 16;
    const PATH = Array.from({ length: N + 1 }, (_, i) => stroke(i / N));
    const v = ([x, y]) => `vec2(${fx(x)},${fx(y)})`;
    // Her way through the air: a curve, slower while she goes past the card.
    const P = [
      [320, 370],
      [255, 170],
      [500, 285],
      [600, 120],
    ];
    const KEYS = [
      [-560, 0],
      [-170, 0.32],
      [440, 0.72],
      [1000, 1],
    ];
    const along = (q) => {
      const i = Math.max(
        1,
        KEYS.findIndex(([at]) => at >= q),
      );
      const [a, b] = q > 1000 ? KEYS.slice(-2) : [KEYS[i - 1], KEYS[i]];
      return lerpA(a[1], b[1], cl((q - a[0]) / (b[0] - a[0])));
    };
    const S = {
      at: (q) => {
        const u = (along(q - 80) + along(q) + along(q + 80)) / 3;
        const m = 1 - u;
        const [x, y] = [0, 1].map(
          (k) => m * m * m * P[0][k] + 3 * m * m * u * P[1][k] + 3 * m * u * u * P[2][k] + u * u * u * P[3][k],
        );
        return {
          x,
          y: y + 4 * Math.sin(q / 120),
          s: 0.285 * lerpA(0.6, 1, ease((q + 560) / 420)),
          // banking into the turn and out of it
          r: lerpA(-0.34, 0.2, cl((u - 0.15) / 0.75)) + 0.025 * Math.sin(q / 160),
        };
      },
      al: (q) => Math.min(cl((q + 560) / 110), 1 - cl((q - 860) / 150)),
    };
    let made;
    const geo = () => (made ??= { pn: pin("jessica", 320, 300) });
    const lengths = PATH.slice(1).map((b, i) => [PATH[i], b]);
    // How far a point is from as much of the stroke as has been drawn, and how far along it the nearest place is.
    const nearest =
      `float W=P(0.,${fx(SWEEP)}),d=1e3,wat=0.;vec2 z=p+(vec2(fbm(p*.06),fbm(p*.06+7.))-.5)*9.;` +
      lengths
        .map(([a, b], i) => {
          const w0 = i / N;
          return `
          if(W>${fx(w0)}){
            vec2 g=seg(z,${v(a)},mix(${v(a)},${v(b)},clamp((W-${fx(w0)})*${fx(N)},0.,1.)));
            if(g.x<d){d=g.x;wat=${fx(w0)}+g.y*min(W-${fx(w0)},${fx(1 / N)});}
          }`;
        })
        .join("");

    const roll = dice(2741);
    const bubbles = Array.from({ length: 26 }, (_, i) => {
      const w = (i + roll() * 0.9) / 26;
      const [x, y] = stroke(w);
      const off = [(roll() - 0.5) * 24, (roll() - 0.5) * 18];
      return `
        {
          float age=t-${fx(w * SWEEP + 60 + roll() * 200)};
          if(age>0.){
            float a=fract(age/${fx(340 + roll() * 300)});
            vec2 q=p-(${v([x + off[0], y + off[1]])}+vec2(0.,-5.*a));
            float R=${fx(5 + roll() * roll() * 11)}*(.35+.65*sqrt(a)),r=length(q);
            if(r<R*2.){
              float pop=smoothstep(.86,1.,a);
              float in_=smoothstep(R+1.,R-1.,r)*(1.-pop);
              ov(b,mix(vec3(.1,.33,.02),vec3(.55,.95,.12),smoothstep(.2,1.,r/R)),in_*.9*fade);
              ov(b,vec3(.01,.07,.0),exp(-sq((r-R-1.4)/1.3))*(1.-pop)*.75*fade);
              b+=vec3(.9,1.,.7)*exp(-dot(q+R*.34,q+R*.34)/(R*R*.07))*in_*fade;
              b+=vec3(.55,1.,.2)*exp(-sq((r-R*(1.+pop*.9))/1.6))*pop*(1.-a)*7.*fade;
            }
          }
        }`;
    }).join("");
    const drips = [0.2, 0.52, 0.83]
      .map((w, i) => {
        const [x, y] = stroke(w);
        return `
        {
          vec2 o=${v([x, y + 6])};
          float len=${fx(34 + i * 9)}*eo(P(${fx(w * SWEEP + 80)},${fx(w * SWEEP + 900)}));
          if(len>1.){
            vec2 g=seg(p,o,o+vec2(sin(len*.08)*3.,len));
            float dd=min(g.x-mix(6.,2.6,g.y),length(p-o-vec2(sin(len*.08)*3.,len))-5.);
            ov(b,vec3(.02,.1,.0),smoothstep(3.,0.,dd)*.8*fade);
            ov(b,vec3(.34,.72,.06),smoothstep(.8,-1.2,dd)*fade);
            b+=vec3(.8,1.,.5)*smoothstep(1.6,.2,length(p-o-vec2(sin(len*.08)*3.-1.5,len-1.5)))*fade;
          }
        }`;
      })
      .join("");

    const droplets = Array.from({ length: 30 }, (_, i) => {
      const w = i / 30;
      const [x, y] = stroke(w);
      const angle = roll() * Math.PI * 2;
      const speed = 30 + roll() * 70;
      return `
        {
          float a=P(${fx(w * SWEEP)},${fx(w * SWEEP + 260 + roll() * 180)});
          if(a>0.&&a<1.){
            vec2 c=${v([x, y])}+vec2(${fx(Math.cos(angle) * speed)},${fx(Math.sin(angle) * speed - 30)})*eo(a)
              +vec2(0.,70.*a*a);
            float R=${fx(2 + roll() * 3.5)}*(1.-a*a);
            float r=length(p-c);
            ov(b,vec3(.03,.16,.0),smoothstep(R+2.5,R,r)*.8);
            ov(b,vec3(.55,1.,.12),smoothstep(R,R-1.5,r));
          }
        }`;
    }).join("");
    const fumes = Array.from({ length: 9 }, (_, i) => {
      const w = (i + 0.5) / 9;
      const [x, y] = stroke(w);
      return `
        {
          float a=P(${fx(w * SWEEP + 60)},${fx(w * SWEEP + 620)});
          if(a>0.&&a<1.){
            vec2 c=${v([x, y])}+vec2(${fx((roll() - 0.5) * 50)}*a,-75.*eo(a));
            float R=9.+30.*a;
            float n=fbm((p-c)*.06+${fx(i * 2.3)}+vec2(0.,t*.003));
            float dd=smoothstep(R,R*.1,length(p-c)+(n-.5)*R*1.7);
            ov(b,mix(vec3(.12,.3,.08),vec3(.6,.85,.3),n),dd*sin(3.14*a)*.6);
          }
        }`;
    }).join("");
    // A stream of venom from a hand to where it strikes: thick, coiling, with swells running down it.
    const stream = (from, wide, seed) => `
      {
        float on=P(-70.,-20.)*(1.-P(${fx(SWEEP)},${fx(SWEEP + 60)}));
        if(on>0.){
          vec2 o=${from},e=mix(o,vec2(uK1,uK2),eo(P(-70.,0.)));
          vec2 dir=e-o;
          float L=max(length(dir),1.);
          dir/=L;
          vec2 q=p-o;
          float x=clamp(dot(q,dir),0.,L),k=x/L;
          float y=dot(q,vec2(-dir.y,dir.x));
          y+=sin(x*.055-t*.04+${fx(seed)})*9.*sin(3.14*k)+(ns(vec2(x*.05-t*.02,${fx(seed)}))-.5)*8.*sin(3.14*k);
          y=length(vec2(y,dot(q,dir)-x));
          float w=${fx(wide)}*(.55+.45*k)*(1.+.4*sin(x*.085-t*.055+${fx(seed)}))*on;
          b+=vec3(.25,.8,.05)*exp(-y/(w*1.7+1.))*.55*on;
          ov(b,vec3(.03,.22,.0),smoothstep(w+3.5,w+.5,y)*.9);
          ov(b,vec3(.4,.95,.05),smoothstep(w+.5,w-2.,y));
          ov(b,vec3(.93,1.,.7),smoothstep(w*.55,w*.1,y));
          // a second thread of it winding round
          float y2=dot(q,vec2(-dir.y,dir.x))-sin(x*.09-t*.06+${fx(seed)})*(w+6.)*sin(3.14*k);
          b+=vec3(.5,1.,.15)*exp(-y2*y2/3.)*on*sin(3.14*k)*step(0.,dot(q,dir))*step(dot(q,dir),L);
        }
      }`;
    const orb = (at, size) => `
      {
        float on=P(-330.,-60.)*(1.-P(${fx(SWEEP)},${fx(SWEEP + 150)}));
        vec2 q=p-${at};
        float r=length(q),R=${fx(size)}*on*(1.+.15*sin(t*.07));
        if(on>0.){
          float n=fbm(q*.09+vec2(t*.006,-t*.004));
          b+=vec3(.25,.85,.05)*exp(-r/(R*1.3+1.))*on*.7;
          ov(b,vec3(.55,1.,.12),smoothstep(R,R*.4,r+(n-.5)*R*1.3));
          ov(b,vec3(.95,1.,.8),smoothstep(R*.6,0.,r+(n-.5)*R*.5));
        }
      }`;

    return {
      "spider-woman": {
        card(t) {
          if (t <= 0) return;
          G2(
            "swomC",
            `{
              float fade=1.-P(1250.,1490.);` +
              nearest +
              `
              if(W>0.){
                float age=t-wat*${fx(SWEEP)};
                float grow=eo(clamp(age/800.,0.,1.));
                float n=fbm(p*.085),n2=fbm(p*.2+3.);
                float w=(8.+14.*grow)*(.55+.9*n)*smoothstep(0.,.06,wat)*smoothstep(0.,.05,W-wat+.01);
                ov(b,vec3(.33,.42,.06),smoothstep(w*2.6,w,d+(n2-.5)*14.)*.6*fade);
                float in_=smoothstep(w+1.,w-2.,d);
                ov(b,vec3(.015,.07,.01),smoothstep(w+5.,w+1.,d)*.9*fade);
                ov(b,mix(vec3(.04,.14,.01),vec3(.22,.5,.03),fbm(p*.09+vec2(t*.002,-t*.003))),in_*fade);
                // where it has eaten right through
                float hole=smoothstep(.56-.1*grow,.64-.1*grow,fbm(p*.075+11.))*smoothstep(w*.9,w*.35,d)*grow;
                ov(b,vec3(.005,.012,.004),hole*fade);
                float lip=exp(-sq((d-w)/2.2));
                b+=vec3(.45,1.,.08)*lip*(.45+.55*exp(-age/300.))*(.7+.3*sin(age*.02+n*20.))*fade;
                b+=vec3(.35,.8,.05)*exp(-abs(d-w)/11.)*exp(-age/420.)*.5*fade;
              }` +
              drips +
              bubbles +
              EDGE +
              `}`,
            t,
          );
        },
        over(t) {
          const { pn } = geo();
          const A = S.at(t);
          const front = pt("jessica", A, pn, 520, 152);
          const back = pt("jessica", A, pn, 88, 420);
          const head = stroke(cl(t / SWEEP));
          G2(
            "swomO",
            `b=base(p);` +
              fumes +
              // the far hand's stream goes behind her
              stream("uWas.zw", 7, 2.4) +
              `
              vec3 was=b;` +
              FIG("vec3(.55,1.,.25)", ".1+.55*P(-300.,-20.)*(1.-P(430.,620.))").replace(",G,", ",uWas.xy,") +
              `
              // no straight edge at the top of the picture as she climbs away
              b=mix(was,b,mix(1.,smoothstep(0.,80.,p.y),P(620.,720.)));` +
              stream("uWas.xy", 11, 0.3) +
              orb("uWas.xy", 15) +
              orb("uWas.zw", 12) +
              droplets +
              `
              {
                // where the stream is striking
                float on=step(0.,t)*(1.-P(${fx(SWEEP)},${fx(SWEEP + 90)}));
                vec2 q=p-vec2(uK1,uK2);
                float r=length(q),a=atan(q.y,q.x);
                float R=17.+9.*ns(vec2(a*4.,t*.03));
                b+=vec3(.4,1.,.1)*exp(-r/22.)*on*.8;
                ov(b,vec3(.75,1.,.35),smoothstep(R,R*.4,r)*on);
                ov(b,vec3(.97,1.,.85),smoothstep(R*.55,0.,r)*on);
              }` +
              FLASH("vec3(.6,1.2,.35)"),
            t,
            {
              art: "jessica",
              pin: pn,
              at: S.at,
              blur: blur(),
              al: S.al(t),
              q: [A.x, A.y, A.s, A.r],
              was: [...front, ...back],
              k1: head[0],
              k2: head[1],
            },
          );
        },
      },
    };
  }
}
