/** The powers of strength and fists, drawn with the helpers of `effects.js`. */
export function strength({ G, F, G2, SHK, FIG, BOOM, FLASH, cl, lerpA, pin, pt, stand, RUSH, DUST, ROCKS, fx, at2 }) {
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
  const SPRAY = (col, n = 2) =>
    Array.from({ length: n }, (_, i) => `b+=sparks(p,G,s,${i + 1}.,${250 + i * 40}.,${col},.8,300.);`).join("");
  const GLOW = (col, rest = 0.14) => FIG(col, `exp(-max(t,0.)/150.)*smoothstep(-70.,0.,t)+${rest}`);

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
    between: GLOW("vec3(.7,1.2,.4)"),
    after:
      ROCKS(26, "vec3(.42,.43,.5)", "vec3(.2,.42,.2)") +
      `rocks(b,p,G+vec2(0.,90.),s-.05,4.,22.,vec3(.34,.33,.36),vec3(.5,.48,.44),1.-P(850.,1060.));` +
      SPRAY("vec3(.55,1.,.3)", 3) +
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
            GLOW("vec3(.7,1.1,.4)") +
            ROCKS(14, "vec3(.42,.43,.5)", "vec3(.25,.45,.2)") +
            SPRAY("vec3(.55,1.,.3)") +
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
    between: GLOW("vec3(.35,.42,.55)", 0.06),
    after:
      `
        for(int i=0;i<4;i++){
          float e=P(float(i)*95.,float(i)*95.+430.);
          if(e>0.&&e<1.){
            float r=length(p-G)+(ns(vec2(atan(p.y-G.y,p.x-G.x)*9.,t*.03))-.5)*7.;
            b+=vec3(.8,.92,1.1)*(exp(-sq((r-40.-eo(e)*110.)/4.))+.35*exp(-abs(r-40.-eo(e)*110.)/16.))*pow(1.-e,1.4);
          }
        }` +
      SPRAY("vec3(1.,.8,.45)", 3) +
      FLASH("vec3(1.5,1.6,1.8)"),
    more: {
      card(t) {
        if (t > 0)
          G2(
            "colc",
            `for(int i=0;i<4;i++)
              dent(b,p,G+vec2(-57.+38.*float(i),-8.+8.*abs(float(i)-1.5)),27.,float(i)+2.,1.-P(900.,1400.));`,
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
    between: GLOW("vec3(1.,.75,.4)"),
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
      SPRAY("vec3(1.,.75,.35)") +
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
    between: GLOW("vec3(.75,.7,1.1)"),
    after: ROCKS(14, "vec3(.42,.42,.5)", "vec3(.36,.33,.5)") + SPRAY("vec3(.8,.75,1.)"),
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
            b+=vec3(1.,.75,.25)*exp(-k*2.2)*smoothstep(300.,420.,r)
              *smoothstep(480.,440.,r)*.75*P(-260.,-120.)*(1.-P(20.,120.))
              *(.6+.6*ns(vec2(r*.12,2.)));
          }` +
          BOOM(150, "vec3(1.,.72,.25)", "false", 0.8) +
          DUST(0.6) +
          `if(uAl>0.)figure(b,p,vec3(1.2,.9,.4),G,.25+exp(-max(t,0.)/150.)*smoothstep(-70.,0.,t));` +
          ROCKS(12, "vec3(.5,.45,.38)", "vec3(.7,.55,.2)") +
          SPRAY("vec3(1.,.78,.3)", 3) +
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
                      ov(b,vec3(.16,.09,.02),leaf(p,w+vec2(1.5,2.5),an,44.*sz,11.5*sz,li)*al*.8);
                      float cv=leaf(p,w,an,42.*sz,9.5*sz,li);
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
              b+=fire(exp(-abs(y)/(14.+18.*fbm(vec2(x*.03-t*.05,y*.04))))
                *smoothstep(hd-230.,hd,x)*smoothstep(hd+70.,hd,x)*.9)*on;
            }
          }` +
          BOOM(150, "vec3(1.,.6,.12)", "true", 0.55) +
          `if(uAl>0.)figure(b,p,vec3(1.,.7,.2),G,.08+.4*exp(-max(t,0.)/120.)*smoothstep(-70.,0.,t));
           b+=flare(p,uQ.zw,60.,vec3(1.,.72,.2),uAl*.55);` +
          SPRAY("vec3(1.,.8,.25)", 3) +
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
          GLOW("vec3(1.,.6,.5)", 0.08) +
          `
            {
              float e=P(-165.,40.);
              if(e>0.&&e<1.)for(int i=0;i<3;i++){
                float r=length(p-mix(G+vec2(-128.,92.),G,e));
                b+=vec3(1.,.25,.25)*exp(-sq((r-eo(e)*(90.+50.*float(i)))/4.))*(1.-e)*.9;
              }
            }` +
          ROCKS(16, "vec3(.42,.42,.46)", "vec3(.5,.2,.2)") +
          SPRAY("vec3(1.,.5,.4)") +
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
              if(z<120.)for(int i=0;i<3;i++)
                b+=bolt(p,h,g,float(i)*5.+uQ.w,34.,2.,vec3(1.,.72,.1))*.8*(1.-max(z,0.)/120.);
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
      GLOW("vec3(.7,.9,1.2)", 0.1) +
      `
        {
          vec4 a=art(p,NOW,1.);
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
      SPRAY("vec3(.7,.85,1.)", 3) +
      FLASH("vec3(1.3,1.5,1.8)"),
    q: (t) => ({ q: [metal.at(t).x, metal.at(t).y, 0, 0] }),
    more: {
      card(t) {
        if (t > 0)
          G2(
            "winc",
            `
              for(int i=0;i<4;i++)
                dent(b,p,G+vec2(-50.+33.*float(i),-26.+12.*float(i)),22.,float(i)+6.,1.-P(900.,1400.));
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
              float a=atan(d.y,d.x),e=P(0.,110.),o_=1.-P(150.,300.),R=(112.+(78.+44.*h1(floor(a/TAU*12.+.5)))*
                pow(abs(fract(a/TAU*12.)-.5)*2.,1.35))*eo(e);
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
              float hw=12.;
              float e=max(abs(q.y)-hw,abs(q.x-165.)-175.)*gr;
              float g=fbm(vec2(q.x*.02,q.y*.35+3.));
              vec3 wd=vec3(.80,.56,.31)*(1.1-.55*sq(q.y/hw))*(.72+.5*g);
              ov(b,vec3(.04,.02,.01),smoothstep(4.,1.,e)*uK2);
              ov(b,wd,smoothstep(0.,-1.5,e)*uK2);
              // the head
              vec2 h=q-vec2(385.,0.);
              float L=128.;
              float d=max(abs(h.x)-80.,abs(h.y)-L)*gr;
              float face=(length(vec2(h.x/80.,(h.y-L)/26.))-1.)*26.*gr;
              d=min(d,face);
              if(h.y<-L)d=max(d,(1.-length(vec2(h.x/80.,(h.y+L)/26.)))*26.*gr);
              float gn=fbm(vec2(h.x*.28,h.y*.018)),gn2=rdg(vec2(h.x*.1+gn,h.y*.012));
              float x=h.x/80.;
              vec3 m=vec3(.74,.50,.27)*(1.12-.62*x*x-.28*x)*(.62+.7*gn)*(1.-.35*pow(clamp(gn2,0.,1.),5.));
              float band=smoothstep(15.,13.,abs(abs(h.y)-92.));
              m=mix(m,vec3(.78,.16,.14)*(1.15-.7*x*x-.25*x)+vec3(.5)*exp(-sq((x+.45)*6.)),band);
              float f=smoothstep(0.,-1.5,face);
              vec2 fc=vec2(h.x/80.,(h.y-L)/26.);
              m=mix(m,vec3(.86,.66,.40)*(.75+.35*sin(length(fc)*26.+gn*5.)*.5)*(1.-.25*length(fc)),f);
              ov(b,vec3(0),smoothstep(26.,0.,d-4.)*.25*uK2);
              ov(b,vec3(.04,.02,.01),smoothstep(5.5,2.5,d)*uK2);
              ov(b,m,smoothstep(0.,-1.5,d)*uK2);
              ov(b,vec3(.04,.02,.01),smoothstep(2.4,.8,abs(face))*step(d,0.)*uK2);
            }` +
          SPRAY("vec3(1.,.85,.3)") +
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
      card(t) {
        if (t > -40)
          G2(
            "dpc",
            CUTS.map(
              ([q, x, y, z, w]) =>
                `gouge(b,p,G+vec2(${x}.,${y}.),G+vec2(${z}.,${w}.),8.,
                  P(${q - 30}.,${q + 40}.)*1.1,exp(-max(t-${q}.,0.)/220.),vec3(1.,.5,.4),1.);`,
            ).join("") +
              `
                // a round head, two eyes, a grin and a heart, big enough to be seen round the damage's number
                {
                  vec2 w=(p+(vec2(ns(p*.06),ns(p*.06+9.))-.5)*7.-G)/1.35;
                  float d=9e3,k=P(${FACE[0]}.,${FACE[1]}.);
                  if(k>0.&&mod(atan(w.y-6.,w.x)+1.5708+TAU,TAU)<k*TAU*1.03)
                    d=abs(length((w-vec2(0.,6.))*vec2(1.,.92))-58.);
                  float e0=length((w-vec2(-22.,-6.))*rot(.35)/vec2(.62,1.))-17.,
                    e1=length((w-vec2(22.,-6.))*rot(-.35)/vec2(.62,1.))-17.;
                  if(t>${EYES[0][0]}.)d=min(d,e0);
                  if(t>${EYES[1][0]}.)d=min(d,e1);
                  float g=P(${GRIN[0]}.,${GRIN[1]}.)*54.-27.;
                  if(t>${GRIN[0]}.&&w.x>-27.&&w.x<g)d=min(d,abs(w.y-26.-9.*(1.-sq(w.x/27.)))-.8);
                  // white under it, so it reads on any card
                  ov(b,vec3(.97),smoothstep(8.5,6.5,d)*.85);
                  ov(b,vec3(.88,.03,.07),smoothstep(5.2,3.4,d)*(.88+.16*ns(p*.3)));
                  if(t>${EYES[0][0]}.)ov(b,vec3(1.),smoothstep(-7.,-9.,e0));
                  if(t>${EYES[1][0]}.)ov(b,vec3(1.),smoothstep(-7.,-9.,e1));
                  vec2 h=(w-vec2(50.,-80.))/(18.*max(.01,eo(P(${HEART[0]}.,${HEART[1]}.))));
                  float n=dot(h,h)-1.,q=n*n*n+h.x*h.x*h.y*h.y*h.y;
                  ov(b,vec3(.97),smoothstep(.75,.45,q)*step(${HEART[0]}.,t)*.85);
                  ov(b,vec3(.95,.06,.25),smoothstep(.05,-.05,q)*step(${HEART[0]}.,t));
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
                a=max(a,smoothstep(1.,-1.,length(p-G-vec2(0.,16.)-l*vec2(cos(an),sin(an)))-1.-3.5*h1(f+.7))
                  *(1.-P(900.,1400.)));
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
            GLOW("vec3(.9,.95,1.1)") +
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
  // Quicksilver: round it in a blink, and only when he has stopped to brush off his hands does the card feel any of it
  {
    const STOP = [490, 268];
    // the dents, each where and when and how big; the first is the one the hit falls on
    const DENTS = [
      [0, 0, 2, 47],
      [90, -50, -88, 25],
      [150, 54, -46, 27],
      [210, -46, 66, 26],
      [265, 46, 96, 23],
      [320, 22, -110, 21],
      [370, -64, -14, 20],
    ];
    // where his afterimages hang round it, how each leans, and when he passes
    const GHOSTS = [
      [-160, -92, 0.6, -420],
      [6, -132, 1.15, -385],
      [170, -66, 1.75, -345],
      [150, 132, 2.6, -305],
      [-52, 176, -2.6, -265],
    ];
    const at = (q) => {
      const skid = Math.pow(1 - cl((q + 240) / 90), 3),
        b = Math.pow(cl((q - 560) / 190), 2);
      return {
        x: STOP[0] - skid * 110 - b * 330,
        y: STOP[1] - skid * 20 + b * 130,
        s: 0.29 * (1 - 0.45 * b),
        r: -0.14 * skid - 0.2 * b + 0.01 * Math.sin(q / 140),
      };
    };
    // a fist's print: four knuckles and the flat of the hand beaten into the card, lit from above, with a bright lip
    // and a few fine cracks
    const punched = (q, to, R, i) => `
      if(t>${fx(q)}){
        vec2 d=p-G-${at2(to)};
        float op=eo(P(${fx(q)},${fx(q + 50)})),on=1.-P(1000.,1500.);
        // gone before the card's edges, or it would end there in a straight line
        on*=(1.-smoothstep(88.,103.,abs(p.x-G.x)))*(1.-smoothstep(128.,144.,abs(p.y-G.y)));
        float R=max(${fx(R)}*op,.5);
        if(length(d)<R*2.6){
          // how far from the print's edge, here and a little along each way, for which side it faces
          vec3 sd;
          for(int j=0;j<3;j++){
            vec2 w=(d+(j==1?vec2(1.5,0.):j==2?vec2(0.,1.5):vec2(0.)))*rot(${fx(((i * 2.4) % 1.4) - 0.7)});
            vec2 m=abs(w-vec2(0.,R*.16))-vec2(R*.88,R*.62)+R*.36;
            float v=length(max(m,0.))+min(max(m.x,m.y),0.)-R*.36;
            for(int k=0;k<4;k++)v=min(v,length(w-vec2((float(k)-1.5)*R*.43,-R*.46+abs(float(k)-1.5)*R*.07))-R*.25);
            sd[j]=v+(fbm((p+(j==1?vec2(1.5,0.):j==2?vec2(0.,1.5):vec2(0.)))*.07+${fx(i * 3)})-.5)*R*.08;
          }
          float side=dot(normalize(vec2(sd.y-sd.x,sd.z-sd.x)+1e-4),vec2(.45,.89));
          float bowl=smoothstep(1.,-1.,sd.x),wall=smoothstep(-R*.38,0.,sd.x)*bowl;
          ov(b,vec3(.1,.12,.18),smoothstep(R*.55,0.,sd.x)*.3*on);
          ov(b,mix(vec3(.14,.15,.2),vec3(.34,.36,.44),fbm(p*.09)),bowl*.68*on);
          ov(b,vec3(.01,.01,.03),wall*clamp(-side,0.,1.)*.85*on);
          b+=vec3(.75,.78,.9)*wall*clamp(side,0.,1.)*.5*on;
          float rim=exp(-sq((sd.x-2.5)/2.2))*on;
          ov(b,vec3(.03,.03,.06),rim*clamp(-side+.15,0.,1.)*.75);
          b+=vec3(1.,1.,1.08)*rim*clamp(side+.15,0.,1.)*.75;
          // the creases between the fingers
          vec2 w=d*rot(${fx(((i * 2.4) % 1.4) - 0.7)});
          for(int k=0;k<3;k++){
            vec2 g=seg(w,vec2((float(k)-1.)*R*.43,-R*.5),vec2((float(k)-1.)*R*.38,R*.06));
            ov(b,vec3(.02,.02,.05),exp(-sq(g.x/(R*.04+.6)))*.65*bowl*on);
            b+=vec3(.7,.74,.86)*exp(-sq((g.x-R*.09)/(R*.04+.6)))*.25*bowl*on;
          }
          float an=atan(d.y,d.x);
          for(int k=0;k<4;k++){
            float f=float(k)+${fx(i * 7)},g=TAU*(float(k)+.7*h1(f))/4.,l=R*(1.35+.45*h1(f+.5));
            vec2 e=vec2(cos(g),sin(g));
            float x=dot(d,e),y=dot(d,vec2(-e.y,e.x))+(ns(vec2(x*.11,f))-.5)*9.;
            ov(b,vec3(.05,.05,.08),smoothstep(1.25*(1.-x/l)+.3,.1,abs(y))*step(0.,sd.x)*step(x,l)*.75*on);
          }
        }
      }`;
    const al = (q) => Math.min(cl((q + 240) / 40), 1 - cl((q - 640) / 130));
    o["quicksilver"] = {
      card(t) {
        if (t < -10) return;
        G2("qsd", DENTS.map(([q, x, y, r], i) => punched(q, [x, y], r, i)).join(""), t);
      },
      over(t) {
        // the streak: out of his card, three times round what he hits, and away to where he pulls up
        if (t > -520 && t < -130)
          G2(
            "qss",
            `
              {
                vec2 rad=vec2(158.,168.);
                float lap=(t+420.)/95.;
                float head=lap*TAU+3.4;
                vec2 w=(p-G)/rad;
                float r=length(w),a=atan(w.y,w.x);
                float on=P(-425.,-390.)*(1.-P(-230.,-170.));
                for(int i=0;i<3;i++){
                  float f=float(i);
                  float back=mod(head-a-f*.35,TAU);
                  float rr=1.+(f-1.)*.13+.07*sin(a*2.+f*2.1+floor(lap)*1.7)+(ns(vec2(a*6.+f*9.,t*.02))-.5)*.07;
                  float d=(r-rr)*162.;
                  float k=exp(-back*.85)*on*smoothstep(0.,.18,back);
                  b+=vec3(.5,.75,1.25)*(exp(-sq(d/(3.+7.*exp(-back))))+.28*exp(-abs(d)/15.))*k*1.5;
                  b+=vec3(1.5)*exp(-sq(d/1.7))*exp(-back*1.9)*on;
                  ov(b,vec3(.72,.82,.96),exp(-sq(d/2.6))*k*.8);
                }
                // in from his card
                vec2 e=G+vec2(-150.,60.);
                float q=P(-520.,-420.),tl=ei(P(-470.,-370.));
                if(q>tl){
                  vec2 g=seg(p,mix(F,e,tl),mix(F,e,eo(q)));
                  float y=g.x+(ns(vec2(p.x*.05,t*.02))-.5)*7.;
                  b+=vec3(.5,.75,1.25)*(exp(-sq(y/9.))+.35*exp(-y/22.))*g.y;
                  b+=vec3(1.5)*exp(-sq(y/2.4))*g.y;
                }
              }
              {
                // blows from every side: a white star where each lands, and nothing to show for it yet
                for(int i=0;i<9;i++){
                  float f=float(i),q=t+405.-f*22.;
                  if(q<0.||q>130.)continue;
                  float an=f*2.4+.6;
                  vec2 h=G+vec2(cos(an)*88.,sin(an)*122.);
                  float k=1.-q/130.;
                  b+=flare(p,h,9.+10.*k,vec3(.75,.85,1.2),k*.65);
                  b+=vec3(1.,1.15,1.5)*exp(-sq((length(p-h)-6.-q*.3)/2.2))*k*.6;
                  b+=sparks(p,h,q/1000.,f+3.,170.,vec3(.8,.9,1.2),.5,60.)*k;
                }
              }`,
            t,
          );
        // afterimages, silver, hanging where he passed until the card finds out
        for (const [x, y, lean, q] of GHOSTS) {
          const a = cl((t - q) / 30) * (1 - cl((t + 90) / 130));
          if (t < q || a <= 0) continue;
          const drift = (t - q) * 0.03;
          G2(
            "qsg",
            `
              {
                vec4 a=artB(p);
                float lu=dot(a.rgb,vec3(.3,.6,.1));
                float e=clamp(a.a-art(p+vec2(2.5,2.5),NOW,1.).a,0.,1.);
                ov(b,mix(vec3(.2,.34,.62),vec3(.95,.98,1.),smoothstep(.1,.68,lu)),a.a*uAl*.8);
                b+=vec3(.6,.8,1.3)*e*uAl*.9;
              }`,
            t,
            {
              art: "qsrun",
              pin: pin("qsrun", 340, 270),
              at: () => ({
                x: G.x + x - Math.sin(lean) * drift,
                y: G.y + y + Math.cos(lean) * drift,
                s: 0.132,
                r: lean - 1.2,
              }),
              al: a,
            },
          );
        }
        // him, as if he had been standing there all along
        if (t > -250)
          G2(
            "qso",
            `
              {
                // what is left of his speed, settling behind him
                float k=1.-P(-200.,-20.);
                if(k>0.&&p.x<uQ.x){
                  float y=p.y-uQ.y;
                  float n=pow(ns(vec2(p.x*.012+t*.02,p.y*.13)),3.);
                  b+=vec3(.6,.8,1.3)*n*k*exp(-sq(y/90.))*exp(-(uQ.x-p.x)/150.)*2.4*P(-250.,-215.);
                }
              }
              if(uAl>0.)figure(b,p,vec3(.75,.88,1.2),G,.14+.25*exp(-max(t,0.)/200.)*step(0.,t));
              {
                // brushing off his hands: a few quick ticks and the dust falling from them
                vec2 H[2]=vec2[2](uWas.xy,uWas.zw);
                for(int i=0;i<2;i++){
                  vec2 h=H[i];
                  for(int j=0;j<2;j++){
                    float q=t+170.-float(j)*85.-float(i)*30.;
                    if(q<0.||q>260.)continue;
                    float k=1.-q/260.;
                    for(int m=0;m<3;m++){
                      float an=-2.2+float(m)*.75+float(i)*.9;
                      vec2 d=vec2(cos(an),sin(an));
                      vec2 g=seg(p,h+d*(20.+q*.07),h+d*(34.+q*.11));
                      b+=vec3(1.4,1.45,1.6)*exp(-sq(g.x/1.9))*sin(3.1416*g.y)*smoothstep(1.,.5,q/140.);
                    }
                    for(int m=0;m<12;m++){
                      float f=float(m)+float(j)*13.+float(i)*29.;
                      vec2 w=h+vec2((h1(f)-.5)*46.+(h1(f+.2)-.5)*q*.16,h1(f+.4)*16.+q*q*.00045+q*.04);
                      float rr=length(p-w),sz=1.4+2.6*h1(f+.6);
                      ov(b,vec3(.86,.86,.9),smoothstep(sz,sz*.3,rr)*k);
                      b+=vec3(.5,.55,.7)*exp(-rr*rr/40.)*k*.25;
                    }
                  }
                }
              }
              {
                // away again, leaving a silver line behind
                float u=P(570.,660.),tl=P(640.,800.);
                if(u>0.&&tl<1.){
                  vec2 g=seg(p,mix(uQ.xy,F,tl),mix(uQ.xy,F,u));
                  b+=vec3(.5,.75,1.25)*(exp(-sq(g.x/10.))+.3*exp(-g.x/24.))*(1.-tl)*g.y;
                  b+=vec3(1.5)*exp(-sq(g.x/2.5))*(1.-tl)*g.y;
                }
              }`,
            t,
            {
              art: "qsstand",
              pin: pin("qsstand", 310, 260),
              at,
              al: al(t),
              q: [at(t).x, at(t).y, 0, 0],
              was: [
                ...pt("qsstand", at(t), pin("qsstand", 310, 260), 188, 365),
                ...pt("qsstand", at(t), pin("qsstand", 310, 260), 495, 112),
              ],
            },
          );
        if (t > -10)
          G2(
            "qsf",
            DENTS.map(
              ([q, x, y, r]) => `{
              float q=t-${fx(q)},R=${fx(r)};
              if(q>=0.&&q<260.){
                vec2 h=G+${at2([x, y])};
                float k=1.-q/260.,d=length(p-h);
                b+=flare(p,h,R*.4,vec3(.8,.9,1.25),exp(-q/45.)*.8);
                b+=vec3(.7,.85,1.3)*exp(-sq((d-R*.5-eo(q/260.)*R*1.5)/3.))*k*k;
                b+=sparks(p,h,q/1000.,R,R*6.,vec3(.85,.92,1.2),.45,200.)*k;
              }}`,
            ).join("") +
              `
              {
                // and the card shudders, as if it had only just noticed: its own edge thrown to one side and the other
                float e=exp(-max(t-60.,0.)/170.)*step(0.,t)*(1.-P(430.,560.));
                for(int i=0;i<3;i++){
                  float f=float(i);
                  vec2 c=G+vec2(sin(t*.11-f*1.9)*(13.-f*2.)*e,cos(t*.073-f)*3.*e);
                  vec2 m=abs(p-c)-vec2(100.,141.);
                  float d=length(max(m,0.))+min(max(m.x,m.y),0.);
                  b+=vec3(.5,.7,1.15)*exp(-sq(d/2.))*e*(.62-f*.18);
                }
              }`,
            t,
          );
      },
    };
  }
  // Falcon dives and cuts it in passing; half a second on, Redwing comes for a piece of it
  {
    const ease = (u) => u * u * (3 - 2 * u);
    const mix4 = (a, b, x, y = x, s = x, r = x) => ({
      x: lerpA(a.x, b.x, x),
      y: lerpA(a.y, b.y, y),
      s: lerpA(a.s, b.s, s),
      r: lerpA(a.r, b.r, r),
    });
    // Falcon: out of his card, hung at the top of his climb, down steeply, up past the card and hung again
    const START = { x: 170, y: 520, s: 0.05, r: -0.5 },
      TOP = { x: 390, y: 188, s: 0.28, r: -0.12 },
      STRIKE = { x: 695, y: 335, s: 0.262, r: 1.1 },
      UP = { x: 852, y: 196, s: 0.2, r: -0.42 },
      GONE = { x: 930, y: 60, s: 0.13, r: -0.7 };
    const at = (q) => {
      if (q < -400) {
        const u = 1 - Math.pow(1 - cl((q + 560) / 160), 3);
        return mix4(START, TOP, u);
      }
      // dead still: every frame of it is the same picture, so none is mixed with another into a blur
      if (q < -210) return TOP;
      if (q < 0) {
        const u = (q + 210) / 210;
        return mix4(TOP, STRIKE, Math.pow(u, 2.1), Math.pow(u, 2.1), u * u, cl(u * 2.2));
      }
      if (q < 130) {
        const u = q / 130,
          out = 1 - (1 - u) * (1 - u);
        return mix4(STRIKE, UP, out, u * u * (3 - 2 * u), out, out);
      }
      if (q < 260) return UP;
      return mix4(UP, GONE, Math.pow(cl((q - 260) / 90), 2));
    };
    const al = (q) => Math.min(cl((q + 550) / 70), 1 - cl((q - 270) / 80));
    // Redwing: its beak, its size and its lean. It comes up, hangs with its wings spread, pecks three times, holding
    // at each, hangs again with what it tore off, and goes the way he went
    const PECKS = [
      [540, 2, 62],
      [660, -42, 84],
      [780, 44, 98],
    ];
    const SIZE = 0.64;
    const FLOCK = [
      [280, 470, 40, 0.24, 0.1],
      [370, G.x + 38, G.y - 14, SIZE, -0.12],
      [475, G.x + 38, G.y - 14, SIZE, -0.12],
      [540, G.x + 2, G.y + 62, SIZE, 0.34],
      [580, G.x + 2, G.y + 62, SIZE, 0.34],
      [620, G.x - 36, G.y + 34, SIZE, -0.08],
      [660, G.x - 42, G.y + 84, SIZE, 0.34],
      [700, G.x - 42, G.y + 84, SIZE, 0.34],
      [740, G.x, G.y + 52, SIZE, -0.08],
      [780, G.x + 44, G.y + 98, SIZE, 0.34],
      [820, G.x + 44, G.y + 98, SIZE, 0.34],
      [875, G.x + 62, G.y - 4, SIZE, -0.14],
      [965, G.x + 62, G.y - 4, SIZE, -0.14],
      [1130, 975, 70, 0.38, -0.4],
    ];
    const birdAt = (q) => {
      let i = 0;
      while (i < FLOCK.length - 2 && q > FLOCK[i + 1][0]) i++;
      const [t0, ...a] = FLOCK[i],
        [t1, ...b] = FLOCK[i + 1],
        u = ease(cl((q - t0) / (t1 - t0)));
      const [x, y, s, r] = a.map((v, k) => lerpA(v, b[k], u));
      return { x, y, s, r };
    };
    const birdAl = (q) => Math.min(cl((q - 280) / 50), 1 - cl((q - 1060) / 70));
    // sharp wherever it holds, blurred only on the way from one place to the next
    const birdBlur = (q) =>
      FLOCK.some(([t0, x], i) => i && x === FLOCK[i - 1][1] && q >= FLOCK[i - 1][0] && q <= t0 + 12) ? 1 : 14;
    const BEAK = [304, 170];
    const TIPS = [
      [118, 150],
      [590, 520],
    ];
    o["falcon"] = {
      card(t) {
        if (t < -5) return;
        G2(
          "fcc",
          `
            float fd=1.-P(1100.,1600.);
            // the cut of a wing right across it, hot for a moment, and a thinner one under it
            gouge(b,p,G+vec2(-94.,-84.),G+vec2(94.,34.),10.,eo(P(-5.,50.))*1.15,exp(-max(t,0.)/230.),
              vec3(1.,.16,.08),fd);
            gouge(b,p,G+vec2(-96.,-40.),G+vec2(72.,66.),5.,eo(P(20.,80.))*1.15,exp(-max(t,0.)/230.),
              vec3(1.,.16,.08),fd);` +
            PECKS.map(
              ([q, x, y], i) => `
            if(t>=${fx(q)}){
              // a peck: a small hole right through, its torn edge stood up round it
              vec2 d=p-G-${at2([x, y])};
              float op=eo(P(${fx(q)},${fx(q + 35)}));
              float an=atan(d.y,d.x),jag=1.+.34*abs(sin(an*3.5+${fx(i * 2)}))+(ns(p*.2+${fx(i)})-.5)*.4;
              float r=length(d)/(11.*op+.01)/jag;
              ov(b,vec3(.1,.07,.05),smoothstep(2.1,1.,r)*.35*fd);
              float lip=exp(-sq((r-1.14)/.16))*fd*op,side=dot(normalize(d+.01),vec2(.45,.89));
              ov(b,mix(vec3(.22,.17,.12),vec3(1.,.96,.88),clamp(side+.4,0.,1.)),lip*.95);
              ov(b,vec3(.012,.008,.012),smoothstep(1.04,.9,r)*fd*op);
              for(int k=0;k<3;k++){
                float g=float(k)*2.1+${fx(i * 1.3)};
                vec2 e=vec2(cos(g),sin(g));
                float x=dot(d,e),y=dot(d,vec2(-e.y,e.x))+(ns(vec2(x*.2,g))-.5)*4.;
                ov(b,vec3(.07,.04,.03),smoothstep(1.4*(1.-x/30.)+.2,0.,abs(y))*step(9.,x)*step(x,30.)*fd*op);
              }
            }`,
            ).join(""),
          t,
        );
      },
      over(t) {
        const pn = pin("falconhero", 300, 270);
        if (t > -540 && t < 330)
          for (const tip of TIPS) {
            const where = (q) => pt("falconhero", at(q), pn, ...tip);
            const a = where(t),
              b = where(t - 70),
              c = where(t - 150),
              d = where(t - 260);
            // his wing tips draw the air after them in red
            G2(
              "fct",
              `
                {
                  vec2 P0=uQ.xy,P1=uQ.zw,P2=uWas.xy,P3=uWas.zw;
                  float best=1e4,along=0.;
                  vec2 was=P0;
                  for(int j=1;j<=18;j++){
                    float u=float(j)/6.;
                    int k=int(min(floor(u),2.));
                    float f=u-float(k);
                    vec2 a0=k==0?P0:k==1?P0:P1,a1=k==0?P0:k==1?P1:P2,a2=k==0?P1:k==1?P2:P3,a3=k==0?P2:k==1?P3:P3;
                    float f2=f*f,f3=f2*f;
                    vec2 now=.5*(2.*a1+(a2-a0)*f+(2.*a0-5.*a1+4.*a2-a3)*f2+(3.*a1-a0-3.*a2+a3)*f3);
                    vec2 g=seg(p,was,now);
                    if(g.x<best){best=g.x;along=(float(j-1)+g.y)/18.;}
                    was=now;
                  }
                  float k=(1.-.85*along)*uK1;
                  float w=13.*(1.-along)+3.;
                  ov(b,vec3(.95,.06,.08),exp(-sq(best/w))*k*.85);
                  b+=vec3(1.,.1,.06)*exp(-best/(w*2.4))*k*.5;
                  b+=vec3(1.,.8,.75)*exp(-sq(best/(w*.2+.5)))*k;
                }`,
              t,
              { k1: al(t) * cl((t + 170) / 60) * (1 - cl((t - 180) / 80)), q: [...a, ...b], was: [...c, ...d] },
            );
          }
        if (t > -10 && t < 520)
          G2(
            "fch",
            `
              if(t>0.){
                // where the wing goes through: a red-white line, sparks along it and the air thrown off it
                vec2 A=G+vec2(-150.,-121.),B=G+vec2(140.,61.);
                vec2 g=seg(p,A,mix(A,B,eo(P(0.,60.))));
                float k=exp(-t/70.);
                b+=vec3(1.5,.25,.15)*exp(-g.x/9.)*k*1.2*sin(3.1416*clamp(g.y,.04,.96));
                b+=vec3(1.7,1.5,1.4)*exp(-sq(g.x/(3.5*sin(3.1416*clamp(g.y,.02,.98))+.4)))*k;
                for(int i=0;i<3;i++){
                  float f=float(i);
                  vec2 h=mix(G+vec2(-70.,-70.),G+vec2(70.,21.),f*.5);
                  b+=sparks(p,h,s-f*.018,f+4.,190.,vec3(1.,.5,.25),.6,300.);
                }
                float r=length(p-G),e=P(0.,300.);
                b+=vec3(1.,.5,.4)*exp(-sq((r-30.-eo(e)*160.)/4.))*pow(1.-e,2.)*.9;
              }` + FLASH("vec3(1.5,1.1,1.)"),
            t,
          );
        if (t < 355)
          G2(
            "fco",
            `
              if(uAl>0.){
                float e=clamp(art(p+vec2(3.,3.),NOW,1.5).a-art(p,NOW,1.).a,0.,1.);
                figure(b,p,vec3(1.35,.42,.3),G,.2+.3*exp(-max(t,0.)/120.)*step(0.,t));
                vec4 a=artB(p);
                b+=a.rgb*a.a*uAl*.18;
                b+=vec3(1.2,.2,.14)*e*uAl*.35;
              }`,
            t,
            { art: "falconhero", pin: pn, at, al: al(t), blur: t > -105 && t < 70 ? 9 : 1 },
          );
        if (t > 530 && t < 990)
          G2(
            "fcp",
            PECKS.map(
              ([q, x, y], i) => `{
              float q=t-${fx(q)};
              if(q>=0.&&q<200.){
                vec2 h=G+${at2([x, y])};
                float k=1.-q/200.;
                b+=flare(p,h,9.,vec3(1.,.85,.65),exp(-q/30.));
                b+=sparks(p,h,q/1000.,${fx(i + 7)},150.,vec3(1.,.85,.6),.4,420.)*k;
                for(int j=0;j<7;j++){
                  float f=float(j)+${fx(i * 7)};
                  vec2 v=vec2((h1(f)-.5)*210.,-70.-120.*h1(f+.3));
                  vec2 w=h+v*q/1000.+vec2(0.,380.*sq(q/1000.));
                  vec2 u=(p-w)*rot(q*.02*(h1(f+.5)-.5)+f);
                  ov(b,vec3(.94,.9,.82),smoothstep(1.,-.5,max(abs(u.x)-3.5,abs(u.y)-2.))*k);
                }
              }}`,
            ).join(""),
            t,
          );
        // Redwing
        if (t > 275 && t < 1135) {
          const b = birdAt(t),
            pin_ = pin("redwing", ...BEAK),
            got = cl((t - 795) / 20),
            blur = birdBlur(t);
          // its own colors a little brighter, and a thin light rim round all of it
          const BIRD = `
            if(uAl>0.){
              float round_=1.,sh=art(p-vec2(10.,15.),NOW,3.).a;
              for(int i=0;i<8;i++){
                float an=float(i)*.7854;
                round_=min(round_,art(p+vec2(cos(an),sin(an))*2.6,NOW,1.).a);
              }
              ov(b,vec3(.01,.01,.03),sh*uAl*.38);
              vec4 a=artB(p);
              ov(b,clamp((a.rgb-.45)*1.18+.52,0.,1.),a.a*uAl);
              b+=vec3(1.,.92,.72)*clamp(a.a-round_,0.,1.)*uAl*.62;
            }`;
          G2(
            "fcb",
            BIRD +
              `
              if(uAl>0.){
                // its eye
                float r=length(p-uWas.xy);
                b+=vec3(1.4)*exp(-sq(length(p-uWas.xy-vec2(-1.,-1.))/1.4))*uAl;
              }
              // what it tore off and takes with it
              if(uK1>0.&&uAl>0.){
                vec2 w=(p-uQ.xy-vec2(6.,11.))*rot(.5+.12*sin(t*.02));
                float d=max(abs(w.x)-22.,abs(w.y)-14.)+(ns(w*.2+3.)-.5)*10.;
                ov(b,vec3(.03,.02,.02),smoothstep(4.,1.,d)*uAl*uK1*.9);
                vec3 scrap=mix(vec3(.98,.95,.86),vec3(.75,.16,.13),step(4.,w.y));
                scrap*=1.-.35*step(abs(w.y+3.),1.3)*step(abs(w.x+3.),14.)
                  -.35*step(abs(w.y-2.5),1.)*step(abs(w.x+6.),11.);
                ov(b,scrap,smoothstep(1.,-1.,d)*uAl*uK1);
              }`,
            t,
            {
              art: "redwing",
              pin: pin_,
              at: birdAt,
              al: birdAl(t),
              blur,
              q: [b.x, b.y, 0, 0],
              was: [...pt("redwing", b, pin_, 293, 162), 0, 0],
              k1: got,
            },
          );
        }
      },
    };
  }
  return o;
}
