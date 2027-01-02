/** The powers of strength and fists, drawn with the helpers of `effects.js`. */
export function strength({ G, F, G2, SHK, FIG, BOOM, FLASH, cl, lerpA, pin, pt, stand }) {
  const o = {};
  /** From the card to what is hit: a figure or a fist that lands with its `px` on `to` at 0, and falls back after. */
  const lunge = ({ from = [60, -40], to = [0, 0], s, r = [0, 0], arc = 60, lead = -480, pace = 2.4, stay = 220 }) => ({
    at: (q) => {
      const u = cl((q - lead) / -lead),
        k = Math.pow(u, pace),
        b = Math.max(0, q - stay) / 300,
        hit = q > 0 ? Math.exp(-q / 55) : 0;
      return {
        x: lerpA(F.x + from[0], G.x + to[0], k) - b * b * 90 + hit * 7,
        y: lerpA(F.y + from[1], G.y + to[1], k) - Math.sin(Math.PI * k) * arc + b * b * 60,
        s: lerpA(s[0], s[1], Math.pow(u, 1.7)) * (1 + 0.05 * hit),
        r: lerpA(r[0], r[1], k) - b * b * 0.2,
      };
    },
    al: (q) => Math.min(cl((q - lead) / 90), 1 - cl((q - stay - 20) / 220)),
  });
  /** Air torn along the way in. */
  const RUSH = (col, w = 110) => `
    if(t<0.){
      vec2 m=normalize(G-F);
      float al=dot(p-F,m),ac=abs(dot(p-F,vec2(-m.y,m.x)));
      b+=${col}*.3*smoothstep(.62,.95,ns(vec2(ac*.11,floor(t/33.)+al*.0016)))*exp(-ac*ac/(${w}.*${w}.))
        *P(-260.,-60.)*smoothstep(0.,200.,al)*smoothstep(0.,-25.,t);
    }`;
  const DUST = (k = 0.7) => `
    {
      float e=P(0.,720.),r=length((p-G-vec2(0.,40.))/vec2(1.,.72));
      ov(b,mix(vec3(.3,.29,.28),vec3(.62,.58,.52),fbm(p*.02)),exp(-sq((r-60.-eo(e)*250.)/60.))
        *smoothstep(.3,.7,fbm(p*.016+t*.0007))*(1.-e)*step(0.,t)*${k.toFixed(2)});
    }`;
  const SPARKS = (col, n = 2) =>
    Array.from({ length: n }, (_, i) => `b+=sparks(p,G,s,${i + 1}.,${250 + i * 40}.,${col},.8,300.);`).join("");
  const ROCKS = (n, a, c) => `rocks(b,p,G+vec2(0.,60.),s,1.,${n}.,${a},${c},1.-P(850.,1060.));`;
  const LIT = (col, rest = 0.14) => FIG(col, `exp(-max(t,0.)/150.)*smoothstep(-70.,0.,t)+${rest}`);

  /** One figure, one blow. */
  const blow = (name, { art, px, way, behind = "", between = "", after = "", shake = [34, 520], q, more }) => {
    o[name] = {
      ...more,
      over(t) {
        const pn = pin(art, ...px);
        G2(name + "o", SHK(...shake) + behind + `if(uAl>0.){${between}}` + after, t, {
          art,
          pin: pn,
          at: way.at,
          al: way.al(t),
          ...q?.(t),
        });
      },
    };
  };

  // Both of Hulk's fists, and the whole table gives
  blow("hulk", {
    art: "hulk",
    px: [250, 165],
    way: lunge({ from: [80, -90], to: [14, 20], s: [0.07, 0.37], r: [-1.1, -0.12], arc: 120, pace: 2.8, stay: 300 }),
    shake: [70, 760],
    behind: RUSH("vec3(.5,.9,.3)", 150) + BOOM(215, "vec3(.5,1.,.25)", "false") + DUST(0.9),
    between: LIT("vec3(.7,1.2,.4)"),
    after:
      ROCKS(26, "vec3(.42,.43,.5)", "vec3(.2,.42,.2)") +
      `rocks(b,p,G+vec2(0.,90.),s-.05,4.,22.,vec3(.34,.33,.36),vec3(.5,.48,.44),1.-P(850.,1060.));` +
      SPARKS("vec3(.55,1.,.3)", 3) +
      FLASH("vec3(1.4,1.7,1.1)"),
    more: {
      quality: 0.6,
      mat(t) {
        if (t > 0)
          G2(
            "hulkm",
            `
              b=slabs(p,G+vec2(0.,40.),eo(P(0.,260.))*1250.,58.*eo(P(0.,130.)),vec3(.45,1.3,.2),exp(-t/330.),
                1.-smoothstep(1300.,1800.,t));`,
            t,
          );
      },
      card(t) {
        if (t > 0) G2("hulkc", `dent(b,p,G+vec2(0.,10.),88.*eo(P(0.,70.)),3.,1.-P(900.,1400.));`, t);
      },
    },
  });

  // Wings, then a claw that grows as it swings
  {
    const way = lunge({ from: [110, -110], to: [26, 30], s: [0.08, 0.27], r: [-0.3, 0.12], arc: 90, pace: 2.2 });
    o["hulkling"] = {
      quality: 0.68,
      mat(t) {
        if (t > 0)
          G2(
            "hklm",
            `b=slabs(p,G+vec2(0.,40.),eo(P(0.,220.))*430.,24.*eo(P(0.,120.)),vec3(.5,1.2,.25),exp(-t/300.)*.7,
              1.-smoothstep(1100.,1600.,t));`,
            t,
          );
      },
      card(t) {
        if (t > -20)
          G2(
            "hklc",
            `
              for(int i=0;i<4;i++){
                float f=float(i);
                gouge(b,p,G+vec2(-78.+f*30.,-92.+f*8.),G+vec2(-22.+f*34.,92.-f*6.),8.,P(-20.+f*8.,70.+f*8.)*1.1,
                  exp(-max(t,0.)/240.),vec3(.5,1.,.25),1.-P(900.,1400.));
              }`,
            t,
          );
      },
      over(t) {
        const pn = pin("hulkling", 560, 330);
        const body = way.at,
          open = Math.sin((Math.PI / 2) * cl((t + 520) / 260)),
          flap = 0.25 * Math.sin(t / 70),
          // swept back as he strikes
          fold = (q) => cl((q + 110) / 110);
        for (const side of [1, -1]) {
          const at = (q) => {
            const a = body(q),
              c = pt("hulkling", a, pn, 300 - side * 70, 235);
            return {
              x: c[0],
              y: c[1],
              s: a.s * (0.9 - 0.15 * fold(q)),
              r:
                a.r + (side > 0 ? 0.75 - open * 0.55 : -0.9 + open * 0.2) + flap * side * (1 - fold(q)) - 0.8 * fold(q),
            };
          };
          G2(`hklw`, `if(uAl>0.)figure(b,p,vec3(.5,1.,.3),G,.35);`, t, {
            art: "wing",
            pin: pin("wing", 322, 246),
            at: side > 0 ? at : (q) => ({ ...at(q), r: at(q).r + 1.35 }),
            al: way.al(t) * open,
          });
        }
        G2(
          "hklo",
          SHK(36, 520) +
            RUSH("vec3(.5,.9,.3)") +
            BOOM(140, "vec3(.5,1.,.3)", "false", 0.7) +
            LIT("vec3(.7,1.1,.4)") +
            ROCKS(14, "vec3(.42,.43,.5)", "vec3(.25,.45,.2)") +
            SPARKS("vec3(.55,1.,.3)") +
            FLASH("vec3(1.,1.3,.8)"),
          t,
          { art: "hulkling", pin: pn, at: body, al: way.al(t) },
        );
      },
    };
  }

  // Plates of steel close over his card, then the fist rings like a bell
  blow("colossus", {
    art: "steel",
    px: [265, 375],
    way: lunge({ from: [70, -128], to: [0, 6], s: [0.06, 0.27], r: [0.16, -0.04], arc: 40, lead: -330, pace: 2.2 }),
    shake: [46, 560],
    behind:
      `
        {
          // where his card is in the frame, whichever way the frame is turned
          vec2 c0=vec2(200.,417.);
          float on=1.-P(-290.,-170.);
          for(int i=0;i<18;i++){
            float f=float(i),k=eo(P(-556.+f*9.,-400.+f*9.)),an=f*2.4;
            vec2 o=vec2(cos(an),sin(an))*((1.-k)*190.+k*(8.+46.*sqrt(f/18.)));
            vec2 q=(p-c0-o)*rot(an+(1.-k)*5.);
            vec2 m=abs(q)-vec2(27.,17.);
            float e=max(max(m.x,m.y),(abs(q.x)+abs(q.y))-36.),y=q.y/17.;
            vec3 st=vec3(.36,.41,.47)*(1.2-.5*y)+vec3(.9)*exp(-sq((q.x+q.y)*.045-2.5+5.*P(-470.,-260.))*3.);
            st*=.85+.3*fbm(vec2(q.x*.04,q.y*.9));
            float vis=on*min(1.,k*2.5);
            ov(b,vec3(.02),smoothstep(3.5,0.,e)*vis);
            ov(b,st,smoothstep(0.,-1.5,e)*vis);
            b+=vec3(.7,.85,1.)*smoothstep(3.,0.,abs(e+2.5))*.35*vis;
          }
        }` +
      RUSH("vec3(.8,.9,1.)") +
      DUST(0.5),
    between: LIT("vec3(.35,.42,.55)", 0.06),
    after:
      `
        for(int i=0;i<4;i++){
          float e=P(float(i)*95.,float(i)*95.+430.);
          if(e>0.&&e<1.){
            float r=length(p-G)+(ns(vec2(atan(p.y-G.y,p.x-G.x)*9.,t*.03))-.5)*7.;
            b+=vec3(.8,.92,1.1)*(exp(-sq((r-40.-eo(e)*110.)/4.))+.35*exp(-abs(r-40.-eo(e)*110.)/16.))*pow(1.-e,1.4);
          }
        }` +
      SPARKS("vec3(1.,.8,.45)", 3) +
      FLASH("vec3(1.5,1.6,1.8)"),
    more: {
      card(t) {
        if (t > 0)
          G2(
            "colc",
            `for(int i=0;i<4;i++)dent(b,p,G+vec2(-57.+38.*float(i),-8.+8.*abs(float(i)-1.5)),27.,float(i)+2.,1.-P(900.,1400.));`,
            t,
          );
      },
    },
  });

  // Shots bounce off him, then one flat, heavy punch
  blow("luke-cage", {
    art: "luke",
    px: [478, 148],
    way: {
      at: (q) => {
        const wait = stand(360, 270, 0.2, { in: -560, d: 150, out: 9999 }).at(q),
          hit = lunge({ to: [-6, 4], s: [0.2, 0.3], stay: 260 }).at(Math.max(0, q)),
          k = Math.pow(cl((q + 190) / 190), 2.6),
          back = -Math.sin(Math.PI * cl((q + 290) / 200)) * 34;
        return {
          x: lerpA(wait.x, hit.x, k) + back,
          y: lerpA(wait.y, hit.y, k) - back * 0.4,
          s: lerpA(wait.s, hit.s, k),
          r: lerpA(wait.r, 0.1, k) + back * 0.004 + (q > 0 ? hit.r : 0),
        };
      },
      al: (q) => Math.min(cl((q + 560) / 90), 1 - cl((q - 280) / 220)),
    },
    shake: [48, 560],
    behind: RUSH("vec3(1.,.75,.35)") + BOOM(150, "vec3(1.,.7,.3)", "false", 0.75) + DUST(),
    between: LIT("vec3(1.,.75,.4)"),
    after:
      `
        vec2 Hs[4]=vec2[4](vec2(322.,395.),vec2(292.,430.),vec2(345.,440.),vec2(310.,362.));
        for(int i=0;i<4;i++){
          float f=float(i),q=t+450.-f*62.;
          vec2 h=Hs[i];
          if(q>-60.&&q<0.){
            vec2 a=vec2(900.,250.+f*40.);
            float k=(q+60.)/60.;
            vec2 e=seg(p,mix(a,h,max(0.,k-.35)),mix(a,h,k));
            b+=vec3(1.4,1.1,.7)*exp(-e.x*e.x/5.)*e.y+vec3(1.,.5,.15)*exp(-e.x/9.)*.4*e.y;
          }
          if(q>=0.&&q<420.){
            vec2 v=vec2(110.+90.*h1(f),-330.-120.*h1(f+.4));
            float c=q/1000.;
            vec2 w=h+v*c*1.7+vec2(0.,520.*c*c),u=rot(c*26.+f)*(p-w),m=abs(u)-vec2(5.,2.4);
            ov(b,vec3(.85,.6,.25),smoothstep(1.,-.4,max(m.x,m.y)));
            b+=sparks(p,h,c,f+5.,90.,vec3(1.,.75,.35),.28,200.);
            b+=vec3(1.3,1.1,.8)*exp(-dot(p-h,p-h)/240.)*exp(-q/35.);
          }
        }` +
      ROCKS(12, "vec3(.45,.42,.4)", "vec3(.55,.42,.2)") +
      SPARKS("vec3(1.,.75,.35)") +
      FLASH("vec3(1.5,1.3,1.)"),
    more: {
      card(t) {
        if (t > 0) G2("lukc", `dent(b,p,G,76.*eo(P(0.,60.)),6.,1.-P(900.,1400.));`, t);
      },
    },
  });

  // She has the card by its edge, lifts it and drops it
  blow("jessica-jones", {
    art: "jess",
    px: [75, 425],
    way: {
      at: (q) => {
        const k = 1 - Math.pow(1 - cl((q + 560) / 220), 3),
          up = Math.sin((Math.PI / 2) * cl((q + 300) / 200)) * (1 - Math.pow(cl((q + 80) / 80), 2)),
          b = cl((q - 260) / 300);
        return {
          x: lerpA(F.x + 60, G.x - 100, k) - b * b * 120,
          y: lerpA(F.y - 30, G.y + 118, k) - up * 62 + b * b * 90 + (q > 0 ? 9 * Math.exp(-q / 50) : 0),
          s: lerpA(0.06, 0.2, k),
          r: lerpA(-0.3, 0, k) - up * 0.1,
        };
      },
      al: (q) => Math.min(cl((q + 560) / 90), 1 - cl((q - 290) / 230)),
    },
    shake: [40, 560],
    behind: DUST(1),
    between: LIT("vec3(.75,.7,1.1)"),
    after: ROCKS(14, "vec3(.42,.42,.5)", "vec3(.36,.33,.5)") + SPARKS("vec3(.8,.75,1.)"),
    more: {
      mat(t) {
        G2(
          "jesm",
          `
            if(t>0.)b=slabs(p,G+vec2(0.,60.),eo(P(0.,200.))*420.,22.*eo(P(0.,110.)),vec3(.6,.55,.9),exp(-t/260.)*.4,
              1.-smoothstep(1000.,1500.,t));
            {
              float up=sin(1.5708*P(-300.,-100.))*(1.-sq(P(-80.,0.)));
              vec2 m=abs(p-G-vec2(16.,34.)*up)-vec2(98.,139.);
              float d=length(max(m,0.))+min(max(m.x,m.y),0.);
              ov(b,vec3(0),smoothstep(10.+30.*up,-10.,d)*.55*up);
            }
            {
              vec2 m=abs(p-G)-vec2(104.,145.);
              float d=length(max(m,0.))+min(max(m.x,m.y),0.),e=P(0.,420.);
              b+=vec3(.95,.92,1.2)*exp(-sq((d-eo(e)*48.)/7.))*(1.-e)*step(0.,t)*1.2;
            }`,
          t,
        );
      },
    },
  });

  // The golden mace comes round, and a laurel wreath over the hit
  o["hercules"] = {
    card(t) {
      if (t > 0) G2("herc", `dent(b,p,G+vec2(6.,0.),82.*eo(P(0.,60.)),9.,1.-P(900.,1400.));`, t);
    },
    over(t) {
      const S = stand(330, 395, 0.25, { in: -560, out: 470 }),
        pn = pin("herc", 340, 330);
      G2("hero", SHK(50, 600) + FIG("vec3(1.,.75,.3)", ".14+.5*exp(-max(t,0.)/200.)*step(0.,t)"), t, {
        art: "herc",
        pin: pn,
        at: S.at,
        al: S.al(t),
      });
      const swing = (q) => {
        const A = S.at(q),
          u = cl((q + 430) / 430),
          k = Math.pow(u, 2.6),
          b = cl((q - 200) / 380),
          a = lerpA(-2.35, -0.44, k) - Math.sin((Math.PI / 2) * b) * 0.35 + (q > 0 ? -0.05 * Math.exp(-q / 50) : 0),
          hx = A.x + lerpA(-70, 62, k),
          hy = A.y + lerpA(10, -50, k);
        return { x: hx, y: hy, s: lerpA(0.17, 0.27, k * k) * cl((q + 520) / 160), r: a + Math.PI - 0.445 };
      };
      G2(
        "hermo",
        `
          if(t>-260.&&t<120.){
            vec2 h=uQ.xy,d=p-h;
            float r=length(d)/uQ.w,a=atan(d.y,d.x),lead=uQ.z;
            float k=mod(lead-a+TAU,TAU);
            b+=vec3(1.,.75,.25)*exp(-k*2.2)*smoothstep(300.,420.,r)*smoothstep(480.,440.,r)*.75*P(-260.,-120.)*(1.-P(20.,120.))
              *(.6+.6*ns(vec2(r*.12,2.)));
          }` +
          BOOM(150, "vec3(1.,.72,.25)", "false", 0.8) +
          DUST(0.6) +
          `if(uAl>0.)figure(b,p,vec3(1.2,.9,.4),G,.25+exp(-max(t,0.)/150.)*smoothstep(-70.,0.,t));` +
          ROCKS(12, "vec3(.5,.45,.38)", "vec3(.7,.55,.2)") +
          SPARKS("vec3(1.,.78,.3)", 3) +
          FLASH("vec3(1.6,1.35,.9)") +
          `
            {
              float e=P(90.,360.),al=e*(1.-P(840.,1060.));
              if(al>0.){
                vec2 c=G+vec2(0.,-6.-34.*eo(e));
                float R=92.*(.6+.4*eo(e));
                b+=vec3(1.,.72,.25)*exp(-sq((length(p-c)-R)/34.))*.35*al;
                for(int sd=0;sd<2;sd++){
                  float g=sd==0?1.:-1.;
                  for(int i=0;i<9;i++){
                    float f=float(i),th=1.5708+g*(.28+f*.285),sz=eo(P(100.+f*22.,260.+f*22.));
                    vec2 w=c+R*vec2(cos(th),sin(th));
                    for(int k=0;k<2;k++){
                      float li,an=th+g*(1.5708+(k==0?.55:-.5));
                      float cv=leaf(p,w,an,42.*sz,9.5*sz,li);
                      ov(b,vec3(.16,.09,.02),leaf(p,w+vec2(1.5,2.5),an,44.*sz,11.5*sz,li)*al*.8);
                      cv=leaf(p,w,an,42.*sz,9.5*sz,li);
                      float gl=exp(-sq((w.x-c.x)/40.+3.-6.*P(300.,760.))*2.);
                      ov(b,vec3(1.,.74,.24)*li+vec3(1.,.9,.6)*gl*.6,cv*al);
                    }
                  }
                }
              }
            }`,
        t,
        {
          art: "mace",
          pin: pin("mace", 560, 385),
          at: swing,
          al: S.al(t) * cl((t + 500) / 80),
          q: [swing(t).x, swing(t).y, swing(t).r - Math.PI + 0.445, Math.max(0.01, swing(t).s / 0.27)],
        },
      );
    },
  };

  // His fist burns, a dragon of chi curls round it, and it leaves its mark
  o["iron-fist"] = {
    card(t) {
      if (t > 0)
        G2(
          "ifc",
          `
            float fd=1.-P(900.,1400.);
            scorch(b,p,G,58.*P(0.,120.),exp(-t/500.),fd*.9,vec3(1.,.7,.15));
            vec4 a=art(p,0,1.5);
            float lu=dot(a.rgb,vec3(.33)),e=length(vec2(art(p+vec2(2.,0.),0,1.5).g-art(p-vec2(2.,0.),0,1.5).g,
              art(p+vec2(0.,2.),0,1.5).g-art(p-vec2(0.,2.),0,1.5).g));
            b+=vec3(1.3,.85,.2)*a.a*(smoothstep(.1,.6,e)*1.1+lu*.45)*(.35+.65*exp(-t/420.))*fd;`,
          t,
          { art: "steel", pin: pin("steel", 265, 370), at: () => ({ x: G.x, y: G.y, s: 0.125, r: 0 }) },
        );
    },
    over(t) {
      const S = stand(345, 400, 0.24, { in: -560, out: 430 });
      G2("ifo", SHK(44, 560) + FIG("vec3(1.,.8,.25)", ".16"), t, {
        art: "danny",
        pin: pin("danny", 360, 330),
        at: S.at,
        al: S.al(t),
      });
      const from = S.at(-230),
        sx = from.x - 75,
        sy = from.y - 95;
      const fly = (q) => {
        const k = Math.pow(cl((q + 330) / 330), 2.3);
        return {
          x: lerpA(sx, G.x - 8, k),
          y: lerpA(sy, G.y + 4, k),
          s: lerpA(0.2, 0.42, k),
          r: lerpA(0.1, 1.32, cl(k * 2.4)),
        };
      };
      const A = fly(t);
      G2(
        "ifp",
        `
          {
            vec2 a=uQ.xy,c=uQ.zw,d=G-a;
            float L=length(d);
            d/=L;
            float x=dot(p-a,d),y=dot(p-a,vec2(-d.y,d.x)),hd=dot(c-a,d),on=P(-330.,-240.)*(1.-P(120.,420.));
            if(x>-40.&&x<hd+70.){
              float u=x/L,wv=smoothstep(-40.,60.,x)*smoothstep(hd+70.,hd-20.,x);
              for(int i=0;i<2;i++){
                float ph=u*15.-t*.021+float(i)*3.1416,yy=sin(ph)*58.*wv,z=cos(ph);
                float w=(9.+5.*z)*(.55+.6*fbm(vec2(x*.03-t*.02,float(i))))*wv;
                float e=abs(y-yy)/max(w,.5),sc=.6+.6*abs(sin(x*.32+y*.25));
                b+=(vec3(1.4,1.2,.75)*exp(-e*e*3.)*sc+vec3(1.,.6,.1)*exp(-e*.9)*.55)*(.55+.45*z)*on;
              }
              b+=fire(exp(-abs(y)/(14.+18.*fbm(vec2(x*.03-t*.05,y*.04))))*smoothstep(hd-230.,hd,x)*smoothstep(hd+70.,hd,x)*.9)*on;
            }
          }` +
          BOOM(150, "vec3(1.,.6,.12)", "true", 0.55) +
          `if(uAl>0.)figure(b,p,vec3(1.,.7,.2),G,.08+.4*exp(-max(t,0.)/120.)*smoothstep(-70.,0.,t));
           b+=flare(p,uQ.zw,60.,vec3(1.,.72,.2),uAl*.55);` +
          SPARKS("vec3(1.,.8,.25)", 3) +
          FLASH("vec3(1.1,.85,.4)"),
        t,
        {
          art: "chi",
          pin: pin("chi", 220, 185),
          at: fly,
          al: cl((t + 330) / 70) * (1 - cl((t - 130) / 190)),
          q: [sx, sy, A.x, A.y],
        },
      );
    },
  };

  // Tiny, he runs up to it; then his boot is as big as the card
  o["ant-man"] = {
    card(t) {
      if (t > 0)
        G2(
          "antc",
          `
            dent(b,p,G,84.,4.,(1.-P(900.,1400.))*.8);
            vec4 a=art(p,0,1.);
            float m=smoothstep(70.,58.,abs(p.x-G.x));
            ov(b,vec3(.02,.018,.02),a.a*m*smoothstep(.34,.2,dot(a.rgb,vec3(.33)))*(1.-P(900.,1400.))*.9);`,
          t,
          { art: "boot", pin: pin("boot", 466, 306), at: () => ({ x: G.x, y: G.y, s: 0.72, r: 0 }) },
        );
    },
    over(t) {
      const run = (q) => {
        const u = cl((q + 540) / 380);
        return {
          x: lerpA(F.x + 20, G.x - 128, u),
          y: lerpA(F.y - 60, G.y + 92, u) - Math.abs(Math.sin(u * 17)) * 15,
          s: lerpA(0.15, 0.085, u),
          r: 0.14 * Math.sin(u * 34),
        };
      };
      G2(
        "anto",
        SHK(44, 560) +
          `
            for(int i=0;i<12;i++){
              float f=float(i),q=t+540.-f*32.;
              if(q<0.||q>260.)break;
              float u=f*32./380.;
              vec2 c=mix(F+vec2(20.,-35.),G+vec2(-128.,118.),u);
              ov(b,vec3(.6,.57,.52),exp(-dot(p-c,p-c)/(50.+q*1.6))*(1.-q/260.)*.6);
            }` +
          FIG("vec3(1.,.5,.4)", ".25"),
        t,
        { art: "scott", pin: pin("scott", 315, 320), at: run, al: cl((t + 540) / 60) * (1 - cl((t + 160) / 40)) },
      );
      const stomp = (q) => {
        const u = cl((q + 165) / 165),
          k = Math.pow(u, 1.8),
          b = cl((q - 260) / 260);
        return {
          x: lerpA(G.x - 128, G.x, k) - b * 90,
          y: lerpA(G.y + 92, G.y, k) - Math.sin(Math.PI * k) * 70 + b * 110,
          s: lerpA(0.05, 0.74, k) * (1 + (q > 0 ? 0.05 * Math.exp(-q / 50) : 0)) * (1 - b * 0.9),
          r: lerpA(-0.5, 0, k),
        };
      };
      G2(
        "antp",
        BOOM(160, "vec3(1.,.35,.3)", "false", 0.6) +
          DUST(0.9) +
          LIT("vec3(1.,.6,.5)", 0.08) +
          `
            {
              float e=P(-165.,40.);
              if(e>0.&&e<1.)for(int i=0;i<3;i++){
                float r=length(p-mix(G+vec2(-128.,92.),G,e));
                b+=vec3(1.,.25,.25)*exp(-sq((r-eo(e)*(90.+50.*float(i)))/4.))*(1.-e)*.9;
              }
            }` +
          ROCKS(16, "vec3(.42,.42,.46)", "vec3(.5,.2,.2)") +
          SPARKS("vec3(1.,.5,.4)") +
          FLASH("vec3(1.5,1.2,1.1)"),
        t,
        {
          art: "boot",
          pin: pin("boot", 466, 306),
          at: stomp,
          al: cl((t + 165) / 40) * (1 - cl((t - 400) / 120)),
        },
      );
    },
  };

  // A dot of light round the edge of the card, and three stings
  {
    const P0 = [330, 395],
      STOPS = [
        [-400, ...P0],
        [-290, G.x - 165, G.y - 95],
        [-210, G.x + 40, G.y - 172],
        [-165, G.x + 158, G.y - 40],
        [-100, G.x + 110, G.y + 168],
        [-60, G.x - 60, G.y + 182],
        [0, G.x - 150, G.y + 60],
        [130, G.x - 190, G.y + 40],
        [300, 380, 330],
      ],
      STINGS = [
        [-290, 20, -50],
        [-165, 34, 26],
        [0, -12, 6],
      ];
    const where = (q) => {
      let i = 0;
      while (i < STOPS.length - 2 && q > STOPS[i + 1][0]) i += 1;
      const [a, ax, ay] = STOPS[i],
        [z, zx, zy] = STOPS[i + 1],
        k = cl((q - a) / (z - a)),
        e = k * k * (3 - 2 * k);
      return [lerpA(ax, zx, e), lerpA(ay, zy, e)];
    };
    const S = stand(...P0, 0.2, { in: -560, d: 110, out: 430 });
    o["wasp"] = {
      card(t) {
        G2(
          "wasc",
          STINGS.map(
            ([q, x, y]) =>
              `if(t>${q}.)scorch(b,p,G+vec2(${x}.,${y}.),30.,exp(-(t-${q}.)/300.),1.-P(900.,1400.),vec3(1.,.75,.1));`,
          )
            .join("")
            .replace(/--/g, "+"),
          t,
        );
      },
      over(t) {
        const at = (q) => {
          const a = S.at(q),
            small = cl((q + 420) / 60) * (1 - cl((q - 130) / 170));
          const [X, Y] = q < -400 ? [a.x, a.y] : where(q);
          return {
            x: X - cl((q - 430) / 300) * 120,
            y: Y,
            s: lerpA(q < -400 ? a.s : 0.2, 0.035, small),
            r: a.r * (1 - small),
          };
        };
        const A = at(t);
        const trail = Array.from({ length: 9 }, (_, i) => where(t - i * 13));
        G2(
          "waso",
          SHK(18, 380) +
            `
              float sm_=P(-430.,-380.)*(1.-P(170.,260.));
              b+=flare(p,uQ.xy,26.,vec3(1.,.72,.15),sm_*.8);` +
            FIG("vec3(1.,.75,.2)", ".22"),
          t,
          { art: "wasp", pin: pin("wasp", 370, 290), at, al: S.al(t), q: [A.x, A.y, 0, 0] },
        );
        for (let i = 0; i + 1 < trail.length; i += 1)
          if (t > -400 && t < 230)
            G2(
              "wast",
              `
                vec2 e=seg(p,uQ.xy,uQ.zw);
                b+=(vec3(1.3,1.1,.6)*exp(-e.x*e.x/5.)+vec3(1.,.65,.1)*exp(-e.x/8.)*.45)*uK1;`,
              t,
              { q: [...trail[i], ...trail[i + 1]], k1: (1 - i / 9) * 0.8 },
            );
        STINGS.forEach(([q, x, y], i) => {
          const z = t - q;
          if (z < 0 || z > 700) return;
          const from = STOPS.find(([when]) => when === q);
          G2(
            `wasz${i}`,
            `
              vec2 g=G+uK1*vec2(1.,0.)+uK2*vec2(0.,1.),h=uQ.xy;
              float z=uQ.z;
              if(z<120.)for(int i=0;i<3;i++)b+=bolt(p,h,g,float(i)*5.+uQ.w,34.,2.,vec3(1.,.72,.1))*.8*(1.-max(z,0.)/120.);
              b+=sparks(p,g,z/1000.,uQ.w+2.,150.,vec3(1.,.75,.2),.5,240.);
              float r=length(p-g);
              b+=vec3(1.2,.95,.4)*exp(-r*r/700.)*exp(-max(z,0.)/50.)*step(0.,z);
              {
              float sm,sd;
              vec3 li=boom(p,g,z/1000.,${i === 2 ? 62 : 40}.,vec3(1.,.7,.15),true,sm,sd);
              ov(b,mix(vec3(.06),vec3(.5,.47,.42),sd),sm*.5);
              b+=li*.45;
              }`,
            t,
            { q: [from[1], from[2], z, i], k1: x, k2: y },
          );
        });
      },
    };
  }

  // The plates of his arm lock, and the punch leaves its knuckles
  const metal = {
    at: (q) => {
      const wait = stand(330, 350, 0.3, { in: -560, d: 200, out: 9999 }).at(q),
        k = Math.pow(cl((q + 200) / 200), 2.4),
        back = Math.sin(Math.PI * cl((q + 340) / 220)) * 46,
        b = cl((q - 240) / 300);
      return {
        x: lerpA(wait.x, G.x + 4, k) - back - b * b * 130 + (q > 0 ? 7 * Math.exp(-q / 50) : 0),
        y: lerpA(wait.y, G.y + 4, k) + back * 0.5 + b * b * 80,
        s: lerpA(wait.s, 0.43, k),
        r: lerpA(-0.1, -0.42, k) + (q < -200 ? 0.012 * Math.sin(q / 9) : 0),
      };
    },
    al: (q) => Math.min(cl((q + 560) / 90), 1 - cl((q - 260) / 230)),
  };
  blow("winter-soldier", {
    art: "bucky",
    px: [325, 425],
    way: metal,
    shake: [46, 560],
    behind: RUSH("vec3(.7,.85,1.)") + BOOM(140, "vec3(.6,.8,1.1)", "false", 0.7) + DUST(0.5),
    between:
      LIT("vec3(.7,.9,1.2)", 0.1) +
      `
        {
          vec4 a=art(p,7,1.);
          float w=P(-470.,-200.),x=dot(p-uQ.xy,normalize(vec2(1.,-.25)));
          b+=vec3(.7,.9,1.3)*a.a*exp(-sq((x+330.-360.*w)/13.))*step(t,-190.)*step(-470.,t)*1.1;
        }`,
    after:
      `
        for(int i=0;i<5;i++){
          if(t<-210.||t>190.)break;
          float f=float(i);
          vec2 e=G+vec2(cos(f*1.3+2.)*120.,sin(f*1.3+2.)*110.);
          b+=bolt(p,uQ.xy,mix(uQ.xy,e,t<0.?.45:1.),f*3.1,46.,1.2,vec3(.35,.6,1.2))*.45*(1.-P(40.,190.));
        }` +
      SPARKS("vec3(.7,.85,1.)", 3) +
      FLASH("vec3(1.3,1.5,1.8)"),
    q: (t) => ({ q: [metal.at(t).x, metal.at(t).y, 0, 0] }),
    more: {
      card(t) {
        if (t > 0)
          G2(
            "winc",
            `
              for(int i=0;i<4;i++)dent(b,p,G+vec2(-50.+33.*float(i),-26.+12.*float(i)),22.,float(i)+6.,1.-P(900.,1400.));
              dent(b,p,G+vec2(-4.,34.),30.,2.,(1.-P(900.,1400.))*.7);`,
            t,
          );
      },
    },
  });

  // A mallet out of a cartoon, and stars
  o["spider-ham"] = {
    over(t) {
      const S = stand(370, 400, 0.2, { in: -560, out: 480 });
      const u = cl((t + 420) / 420),
        k = Math.pow(u, 3),
        b = cl((t - 190) / 260),
        ang =
          lerpA(-3.35, -0.5, k) -
          Math.sin((Math.PI / 2) * b) * 0.3 +
          (t > 0 ? -0.07 * Math.exp(-t / 60) * Math.cos(t / 22) : 0);
      const al = S.al(t) * cl((t + 430) / 70) * (1 - cl((t - 330) / 120));
      G2(
        "hamp",
        SHK(56, 620) +
          DUST(1) +
          `
            if(t>0.){
              // a burst out of a comic
              vec2 d=p-G;
              float a=atan(d.y,d.x),e=P(0.,110.),o_=1.-P(150.,300.),R=(112.+(78.+44.*h1(floor(a/TAU*12.+.5)))*pow(abs(fract(a/TAU*12.)-.5)*2.,1.35))*eo(e);
              float q=length(d)-R;
              ov(b,vec3(.05,.03,.02),smoothstep(7.,4.,q)*smoothstep(-12.,-8.,q)*o_);
              ov(b,mix(vec3(1.,.86,.15),vec3(1.,.45,.1),smoothstep(-50.,0.,q)),smoothstep(-5.,-8.,q)*o_*.95);
            }
            if(t>-130.&&t<0.){
              vec2 d=p-uQ.xy;
              float r=length(d)/uQ.w,a=mod(atan(d.y,d.x)-uQ.z+3.1416*4.,TAU);
              b+=vec3(1.,.95,.8)*smoothstep(TAU-1.3,TAU,a)*smoothstep(250.,300.,r)*smoothstep(520.,460.,r)
                *step(.55,ns(vec2(r*.09,2.)))*.5*P(-130.,-60.);
            }
            if(uK2>0.){
              vec2 q=(p-uQ.xy)*rot(uQ.z);
              float gr=uQ.w;
              q/=gr;
              // the handle
              float hw=12.,hx=clamp(q.x/330.,0.,1.);
              float e=max(abs(q.y)-hw,abs(q.x-165.)-175.)*gr;
              float g=fbm(vec2(q.x*.02,q.y*.35+3.));
              vec3 wd=vec3(.80,.56,.31)*(1.1-.55*sq(q.y/hw))*(.72+.5*g);
              ov(b,vec3(.04,.02,.01),smoothstep(4.,1.,e)*uK2);
              ov(b,wd,smoothstep(0.,-1.5,e)*uK2);
              // the head
              vec2 h=q-vec2(385.,0.);
              float cap=sqrt(max(0.,1.-sq(h.x/80.)));
              float L=128.;
              float d=max(abs(h.x)-80.,abs(h.y)-L)*gr;
              float face=(length(vec2(h.x/80.,(h.y-L)/26.))-1.)*26.*gr;
              d=min(d,face);
              if(h.y<-L)d=max(d,(1.-length(vec2(h.x/80.,(h.y+L)/26.)))*26.*gr);
              float gn=fbm(vec2(h.x*.28,h.y*.018)),gn2=rdg(vec2(h.x*.1+gn,h.y*.012));
              float x=h.x/80.;
              vec3 m=vec3(.74,.50,.27)*(1.12-.62*x*x-.28*x)*(.62+.7*gn)*(1.-.35*pow(clamp(gn2,0.,1.),5.));
              float band=smoothstep(15.,13.,abs(abs(h.y-4.*cap*0.)-92.));
              m=mix(m,vec3(.78,.16,.14)*(1.15-.7*x*x-.25*x)+vec3(.5)*exp(-sq((x+.45)*6.)),band);
              float f=smoothstep(0.,-1.5,face);
              vec2 fc=vec2(h.x/80.,(h.y-L)/26.);
              m=mix(m,vec3(.86,.66,.40)*(.75+.35*sin(length(fc)*26.+gn*5.)*.5)*(1.-.25*length(fc)),f);
              ov(b,vec3(0),smoothstep(26.,0.,d-4.)*.25*uK2);
              ov(b,vec3(.04,.02,.01),smoothstep(5.5,2.5,d)*uK2);
              ov(b,m,smoothstep(0.,-1.5,d)*uK2);
              ov(b,vec3(.04,.02,.01),smoothstep(2.4,.8,abs(face))*step(d,0.)*uK2);
            }` +
          SPARKS("vec3(1.,.85,.3)") +
          `
            for(int i=0;i<6;i++){
              float f=float(i),on=P(120.+f*30.,240.+f*30.)*(1.-P(860.,1060.));
              if(on<=0.)continue;
              float th=f*1.0472+t*.0062;
              vec2 c=G+vec2(cos(th)*135.,-112.+sin(th)*34.);
              vec2 d=(p-c)*rot(t*.004+f);
              float a=atan(d.y,d.x),l=length(d),z=(.72+.28*sin(th))*24.*on;
              float k=abs(fract(a/TAU*5.)-.5)*2.;
              float e=l-z*mix(.48,1.,pow(k,1.3));
              ov(b,vec3(.12,.06,.01),smoothstep(4.,2.,e)*on);
              ov(b,mix(vec3(1.,.9,.25),vec3(1.,.62,.08),clamp(.5+d.y/z*.6,0.,1.)),smoothstep(0.,-1.5,e)*on);
              b+=vec3(1.,.8,.2)*exp(-l/22.)*.22*on;
            }` +
          FLASH("vec3(1.5,1.4,1.)"),
        t,
        { q: [S.at(t).x + 36, S.at(t).y + 26, ang, lerpA(0.5, 0.94, k)], k2: al },
      );
      G2("hamo", FIG("vec3(1.,.8,.4)", ".15"), t, {
        art: "ham",
        pin: pin("ham", 330, 380),
        at: (q) => {
          const a = S.at(q);
          return { ...a, r: a.r + lerpA(-0.18, 0.16, Math.pow(cl((q + 420) / 420), 3)) };
        },
        al: S.al(t),
      });
    },
  };

  // Two cuts, and then out comes the marker pen
  {
    const FACE = [430, 850],
      EYES = [
        [910, -22],
        [990, 22],
      ],
      GRIN = [1040, 1190],
      HEART = [1250, 1360];
    /** Where the pen is on the card. */
    const pen = (q) => {
      const spot = (x, y) => [G.x + x * 1.35, G.y + y * 1.35],
        k = cl((q - FACE[0]) / (FACE[1] - FACE[0])),
        a = k * Math.PI * 2 - Math.PI / 2;
      if (q < FACE[1]) return spot(58 * Math.cos(a), 6 + 63 * Math.sin(a));
      const stops = [
        [FACE[1], 0, -57],
        ...EYES.map(([z, x]) => [z, x, -6]),
        [GRIN[0], -27, 26],
        [(GRIN[0] + GRIN[1]) / 2, 0, 35],
        [GRIN[1], 27, 26],
        [HEART[0], 50, -80],
        [HEART[1], 56, -72],
        [1700, 80, -40],
      ];
      const i = Math.max(0, stops.findIndex(([z]) => z >= q) - 1),
        u = cl((q - stops[i][0]) / (stops[i + 1][0] - stops[i][0]));
      return spot(lerpA(stops[i][1], stops[i + 1][1], u), lerpA(stops[i][2], stops[i + 1][2], u));
    };
    const CUTS = [
      [0, -96, -112, 94, 104],
      [170, 92, -108, -90, 96],
    ];
    o["deadpool"] = {
      drawnBy: HEART[1],
      card(t) {
        if (t > -40)
          G2(
            "dpc",
            `
              float fd=1.;` +
              CUTS.map(
                ([q, x, y, z, w]) =>
                  `gouge(b,p,G+vec2(${x}.,${y}.),G+vec2(${z}.,${w}.),8.,P(${q - 30}.,${q + 40}.)*1.1,exp(-max(t-${q}.,0.)/220.),vec3(1.,.5,.4),fd);`,
              ).join("") +
              `
                // a round head, two eyes, a grin and a heart, big enough to be seen round the damage's number
                {
                  vec2 w=(p+(vec2(ns(p*.06),ns(p*.06+9.))-.5)*7.-G)/1.35;
                  float d=9e3,k=P(${FACE[0]}.,${FACE[1]}.);
                  if(k>0.&&mod(atan(w.y-6.,w.x)+1.5708+TAU,TAU)<k*TAU*1.03)d=abs(length((w-vec2(0.,6.))*vec2(1.,.92))-58.);
                  float e0=length((w-vec2(-22.,-6.))*rot(.35)/vec2(.62,1.))-17.,e1=length((w-vec2(22.,-6.))*rot(-.35)/vec2(.62,1.))-17.;
                  if(t>${EYES[0][0]}.)d=min(d,e0);
                  if(t>${EYES[1][0]}.)d=min(d,e1);
                  float g=P(${GRIN[0]}.,${GRIN[1]}.)*54.-27.;
                  if(t>${GRIN[0]}.&&w.x>-27.&&w.x<g)d=min(d,abs(w.y-26.-9.*(1.-sq(w.x/27.)))-.8);
                  // white under it, so it reads on any card
                  ov(b,vec3(.97),smoothstep(8.5,6.5,d)*fd*.85);
                  ov(b,vec3(.88,.03,.07),smoothstep(5.2,3.4,d)*fd*(.88+.16*ns(p*.3)));
                  if(t>${EYES[0][0]}.)ov(b,vec3(1.),smoothstep(-7.,-9.,e0)*fd);
                  if(t>${EYES[1][0]}.)ov(b,vec3(1.),smoothstep(-7.,-9.,e1)*fd);
                  vec2 h=(w-vec2(50.,-80.))/(18.*max(.01,eo(P(${HEART[0]}.,${HEART[1]}.))));
                  float n=dot(h,h)-1.,q=n*n*n+h.x*h.x*h.y*h.y*h.y;
                  ov(b,vec3(.97),smoothstep(.75,.45,q)*step(${HEART[0]}.,t)*fd*.85);
                  ov(b,vec3(.95,.06,.25),smoothstep(.05,-.05,q)*step(${HEART[0]}.,t)*fd);
                }`.replace(/--/g, "+"),
            t,
          );
      },
      over(t) {
        const S = {
          at: (q) => {
            const a = stand(430, 385, 0.24, { in: -560, out: 640 }).at(q),
              c = Math.pow(cl((q + 210) / 230), 2),
              d = Math.sin(Math.PI * cl((q - 80) / 150)),
              dash = Math.sin(Math.PI * cl((q + 210) / 400)) * 90;
            return { ...a, x: a.x + dash, y: a.y - dash * 0.5, r: a.r + 0.45 * Math.sin(Math.PI * c) - 0.3 * d };
          },
          al: (q) => Math.min(cl((q + 560) / 90), 1 - cl((q - 250) / 110)),
        };
        G2(
          "dpo",
          SHK(20, 420) +
            FIG("vec3(1.,.6,.4)", ".14") +
            CUTS.map(
              ([q, x, y, z, w]) => `
                {
                  vec2 a=G+vec2(${x}.,${y}.)*1.8,c=G+vec2(${z}.,${w}.)*1.8;
                  float k=P(${q - 45}.,${q + 30}.),l=P(${q}.,${q + 110}.);
                  vec2 d=normalize(c-a);
                  float L=length(c-a),x=dot(p-a,d)/L,y=dot(p-a,vec2(-d.y,d.x))+sin(3.1416*clamp(x,0.,1.))*26.;
                  float e=smoothstep(l-.05,l+.25,x)*smoothstep(k+.01,k-.03,x)*step(0.,x)*step(x,1.);
                  float w=7.*sin(3.1416*clamp(x,0.,1.));
                  b+=(vec3(1.5)*exp(-y*y/(w*w+.5))+vec3(1.,.25,.2)*exp(-abs(y)/14.)*.7)*e;
                  b+=sparks(p,G,(t-${q}.)/1000.,${q / 10 + 1}.,230.,vec3(1.,.7,.5),.6,280.);
                }`,
            )
              .join("")
              .replace(/--/g, "+") +
            FLASH("vec3(1.3,1.1,1.)"),
          t,
          { art: "wade", pin: pin("wade", 380, 330), at: S.at, al: S.al(t) },
        );
        const at = (q) => {
          const u = 1 - Math.pow(1 - cl((q - 290) / 140), 3),
            b = cl((q - 1420) / 260),
            [X, Y] = pen(Math.max(q, FACE[0]));
          return {
            x: lerpA(G.x - 190, X, u) - b * b * 200,
            y: lerpA(G.y + 130, Y, u) + b * b * 130,
            s: lerpA(0.17, 0.25, u),
            r: lerpA(-0.35, 0.05, u),
          };
        };
        if (t > 280)
          G2("dpp", `if(uAl>0.)figure(b,p,vec3(1.,.9,.8),G,.1);`, t, {
            art: "pen",
            pin: pin("pen", 155, 177),
            at,
            al: cl((t - 290) / 90) * (1 - cl((t - 1470) / 190)),
          });
      },
    };
  }

  // The villain's own move, thrown back in white paint
  {
    const way = lunge({
      from: [40, -60],
      to: [-4, 4],
      s: [0.06, 0.25],
      r: [-0.55, -0.04],
      arc: 70,
      pace: 2.2,
      stay: 240,
    });
    o["echo"] = {
      card(t) {
        if (t > 0)
          G2(
            "echc",
            `
              vec2 w=(p-G-vec2(0.,16.))*rot(-.14)/1.25+(vec2(ns(p*.09),ns(p*.09+4.))-.5)*5.;
              float d=length(w/vec2(1.,1.08)-vec2(0.,26.))-30.;
              d=min(d,seg(w,vec2(-22.,8.),vec2(-33.,-42.)).x-7.6);
              d=min(d,seg(w,vec2(-8.,2.),vec2(-12.,-62.)).x-8.2);
              d=min(d,seg(w,vec2(8.,2.),vec2(11.,-60.)).x-8.);
              d=min(d,seg(w,vec2(21.,10.),vec2(31.,-40.)).x-7.);
              d=min(d,seg(w,vec2(24.,34.),vec2(54.,8.)).x-8.6);
              float n=fbm(p*.07),dry=smoothstep(.30,.52,n+.16*ns(p*.5)+.1);
              float a=smoothstep(1.5,-1.5,d)*dry*(1.-P(900.,1400.));
              for(int i=0;i<16;i++){
                float f=float(i),an=h1(f)*TAU,l=58.+70.*h1(f+.4)*eo(P(0.,90.));
                a=max(a,smoothstep(1.,-1.,length(p-G-vec2(0.,16.)-l*vec2(cos(an),sin(an)))-1.-3.5*h1(f+.7))*(1.-P(900.,1400.)));
              }
              ov(b,vec3(.96,.96,.94)*(.86+.2*n),a*.95);`,
            t,
          );
      },
      over(t) {
        const pn = pin("echo", 600, 297);
        for (const [i, late] of [165, 110, 55].entries()) {
          const q0 = t - late,
            al = way.al(q0) * (1 - cl((t - 40) / 160)) * (0.25 + 0.14 * i);
          if (al <= 0 || t < -430) continue;
          G2(
            "echg",
            `
              vec4 a=artB(p);
              float lu=dot(a.rgb,vec3(.33)),n=fbm(p*.045);
              ov(b,vec3(.95,.97,1.),a.a*uAl*smoothstep(.25,.6,n+lu*.3));`,
            t,
            { art: "echo", pin: pn, at: (q) => way.at(q - late), al },
          );
        }
        G2(
          "echo",
          SHK(36, 520) +
            RUSH("vec3(.9,.95,1.)") +
            LIT("vec3(.9,.95,1.1)") +
            `
              if(t>0.)for(int i=0;i<34;i++){
                float f=float(i),a=h1(f)*TAU,v=(120.+420.*h1(f+.3)),c=s;
                vec2 w=G+vec2(cos(a),sin(a)-.3)*v*(1.-exp(-c*5.))/2.2+vec2(0.,330.*c*c);
                vec2 d=(p-w)*rot(a);
                float z=(2.+7.*sq(h1(f+.6)))*(1.-P(260.,620.));
                ov(b,vec3(.97,.97,.95),smoothstep(1.,-1.,length(d/vec2(1.+1.6*exp(-c*9.),1.))-z));
              }
              {
                float e=P(0.,420.),r=length(p-G)+(fbm(p*.02)-.5)*50.;
                ov(b,vec3(.96,.96,.94),exp(-sq((r-eo(e)*190.)/12.))*smoothstep(.35,.6,fbm(p*.05))*(1.-e)*step(0.,t));
              }` +
            FLASH("vec3(1.4)"),
          t,
          { art: "echo", pin: pn, at: way.at, al: way.al(t) },
        );
      },
    };
  }
  return o;
}
