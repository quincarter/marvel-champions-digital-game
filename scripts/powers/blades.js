/** The powers of claws, blades and weapons, drawn with the helpers of `effects.js`. */
export function blades(kit) {
  const o = {};
  const { G, F, G2, SHK, FIG, BOOM, FLASH, cl, lerpA, pin, pt, stand } = kit;
  const { ease, fx, at2, ON, between, leap, along, far, slash, mark, rake, SPARKS, LIT, RING } = kit;

  // Two claws of each hand in an X, and then the one in her foot
  {
    const A = [
        [-100, -120],
        [88, 112],
      ],
      B = [
        [104, -112],
        [-90, 118],
      ],
      K = [
        [-20, 138],
        [34, -132],
      ],
      steel = { col: "vec3(.8,.9,1.)" };
    const way = leap({ to: [-78, 62], s: [0.05, 0.2], r: [-0.7, 0.16], arc: 90, off: 580 });
    const at = (q) => {
      const a = way.at(q),
        two = Math.sin(Math.PI * cl((q - 50) / 170)),
        u = cl((q - 210) / 360),
        flip = u * u * (3 - 2 * u) * Math.PI * 2;
      return { ...a, x: a.x + two * 34, y: a.y - two * 46, r: a.r + two * 0.34 - flip };
    };
    o["x-23"] = {
      card(t) {
        if (t > -40)
          G2(
            "x23c",
            rake(mark, 2, 34, 0, ...A, { w: 8 }) + rake(mark, 2, 34, 190, ...B, { w: 8 }) + mark(410, ...K, { w: 10 }),
            t,
          );
      },
      over(t) {
        G2(
          "x23o",
          SHK(20, 380) +
            FIG("vec3(.85,.92,1.1)", ".14+.5*exp(-abs(t)/90.)+.5*exp(-abs(t-190.)/90.)+.5*exp(-abs(t-410.)/90.)") +
            rake(slash, 2, 46, 0, ...far(A, 1.55), steel) +
            rake(slash, 2, 46, 190, ...far(B, 1.55), steel) +
            slash(410, ...far(K, 1.55), { ...steel, w: 11, bow: 46 }) +
            SPARKS(0, 1, "vec3(1.,.8,.5)") +
            SPARKS(190, 2, "vec3(1.,.8,.5)") +
            SPARKS(410, 3, "vec3(1.,.8,.5)", 290) +
            FLASH("vec3(1.2,1.3,1.5)"),
          t,
          { art: "laura", pin: pin("laura", 380, 330), at, blur: between(t, 580, -250), al: way.al(t) },
        );
      },
    };
  }

  // The vibranium drinks in the blow, and gives it all back at once
  {
    const VIO = "vec3(.62,.25,1.25)",
      HITS = [
        [
          [-96, -104],
          [-20, 112],
        ],
        [
          [96, -104],
          [20, 112],
        ],
      ];
    const way = leap({ to: [-6, 22], s: [0.05, 0.215], r: [-0.45, 0.06], arc: 120, pace: 2.6, off: 220 });
    o["black-panther"] = {
      card(t) {
        if (t > -40)
          G2(
            "bpc",
            `float soak=P(0.,400.),gone=exp(-max(t-420.,0.)/190.);` +
              HITS.map(([a, c]) =>
                rake(mark, 4, 21, 0, a, c, {
                  col: `${VIO}*(.5+2.2*soak)*gone`,
                  w: 7,
                  hot: 90000,
                }),
              ).join("") +
              `if(t>420.)dent(b,p,G+vec2(0.,8.),58.*eo(P(420.,480.)),4.,${ON}*.8);`,
            t,
          );
      },
      over(t) {
        G2(
          "bpo",
          SHK(26, 420) +
            LIT("vec3(.75,.45,1.3)") +
            HITS.map(([a, c]) => rake(slash, 4, 24, 0, ...far([a, c], 1.35), { col: VIO, w: 6, bow: 18 })).join("") +
            `
              // the charge running in
              if(t>40.&&t<430.){
                float k=P(40.,420.);
                b+=gather(p,G,k*.98+.01,${VIO})*1.3;
                b+=${VIO}*exp(-length(p-G)/(40.+50.*k))*k*.55;
              }
              // and out again
              {
                float z=s-.42;
                li=boom(p,G,z,175.,${VIO},false,sm,sd);
                ov(b,mix(vec3(.05,.03,.09),vec3(.4,.33,.5),sd),sm*.45);
                b+=li*.85;
                float r=length(p-G);
                b+=vec3(1.3,1.1,1.6)*exp(-r*r/7000.)*exp(-max(t-420.,0.)/50.)*step(420.,t)*.7;
              }` +
            RING(420, "G", VIO, 250, 5, 460) +
            RING(480, "G", VIO, 190, 3, 420) +
            SPARKS(0, 1, VIO) +
            SPARKS(420, 2, VIO, 330) +
            SPARKS(430, 3, "vec3(.9,.7,1.)", 250) +
            FLASH("vec3(1.1,.9,1.5)"),
          t,
          { art: "tchalla", pin: pin("tchalla", 345, 330), at: way.at, al: way.al(t) },
        );
      },
    };
  }

  // Her gauntlets charge, and throw claws of blue light
  {
    const BLUE = "vec3(.25,.7,1.35)",
      S = stand(352, 372, 0.2, { in: -560, out: 520 }),
      SHOTS = [
        [0, -46, -34],
        [110, 40, 2],
        [220, -18, 52],
      ];
    o["shuri"] = {
      card(t) {
        if (t > -20)
          G2(
            "shuc",
            SHOTS.map(
              ([q, x, y]) =>
                `scorch(b,p,G+vec2(${x}.,${y}.),34.*eo(P(${q}.,${q + 90}.))+.01,
                  exp(-max(t-${q}.,0.)/340.),${ON}*step(${q}.,t)*.8,${BLUE});` +
                rake(mark, 3, 17, q, [x - 40, y + 26], [x + 42, y - 28], { col: BLUE, w: 6, hot: 340 }),
            ).join(""),
            t,
          );
      },
      over(t) {
        const pn = pin("shuri", 290, 210),
          hand = pt("shuri", S.at(t), pn, 32, 222);
        G2(
          "shuo",
          SHK(18, 380) +
            FIG("vec3(.4,.75,1.3)", ".16+.6*P(-420.,-60.)*(1.-P(250.,420.))").replace(",G,", ",uQ.xy,") +
            `
              {
                float on=P(-430.,-90.)*(1.-P(230.,380.));
                b+=gather(p,uQ.xy,P(-460.,-80.)*.99,${BLUE})*on;
                b+=flare(p,uQ.xy,20.+16.*on,${BLUE},on*.95);
                for(int i=0;i<3;i++)b+=bolt(p,uQ.xy,
                      uQ.xy+vec2(cos(float(i)*2.1+floor(t/50.)),sin(float(i)*2.1+floor(t/50.)))*46.,
                  float(i)*3.,16.,1.,${BLUE})*on*.4;
              }` +
            SHOTS.map(
              ([q, x, y]) => `
                {
                  // three curved claws side by side, points first
                  float k=P(${q - 150}.,${q}.);
                  if(k>0.&&t<${q + 40}.){
                    vec2 e=G+vec2(${x}.,${y}.),c=mix(uQ.xy,e,k),d=normalize(e-uQ.xy),n=vec2(-d.y,d.x);
                    float z=mix(.55,1.25,k),f=1.-P(${q}.,${q + 40}.);
                    for(int i=0;i<3;i++){
                      vec2 w=(p-c-n*(float(i)-1.)*17.*z)/z;
                      vec2 v=vec2(dot(w,d),dot(w,n));
                      float u=clamp(-v.x/74.,0.,1.),wd=8.5*pow(u,.55)*(1.-.75*u);
                      float h=abs(v.y-16.*u*u+4.)-wd;
                      float in_=smoothstep(1.5,-1.5,h)*step(v.x,0.)*step(-74.,v.x);
                      b+=(mix(${BLUE},vec3(1.3),smoothstep(0.,-5.,h))*in_*1.3
                        +${BLUE}*exp(-max(h,0.)/9.)*smoothstep(-130.,-20.,v.x)
                        *smoothstep(14.,0.,v.x)*.45)*f;
                    }
                  }
                }`,
            ).join("") +
            SHOTS.map(
              ([q, x, y], i) => SPARKS(q, i + 1, BLUE, 210, [x, y]) + RING(q, `(G+${at2([x, y])})`, BLUE, 105, 4, 300),
            ).join("") +
            `{float r=length(p-G);
              b+=${BLUE}*exp(-r/80.)*(exp(-max(t,0.)/110.)*step(0.,t)+.7*exp(-abs(t-220.)/60.))*.6;}`,
          t,
          { art: "shuri", pin: pn, at: S.at, blur: between(t, 690), al: S.al(t), q: [...hand, 0, 0] },
        );
      },
    };
  }

  // Four quick rakes, and a flick of the tail as she goes
  {
    const RAKES = [
        [0, [-92, -92], [22, 30]],
        [115, [96, -66], [-20, 52]],
        [230, [-94, 6], [26, 118]],
        [345, [92, 20], [-28, 126]],
      ],
      FUR = "vec3(1.,.62,.2)";
    const way = leap({ to: [-70, 48], s: [0.05, 0.19], r: [-0.55, 0.02], arc: 130, pace: 2.2, off: 470 });
    const at = (q) => {
      const a = way.at(q),
        i = cl(q / 440) * 4,
        beat = q > 0 && q < 440 ? Math.sin(Math.PI * (i % 1)) * (Math.floor(i) % 2 ? -1 : 1) : 0;
      return { ...a, x: a.x + beat * 20, y: a.y - Math.abs(beat) * 16, r: a.r + beat * 0.2 };
    };
    o["tigra"] = {
      card(t) {
        if (t > -40) G2("tigc", RAKES.map(([q, a, c]) => rake(mark, 4, 17, q, a, c, { w: 5.5, hot: 150 })).join(""), t);
      },
      over(t) {
        const pn = pin("tigra", 330, 310),
          A = at(t),
          tail = (q) => {
            const flick = Math.sin(Math.PI * cl((q - 440) / 190)),
              [X, Y] = [-40 + 90 * Math.sin(q / 130), 250 - 130 * Math.sin(q / 170) - 120 * flick];
            return [...pt("tigra", at(q), pn, 170, 470), ...pt("tigra", at(q), pn, X, Y)];
          };
        G2(
          "tigo",
          SHK(18, 360) +
            `
              if(uK2>0.){
                // blurred over the time between two frames, like the rest of her
                vec4 tail=vec4(0);
                for(int i=0;i<=NOW;i++){
                  vec4 e=mix(uWas,uQ,float(i)/float(NOW));
                  float q_,x_;vec2 n_;
                  float a=tube(p,e.xy,e.zw,46.,t*.011,1.5,uK1,q_,x_,n_);
                  float band=smoothstep(.42,.5,abs(fract(x_*7.+ns(vec2(q_*2.,x_*9.))*.3)-.5)*2.);
                  vec3 f=mix(vec3(.08,.04,.02),vec3(1.,.58,.12),band)*(1.05-.55*q_*q_)*(.8+.35*ns(vec2(x_*60.,q_*3.)));
                  f=mix(f,vec3(.07,.04,.02),smoothstep(.86,.92,x_));
                  tail+=vec4(mix(vec3(.03,.015,.01),f,smoothstep(1.,.8,abs(q_))),1.)*a;
                }
                if(tail.a>0.)ov(b,tail.rgb/tail.a,tail.a/float(NOW+1)*uK2);
              }` +
            FIG("vec3(1.,.75,.4)", ".14+.5*exp(-abs(mod(t,115.)-10.)/40.)*step(-10.,t)*step(t,420.)") +
            RAKES.map(([q, a, c]) => rake(slash, 4, 21, q, ...far([a, c], 1.45), { col: FUR, w: 5, bow: 24 })).join(
              "",
            ) +
            RAKES.map(([q, a, c], i) =>
              SPARKS(q, i + 1, "vec3(1.,.8,.45)", 190, [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2]),
            ).join("") +
            `
              // tufts of what the claws took
              if(t>0.)for(int i=0;i<22;i++){
                float f=float(i),q=s-.115*floor(f/5.5),a=-3.1416*h1(f),v=90.+190.*h1(f+.3);
                if(q<0.)continue;
                vec2 c=G+vec2((h1(f+.6)-.5)*120.,(h1(f+.8)-.5)*120.)
                  +vec2(cos(a),sin(a))*v*(1.-exp(-q*4.))+vec2(0.,210.*q*q);
                vec2 d=(p-c)*rot(f+q*6.);
                ov(b,mix(vec3(.9,.88,.8),vec3(.55,.5,.45),h1(f+.1)),
                  smoothstep(1.,0.,length(d/vec2(7.,1.6))-.4)*(1.-P(650.,950.)));
              }` +
            FLASH("vec3(1.3,1.,.7)"),
          t,
          {
            art: "tigra",
            pin: pn,
            at,
            blur: between(t, 690, -250),
            al: way.al(t),
            q: tail(t),
            was: tail(t - 25),
            k1: 420 * 0.14 * A.s + 1,
            k2: way.al(t),
          },
        );
      },
    };
  }

  // A live blade, and a flicker of it from somewhere else before it is pulled out
  {
    const ARC = "vec3(.25,.6,1.35)",
      CUTS = [
        [0, [-118, 52], [88, -46]],
        [170, [-96, -66], [92, 62]],
        [320, [-30, -138], [18, 134]],
      ];
    const way = leap({ to: [-96, 46], s: [0.05, 0.22], r: [-0.35, -0.14], arc: 50, pace: 2.8, off: 440 });
    const at = (q) => {
      const a = way.at(q),
        i = CUTS.findLastIndex(([z]) => q >= z - 60),
        [dx, dy, dr] = [
          [0, 0, 0],
          [30, -34, 0.45],
          [66, -38, 0.75],
        ][Math.max(0, i)],
        jab = i >= 0 ? Math.exp(-Math.abs(q - CUTS[i][0]) / 45) * 26 : 0;
      return {
        ...a,
        x: a.x + dx + jab,
        y: a.y + dy - jab * 0.4,
        r: a.r + dr,
      };
    };
    o["nebula"] = {
      card(t) {
        if (t > -40)
          G2(
            "nebc",
            CUTS.map(([q, a, c]) => mark(q, a, c, { col: ARC, w: 9, hot: 380 })).join("") +
              `b+=${ARC}*pow(rdg(p*.05+floor(t/60.)),8.)*exp(-max(t,0.)/420.)*step(0.,t)*1.6
                *smoothstep(245.,120.,length(p-G));`,
            t,
          );
      },
      over(t) {
        const pn = pin("nebula", 300, 280);
        // there and gone between one cut and the next
        const blink = CUTS.slice(1).reduce((v, [q]) => v * (Math.abs(t - q + 60) < 32 ? 0.15 : 1), 1);
        const end = pt("nebula", at(t), pn, 128, 224);
        for (const [i, late] of [120, 60].entries()) {
          const q0 = t - late;
          if (q0 < -400 || t > 520) continue;
          G2(
            "nebg",
            `vec4 a=artB(p);
              b+=${ARC}*a.a*uAl*(.35+.65*step(.5,ns(vec2(p.y*.12,floor(t/34.)))))*(.4+dot(a.rgb,vec3(.4)));`,
            t,
            { art: "nebula", pin: pn, at: (q) => at(q - late), al: way.al(q0) * (0.16 + 0.12 * i) },
          );
        }
        G2(
          "nebo",
          SHK(22, 400) +
            LIT("vec3(.45,.75,1.3)", 0.18) +
            `
              {
                float on=P(-380.,-200.)*(1.-P(430.,600.));
                b+=flare(p,uQ.xy,24.,${ARC},on*.55);
                for(int i=0;i<4;i++){
                  float f=float(i),a=f*1.57+floor(t/45.)*1.3;
                  b+=bolt(p,uQ.xy,uQ.xy+vec2(cos(a),sin(a))*(60.+30.*h1(f+floor(t/45.))),f*5.,26.,1.1,${ARC})*on*.5;
                }
              }
              if(t>0.&&t<640.)for(int i=0;i<4;i++){
                float f=float(i),a=f*1.9+floor(t/70.)*2.4;
                vec2 e=G+vec2(cos(a)*96.,sin(a)*136.);
                b+=bolt(p,G+vec2(cos(a+2.5)*60.,sin(a+2.5)*80.),e,f*3.7,44.,1.2,${ARC})*.5*(1.-P(380.,640.));
              }` +
            CUTS.map(([q, a, c]) => slash(q, ...far([a, c], 1.5), { col: ARC, w: 9, bow: 14 })).join("") +
            CUTS.map(([q], i) => SPARKS(q, i + 1, "vec3(.5,.8,1.4)", 250)).join("") +
            FLASH("vec3(.9,1.2,1.7)"),
          t,
          { art: "nebula", pin: pn, at, al: way.al(t) * blink, q: [...end, 0, 0] },
        );
      },
    };
  }

  // Both knives, from both sides, with all of him behind them
  {
    const CUTS = [
      [
        [-98, -126],
        [-8, 66],
      ],
      [
        [98, -126],
        [12, 72],
      ],
    ];
    const way = leap({
      from: [287, -253],
      to: [-10, 46],
      s: [0.05, 0.225],
      r: [-0.5, 0.06],
      arc: 70,
      pace: 2.3,
      off: 330,
      back: [-160, -30],
    });
    o["drax"] = {
      mat(t) {
        if (t > 0)
          G2(
            "drxm",
            `b=slabs(p,G+vec2(0.,40.),eo(P(0.,200.))*390.,20.*eo(P(0.,110.)),vec3(.5,.7,.3),exp(-t/240.)*.25,
              1.-smoothstep(1000.,1500.,t));`,
            t,
          );
      },
      card(t) {
        if (t > -40)
          G2(
            "drxc",
            CUTS.map(([a, c]) => mark(0, a, c, { w: 13, col: "vec3(1.,.5,.35)" })).join("") +
              `dent(b,p,G+vec2(2.,70.),34.*eo(P(0.,60.)),7.,${ON});`,
            t,
          );
      },
      over(t) {
        G2(
          "drxo",
          SHK(44, 540) +
            BOOM(130, "vec3(1.,.75,.45)", "false", 0.55) +
            `rocks(b,p,G+vec2(0.,80.),s,1.,12.,vec3(.42,.43,.5),vec3(.4,.42,.3),1.-P(850.,1060.));` +
            LIT("vec3(1.,.9,.6)") +
            CUTS.map(([a, c]) =>
              slash(
                0,
                a.map((v) => v * 1.4),
                c.map((v) => v * 1.25),
                { w: 12, bow: 20 },
              ),
            ).join("") +
            SPARKS(0, 1, "vec3(1.,.8,.45)", 290, [0, 60]) +
            SPARKS(0, 2, "vec3(1.,.45,.35)", 240, [0, 60]) +
            FLASH("vec3(1.4,1.2,1.)"),
          t,
          { art: "drax", pin: pin("drax", 330, 420), at: way.at, blur: between(t, 330), al: way.al(t) },
        );
      },
    };
  }

  // Down out of the sky on Aragorn, and Dragonfang comes round
  {
    const CUT = [
      [-112, 96],
      [112, -96],
    ];
    const way = {
      at: (q) => {
        const u = cl((q + 540) / 500),
          k = Math.pow(u, 1.7),
          b = cl((q - 120) / 520);
        return {
          x: lerpA(F.x + 50, G.x - 190, k) + 46 * Math.sin((Math.PI / 2) * b),
          y: lerpA(F.y - 50, G.y + 96, k) - Math.sin(Math.PI * k) * 120 - 60 * b * b,
          s: lerpA(0.05, 0.215, Math.pow(u, 1.3)) * (1 - 0.25 * b),
          r: lerpA(-0.5, 0.04, k) - 0.22 * b + 0.03 * Math.sin(q / 90),
        };
      },
      al: (q) => Math.min(cl((q + 540) / 90), 1 - cl((q - 380) / 260)),
    };
    o["valkyrie"] = {
      quality: 0.7,
      card(t) {
        if (t > -40) G2("valc", mark(0, ...CUT, { w: 14, col: "vec3(1.,.9,.6)", hot: 300 }), t);
      },
      over(t) {
        G2(
          "valo",
          SHK(34, 500) +
            `
              // the light she rides in on
              if(t>-540.&&t<200.){
                vec2 d=normalize(G-F),q_=p-F;
                float al=dot(q_,d),ac=abs(dot(q_,vec2(-d.y,d.x))+60.);
                b+=vec3(.75,.8,1.1)*.2*smoothstep(.6,.95,ns(vec2(ac*.08,floor(t/33.)+al*.002)))*exp(-ac*ac/16000.)
                  *smoothstep(0.,160.,al)*P(-500.,-300.)*(1.-P(-60.,80.));
              }` +
            LIT("vec3(.9,.92,1.2)", 0.12),
          t,
          { art: "valk", pin: pin("valk", 400, 330), at: way.at, al: way.al(t) },
        );
        const swing = (q) => {
          const u = cl((q + 300) / 300),
            k = Math.pow(u, 2.6),
            b = cl(q / 260);
          const her = way.at(q);
          return {
            x: her.x + lerpA(30, 84, k),
            y: her.y + lerpA(-20, 8, k),
            s: her.s * 0.93 * ease((q + 320) / 200),
            r: lerpA(-1.9, 0.1, k) + 0.42 * Math.sin((Math.PI / 2) * b),
          };
        };
        const on = cl((t + 300) / 90) * way.al(t);
        G2(
          "valt",
          `
            if(uAl>0.){
              b+=vec3(1.,.9,.6)*art(p,NOW,5.).a*.35*uAl;
              figure(b,p,vec3(1.,.95,.8),G,.25);
            }` +
            slash(0, [-190, 150], [180, -152], { col: "vec3(1.,.85,.5)", w: 15, bow: 16, quick: 95 }) +
            SPARKS(0, 1, "vec3(1.,.85,.5)", 290) +
            SPARKS(0, 2, "vec3(.8,.85,1.)", 230) +
            `
              // feathers
              if(t>-60.)for(int i=0;i<15;i++){
                float f=float(i),q=s+.06-h1(f+.2)*.12,a=-3.1416*h1(f+.5),v=110.+210.*h1(f+.3);
                if(q<0.)continue;
                vec2 c=G+vec2(-60.,10.)+vec2(cos(a),sin(a))*v*(1.-exp(-q*3.2))+vec2(sin(q*5.+f)*22.,120.*q*q);
                vec2 d=(p-c)*rot(f*2.+sin(q*4.+f)*.8);
                float l=24.+10.*h1(f+.9),x=d.x/l+.5;
                d.y+=7.*sq(x-.3);
                float w=7.5*pow(clamp(x*1.05,0.,1.),.55)*pow(clamp(1.-x,0.,1.),.38)
                  *(1.-.16*step(.86,ns(vec2(d.x*.5+d.y*.35,f))));
                float in_=step(.04,x)*step(x,1.),f_=1.-P(900.,1240.);
                vec3 m=mix(vec3(.97,.98,1.),vec3(.62,.7,.9),step(0.,d.y)*.6+.25*ns(vec2(d.x*.9+abs(d.y)*.9,f)));
                ov(b,vec3(.16,.2,.34),smoothstep(w+1.8,w+.2,abs(d.y))*in_*f_*.8);
                ov(b,m,smoothstep(w,w-1.4,abs(d.y))*in_*f_);
                ov(b,vec3(.55,.58,.7),smoothstep(1.3,.4,abs(d.y))*step(-.28,x)*step(x,.9)*f_);
              }` +
            FLASH("vec3(1.5,1.4,1.1)"),
          t,
          { art: "dfang", pin: pin("dfang", 250, 392), at: swing, al: on },
        );
      },
    };
  }

  // Two sais through the card, and her red ribbon after them
  {
    // which way the sai in the picture points
    const POINTS = Math.atan2(125 - 410, 155 - 365),
      S = stand(318, 400, 0.185, { in: -560, out: 560 }),
      SAIS = [
        { q: 0, to: [-34, -42], lean: 0.1 },
        { q: 130, to: [32, 36], lean: -0.14 },
      ];
    o["elektra"] = {
      card(t) {
        if (t > 0)
          G2(
            "elkc",
            SAIS.map(({ q, to }, i) => `if(t>${q}.)hole(b,p,G+${at2(to)},(t-${q}.)/1000.,${i + 2}.);`).join("") +
              `b=mix(base(p),b,${ON});`,
            t,
          );
      },
      over(t) {
        const pn = pin("elektra", 300, 330),
          hand = pt("elektra", S.at(t), pn, 175, 300);
        G2("elko", SHK(18, 380) + FIG("vec3(1.,.4,.4)", ".14+.3*exp(-abs(t+120.)/80.)"), t, {
          art: "elektra",
          pin: pn,
          at: S.at,
          blur: between(t, 690),
          al: S.al(t),
        });
        for (const [i, { q: hit, to, lean }] of SAIS.entries()) {
          const at = (q) => {
            const k = cl((q - hit + 190) / 190),
              e = [G.x + to[0], G.y + to[1]],
              [hx, hy] = pt("elektra", S.at(hit - 190), pn, 175, 300),
              way = Math.atan2(e[1] - hy, e[0] - hx),
              shiver = q > hit ? Math.exp(-(q - hit) / 110) * Math.sin((q - hit) / 11) * 0.13 : 0;
            return {
              x: lerpA(hx, e[0], k),
              y: lerpA(hy, e[1], k),
              s: lerpA(0.06, 0.135, k),
              r: way - POINTS + lean * k + shiver,
            };
          };
          // A beaten card lifts off at 620, and nothing stays hanging where it was
          const A = at(t),
            al = cl((t - hit + 190) / 40) * (1 - cl((t - 460) / 160)),
            butt = pt("sai", A, pin("sai", 170, 146), 368, 412);
          G2(
            "elks",
            `
              if(uK2>0.){
                // the ribbon: taut behind the sai, then loose
                float q_,x_;vec2 n_;
                float a=tube(p,uQ.zw,uQ.xy,mix(14.,74.,uK1),t*.008,1.5,9.,q_,x_,n_);
                float fold=.5+.5*sin(x_*24.+t*.012);
                vec3 f=mix(vec3(.45,.02,.05),vec3(.95,.12,.14),fold)*(1.1-.35*q_*q_);
                ov(b,vec3(.1,0.,.01),a*uK2);
                ov(b,f,a*smoothstep(1.,.75,abs(q_))*uK2);
              }
              if(uAl>0.)figure(b,p,vec3(1.,.95,.9),G,.3);`,
            t,
            {
              art: "sai",
              pin: pin("sai", 170, 146),
              at,
              al,
              q: [...butt, ...hand],
              k1: cl((t - hit) / 260),
              k2: al * (1 - cl((t - hit - 260) / 260)),
            },
          );
          G2(
            `elkf${i}`,
            SPARKS(hit, i + 1, "vec3(1.,.5,.45)", 230, to) +
              RING(hit, `(G+${at2(to)})`, "vec3(1.,.3,.3)", 90, 3, 280) +
              `{float r=length(p-G-${at2(to)});
                b+=vec3(1.5,1.2,1.1)*exp(-r*r/1300.)*exp(-max(t-${hit}.,0.)/40.)*step(${hit}.,t)*.7;}`,
            t,
          );
        }
      },
    };
  }

  // A stepping disc opens under the card, and the Soulsword comes up through it
  {
    const SOUL = "vec3(.45,.75,1.4)",
      GOLD = "vec3(1.3,.62,.12)",
      S = stand(325, 395, 0.2, { in: -560, out: 480 }),
      // Her glow is gone at the card's edge, which would show on a larger picture
      INSIDE = "smoothstep(1.,.45,length((p-G)/vec2(104.,145.)))";
    // Round from where it starts. Its glow ends before the card left out inside it, and above at the frame's edge.
    const RUN = `
        lit=smoothstep(0.,.15,on*1.15-way)*mix(smoothstep(0.,.12,way),1.,smoothstep(.75,1.,on))
          *smoothstep(R-20.,R-8.,r)*smoothstep(R+19.,R+2.,r);`;
    /**
     * A disc of fire lying at `c`, `R` wide, as far open as `on`. One that starts `from` further out is a ring, which
     * burns its way round at its full size.
     */
    const DISC = (c, R, sq, on, from = [-1, 0]) => `
      {
        float on=${on};
        vec2 d=(p-${c})/vec2(1.,${sq});
        float an=atan(d.y,d.x),r=length(d),R=${R}.${from[0] < 0 ? "*eo(on)" : ""};
        float lit=1.,way=fract(an/TAU+.6);
        ${from[0] < 0 ? "" : RUN}
        float fl=fbm(vec2(cos(an),sin(an))*2.+vec2(0.,r*.018-t*.0032)),
          n=fbm(d*.018+vec2(cos(t*.0012),sin(t*.0012))*2.+fl);
        float in_=smoothstep(R+34.*fl,R*.55,r)*step(.01,on)*smoothstep(R*${fx(from[0])},R*${fx(from[1])},r);
        vec3 f=mix(vec3(1.,.36,.03),vec3(1.,.86,.38),smoothstep(.3,.75,n+.35*smoothstep(R,0.,r)));
        ov(b,f*(.62+.75*n),in_*lit*.94*min(1.,on*3.));
        b+=${GOLD}*(exp(-abs(r-R)/(9.+20.*fl))*1.05)*lit*min(1.,on*2.)*smoothstep(0.,.1,on);
      }`;
    o["magik"] = {
      quality: 0.68,
      marksFade: 2,
      // What she hits is seldom just a card's shape: the ring goes clear of the card that is left out inside it
      mat(t) {
        if (t > -260) G2("magm", DISC("G", 199, "1.", "P(-250.,40.)*(1.-P(820.,1240.))", [0.93, 1]), t);
      },
      card(t) {
        if (t > 0)
          G2(
            "magc",
            `
              vec2 c=G+vec2(-18.,58.),d=(p-c)*rot(-.16);
              float n=ns(p*.13)*5.,h=abs(d.x)/(25.)+abs(d.y+n)/9.-eo(P(0.,70.));
              ov(b,vec3(.02,.02,.04),smoothstep(.1,-.1,h)*${ON});
              b+=${SOUL}*(exp(-abs(h)*5.)*1.2+.5*exp(-length(d)/40.))*exp(-t/420.)*${ON}*${INSIDE};
              b+=${GOLD}*.28*exp(-length(p-G)/120.)*(1.-P(500.,900.))*${INSIDE};`,
            t,
          );
        // Here and not in `over`, so that it stands in its slit however she is turned, and leaves with a beaten card
        if (t > -30)
          G2(
            "magk",
            `
              {
                // straight up through the card, and then away
                float k=eo(P(-20.,95.)),up=ei(P(560.,760.)),f=1.-P(640.,800.);
                vec2 a=G+vec2(-18.,58.),d=normalize(vec2(.3,-1.)),n=vec2(-d.y,d.x),q=p-a;
                float L=205.*k,x=dot(q,d)+up*60.,y=dot(q,n),u=x/max(L,1.);
                float w=23.*smoothstep(1.,.72,u)*(1.-.12*u);
                float in_=smoothstep(w,w-2.,abs(y))*step(0.,dot(q,d))*step(u,1.)*f;
                float fl=fbm(vec2(y*.05+3.,x*.014-t*.005))*26.;
                float gl=exp(-max(abs(y)-w,0.)/(7.+fl))*smoothstep(-8.,26.,dot(q,d))*smoothstep(1.16,.94,u)*f;
                b+=${SOUL}*gl*.95*${INSIDE};
                ov(b,vec3(.03,.06,.16),smoothstep(w+3.,w,abs(y))*step(0.,dot(q,d))*step(u,1.01)*.75*f);
                vec3 st=mix(vec3(.62,.82,1.),vec3(1.05),smoothstep(-.1,.5,y/max(w,1.)))*(.85+.25*ns(vec2(x*.06,y*.3)));
                st=mix(st,vec3(.25,.5,.95),smoothstep(3.2,1.2,abs(y))*.75);
                ov(b,st,in_);
                b+=vec3(.7,.9,1.3)*exp(-sq((u-P(60.,420.)*1.2)*9.))*in_*.5;
                // what it came through
                float r=length(q/vec2(1.,.45));
                b+=${SOUL}*exp(-r/34.)*.9*exp(-max(t,0.)/300.)*step(0.,t)*${INSIDE};
              }`,
            t,
          );
      },
      over(t) {
        const pn = pin("magik", 290, 320),
          A = S.at(t),
          blade = (q) => [...pt("magik", S.at(q), pn, 248, 142), ...pt("magik", S.at(q), pn, 500, 300)],
          feet = pt("magik", A, pn, 285, 515);
        G2("mago", SHK(24, 440) + DISC("uQ.xy", 92, ".36", "uK1"), t, {
          art: "magik",
          pin: pn,
          at: S.at,
          al: S.al(t),
          q: [...feet, 0, 0],
          k1: cl((t + 540) / 200) * (1 - cl((t - 440) / 120)),
        });
        G2(
          "magb",
          `
            {
              // her own blade, behind her and blurred as she is
              vec3 c=vec3(0);
              for(int i=0;i<=NOW;i++){
                vec4 e=mix(uWas,uQ,float(i)/float(NOW));
                vec2 g=seg(p,e.xy,e.zw);
                float w=(7.5-5.5*g.y*g.y),fl=fbm(vec2(g.y*5.-t*.004,g.x*.07))*18.;
                c+=vec3(1.25)*smoothstep(w,w-3.,g.x)+${SOUL}*(exp(-max(g.x-w,0.)/(5.+fl))*.8);
              }
              b+=c/float(NOW+1)*uK2;
            }`,
          t,
          { q: blade(t), was: blade(t - (between(t, 480) ?? 18)), k2: S.al(t) * cl((t + 420) / 160) },
        );
        G2("magf", FIG("vec3(.7,.85,1.3)", ".16+.35*exp(-abs(t)/140.)"), t, {
          art: "magik",
          pin: pn,
          at: S.at,
          blur: between(t, 480),
          al: S.al(t),
        });
        if (t > -30)
          G2(
            "mags",
            SPARKS(0, 1, SOUL, 290) +
              SPARKS(0, 2, "vec3(1.,.65,.2)", 260) +
              `rocks(b,p,G,s,9.,5.,vec3(.35,.4,.5),vec3(.5,.42,.3),1.-P(800.,1000.));` +
              FLASH("vec3(1.1,1.3,1.7)"),
            t,
          );
      },
    };
  }

  // The butterfly opens, and the blade goes into the mind: it leaves no mark
  {
    const PINK = "vec3(1.25,.28,.95)";
    /** A butterfly of light at `c`, `z` its size and `on` its light, its wings `open`. */
    const FLY = (c, z, on, open) => `
      {
        float on=${on};
        if(on>0.){
          vec2 d=(p-${c})/(${z});
          d.x=abs(d.x)/max(.12,${open});
          d+=(vec2(ns(d*.07+t*.004),ns(d*.07+7.-t*.004))-.5)*4.;
          // uw and lw: how wide each wing is along its length. The upper's leading edge is nearly straight,
          // and comes to a point
          vec2 u=d*rot(-.66),l=d*rot(.92);
          float ux=clamp(u.x/118.,0.,1.),lx=clamp(l.x/78.,0.,1.);
          float uw=(u.y<0.?17.:46.)*pow(ux,.75)*pow(1.-ux,.42)*1.55*(1.-.07*abs(sin(ux*13.)));
          float lw=(l.y<0.?24.:27.)*pow(lx,.7)*pow(1.-lx,.36)*1.5*(1.-.08*abs(sin(lx*11.)));
          float h=min(max(abs(u.y)-uw,max(-u.x,u.x-118.)),max(abs(l.y)-lw,max(-l.x,l.x-78.)));
          float vein=abs(fract((atan(d.y+6.,d.x)+.1)*3.2)-.5);
          b+=${PINK}*(exp(-max(h,0.)/12.)*.34+smoothstep(0.,-3.,h)*(.34+.3*smoothstep(.1,.02,vein)))*on;
          b+=vec3(1.4,1.05,1.35)*exp(-sq(h/2.2))*on*.9;
          float body=length(vec2(d.x/3.6,(d.y+2.)/34.))-1.;
          b+=vec3(1.4,1.,1.3)*smoothstep(.25,-.2,body)*on;
        }
      }`;
    const way = leap({
      from: [60, -30],
      to: [-26, 18],
      s: [0.05, 0.205],
      r: [-0.25, -0.72],
      arc: 60,
      lead: -400,
      pace: 2.6,
      off: 330,
    });
    o["psylocke"] = {
      over(t) {
        const pn = pin("psy", 500, 470),
          A = way.at(t),
          head = pt("psy", A, pn, 250, 130),
          tip = pt("psy", A, pn, 522, 489),
          wrist = pt("psy", A, pn, 395, 365);
        G2(
          "psyo",
          SHK(16, 420) +
            FLY("vec2(uQ.xy)", "mix(.35,1.,uK1)*.95", "uK1*(1.-P(180.,420.))*.8", ".75+.25*sin(t*.012)") +
            FIG("vec3(1.2,.5,1.05)", ".2+.6*exp(-max(t,0.)/220.)*P(-300.,0.)"),

          t,
          {
            art: "psy",
            pin: pn,
            at: way.at,
            blur: between(t, 330),
            al: way.al(t),
            q: [...head, ...wrist],
            k1: cl((t + 380) / 240),
          },
        );
        G2(
          "psyb",
          `
            {
              // the blade
              float on=P(-330.,-180.)*(1.-P(330.,460.));
              vec2 g=seg(p,uQ.xy,uQ.zw);
              float w=15.*(1.-g.y)+1.,fl=fbm(vec2(g.y*4.-t*.006,g.x*.09))*14.;
              b+=(vec3(1.35,1.1,1.3)*smoothstep(w,w-4.,g.x)*.85+${PINK}*exp(-max(g.x-w,0.)/(5.+fl))*.85)*on;
            }` +
            FLY(
              "G",
              "(1.+.34*eo(P(0.,420.)))*1.28",
              "P(0.,60.)*(1.-P(430.,640.))",
              "eo(P(0.,190.))*(1.-.22*sin(t*.014))",
            ) +
            `
              if(t>0.)for(int i=0;i<5;i++){
                // thoughts coming apart
                float f=float(i),e=P(f*70.,f*70.+520.);
                if(e<=0.||e>=1.)continue;
                float r=length(p-G)+(fbm(p*.014+f*3.+t*.0008)-.5)*80.;
                b+=${PINK}*exp(-sq((r-20.-eo(e)*200.)/3.2))*pow(1.-e,1.3)*.85;
              }
              // motes that flutter off
              if(t>120.)for(int i=0;i<16;i++){
                float f=float(i),q=(t-120.)/1000.,a=h1(f)*TAU;
                vec2 c=G+vec2(cos(a),sin(a)*.8-.35)*(60.+150.*h1(f+.3))*eo(min(1.,q*1.3))+vec2(sin(q*7.+f)*16.,-46.*q);
                vec2 d=(p-c)*rot(sin(q*5.+f)*.6);
                d.x=abs(d.x)/max(.15,abs(sin(q*15.+f)));
                float w=length((d-vec2(4.6,-1.4))*rot(-.6)/vec2(6.,3.4));
                b+=(${PINK}*1.1+.3)*smoothstep(1.2,.7,w)*(1.-P(620.,1050.));
              }` +
            SPARKS(0, 1, PINK, 220) +
            `{float r=length(p-G);b+=vec3(1.4,.8,1.3)*exp(-r*r/6000.)*exp(-max(t,0.)/70.)*step(0.,t)*.7;}`,
          t,
          { q: [...wrist, ...tip] },
        );
      },
    };
  }

  // He hears where it will be: the club goes off the table twice before it lands, and comes back to his hand
  {
    const RED = "vec3(1.3,.16,.14)",
      S = stand(322, 398, 0.185, { in: -560, d: 130, out: 640 });
    const PATH = (hand) => [
      [-430, hand],
      [-290, [545, 104]],
      [-140, [978, 372]],
      [0, [G.x + 24, G.y + 8]],
      [330, hand],
    ];
    o["daredevil"] = {
      quality: 0.62,
      card(t) {
        if (t > 0) G2("ddc", `dent(b,p,G+vec2(24.,8.),54.*eo(P(0.,60.)),5.,${ON});`, t);
      },
      over(t) {
        const pn = pin("dd", 300, 300),
          held = (q) => pt("dd", S.at(q), pn, 150, 270),
          hand = held(t),
          club = (q) => along(q, PATH(held(q)), 92),
          [cx, cy] = club(t),
          [bx, by] = club(t - 26);
        G2(
          "ddo",
          SHK(28, 460) +
            [-470, -330, -190, -50, 90]
              .map(
                (q, i) =>
                  RING(q, i < 2 ? "uQ.zw" : "G", `${RED}*.8`, 230, 2, 620) +
                  RING(q + 70, i < 2 ? "uQ.zw" : "G", `${RED}*.45`, 180, 1.5, 560),
              )
              .join("") +
            FIG("vec3(1.,.5,.45)", ".15+.2*exp(-max(t,0.)/200.)*step(0.,t)"),
          t,
          { art: "dd", pin: pn, at: S.at, blur: between(t, 640), al: S.al(t), q: [0, 0, hand[0] - 90, hand[1] - 40] },
        );
        G2(
          "ddb",
          `
            if(uK2>0.){
              // where it has been
              vec2 g=seg(p,uQ.xy,uQ.zw);
              b+=vec3(1.2,.3,.25)*exp(-g.x*g.x/90.)*(1.-g.y)*.45*step(1.,length(uQ.xy-uQ.zw));
              // blurred as it spins: sharp, two frames would show two clubs
              vec4 club=vec4(0);
              for(int i=0;i<=NOW;i++){
                vec2 d=(p-uX[i].xy)*rot(uX[i].w)/uX[i].z;
                float L=35.,w=6.2,e=length(vec2(max(abs(d.x)-L,0.),d.y))-w,y=d.y/w;
                vec3 m=vec3(.82,.07,.08)*(1.1-.6*y*y-.35*y)+vec3(.9,.6,.6)*exp(-sq((y+.45)*5.))*.6;
                m=mix(m,vec3(.86,.84,.82)*(1.1-.6*y*y),step(L-7.,abs(d.x))*step(abs(d.x),L-2.)+step(abs(d.x),2.));
                m=mix(vec3(.03,0.,0.),m*(.8+.2*step(.3,fract(d.x*.14))),smoothstep(.5,-.9,e));
                club+=vec4(m,1.)*smoothstep(3.,.5,e);
              }
              if(club.a>0.)ov(b,club.rgb/club.a,club.a/float(NOW+1)*uK2);
            }` +
            PATH([0, 0])
              .slice(1, 3)
              .map(
                ([q, [X, Y]], i) =>
                  RING(q, `vec2(${X}.,${Y}.)`, RED, 84, 3, 330) +
                  SPARKS(q, i + 4, "vec3(1.,.75,.5)", 130, [X - G.x, Y - G.y]),
              )
              .join("") +
            RING(0, "(G+vec2(24.,8.))", RED, 190, 5, 420) +
            SPARKS(0, 1, "vec3(1.,.6,.4)", 270, [24, 8]) +
            FLASH("vec3(1.5,1.,.9)"),
          t,
          {
            q: [cx, cy, bx, by],
            k2: S.al(t),
            art: "dd",
            pin: pn,
            al: 0,
            blur: between(t, 640),
            at: (q) => {
              const [x, y] = club(q);
              // as large as he is, once he has it back
              const s = S.at(Math.max(q, 330)).s / S.at(330).s;
              return { x, y, s, r: Math.min(330, Math.max(-430, q)) / 34 };
            },
          },
        );
      },
    };
  }

  // Her legs take hold, over they both go, and she leaves a sting in it
  {
    const BITE = "vec3(.3,.65,1.4)",
      STINGS = [
        [-34, -40],
        [36, -14],
      ];
    const way = leap({
      to: [0, 8],
      s: [0.05, 0.17],
      r: [0.5, -0.35],
      arc: 110,
      pace: 2.2,
      off: 520,
      back: [-210, -20],
    });
    const at = (q) => {
      const a = way.at(q),
        u = cl((q - 20) / 360),
        turn = u * u * (3 - 2 * u);
      return { ...a, r: a.r - turn * Math.PI * 2, y: a.y + Math.sin(Math.PI * u) * 42 };
    };
    o["black-widow"] = {
      card(t) {
        if (t > 0)
          G2(
            "bwc",
            `dent(b,p,G+vec2(0.,6.),44.*eo(P(0.,60.)),8.,${ON}*.8);` +
              STINGS.map(
                ([x, y], i) =>
                  `if(t>${360 + i * 60}.)scorch(b,p,G+vec2(${x}.,${y}.),25.,
                    exp(-(t-${360 + i * 60}.)/420.),${ON},${BITE});`,
              ).join(""),
            t,
          );
      },
      over(t) {
        const pn = pin("widow", 540, 372),
          A = at(t),
          fist = pt("widow", A, pn, 150, 352),
          two = pt("widow", A, pn, 395, 205);
        G2(
          "bwo",
          SHK(26, 440) +
            `
              if(t>20.&&t<400.){
                // the sweep of the turn
                vec2 d=p-G;
                float r=length(d),a=atan(d.y,d.x),n=ns(vec2(r*.11,2.));
                float k=sin(3.1416*P(20.,400.));
                b+=vec3(.75,.8,.95)*smoothstep(.45,.9,n)*smoothstep(90.,150.,r)*smoothstep(290.,200.,r)
                  *pow(.5+.5*cos(a-uK1+1.1),5.)*k*.42;
              }` +
            LIT("vec3(.8,.9,1.2)") +
            `
              {
                float on=P(230.,350.)*(1.-P(480.,600.));
                b+=flare(p,uQ.xy,20.,${BITE},on)+flare(p,uQ.zw,20.,${BITE},on);
              }` +
            STINGS.map(
              ([x, y], i) => `
                {
                  float q=t-${360 + i * 60}.,z=${260 - i * 60}.;
                  if(q>0.&&q<z){
                    vec2 e=G+vec2(${x}.,${y}.),h=${i ? "uQ.zw" : "uQ.xy"};
                    float f=1.-q/z;
                    if(q<130.)b+=bolt(p,h,e,${i * 7 + 2}.,34.,2.,${BITE})*1.1*(1.-q/130.);
                    for(int i=0;i<4;i++){
                      float a=float(i)*1.6+floor(t/42.)*1.9;
                      b+=bolt(p,e,e+vec2(cos(a),sin(a))*(60.+50.*h1(float(i)+floor(t/42.))),
                        float(i)*3.,28.,1.2,${BITE})*f*.6;
                    }
                    b+=flare(p,e,26.,${BITE},f*f);
                  }
                }`,
            ).join("") +
            SPARKS(0, 1, "vec3(1.,.85,.6)", 210) +
            STINGS.map((c, i) => SPARKS(360 + i * 60, i + 2, BITE, 230, c)).join("") +
            FLASH("vec3(1.2,1.2,1.3)"),
          t,
          { art: "widow", pin: pn, at, blur: between(t, 690, -250), al: way.al(t), q: [...fist, ...two], k1: A.r },
        );
      },
    };
  }

  // Off the card, twice off the table, and home
  {
    const S = stand(318, 388, 0.19, { in: -560, d: 220, out: 820 });
    const PATH = (hand) => [
      [-230, hand],
      [0, [G.x - 16, G.y + 6]],
      [190, [520, 118]],
      [400, [935, 440]],
      [680, hand],
    ];
    o["captain-america"] = {
      card(t) {
        if (t > -20)
          G2(
            "capc",
            `dent(b,p,G+vec2(-16.,10.),52.*eo(P(0.,60.)),3.,${ON});` +
              mark(0, [-96, 30], [70, -18], { w: 15, col: "vec3(1.,.8,.6)" }),
            t,
          );
      },
      over(t) {
        const pn = pin("steve", 330, 300),
          hand = (q) => pt("steve", S.at(q), pn, 565, 215),
          home = (q) => cl((q - 400) / 280),
          at = (q) => {
            const [x, y] = along(q, PATH(hand(q)), -50);
            const s = (lerpA(0.19, 0.145, home(q)) * S.at(Math.max(q, 680)).s) / S.at(680).s;
            return { x, y, s, r: Math.min(680, Math.max(-230, q)) / 62 };
          };
        G2("capo", SHK(40, 540) + FIG("vec3(.9,.9,1.1)", ".14+.3*exp(-abs(t+200.)/80.)+.3*exp(-abs(t-680.)/90.)"), t, {
          art: "steve",
          pin: pn,
          at: S.at,
          blur: between(t, 820),
          al: S.al(t),
        });
        const A = at(t),
          B = at(t - 44),
          flat = lerpA(0.5, 0.78, home(t));
        G2(
          "caps",
          `
            if(uAl>0.){
              // red, white and blue after it
              vec2 g=seg(p,uQ.xy,uQ.zw),d=normalize(uQ.xy-uQ.zw+.01);
              float y=dot(p-uQ.xy,vec2(-d.y,d.x)),f=(1.-g.y)*uAl*uK2;
              b+=(vec3(1.,.2,.2)*exp(-sq((y-20.)/11.))+vec3(.9)*exp(-sq(y/11.))
                +vec3(.25,.45,1.2)*exp(-sq((y+20.)/11.)))*f*.5
                *smoothstep(40.,0.,g.x);
              // the disc lies over as it spins
              vec2 c=uQ.xy,w=(p-c)*rot(-.32);
              w.y/=uK1;
              w=rot(-.32)*w;
              figure(b,c+w,vec3(1.,.95,.9),c+vec2(-60.,-90.),.22);
              b+=vec3(1.1)*exp(-sq((length(w)-62.)/2.5))*uAl*.25*(1.-P(800.,860.));
            }` +
            [
              [0, [-16, 6], 1],
              [190, [520 - G.x, 118 - G.y], 0.6],
              [400, [935 - G.x, 440 - G.y], 0.6],
            ]
              .map(
                ([q, c, k], i) =>
                  RING(q, `(G+${at2(c)})`, `vec3(.9,.95,1.15)*${fx(k)}`, 210 * k, 4, 360) +
                  SPARKS(q, i + 1, "vec3(1.,.85,.6)", 290 * k, c) +
                  (i === 0 ? SPARKS(0, 5, "vec3(.7,.8,1.2)", 260, c) : ""),
              )
              .join("") +
            FLASH("vec3(1.5,1.5,1.6)"),
          t,
          {
            art: "shield",
            pin: pin("shield", 268.5, 208),
            blur: between(t, 820) ?? 30,
            at,
            al: S.al(t),
            q: [A.x, A.y, B.x, B.y],
            k1: flat,
            k2: t < 680 ? 1 : 0,
          },
        );
      },
    };
  }
  // Angel: a beat of white wings, a flash, and it is Archangel's steel he throws; one white feather comes down after
  {
    // A feather in steel from its point `a` back along `an`: a bare quill, then a vane cut into slanted barbs on both
    // sides that ends in a curved tip. `len` long, its first `from` pixels buried, `al` seen.
    const steel = (a, an, len, from, al) => `{
      vec2 a_=${a};
      float an_=${an},al_=${al},L=${fx(len)};
      for(int sh=0;sh<2;sh++){
        // its shadow first, which leaves the card further the higher up the feather it is
        float high=clamp(dot(p-a_,vec2(cos(an_),sin(an_)))/L,0.,1.);
        vec2 q=(p-a_-(sh==0?vec2(9.,17.)*high:vec2(0.)))*rot(an_);
        float u=q.x/L;
        if(q.x<${fx(from)}||u>1.01)continue;
        float y=q.y-L*.14*u*u*u+L*.025;
        float v=clamp((u-.15)/.85,0.,1.);
        float full=L*(y>0.?.17:.125)*pow(max(0.,sin(3.1416*pow(v,.8)*.97)),.62);
        // teeth that lean toward the tip, deep at the edge, and two splits nearly to the shaft
        float tooth=fract((q.x-abs(y)*1.25)/(L*.08)+(y>0.?0.:.4));
        float split=step(abs(q.x-abs(y)*1.25-L*(y>0.?.47:.63)),L*.016)*step(full*.25,abs(y));
        tooth*=1.-smoothstep(.72,1.,tooth);
        float W=full*(1.-.34*tooth*step(.04,v)*step(v,.9));
        float in_=clamp((W-abs(y))*.7+.5,0.,1.)*step(.15,u)*(1.-split);
        float quill=clamp(.8+3.4*smoothstep(0.,.14,u)-abs(y),0.,1.)*step(u,.2);
        if(sh==0){
          ov(b,vec3(.01,.01,.04),max(in_,quill)*al_*.5);
          continue;
        }
        float edge=clamp((W+1.4-abs(y))*.6+.4,0.,1.)*step(.15,u)*step(u,.995)*(1.-split);
        ov(b,vec3(.01,.02,.08),max(edge,clamp(2.4+3.4*smoothstep(0.,.14,u)-abs(y),0.,1.)*step(u,.2))*al_);
        float side=clamp(y/max(W,1.),-1.,1.);
        vec3 m=mix(vec3(.07,.17,.4),vec3(.34,.55,.86),smoothstep(.6,-.7,side));
        // the barbs, grooved into it from the shaft out
        float barb=abs(fract((q.x-abs(y)*1.25)/(L*.052))-.5);
        m*=.55+.62*smoothstep(.04,.3,barb);
        // a glint running down it
        m+=vec3(.75,.88,1.)*exp(-sq((u-.55-.34*sin(t*.006+an_*3.))*9.))*.45;
        ov(b,m,in_*al_);
        ov(b,vec3(.87,.95,1.),clamp(1.9-abs(abs(y)-W+1.),0.,1.)*in_*al_*(y<0.?1.:.65));
        ov(b,vec3(.72,.8,.93),quill*al_);
        // the shaft, raised: bright on one side of it and dark on the other
        float thick=2.7*(1.-u)+.7;
        ov(b,vec3(.03,.05,.14),clamp(thick+1.6-abs(y-1.2),0.,1.)*step(.1,u)*step(u,.93)*al_*.8);
        ov(b,vec3(.94,.97,1.),clamp(thick-abs(y)+.4,0.,1.)*step(u,.95)*al_);
      }
    }`;
    // A white feather, its middle at `c`, lying along `an`: soft, cream at the shaft, its vane parted in places
    const plume = (c, an, len, al) => `{
      vec2 c_=${c};
      float an_=${an},al_=${al},L=${fx(len)};
      for(int sh=0;sh<2;sh++){
        vec2 q=(p-c_-(sh==0?vec2(6.,9.):vec2(0.)))*rot(an_)+vec2(L*.5,0.);
        float u=q.x/L;
        if(u<-.16||u>1.)continue;
        float y=q.y-sin(u*3.1416)*L*.07;
        float W=L*(y>0.?.17:.13)*pow(max(0.,sin(3.1416*clamp(u*.93+.04,0.,1.))),.65)*step(0.,u);
        float part=smoothstep(.09,0.,abs(fract((q.x+abs(y)*1.3)/(L*.27)+ns(vec2(y>0.?3.:7.,1.)))-.5))
          *smoothstep(W*.35,W,abs(y));
        float fray=(ns(vec2((q.x+abs(y))*.55,y*.2))-.5)*3.2;
        float in_=smoothstep(W+1.,W-2.,abs(y)+fray)*(1.-part*.85);
        if(sh==0){
          ov(b,vec3(.05,.05,.09),in_*al_*.4);
          continue;
        }
        ov(b,vec3(.22,.24,.36),smoothstep(W+2.6,W,abs(y)+fray)*(1.-part)*al_*.8);
        float side=clamp(y/max(W,1.),-1.,1.);
        vec3 m=mix(vec3(1.,.97,.9),vec3(.76,.8,.94),smoothstep(-.1,.9,side));
        m*=.86+.22*smoothstep(.05,.3,abs(fract((q.x-abs(y)*1.6)/4.5)-.5));
        ov(b,m,in_*al_);
        float shaft=exp(-sq(y/(.8+1.4*(1.-clamp(u,0.,1.)))))*step(-.15,u)*step(u,.9);
        ov(b,vec3(.72,.62,.44),shaft*al_);
        b+=vec3(.9,.92,1.)*in_*al_*.08;
      }
    }`;
    // where each sticks (from the card's middle), which way it leans back, when it lands, and where on him it grew
    const DARTS = [
      [18, 3, 3.5, 0, [200, 420]],
      [-1, -28, 4.25, 50, [430, 160]],
      [49, -29, 4.15, 95, [140, 300]],
      [0, 15, 2.65, 140, [560, 420]],
      [55, 22, 4.5, 185, [120, 400]],
      [15, -18, 3.05, 225, [480, 200]],
      [5, 41, 2.45, 265, [170, 230]],
      [51, 55, 3.75, 300, [540, 330]],
    ];
    const LEN = 112,
      FLIGHT = 140;
    const FALL = [430, 930],
      REST = [6, 72];
    const home = [405, 228];
    const at = (q) => {
      const u = 1 - Math.pow(1 - cl((q + 560) / 240), 3),
        b = Math.pow(cl((q - 430) / 300), 2),
        // the beat: down hard as the wings push, then rising on it
        beat = Math.sin(Math.PI * cl((q + 400) / 150)),
        flick = Math.sin(Math.PI * cl((q + 70) / 130));
      return {
        x: lerpA(F.x + 40, home[0], u) + flick * 14 - b * 220,
        y: lerpA(F.y - 20, home[1], u) - Math.sin(Math.PI * u) * 40 + beat * 20 + 4 * Math.sin(q / 120) - b * 120,
        s: lerpA(0.06, 0.22, u) * (1 - 0.35 * b),
        r: lerpA(-0.5, 0, u) - 0.05 * beat + 0.07 * flick - 0.2 * b,
      };
    };
    const al = (q) => Math.min(cl((q + 560) / 80), 1 - cl((q - 560) / 150));
    // Archangel, wings and all, from another painting than the white one and a size up on him
    const steelPin = () => pin("archangel", 290, 290);
    const dark = (q) => {
      const a = at(q);
      return { ...a, s: a.s * 1.14 };
    };
    const stuck = ([x, y, back, land]) =>
      `if(t>=${fx(land)}){
        float age=t-${fx(land)},fd=1.-P(1200.,1500.);
        vec2 h=G+${at2([x, y])};
        float an=${fx(back)}+.16*sin(age*.11)*exp(-age/150.);
        ${steel("h", "an", LEN, 10, "fd")}
        // the card cracked round its point, and the slit it opened
        for(int k=0;k<4;k++){
          float g=an+1.9+float(k)*.85+${fx(land)}*.07;
          vec2 e=vec2(cos(g),sin(g));
          vec2 d=p-h;
          float x=dot(d,e),y=dot(d,vec2(-e.y,e.x))+(ns(vec2(x*.25,g))-.5)*5.;
          float long_=13.+11.*fract(g*3.7);
          ov(b,vec3(.03,.03,.06),clamp(1.5*(1.-x/long_)+.2-abs(y),0.,1.)*step(2.,x)*step(x,long_)*fd);
        }
        vec2 s_=(p-h-vec2(cos(an),sin(an))*13.)*rot(an+1.5708);
        ov(b,vec3(.02,.02,.04),smoothstep(1.,.4,length(s_/vec2(13.,3.2)))*fd);
        b+=vec3(.9,.95,1.1)*exp(-sq((length(s_/vec2(13.,3.2))-1.15)/.16))*step(0.,s_.y)*fd*.25;
      }`;
    // where the white one is on its way down: swinging, and slower at each end of a swing
    const drift = `
      float u=clamp((t+late-${fx(FALL[0])})/${fx(FALL[1] - FALL[0])},0.,1.);
      float sw=sin(u*7.)*(1.-u*u);
      vec2 c=G+${at2(REST)}+vec2(sw*46.+(1.-u)*22.,-(1.-u)*(250.-16.*cos(u*14.))-5.*(1.-u));
      float an=-.35+sw*.75;`;
    o["angel"] = {
      card(t) {
        if (t < 0) return;
        G2(
          "angc",
          DARTS.map(stuck).join("") +
            `if(t>=${fx(FALL[1])}){
              ${plume(`G+${at2(REST)}`, "-.35", 92, "1.-P(1250.,1500.)")}
            }`,
          t,
        );
      },
      over(t) {
        // a beat of the wings throws air down and shakes loose a few white feathers
        if (t > -420 && t < -40)
          G2(
            "angw",
            `
              {
                vec2 c=uQ.xy;
                for(int i=0;i<2;i++){
                  float e=P(-390.+float(i)*70.,-200.+float(i)*70.);
                  if(e<=0.||e>=1.)continue;
                  vec2 d=(p-c)/vec2(1.,.72);
                  float r=length(d)+(ns(vec2(atan(d.y,d.x)*7.,t*.02))-.5)*14.;
                  float down=smoothstep(-.2,.6,d.y/max(r,1.));
                  b+=vec3(.9,.95,1.1)*exp(-sq((r-80.-eo(e)*190.)/7.))*pow(1.-e,1.5)*down*.75;
                }
              }
              for(int i=0;i<10;i++){
                float f=float(i),q=t+340.-f*6.;
                if(q<0.||q>300.)continue;
                float k=1.-q/300.,an=h1(f)*TAU;
                vec2 w=uQ.xy+vec2((h1(f+.2)-.5)*330.,-40.+(h1(f+.4)-.5)*90.)+vec2(cos(an)*.18,.22+.1*h1(f+.6))*q;
                vec2 s_=(p-w)*rot(an+q*.012);
                float d=length(s_/vec2(11.,3.2));
                ov(b,vec3(.96,.95,.92),smoothstep(1.,.6,d)*k);
                ov(b,vec3(.6,.55,.45),smoothstep(1.,.4,abs(s_.y))*step(abs(s_.x),11.)*k);
              }`,
            t,
            { q: [at(t).x, at(t).y, 0, 0] },
          );
        const turned = cl((t + 262) / 30);
        if (turned < 1)
          G2("angwh", SHK(8, 120) + `if(uAl>0.)figure(b,p,vec3(1.35,1.2,.9),G,.22+.9*P(-330.,-250.));`, t, {
            art: "angelwhite",
            pin: pin("angelwhite", 350, 330),
            at,
            blur: 8,
            al: al(t) * (1 - turned),
          });
        if (turned > 0 && t < 720)
          G2(
            "angar",
            SHK(12, 200) +
              `
              if(uAl>0.){
                float here=art(p,NOW,1.).a,near=0.,far=0.;
                for(int i=0;i<8;i++){
                  float an=float(i)*.7854;
                  vec2 d=vec2(cos(an),sin(an));
                  near=max(near,art(p+d*3.,NOW,1.).a);
                  far=max(far,art(p+d*5.5,NOW,1.).a);
                }
                ov(b,vec3(.01,.01,.04),art(p-vec2(16.,24.),NOW,5.).a*uAl*.55);
                // a dark line round him and a thin cold one outside it, to be made out over anything
                ov(b,vec3(.6,.8,1.),clamp(far-max(near,here),0.,1.)*uAl*.95);
                ov(b,vec3(.01,.01,.05),clamp(near-here,0.,1.)*uAl);
                vec4 a=artB(p);
                vec3 c=a.rgb/max(a.a,.001);
                float lu=dot(c,vec3(.3,.6,.1));
                // his own deep colors, harder: the steel's highlights bright and all the rest dark
                c=clamp((mix(vec3(lu),c,1.35)-.36)*1.3+.37,0.,1.);
                c+=vec3(.5,.68,.9)*smoothstep(.52,.8,lu)*.3;
                // still hot from the change for a blink
                c=mix(c,vec3(.75,.88,1.),exp(-max(t+240.,0.)/55.)*.7);
                ov(b,c,a.a*uAl);
              }`,
            t,
            { art: "archangel", pin: steelPin(), at: dark, blur: 8, al: al(t) * turned },
          );
        // the change itself: a hard white-blue flash off his wings and a ring
        if (t > -300 && t < -110)
          G2(
            "angf",
            `
              {
                vec2 d=p-uQ.xy;
                float k=exp(-sq((t+248.)/34.));
                b+=vec3(.9,.96,1.2)*exp(-sq(d.x/150.)-sq((d.y+40.)/75.))*k*.9;
                b+=flare(p,uQ.xy+vec2(0.,-20.),90.,vec3(.7,.85,1.4),k);
                float e=P(-250.,-120.);
                if(e>0.){
                  float r=length(d/vec2(1.25,1.));
                  b+=vec3(.6,.8,1.3)*exp(-sq((r-40.-eo(e)*200.)/5.))*pow(1.-e,1.6);
                }
              }`,
            t,
            { q: [at(t).x, at(t).y, 0, 0] },
          );
        // the feathers on their way
        DARTS.forEach(([x, y, back, land, on], i) => {
          const q = (t - (land - FLIGHT)) / FLIGHT;
          if (q < 0 || q >= 1) return;
          const from = pt("archangel", dark(land - FLIGHT), steelPin(), ...on),
            to = [G.x + x, G.y + y],
            k = Math.pow(q, 1.35);
          const here = [lerpA(from[0], to[0], k), lerpA(from[1], to[1], k) - Math.sin(Math.PI * k) * 26];
          // it swings round in the air to come in at the lean it will stick at
          const along = Math.atan2(from[1] - to[1], from[0] - to[0]),
            turn = ((((back - along) % (2 * Math.PI)) + 3 * Math.PI) % (2 * Math.PI)) - Math.PI;
          G2(
            `angd${i}`,
            `
              {
                vec2 a=uQ.xy;
                vec2 v=vec2(cos(uK1),sin(uK1));
                vec2 g=seg(p,a+v*${fx(LEN * 0.8)},a+v*${fx(LEN * 1.6)});
                b+=vec3(.5,.75,1.3)*(exp(-sq(g.x/(5.*(1.-g.y)+1.)))+.3*exp(-g.x/10.))*(1.-g.y)*.9;
                ${steel("a", "uK1", LEN, 0, "min(1.,uK2)")}
              }`,
            t,
            { q: [...here, 0, 0], k1: along + turn * k * k, k2: cl(q * 6) },
          );
        });
        if (t > -10 && t < 420)
          G2(
            "angh",
            DARTS.map(
              ([x, y, , land], i) => `{
              float q=t-${fx(land)};
              if(q>=0.&&q<170.){
                vec2 h=G+${at2([x, y])};
                float k=1.-q/170.;
                b+=flare(p,h,${i ? "6." : "10."},vec3(.75,.88,1.3),exp(-q/25.)*.65);
                b+=sparks(p,h,q/1000.,${fx(i + 4)},${i ? "170." : "280."},vec3(.8,.9,1.25),.5,300.)*k;
              }}`,
            ).join("") + FLASH("vec3(.2,.26,.45)"),
            t,
          );
        // the one white feather, late and in no hurry
        if (t > FALL[0] && t < FALL[1])
          G2(
            "angl",
            `{
              // blurred over the time to the next frame, or it would show twice
              for(int k=0;k<5;k++){
                float late=float(k)*8.4;
                ${drift}
                ${plume("c", "an", 92, `.45*P(${fx(FALL[0])},${fx(FALL[0] + 110)})`)}
              }
            }`,
            t,
          );
      },
    };
  }
  return o;
}
