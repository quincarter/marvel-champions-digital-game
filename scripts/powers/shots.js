/** Powers of shots, speed and tricks: guns, wings, fireworks and smoke. */

export function shots(kit) {
  const { G, F, G2, SHK, FLASH, frame, pin, pt, stand, cl, lerpA, fx, at2, SPARKS, RING } = kit;
  const blur = () => Math.max(18, frame.gap);
  const ease = (u) => 1 - Math.pow(1 - cl(u), 3);
  /** Gone `d` ms after `q`, and nothing before it: a kick, a flash of the figure. */
  const decay = (t, q, d) => (t < q ? 0 : Math.exp(-(t - q) / d));
  /** Marks fade out inside the card: one that ran to its edge would stop there in a straight line. */
  const EDGE = `b=mix(base(p),b,smoothstep(3.,22.,min(104.-abs(p.x-G.x),145.-abs(p.y-G.y))));`;
  /** The same for marks that reach far: a wider band, so no edge of it shows. */
  const EDGE_WIDE = `b=mix(base(p),b,smoothstep(5.,34.,min(104.-abs(p.x-G.x),145.-abs(p.y-G.y))));`;
  const on = (xy) => [G.x + xy[0], G.y + xy[1]];
  /** The light of a gun going off at `uQ.xy` towards `uQ.zw`, `uK1` ms ago, `uK2` large. */
  const MUZZLE = `
    {
      float q=uK1,W=uK2;
      if(q>=0.&&q<90.){
        vec2 d=normalize(uQ.zw-uQ.xy),u=p-uQ.xy;
        float a=1.-q/90.,x=dot(u,d),y=dot(u,vec2(-d.y,d.x)),r=length(u),an=atan(u.y,u.x);
        float cone=exp(-abs(y)/(3.+max(x,0.)*.22*ns(vec2(x*.12,uWas.x*9.))+2.))*smoothstep(-5.,7.,x)
          *exp(-max(x,0.)/(44.*W));
        float star=pow(ns(vec2(an*5.,uWas.x*7.)),3.)*3.;
        b+=fire(cone*2.2)*a;
        b+=(vec3(1.4,1.2,.8)*exp(-r*r/(170.*W))+vec3(1.,.55,.15)*(exp(-r/(13.*W))+star*exp(-r/(20.*W))*.7))*a*W;
      }
    }`;
  /** A round on its way from `uQ.xy` to `uQ.zw`, `uK1` ms since it left and `uK2` long on its way. */
  const TRACER = `
    {
      float k=uK1/uK2;
      if(k>0.&&k<1.7){
        vec2 h=uQ.xy,g=uQ.zw;
        vec2 e=seg(p,mix(h,g,clamp(k-.7,0.,1.)),mix(h,g,clamp(k,0.,1.)));
        float al=clamp((1.7-k)/.5,0.,1.);
        ov(b,vec3(1.,.5,.08),smoothstep(6.5,2.,e.x)*e.y*.75*al);
        b+=(vec3(1.7,1.5,1.)*exp(-e.x*e.x/11.)+vec3(1.,.5,.1)*exp(-e.x/9.)*.8)*smoothstep(0.,.55,e.y)*al;
      }
    }`;

  return { "maria-hill": mariaHill(), domino: domino(), rocket: rocket(), "star-lord": starLord() };

  /**
   * Maria Hill: a red dot wanders over what she points at and settles, and three shots go through one hole. Then her
   * team's dots come up round it, one after another, and their volley rips across.
   */
  function mariaHill() {
    const CHEST = [300, 400],
      MOUTH = [227, 142],
      PORT = [208, 190];
    const SHOTS = [-170, -80, 10];
    const OUT = 800;
    const AIM = [0, -8];
    const DOTS = [
      [-68, -96],
      [62, -104],
      [70, 34],
      [-72, 40],
      [36, 104],
      [-34, 112],
    ];
    const seen = (i) => 110 + i * 62;
    const arrives = (i) => 560 + i * 34;
    const at = (q) => {
      const u = cl((q + 560) / 250),
        k = ease(u),
        b = Math.pow(cl((q - OUT) / 320), 2);
      const kick = SHOTS.reduce((most, s) => most + decay(q, s, 55), 0);
      return {
        x: lerpA(F.x + 30, 292, k) - 13 * kick - 130 * b,
        y: lerpA(F.y - 10, 508, k) - Math.sin(Math.PI * u) * 30 + 5 * kick + 90 * b,
        s: lerpA(0.06, 0.285, k) * (1 - 0.4 * b),
        r: lerpA(0.08, 0.56, k) - 0.045 * kick + 0.012 * Math.sin(q / 150),
      };
    };
    const al = (q) => Math.min(cl((q + 560) / 90), 1 - cl((q - OUT - 60) / 230));
    /** Where the dot wanders, as the hand finds it. */
    const wander = (q) => {
      const left = 1 - ease((q + 440) / 210);
      return [G.x + AIM[0] + Math.sin(q / 31) * 62 * left, G.y + AIM[1] + Math.cos(q / 47) * 84 * left];
    };
    const DOT = (c, a) => `
      {
        float r=length(p-${c});
        ov(b,vec3(1.,.02,.02),smoothstep(6.5,4.,r)*${a});
        b+=(vec3(1.,.75,.7)*exp(-r*r/5.)+vec3(1.,.03,.02)*(exp(-r/6.)*.75+exp(-sq((r-13.)/1.6))*.5))*${a};
      }`;
    return {
      card(t) {
        if (t < -440) return;
        G2(
          "mhc",
          `
          {
            vec2 c=G+${at2(AIM)};
            ${SHOTS.map(
              (q, i) => `if(t>${fx(q + 40)}){
                dent(b,p,c,${fx(22 + i * 7)}*eo(P(${fx(q + 40)},${fx(q + 100)})),${fx(i + 2)},.75);
                hole(b,p,c+${at2(
                  [
                    [0, 0],
                    [6, -3],
                    [-2, 6],
                  ][i],
                )},(t-${fx(q + 40)})/1000.,${fx(i + 1)});
              }`,
            ).join("")}
            // one ragged hole, the three of them through it
            float op=P(${fx(SHOTS[0] + 40)},${fx(SHOTS[0] + 80)})*.6+P(${fx(SHOTS[2] + 40)},${fx(SHOTS[2] + 80)})*.4;
            vec2 d=p-c-vec2(1.,1.);
            float r=length(d)+(fbm(p*.13)-.5)*11.,e=r-17.*op;
            if(op>0.){
              ov(b,vec3(.008),smoothstep(1.,-1.,e));
              b+=vec3(1.5,.55,.1)*exp(-abs(e-1.)/2.5)*(exp(-max(t-60.,0.)/420.)+.06);
            }
            ${DOTS.map((to, i) => {
              const q = arrives(i);
              return `if(t>${fx(q)}){
                dent(b,p,G+${at2(to)},18.*eo(P(${fx(q)},${fx(q + 60)})),${fx(i + 5)},.6);
                hole(b,p,G+${at2(to)},(t-${fx(q)})/1000.,${fx(i + 7)});
              }`;
            }).join("")}
          }`,
          t,
        );
        if (t < SHOTS[0] + 60)
          G2("mhd", DOT("uQ.xy", "uK1"), t, { q: [...wander(t), 0, 0], k1: 1 - cl((t - SHOTS[0] - 10) / 40) });
        if (t > seen(0) - 20)
          G2(
            "mht",
            DOTS.map((to, i) => {
              const q = seen(i);
              return `if(t>${fx(q)}&&t<${fx(arrives(i) + 20)}){
                float pop=1.+1.2*exp(-(t-${fx(q)})/45.);
                vec2 c=G+${at2(to)}+vec2(sin(t*.021+${fx(i)}),cos(t*.017+${fx(i * 2)}))*3.*exp(-(t-${fx(q)})/160.);
                ${DOT("c", "pop")}
              }`;
            }).join(""),
            t,
          );
      },
      over(t) {
        const pn = pin("mariahill", ...CHEST),
          A = at(t);
        const spot = (xy, B = A) => pt("mariahill", B, pn, ...xy);
        const muzzle = spot(MOUTH),
          aim = on(AIM);
        const lit = SHOTS.reduce((most, s) => Math.max(most, decay(t, s, 60)), 0);
        G2(
          "mho",
          SHK(12, 380) +
            `
            {
              // her sight, from the muzzle to the dot
              vec2 g=seg(p,uQ.xy,uQ.zw);
              b+=vec3(1.,.04,.03)*(exp(-g.x*g.x/2.2)*.8+exp(-g.x/5.)*.18)*uWas.x*(.25+.75*g.y);
              // and her team's, from far off
              ${DOTS.map((to, i) => {
                const q = seen(i);
                const from = [
                  [-560, -130],
                  [-300, -330],
                  [470, -250],
                  [-620, 150],
                  [500, 90],
                  [-420, 330],
                ][i];
                return `if(t>${fx(q)}&&t<${fx(arrives(i))}){
                  vec2 s=seg(p,G+${at2(from)},G+${at2(to)});
                  b+=vec3(1.,.05,.03)*(exp(-s.x*s.x/1.6)*.75+exp(-s.x/4.)*.14)*s.y*s.y*P(${fx(q)},${fx(q + 60)});
                }`;
              }).join("")}
            }
            if(uAl>0.)figure(b,p,vec3(1.35,.75,.35),uWas.yz,.08+uWas.w*.5);`,
          t,
          {
            art: "mariahill",
            pin: pn,
            at,
            blur: blur(),
            al: al(t),
            q: [...muzzle, ...wander(t)],
            was: [cl((t + 450) / 80) * (1 - cl((t - SHOTS[0] + 10) / 40)), ...muzzle, lit],
          },
        );
        SHOTS.forEach((q, i) => {
          const since = t - q;
          if (since < 0 || since > 520) return;
          const born = at(q + 10),
            from = spot(MOUTH, born),
            port = spot(PORT, born);
          G2(
            "mhm",
            `
            {
              // smoke off the muzzle
              float since=uK1;
              vec2 c=uQ.xy+vec2(since*.05,-since*.09),d=p-c;
              float R=9.+since*.11,n=fbm(d*.06+uWas.x*7.+vec2(0.,since*.004));
              ov(b,vec3(.78,.76,.74),smoothstep(R,R*.2,length(d)+(n-.5)*R*1.6)*.42*clamp(1.-since/430.,0.,1.));
              // the case, out of the side of it
              float s=since/1000.;
              vec2 o=uQ.zw+vec2(-150.-70.*uWas.x,-260.+30.*uWas.x)*s+vec2(0.,980.*s*s);
              vec2 u=rot(s*23.+uWas.x*2.)*(p-o),m=abs(u)-vec2(8.5,3.4);
              float e=max(m.x,m.y),y=u.y/3.4,al=1.-smoothstep(.34,.48,s);
              ov(b,vec3(.05,.03,0.),smoothstep(2.6,1.,e)*al);
              ov(b,vec3(.8,.55,.16)*(1.15-.8*y*y)+vec3(1.,.95,.7)*exp(-sq((y+.4)*4.))*.7,smoothstep(.8,-.4,e)*al);
            }`,
            t,
            { q: [...from, ...port], k1: since, was: [i, 0, 0, 0] },
          );
          const mouth = spot(MOUTH);
          G2("mhf", TRACER + MUZZLE.replace("float q=uK1,W=uK2;", "float q=uK1,W=1.25;"), t, {
            q: [...mouth, ...aim],
            k1: since,
            k2: 45,
            was: [i, 0, 0, 0],
          });
          if (since > 40)
            G2(
              "mhh",
              `
              {
                float q=uK1/1000.;
                b+=sparks(p,uQ.xy,q*2.2,uWas.x+3.,120.,vec3(1.,.75,.3),.35,240.);
                float r=length(p-uQ.xy);
                b+=vec3(1.4,1.1,.7)*exp(-r*r/700.)*exp(-q*40.);
              }`,
              t,
              { q: [...aim, 0, 0], k1: since - 40, was: [i, 0, 0, 0] },
            );
        });
        DOTS.forEach((to, i) => {
          const land = arrives(i),
            since = t - land + 60;
          if (since < 0 || t > land + 420) return;
          const c = on(to),
            from = [c[0] - 560, Math.max(40, c[1] - 180 + ((i * 97) % 100))];
          G2(
            "mhv",
            TRACER +
              `
              {
                float q=(uK1-uK2*.9)/1000.;
                if(q>0.){
                  b+=sparks(p,uQ.zw,q*1.6,uWas.x+11.,80.,vec3(1.,.72,.3),.5,300.);
                  float r=length(p-uQ.zw);
                  b+=vec3(1.4,1.05,.6)*exp(-r*r/900.)*exp(-q*26.);
                }
              }`,
            t,
            { q: [...from, ...c], k1: since, k2: 66, was: [i, 0, 0, 0] },
          );
        });
      },
    };
  }

  /**
   * Domino: she fires past her own ear without looking. The round goes off the table's edge twice, off the corner of
   * her card and back behind her into the middle of what she never aimed at, and then the dice come up sixes.
   */
  function domino() {
    const WAIST = [270, 400],
      MOUTH = [287, 190],
      PORT = [245, 200];
    const FIRE = -410;
    const at = (q) => {
      const u = cl((q + 560) / 140),
        k = ease(u),
        b = Math.pow(cl((q - 700) / 320), 2);
      const kick = decay(q, FIRE, 80);
      return {
        x: lerpA(F.x + 30, 318, k) - 11 * kick - 140 * b,
        y: lerpA(F.y - 10, 420, k) - Math.sin(Math.PI * u) * 30 + 4 * kick + 110 * b,
        s: lerpA(0.07, 0.3, k) * (1 - 0.4 * b),
        r: lerpA(-0.35, 0, k) - 0.05 * kick + 0.022 * Math.sin(q / 170),
      };
    };
    const al = (q) => Math.min(cl((q + 560) / 80), 1 - cl((q - 760) / 230));
    // off the top edge, off it again, off the edge below, off the corner of her own card, and home
    const BOUNCES = [
      [590, 68],
      [1004, 74],
      [905, 622],
      [234, 402],
    ];
    /** The round's way: each corner of it and when it is there. */
    const way = () => {
      const pn = pin("domino", ...WAIST);
      const points = [pt("domino", at(FIRE), pn, ...MOUTH), ...BOUNCES, [G.x, G.y]];
      const lengths = points.slice(1).map((p, i) => Math.hypot(p[0] - points[i][0], p[1] - points[i][1]));
      const all = lengths.reduce((a, b) => a + b, 0);
      let gone = 0;
      return points.map((p, i) => {
        if (i > 0) gone += lengths[i - 1];
        return [p, Math.round(FIRE + (gone / all) * -FIRE)];
      });
    };
    /** One die: `uQ` is where it stands on the table, how high and its size; `uWas` how far round and about what. */
    const die = (samples) => `
      {
        float h=uQ.w;
        // its shadow, on the table under it
        vec2 sd=(p-uQ.xy-vec2(9.+uQ.z*.25,h*.62+uQ.z*.1))/vec2(h*1.35+uQ.z*.18,h*.85+uQ.z*.1);
        ov(b,vec3(.01,.01,.03),smoothstep(1.25,.45,length(sd))*.55*uK1);
        vec2 c=uQ.xy-vec2(0.,uQ.z);
        if(length(p-c)<h*2.6){
          vec3 sum=vec3(0.);
          float cover=0.;
          vec3 d=normalize(vec3(0.,-.5,-.87)),up=vec3(0.,-.87,.5),right=vec3(1.,0.,0.);
          for(int s=0;s<${samples};s++){
            float back=float(s)/${samples}.;
            vec2 moved=c-uWas.zw*back;
            float th=uWas.x-uK2*back,yaw=uWas.y;
            // about an axis that lies on the table, then turned to how it comes to rest
            vec3 ax=normalize(vec3(-.45,.9,.25));
            mat3 K=mat3(0.,ax.z,-ax.y,-ax.z,0.,ax.x,ax.y,-ax.x,0.);
            mat3 R=mat3(1.)+sin(th)*K+(1.-cos(th))*K*K;
            mat3 Y=mat3(cos(yaw),sin(yaw),0.,-sin(yaw),cos(yaw),0.,0.,0.,1.);
            mat3 M=R*Y;
            vec2 off=p-moved;
            vec3 o=(right*off.x-up*off.y-d*150.)*M,v=d*M;
            float l=90.,e=1.;
            for(int i=0;i<48;i++){
              vec3 q=o+v*l;
              float dx=length(max(abs(q)-h*.76,0.))-h*.24;
              e=dx;
              if(dx<.25||l>220.)break;
              l+=dx;
            }
            if(e>1.3)continue;
            vec3 q=o+v*l;
            vec3 big=sign(q)*max(abs(q)-h*.76,0.);
            vec3 n=normalize(big);
            vec3 wn=M*n;
            vec3 a=abs(q);
            vec2 f;
            float face;
            if(a.z>=a.x&&a.z>=a.y){f=q.xy/h;face=q.z>0.?6.:1.;}
            else if(a.x>=a.y){f=q.yz/h;face=q.x>0.?5.:2.;}
            else{f=q.xz/h;face=q.y>0.?4.:3.;}
            vec2 g=abs(f);
            float pip=0.;
            if(mod(face,2.)>.5)pip=smoothstep(.2,.15,length(f));
            if(face>1.5){
              pip=max(pip,smoothstep(.2,.15,min(length(f-vec2(.46,.46)),length(f+vec2(.46,.46)))));
              if(face>3.5)pip=max(pip,smoothstep(.2,.15,min(length(f-vec2(.46,-.46)),length(f+vec2(.46,-.46)))));
              if(face>5.5)pip=max(pip,smoothstep(.2,.15,length(vec2(g.x-.46,f.y))));
            }
            vec3 lamp=normalize(vec3(-.45,-.35,.82));
            float li=.42+.66*max(dot(wn,lamp),0.);
            float sp=pow(max(dot(reflect(d,wn),lamp),0.),30.);
            vec3 col=vec3(.96,.93,.86)*li+vec3(sp)*.5;
            col=mix(col,vec3(.07,.05,.06)+vec3(sp)*.4,pip);
            float rim=1.-smoothstep(.3,.6,abs(dot(wn,-d)));
            col*=1.-rim*.25;
            float cv=smoothstep(1.3,.2,e);
            sum+=col*cv;
            cover+=cv;
          }
          if(cover>0.)ov(b,sum/cover,cover/${samples}.*uK1);
        }
      }`;
    /** Where die `i` is at `q`: rolling in, hopping lower each time, and still from `REST`. */
    const REST = 520;
    const dice = [
      { from: [-270, 10], to: [-48, 82], yaw: 0.28, turns: 11.5, start: 60, h: 34 },
      { from: [-255, 165], to: [52, 102], yaw: -0.42, turns: -10, start: 110, h: 34 },
    ];
    const roll = (d, q) => {
      const u = cl((q - d.start) / (REST - d.start)),
        k = 1 - Math.pow(1 - u, 2.2),
        hop = Math.abs(Math.sin(Math.pow(u, 0.8) * Math.PI * 2.5)) * 74 * Math.pow(1 - u, 1.6);
      return {
        x: G.x + lerpA(d.from[0], d.to[0], k),
        y: G.y + lerpA(d.from[1], d.to[1], k),
        z: hop,
        th: d.turns * Math.pow(1 - u, 2),
      };
    };
    return {
      card(t) {
        if (t < 0) return;
        G2(
          "doc",
          `
          {
            dent(b,p,G,34.*eo(P(0.,60.)),3.,1.);
            hole(b,p,G,t/1000.,2.);
            hole(b,p,G+vec2(4.,3.),t/1000.,5.);
            vec2 d=p-G;
            float r=length(d)+(fbm(p*.12)-.5)*9.,e=r-15.;
            ov(b,vec3(.006),smoothstep(1.,-1.,e));
            b+=vec3(1.5,.75,.2)*exp(-abs(e-1.)/2.6)*(exp(-t/380.)+.05);
          }`,
          t,
        );
      },
      over(t) {
        const pn = pin("domino", ...WAIST),
          A = at(t);
        const path = way();
        const muzzle = pt("domino", A, pn, ...MOUTH);
        const legs = path
          .slice(1)
          .map(([p, q], i) => {
            const [o, was] = path[i];
            return `{
              vec2 g=seg(p,${at2(o)},${at2(p)});
              float head=clamp((t-${fx(was)})/${fx(q - was)},0.,1.);
              if(head>0.){
                vec2 h=seg(p,${at2(o)},mix(${at2(o)},${at2(p)},head));
                float age=t-mix(${fx(was)},${fx(q)},h.y);
                float a=exp(-max(age,0.)/170.)*(1.-P(240.,420.));
                glow=max(glow,vec3(exp(-h.x*h.x/7.)*a,exp(-h.x/6.)*a,exp(-h.x*h.x/26.)*exp(-max(age,0.)/30.)));
              }
            }`;
          })
          .join("");
        G2(
          "doo",
          SHK(16, 400) +
            `
            {
              vec3 glow=vec3(0.);
              ${legs}
              float dim=smoothstep(0.,.5,glow.x+glow.y);
              ov(b,vec3(.5,.2,0.),glow.y*.45);
              b+=vec3(1.5,1.35,.95)*glow.x*1.15+vec3(1.,.55,.08)*glow.y*.8+vec3(1.4,1.25,.9)*glow.z;
            }
            {
              // the shot going off behind her head
              vec2 u=p-${at2(path[0][0])};
              float q=t-(${fx(FIRE)}),r=length(u),an=atan(u.y,u.x);
              if(q>=0.&&q<170.){
                float a=1.-q/170.;
                float spike=pow(ns(vec2(an*4.3,3.)),3.)*2.1+pow(ns(vec2(an*11.,7.)),4.)*1.2;
                float n=fbm(u*.07+vec2(q*.01,0.));
                float R=(30.+54.*spike)*(.7+.3*a);
                b+=fire(smoothstep(R,R*.15,r+(n-.5)*22.)*(1.25+.9*n))*a;
                b+=(vec3(1.4,1.3,1.)*exp(-r*r/520.)+vec3(1.,.55,.12)*exp(-r/36.)*.7)*a;
              }
            }
            if(uAl>0.)figure(b,p,vec3(1.3,.9,.45),uQ.xy,.06+uK1*.5);
            ` +
            path
              .slice(1, -1)
              .map(
                ([p, q], i) =>
                  RING(q, at2(p), "vec3(1.,.72,.25)", 40, 3, 240) +
                  `b+=sparks(p,${at2(p)},(t-(${fx(q)}))/1000.,${fx(i + 2)},65.,vec3(1.,.75,.3),.4,260.);
                   {float r=length(p-${at2(p)}),s=t-(${fx(q)});
                    b+=vec3(1.5,1.3,.85)*(exp(-r*r/260.)+exp(-r/18.)*.4)*exp(-max(s,0.)/70.)*step(0.,s);}`,
              )
              .join("") +
            SPARKS(0, 9, "vec3(1.,.72,.3)", 260) +
            RING(0, "G", "vec3(1.,.8,.4)", 150, 5, 360) +
            FLASH("vec3(1.5,1.2,.8)"),
          t,
          { art: "domino", pin: pn, at, blur: blur(), al: al(t), q: [...muzzle, 0, 0], k1: decay(t, FIRE, 90) },
        );
        // the case from the shot
        const since = t - FIRE;
        if (since > 0 && since < 520)
          G2(
            "dob",
            `
            {
              float s=uK1/1000.;
              vec2 o=uQ.xy+vec2(-170.,-220.)*s+vec2(0.,900.*s*s);
              vec2 u=rot(s*22.)*(p-o),m=abs(u)-vec2(8.,3.2);
              float e=max(m.x,m.y),y=u.y/3.2,al=1.-smoothstep(.36,.5,s);
              ov(b,vec3(.05,.03,0.),smoothstep(2.6,1.,e)*al);
              ov(b,vec3(.8,.55,.16)*(1.15-.8*y*y)+vec3(1.,.95,.7)*exp(-sq((y+.4)*4.))*.7,smoothstep(.8,-.4,e)*al);
            }`,
            t,
            { q: [...pt("domino", at(FIRE), pn, ...PORT), 0, 0], k1: since },
          );
        dice.forEach((d, i) => {
          if (t < d.start) return;
          const now = roll(d, t),
            before = roll(d, t - Math.min(34, blur()));
          const moving = Math.abs(now.th - before.th) + Math.abs(now.x - before.x) > 0.02;
          const samples = moving ? 6 : 1;
          G2(`dod${samples}`, die(samples), t, {
            q: [now.x, now.y, now.z, d.h],
            was: [now.th, d.yaw, now.x - before.x, now.y - now.z - (before.y - before.z)],
            k1: cl((t - d.start) / 60) * (1 - cl((t - 1180 - i * 40) / 200)),
            k2: now.th - before.th,
          });
          if (t > REST - 20 && t < REST + 260)
            G2(
              "dog",
              `
              {
                vec2 u=p-uQ.xy;
                float s=(t-(${fx(REST - 20)}))/280.,a=sin(3.1416*clamp(s,0.,1.));
                float r=length(u),star=exp(-abs(u.x)/1.6)*exp(-abs(u.y)/15.)+exp(-abs(u.y)/1.6)*exp(-abs(u.x)/15.);
                b+=vec3(1.4,1.2,.7)*(star+exp(-r*r/30.))*a;
              }`,
              t,
              { q: [now.x - d.h * 0.62, now.y - d.h * 0.95, 0, 0] },
            );
        });
      },
    };
  }

  /**
   * Rocket: the gun charges with a whine of light and throws him clean off his card. It blows one huge hole. He comes
   * back up from below to look at it, and the barrel, red hot, pops.
   */
  function rocket() {
    const BODY = [290, 340],
      MOUTH = [528, 156],
      BREECH = [240, 332];
    const FIRE = -60,
      POP = 930;
    const AWAY = 490;
    const at = (q) => {
      if (q < FIRE) {
        const u = cl((q + 560) / 220),
          k = ease(u),
          charge = cl((q + 380) / 320);
        return {
          x: lerpA(F.x + 40, 308, k) - 20 * charge * charge + Math.sin(q * 0.21) * 3.5 * charge,
          y: lerpA(F.y - 10, 428, k) - Math.sin(Math.PI * u) * 34 + Math.cos(q * 0.27) * 3 * charge,
          s: lerpA(0.07, 0.3, k),
          r: lerpA(-0.45, 0.06, k) + 0.05 * charge,
        };
      }
      if (q < AWAY) {
        const u = cl((q - FIRE - 70) / 500),
          k = 1 - Math.pow(1 - u, 1.8);
        return {
          x: 297 - 100 * k - 10 * decay(q, FIRE, 60),
          y: 428 - 120 * Math.sin(Math.PI * u) + 110 * u * u,
          s: 0.3 * (1 - 0.34 * u),
          r: 0.11 - 4.5 * Math.pow(u, 1.4),
        };
      }
      const k = ease((q - 520) / 210),
        flinch = cl((q - POP) / 90) * Math.exp(-Math.max(0, q - POP - 90) / 150),
        b = Math.pow(cl((q - 1360) / 300), 2);
      return {
        x: lerpA(420, 480, k) - 18 * flinch - 60 * b,
        y: lerpA(640, 500, k) + 10 * flinch + 100 * b + 4 * Math.sin(q / 160),
        s: 0.26,
        r: lerpA(-0.1, -0.46, k) - 0.12 * flinch,
      };
    };
    const al = (q) =>
      q < AWAY
        ? Math.min(cl((q + 560) / 80), 1 - cl((q - 310) / 150))
        : Math.min(cl((q - 520) / 120), 1 - cl((q - 1400) / 220));
    const HOLE = `
      {
        vec2 d=p-G;
        float op=eo(P(0.,90.));
        if(op>0.){
          float a=atan(d.y,d.x),r=length(d*vec2(1.,.9));
          float R=(66.+(ns(vec2(a*3.2,4.))-.5)*26.+(ns(vec2(a*9.,1.))-.5)*11.)*op;
          float cool=exp(-max(t-80.,0.)/520.);
          scorch(b,p,G,92.*op,exp(-t/400.),1.,vec3(1.,.44,.07));
          // through it: what is under the card, dark, the far wall of the tear catching the light
          ov(b,vec3(.012,.01,.014)+vec3(.05,.045,.05)*fbm(p*.05),smoothstep(R+1.,R-1.,r));
          float wall=smoothstep(R-15.,R,r)*smoothstep(R+1.,R-1.,r);
          ov(b,vec3(.33,.16,.08),wall*clamp(-dot(normalize(d+.01),vec2(-.4,-.9))+.35,0.,1.));
          b+=vec3(1.6,.62,.1)*exp(-abs(r-R)/3.6)*(.18+cool*1.25)*(.55+.9*ns(vec2(a*14.,t*.006)));
          // the card peeled back round it in points, each lit on one side
          const float N=9.;
          float sector=floor((a/TAU+.5)*N);
          for(float j=-1.;j<=1.;j++){
            float id=mod(sector+j,N),mid=((id+.5+(h1(id+3.)-.5)*.6)/N-.5)*TAU;
            vec2 e=vec2(cos(mid),sin(mid)),n=vec2(-e.y,e.x);
            float R0=61.*op/length(e*vec2(1.,.9));
            float len=(13.+30.*h1(id+9.))*op,wide=(11.+13.*h1(id+5.))*op;
            float x=dot(d,e)-R0+5.,y=dot(d,n)-(h1(id+1.)-.5)*x*.5;
            float k=x/len;
            if(k>-.15&&k<1.){
              float w=wide*(1.-clamp(k,0.,1.))*(1.+(ns(vec2(k*9.,id))-.5)*.5);
              float in_=smoothstep(w+1.,w-1.,abs(y))*smoothstep(-.15,0.,k);
              // its shadow on the card
              vec2 q=d-vec2(7.,11.);
              float xs=(dot(q,e)-R0+5.)/len,ys=dot(q,n);
              ov(b,vec3(0.),smoothstep(wide*(1.-xs)+5.,wide*(1.-xs)-4.,abs(ys))*step(0.,xs)*step(xs,1.)*.5*(1.-in_));
              float li=clamp(.5+dot(e*.8+n*sign(y)*.5,vec2(-.5,-.85))*.55,0.,1.);
              vec3 paper=mix(vec3(.2,.16,.13),vec3(.92,.86,.72),li)*(.8+.35*fbm(p*.11+id));
              paper=mix(paper,vec3(.09,.05,.03),smoothstep(.55,.0,k)*.75);
              paper+=vec3(1.4,.5,.06)*exp(-max(k,0.)*9.)*(cool*1.2+.12);
              paper*=.75+.5*smoothstep(0.,w*.6,abs(y))*.6+.2*step(0.,y);
              ov(b,paper,in_);
              b+=vec3(1.,.9,.7)*exp(-abs(abs(y)-w)/1.2)*smoothstep(.1,.6,k)*li*.5*step(k,1.);
              b+=vec3(1.5,.55,.08)*exp(-sq((k-1.)*len/5.))*exp(-y*y/9.)*cool;
            }
          }
          // cracks running on from it
          float cr=0.;
          for(int i=0;i<9;i++){
            float f=float(i),g=TAU*(f+.7*h1(f+40.))/9.,L=R+24.+46.*h1(f+50.);
            vec2 e=vec2(cos(g),sin(g));
            float x=dot(d,e),y=dot(d,vec2(-e.y,e.x))+(ns(vec2(x*.09,f))-.5)*15.;
            cr=max(cr,smoothstep(3.*(1.-x/L)+.4,.2,abs(y))*step(R+2.,x)*step(x,L));
          }
          ov(b,vec3(.015),cr*.85);
        }
      }`;
    return {
      card(t) {
        if (t < 0) return;
        G2("roc", HOLE + EDGE_WIDE, t);
      },
      over(t) {
        const pn = pin("rocket", ...BODY),
          A = at(t);
        const muzzle = pt("rocket", A, pn, ...MOUTH),
          breech = pt("rocket", A, pn, ...BREECH);
        const charge = t < FIRE ? cl((t + 400) / 340) : 0;
        const hot = t > AWAY ? cl((t - 640) / (POP - 640)) * (1 - cl((t - POP) / 60)) : 0;
        G2(
          "roo",
          SHK(30, 460) +
            `
            {
              // smoke out of the hole, going up
              if(t>30.){
                float s=t-30.;
                for(int i=0;i<9;i++){
                  float f=float(i),k=fract(s/720.+h1(f+2.)),born=s-k*720.;
                  if(born<0.)continue;
                  vec2 c=G+vec2((h1(f)-.5)*80.+sin(k*5.+f)*22.,16.-k*190.),q=p-c;
                  float R=18.+k*40.,n=fbm(q*.035+f*9.+vec2(0.,s*.0016));
                  float al=smoothstep(R,R*.15,length(q)+(n-.5)*R*1.8)*smoothstep(0.,.12,k)*(1.-k);
                  ov(b,mix(vec3(.14,.13,.14),vec3(.62,.58,.56),smoothstep(.3,.75,n)),
                    al*.62*(1.-P(1200.,1560.)));
                }
              }
            }
            if(uAl>0.)figure(b,p,vec3(1.4,.9,.35),uQ.xy,.06+uK1*.9+uK2*.5);
            `,
          t,
          {
            art: "rocket",
            pin: pn,
            at,
            blur: blur(),
            al: al(t),
            q: [...muzzle, ...breech],
            k1: charge,
            k2: t < AWAY ? decay(t, FIRE, 120) : hot,
          },
        );
        if (t > -420 && t < FIRE)
          G2(
            "rog",
            `
            {
              vec2 c=uQ.xy;
              float k=uK1,r=length(p-c);
              vec3 col=vec3(1.2,.72,.2);
              b+=gather(p,c,k*.98,col)*1.5;
              // the whine: rings drawn in, faster and faster
              for(int i=0;i<4;i++){
                float q=fract(pow(k,2.)*7.+float(i)/4.),R=110.*(1.-q)+14.;
                b+=col*exp(-sq((r-R)/2.2))*q*k*1.1;
              }
              b+=col*exp(-r/(8.+30.*k))*k*(.75+.25*sin(t*(.05+.09*k)));
              b+=vec3(1.4,1.35,1.1)*exp(-r*r/(50.+420.*k*k))*k;
              for(int i=0;i<3;i++){
                float a=float(i)*2.1+floor(t/40.)*1.7;
                vec2 e=c+vec2(cos(a),sin(a))*(30.+44.*k);
                b+=bolt(p,c,e,float(i)*5.,16.,1.,col)*k*.65;
              }
              vec2 g=seg(p,c,uQ.zw);
              b+=col*exp(-g.x/9.)*exp(-sq((g.y-fract(k*3.))*5.))*k*1.3;
            }`,
            t,
            { q: [...muzzle, ...breech], k1: charge },
          );
        if (t >= FIRE && t < 300) {
          const from = pt("rocket", at(FIRE - 1), pn, ...MOUTH);
          G2(
            "ros",
            `
            {
              vec3 col=vec3(1.25,.66,.14);
              float hd=P(${fx(FIRE)},0.),tl=ei(P(20.,190.));
              if(tl<1.){
                b+=beam(p,uQ.xy,G,22.*(1.+.4*exp(-max(t,0.)/70.)),hd,tl,col,2.)
                  *smoothstep(0.,40.,length(p-uQ.xy));
                // its thick hot body, round at both ends
                vec2 bg=seg(p,mix(uQ.xy,G,tl),mix(uQ.xy,G,hd));
                float bn=fbm(vec2(p.x*.03-t*.03,p.y*.07));
                b+=fire(smoothstep(52.,6.,bg.x+(bn-.5)*34.)*(1.1+.7*bn))*(1.-tl)*hd;
                vec2 c=mix(uQ.xy,G,hd);
                float r=length(p-c);
                b+=(vec3(1.4,1.3,1.)*exp(-r*r/1500.)+col*exp(-r/52.))*(1.-P(0.,80.));
              }
              {
                // the blast at the muzzle
                vec2 u=p-uQ.xy;
                float q=t-(${fx(FIRE)}),r0=length(u),an=atan(u.y,u.x),a=exp(-q/80.);
                float n=fbm(u*.03-vec2(q*.012,0.));
                float R=72.+70.*pow(ns(vec2(an*4.,5.)),3.);
                b+=fire(smoothstep(R,R*.1,r0+(n-.5)*50.)*(1.+.9*n))*a*(1.-P(40.,130.));
                b+=(vec3(1.4,1.3,1.)*exp(-r0*r0/2400.)+col*exp(-r0/60.)*.6)*a*(1.-P(40.,130.));
              }
              float r=length(p-uQ.xy),s=t-(${fx(FIRE)});
              b+=col*exp(-sq((r-s*1.1)/9.))*exp(-s/90.);
            }`,
            t,
            { q: [...from, 0, 0] },
          );
        }
        if (t >= 0 && t < 900)
          G2(
            "roh",
            `
            li=boom(p,G,s,150.,vec3(1.2,.7,.2),true,sm,sd);
            ov(b,mix(vec3(.06),vec3(.5,.45,.4),sd),sm*.4);
            b+=li*.8;
            b+=sparks(p,G,s,4.,190.,vec3(1.,.66,.2),.75,340.);
            rocks(b,p,G,s,5.,16.,vec3(.86,.8,.66),vec3(.28,.22,.18),1.-P(380.,620.));
            ` +
              FLASH("vec3(1.6,1.3,.9)") +
              RING(0, "G", "vec3(1.2,.75,.3)", 190, 7, 420),
            t,
          );
        if (t > 620 && t < 1600)
          G2(
            "rop",
            `
            {
              vec2 c=uQ.xy;
              float hot=uK1,since=uK2,r=length(p-c);
              // red hot
              b+=vec3(1.,.16,.02)*(exp(-r*r/900.)*1.5+exp(-r/30.)*.6)*hot*(.8+.2*sin(t*.07));
              b+=vec3(1.,.55,.1)*exp(-r*r/200.)*hot*hot;
              vec2 g=seg(p,c,mix(c,uQ.zw,.4));
              b+=vec3(1.,.2,.02)*exp(-g.x/10.)*(1.-g.y)*hot*.6;
              if(since>=0.){
                float s2=since/1000.,sm2,sd2;
                vec3 li2=boom(p,c,s2,84.,vec3(1.),true,sm2,sd2);
                ov(b,mix(vec3(.05,.04,.04),vec3(.3,.27,.26),sd2),sm2*.9);
                b+=li2*.95;
                b+=sparks(p,c,s2,8.,220.,vec3(1.,.68,.2),.55,380.);
                rocks(b,p,c,s2,12.,9.,vec3(.55,.53,.58),vec3(.2,.19,.23),1.-smoothstep(.3,.52,s2));
                float q=length(p-c);
                b+=vec3(1.5,1.2,.7)*exp(-q*q/3200.)*exp(-s2*22.);
                // and the soot that is left, curling up
                for(int i=0;i<6;i++){
                  float f=float(i),k=clamp(s2*1.5-f*.07,0.,1.);
                  vec2 o=c+vec2((h1(f+4.)-.5)*50.+k*18.,-k*(60.+70.*h1(f+7.))),d=p-o;
                  float R=10.+k*30.,n=fbm(d*.045+f*5.);
                  ov(b,vec3(.07,.06,.065),smoothstep(R,R*.2,length(d)+(n-.5)*R*1.7)*(1.-k)*step(.001,k)*.85);
                }
              }
            }`,
            t,
            {
              q: [...pt("rocket", at(t), pn, ...MOUTH), ...pt("rocket", at(t), pn, ...BREECH)],
              k1: hot,
              k2: t - POP,
            },
          );
      },
    };
  }

  /**
   * Star-Lord: up on his boots, he plays the two element guns to a beat, fire, ice, lightning and wind, each on its own
   * quarter of what he shoots, with the light behind him jumping to every one. Then the drop: all four at once.
   */
  function starLord() {
    const BELT = [290, 390],
      UPPER = [400, 148],
      LOWER = [534, 214],
      BOOTS = [
        [338, 520],
        [374, 512],
      ];
    const BEATS = [-390, -280, -170, -60];
    const FLY = 70,
      DROP = 190;
    const COLOURS = ["vec3(1.35,.46,.05)", "vec3(.4,.85,1.4)", "vec3(1.2,1.,.2)", "vec3(.35,1.25,.62)"];
    const FIRE_C = COLOURS[0],
      ICE_C = COLOURS[1],
      SPARK_C = COLOURS[2],
      WIND_C = COLOURS[3];
    const QUARTERS = [
      [-46, -74],
      [48, -72],
      [-48, 76],
      [46, 74],
    ];
    const S = stand(306, 402, 0.272, { d: 190, out: 780 });
    const at = (q) => {
      const a = S.at(q);
      const kick = BEATS.reduce((most, s) => most + decay(q, s, 60), 0) + 1.8 * decay(q, DROP - FLY, 110);
      const up = 44 * (1 - ease((q + 480) / 420));
      return {
        ...a,
        x: a.x - 12 * kick,
        y: a.y + up + 4 * kick + 6 * Math.sin(q / 190),
        r: a.r - 0.035 * kick,
      };
    };
    const al = (q) => S.al(q);
    const beatAt = (t) => [...BEATS, DROP - FLY].reduce((most, q) => Math.max(most, decay(t, q, 120)), 0);
    /** A burn, frost, a forked burn and the cuts of a whirlwind, each round its own `c`. */
    const FIRE_MARK = (c, q) => `
      if(t>${fx(q)}){
        float op=eo(P(${fx(q)},${fx(q + 90)})),since=t-(${fx(q)});
        scorch(b,p,${c},50.*op,exp(-since/620.)+.12,1.,${FIRE_C});
        vec2 d=p-${c};
        float n=fbm(p*.07),r=length(d)+(n-.5)*34.;
        ov(b,vec3(.03,.012,.004),smoothstep(30.,14.,r)*op*.9);
        b+=vec3(1.5,.42,.03)*pow(rdg(p*.085),7.)*smoothstep(46.,8.,r)*op*(exp(-since/700.)+.35);
      }`;
    const ICE_MARK = (c, q) => `
      if(t>${fx(q)}){
        float op=eo(P(${fx(q)},${fx(q + 130)}));
        vec2 d=p-${c};
        float r=length(d),an=atan(d.y,d.x);
        float n=fbm(p*.06);
        float R=46.*op+(n-.5)*22.;
        float body=smoothstep(R,R*.5,r);
        vec2 cell=p*.085;
        vec2 ip=floor(cell),fp=fract(cell);
        float m1=9.,m2=9.;
        for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
          vec2 o=vec2(i,j),w=o+h22(ip+o)-fp;
          float e=dot(w,w);
          if(e<m1){m2=m1;m1=e;}else if(e<m2)m2=e;
        }
        float edge=smoothstep(.16,.02,sqrt(m2)-sqrt(m1));
        ov(b,mix(vec3(.5,.74,.95),vec3(.93,.98,1.),smoothstep(.3,.75,n)),body*.82);
        b+=vec3(.5,.7,.9)*edge*body*.6;
        // needles of frost out from it
        float k=floor(an/TAU*22.),f=fract(an/TAU*22.)-.5;
        float L=R+6.+18.*h1(k+7.);
        float needle=smoothstep(.34,.05,abs(f))*smoothstep(L,L*.55,r)*smoothstep(R*.5,R*.8,r)*op;
        ov(b,vec3(.86,.95,1.),needle*.9);
        b+=vec3(.6,.85,1.2)*exp(-abs(r-R)/5.)*.25*op;
      }`;
    const SPARK_MARK = (c, q) => `
      if(t>${fx(q)}){
        float since=t-(${fx(q)});
        vec2 d=p-${c};
        float r=length(d);
        scorch(b,p,${c},40.*P(${fx(q)},${fx(q + 60)}),exp(-since/300.),1.,vec3(1.,.9,.3));
        ov(b,vec3(.09,.06,.025),smoothstep(46.,6.,r+(fbm(p*.08)-.5)*38.)*.6);
        float burn=0.,hot=0.;
        for(int i=0;i<8;i++){
          float f=float(i),g=TAU*(f+.6*h1(f+60.))/8.,L=36.+34.*h1(f+61.);
          vec2 e=vec2(cos(g),sin(g));
          float x=dot(d,e),y=dot(d,vec2(-e.y,e.x));
          y+=(ns(vec2(x*.11,f))-.5)*19.+(ns(vec2(x*.34,f+3.))-.5)*7.;
          float w=4.8*(1.-x/L)+.6;
          float in_=step(0.,x)*step(x,L);
          burn=max(burn,smoothstep(w,.2,abs(y))*in_);
          hot=max(hot,exp(-abs(y)/3.)*in_*(1.-x/L));
          float x2=x-L*.45,y2=y-x2*(h1(f+62.)>.5?.7:-.7);
          burn=max(burn,smoothstep(1.7,.2,abs(y2))*step(0.,x2)*step(x2,L*.4)*.9);
        }
        ov(b,vec3(.03,.018,.008),max(burn,smoothstep(11.,4.,r))*.95);
        b+=${SPARK_C}*hot*(exp(-since/380.)*.9+.16);
        b+=vec3(1.2,1.1,.8)*hot*hot*exp(-since/120.);
      }`;
    const WIND_MARK = (c, q) => `
      if(t>${fx(q)}){
        float op=eo(P(${fx(q)},${fx(q + 150)})),since=t-(${fx(q)});
        vec2 d=p-${c};
        float r=length(d)+(fbm(p*.06)-.5)*14.,an=atan(d.y,d.x);
        // scoured round and round: grooves along a spiral, a lip of each catching the light
        #define SCOUR(x) rdg(vec2(cos(x),sin(x))*2.3+vec2(r*.018,r*.006))
        float a=an-2.6*log(r+9.);
        float h=SCOUR(a),h2_=SCOUR(a+.16);
        float in_=smoothstep(58.*op,18.*op,r)*smoothstep(2.,10.,r)*step(.01,op);
        ov(b,vec3(.05,.11,.08),smoothstep(54.*op,6.,r)*.5*step(.01,op));
        ov(b,vec3(.005,.02,.012),smoothstep(.66,.86,h)*in_);
        b+=vec3(.85,1.,.92)*clamp((h2_-h)*3.2,0.,1.)*in_*.7;
        b+=${WIND_C}*smoothstep(.6,.95,h)*in_*(exp(-since/340.)*.8+.36);
        ov(b,vec3(.01,.02,.02),smoothstep(11.,5.,r)*op);
      }`;
    const MARKS = [FIRE_MARK, ICE_MARK, SPARK_MARK, WIND_MARK];
    return {
      card(t) {
        if (t < BEATS[0] + FLY) return;
        G2("slc", MARKS.map((mark, i) => mark(`(G+${at2(QUARTERS[i])})`, BEATS[i] + FLY)).join("") + EDGE_WIDE, t);
        if (t > DROP)
          G2(
            "sld",
            `
            {
              float op=eo(P(${fx(DROP)},${fx(DROP + 130)})),since=t-(${fx(DROP)});
              vec2 d=p-G;
              float r=length(d),an=atan(d.y,d.x);
              dent(b,p,G,40.*op,6.,1.);
              scorch(b,p,G,74.*op,exp(-since/500.),1.,vec3(1.,.8,.5));
              // a star of the four, turned as they struck
              float a=an-1.5*log(r/22.+.4);
              float k=mod(floor(a/TAU*4.+4.),4.);
              vec3 col=k<.5?${FIRE_C}:k<1.5?${ICE_C}:k<2.5?${SPARK_C}:${WIND_C};
              float n=fbm(p*.07),vein=pow(rdg(p*.075+3.),5.);
              float arm=pow(abs(sin(a*2.+(n-.5)*1.3)),1.6);
              float reach=(30.+70.*arm)*op+(n-.5)*40.;
              float in_=smoothstep(reach,reach*.45,r);
              ov(b,vec3(.05,.03,.035)+.07*n,in_*.75*op);
              b+=col*in_*(arm*(.12+.55*exp(-since/420.))+vein*(.55+.9*exp(-since/480.))*(.35+arm));
              b+=vec3(1.4,1.3,1.1)*exp(-r*r/420.)*exp(-since/200.);
              ov(b,vec3(.01),smoothstep(17.,13.,r+(fbm(p*.13)-.5)*8.)*op);
              b+=col*exp(-abs(r-16.)/3.)*op*(.35+exp(-since/400.));
            }` + EDGE,
            t,
          );
      },
      over(t) {
        const pn = pin("starlord", ...BELT),
          A = at(t);
        const spot = (xy, B = A) => pt("starlord", B, pn, ...xy);
        const playing = BEATS.reduce((n, q) => (t >= q ? n + 1 : n), 0);
        const beat = beatAt(t);
        const dropped = t >= DROP - FLY;
        const level = cl((t + 450) / 90) * (1 - cl((t - 620) / 260));
        // The light behind him: a bar for each band, jumping to every shot
        if (level > 0)
          G2(
            "sle",
            `
            {
              float x=(p.x-64.)/31.;
              float i=floor(x),f=fract(x)-.5;
              if(i>=0.&&i<17.){
                float beat=uK1,which=uWas.x,drop=uWas.y;
                float band=h1(i*3.1+which*17.+2.);
                float tall=(36.+250.*band*(.45+.55*sin(3.1416*(i+.5)/17.)))*(.22+.78*beat)
                  *(1.+.35*drop)+10.*ns(vec2(i,t*.02));
                float up=560.-p.y;
                float seg_=fract(up/17.);
                float block=smoothstep(.5,.34,abs(f))*smoothstep(.46,.3,abs(seg_-.5));
                float lit=step(0.,up)*step(floor(up/17.)*17.,tall);
                float k=drop>.5?mod(i,4.):which;
                vec3 col=k<.5?${FIRE_C}:k<1.5?${ICE_C}:k<2.5?${SPARK_C}:${WIND_C};
                float ends=smoothstep(0.,2.5,x)*smoothstep(17.,14.5,x);
                float al=block*lit*uK2*ends;
                ov(b,col*.42,al*(.5+.4*beat));
                b+=col*al*(.28+.6*beat);
                float top=exp(-abs(up-floor(tall/17.)*17.-14.)/3.)*smoothstep(.5,.3,abs(f));
                b+=mix(col,vec3(1.),.6)*top*uK2*ends*(.35+.6*beat);
                b+=col*exp(-abs(f)*5.)*exp(-sq(up/(tall*1.1+1.)))*step(-10.,up)*.14*beat*uK2*ends;
              }
            }`,
            t,
            { k1: beat, k2: level, was: [Math.max(0, playing - 1), dropped ? 1 : 0, 0, 0] },
          );
        // Flames from his boots, under him
        const boots = BOOTS.flatMap((xy) => spot(xy));
        G2(
          "slj",
          `
          {
            for(int i=0;i<2;i++){
              vec2 a=i==0?uQ.xy:uQ.zw,d=normalize(vec2(-.34,1.));
              vec2 u=p-a;
              float x=dot(u,d),y=dot(u,vec2(-d.y,d.x));
              float len=84.+30.*ns(vec2(t*.04,float(i)*7.))+40.*uK2;
              float W=9.+x*.12;
              float n=fbm(vec2(y*.09,x*.035-t*.024+float(i)*5.));
              float fl=exp(-sq(y/W)*1.6)*smoothstep(-22.,4.,x)*smoothstep(len,0.,x+(n-.5)*50.);
              b+=fire(fl*1.75*(.6+.8*n))*uK1;
              b+=vec3(1.,.55,.15)*exp(-length(u)/22.)*.55*uK1;
            }
          }`,
          t,
          { q: boots, k1: al(t), k2: beat },
        );
        const upper = spot(UPPER),
          lower = spot(LOWER);
        G2("slo", SHK(22, 480) + `if(uAl>0.)figure(b,p,uWas.xyz,uQ.xy,.06+uK1*.6);`, t, {
          art: "starlord",
          pin: pn,
          at,
          blur: blur(),
          al: al(t),
          q: [...(playing % 2 === 0 ? lower : upper), 0, 0],
          k1: beat,
          was: [
            ...[
              [1.4, 0.6, 0.2],
              [0.5, 0.9, 1.4],
              [1.3, 1.1, 0.3],
              [0.4, 1.3, 0.7],
            ][Math.max(0, playing - 1)],
            0,
          ],
        });
        // Each shot on its way, out of one gun and then the other
        BEATS.forEach((q, i) => {
          const since = t - q;
          if (since < 0 || since > 520) return;
          const from = spot(i % 2 === 0 ? UPPER : LOWER, at(since < FLY ? t : q + FLY)),
            to = on(QUARTERS[i]),
            col = COLOURS[i];
          const trail = [
            // a ball of fire with its tail
            `{
              float hd=clamp(k,0.,1.),tl=clamp(k*.9-.55,0.,1.);
              if(since<FLY+120.){
                float bt=clamp((since-30.)/130.,0.,1.),along=dot(p-uQ.xy,uQ.zw-uQ.xy)/dot(uQ.zw-uQ.xy,uQ.zw-uQ.xy);
                // its tail thins out softly, with no end to be seen
                b+=beam(p,uQ.xy,uQ.zw,19.,hd,bt,${FIRE_C},3.)*smoothstep(-.05,.4,along-bt);
                vec2 c=mix(uQ.xy,uQ.zw,hd);
                float r=length(p-c)+(fbm(p*.07-t*.01)-.5)*18.;
                b+=fire(exp(-sq(r/17.))*1.9)*(1.-smoothstep(FLY,FLY+60.,since));
              }
            }`,
            // a stream of shards of ice
            `{
              if(since<FLY+150.){
                vec2 d=normalize(uQ.zw-uQ.xy),n=vec2(-d.y,d.x);
                float D=length(uQ.zw-uQ.xy),x=dot(p-uQ.xy,d),y=dot(p-uQ.xy,n);
                float in_=smoothstep(D*clamp(since/FLY,0.,1.)+6.,D*clamp(since/FLY,0.,1.)-6.,x)
                  *smoothstep(D*clamp((since-70.)/100.,0.,1.)-10.,D*clamp((since-70.)/100.,0.,1.)+10.,x);
                b+=${ICE_C}*exp(-abs(y)/11.)*in_*.8+vec3(1.)*exp(-y*y/9.)*in_;
                for(int j=0;j<9;j++){
                  float f=float(j),s=clamp(since/FLY-f*.09,0.,1.);
                  if(s<=0.||s>=1.)continue;
                  vec2 c=mix(uQ.xy,uQ.zw,s)+n*(h1(f+70.)-.5)*30.;
                  vec2 u=vec2(dot(p-c,d),dot(p-c,n));
                  float e=abs(u.x)/17.+abs(u.y)/5.;
                  ov(b,mix(vec3(.45,.75,1.),vec3(1.),step(u.y,0.)),smoothstep(1.15,.85,e));
                  b+=${ICE_C}*exp(-e*2.)*.5;
                }
              }
            }`,
            // lightning
            `{
              if(since<FLY+130.){
                float a=1.-smoothstep(FLY+40.,FLY+130.,since);
                vec2 e=mix(uQ.xy,uQ.zw,clamp(since/FLY,.15,1.));
                for(int j=0;j<3;j++)b+=bolt(p,uQ.xy,e,float(j)*7.+3.,40.,j==0?2.6:1.2,${SPARK_C})*a*(j==0?1.:.55);
              }
            }`,
            // wind: rings that roll along, and the streaks in them
            `{
              if(since<FLY+200.){
                vec2 d=normalize(uQ.zw-uQ.xy),n=vec2(-d.y,d.x);
                float D=length(uQ.zw-uQ.xy),x=dot(p-uQ.xy,d),y=dot(p-uQ.xy,n),k2=since/FLY;
                for(int j=0;j<5;j++){
                  float s=k2-float(j)*.28;
                  if(s<=0.||s>=1.15)continue;
                  float R=10.+30.*s;
                  float e=length(vec2((x-D*min(s,1.))*3.1,y))-R;
                  b+=mix(${WIND_C},vec3(1.),.45)*exp(-abs(e)/3.6)*(1.-smoothstep(.85,1.15,s))*.95;
                }
                float st=smoothstep(.6,.9,ns(vec2(y*.13+sin(x*.03-t*.03)*2.,x*.012-t*.02)))*exp(-y*y/700.)
                  *step(0.,x)*step(x,D*clamp(k2,0.,1.))*(1.-smoothstep(FLY,FLY+160.,since));
                b+=${WIND_C}*st*.9;
              }
            }`,
          ][i];
          G2(
            `sls${i}`,
            `
            {
              const float FLY=${fx(FLY)};
              float since=uK1,k=since/FLY;
              ${trail}
              // the gun going off
              float a=exp(-since/60.);
              b+=flare(p,uQ.xy,46.,${col},a);
              // and where it lands
              float s2=(since-FLY)/1000.;
              if(s2>0.){
                b+=sparks(p,uQ.zw,s2,${fx(i + 4)},100.,${col},.45,240.);
                float r=length(p-uQ.zw);
                b+=mix(${col},vec3(1.),.5)*exp(-r*r/2200.)*exp(-s2*22.)*1.2;
                float e=clamp(s2/.28,0.,1.);
                b+=${col}*exp(-sq((r-eo(e)*78.)/4.))*pow(1.-e,1.5)*step(e,.999);
              }
            }`,
            t,
            { q: [...from, ...to], k1: since },
          );
          // what goes on burning, drifting and swirling over its quarter
          if (since > FLY)
            G2(
              `sla${i}`,
              [
                `{
                  vec2 u=p-uQ.xy;
                  float s=uK1,a=(1.-smoothstep(300.,470.,s));
                  float n=fbm(vec2(u.x*.07,u.y*.045+t*.006));
                  float x=u.x+(n-.5)*30.;
                  float fl=exp(-sq(x/(22.+u.y*.18)))*smoothstep(20.,0.,u.y)*smoothstep(-74.,0.,u.y+(n-.5)*70.);
                  b+=fire(fl*(n*1.9))*a*.85;
                }`,
                `{
                  vec2 u=p-uQ.xy;
                  float s=uK1,a=(1.-smoothstep(280.,470.,s));
                  float n=fbm(u*.035+vec2(s*.002,s*-.003));
                  ov(b,vec3(.8,.93,1.),smoothstep(70.,10.,length(u)+(n-.5)*60.)*a*.35);
                }`,
                `{
                  vec2 u=p-uQ.xy;
                  float s=uK1,a=(1.-smoothstep(180.,340.,s));
                  for(int j=0;j<3;j++){
                    float g=float(j)*2.1+floor(t/45.)*2.4;
                    b+=bolt(p,uQ.xy,uQ.xy+vec2(cos(g),sin(g))*56.,float(j)*11.,13.,1.,${SPARK_C})*a*.6;
                  }
                }`,
                `{
                  vec2 u=p-uQ.xy;
                  float s=uK1,a=(1.-smoothstep(260.,470.,s));
                  float r=length(u),an=atan(u.y,u.x);
                  float st=smoothstep(.55,.9,ns(vec2(an*2.2-s*.02+r*.05,r*.11)))*exp(-sq((r-42.)/20.));
                  b+=mix(${WIND_C},vec3(1.),.4)*st*a*.9;
                }`,
              ][i],
              t,
              { q: [...to, 0, 0], k1: since - FLY },
            );
        });
        // The drop: both guns, all four colors, into the middle
        const out = t - (DROP - FLY);
        if (out >= 0 && t < 900) {
          const first = spot(UPPER, at(Math.min(t, DROP))),
            second = spot(LOWER, at(Math.min(t, DROP)));
          G2(
            "slx",
            `
            {
              float hd=P(${fx(DROP - FLY)},${fx(DROP)}),tl=ei(P(${fx(DROP + 30)},${fx(DROP + 180)}));
              if(tl<1.){
                float al=dot(p-uQ.xy,G-uQ.xy)/dot(G-uQ.xy,G-uQ.xy);
                float soft=smoothstep(-.05,.45,al-tl+.05*(1.-step(.001,tl)));
                b+=(beam(p,uQ.xy,G+vec2(-3.,-3.),25.,hd,tl,${FIRE_C},1.)
                  +beam(p,uQ.zw,G+vec2(4.,3.),25.,hd,tl,${ICE_C},5.))*.8*mix(1.,soft,smoothstep(0.,.12,tl));
                vec2 d=G-uQ.xy,n=normalize(vec2(-d.y,d.x));
                float along=clamp(dot(p-uQ.xy,d)/dot(d,d),0.,1.),wave=sin(along*19.-t*.045)*28.*sin(3.1416*along);
                vec2 g=seg(p+n*wave,uQ.xy,mix(uQ.xy,G,hd)),h=seg(p-n*wave,uQ.zw,mix(uQ.zw,G,hd));
                b+=${SPARK_C}*(exp(-g.x*g.x/14.)+exp(-g.x/9.)*.5)*(1.-tl);
                b+=${WIND_C}*(exp(-h.x*h.x/14.)+exp(-h.x/9.)*.5)*(1.-tl);
              }
              b+=flare(p,uQ.xy,70.,${FIRE_C},exp(-uK1/80.))+flare(p,uQ.zw,70.,${ICE_C},exp(-uK1/80.));
              float since=t-(${fx(DROP)});
              if(since>=0.){
                vec2 u=p-G;
                float r=length(u),an=atan(u.y,u.x),e=clamp(since/430.,0.,1.);
                float R=34.+eo(e)*150.;
                float a=an-2.1*log(r/30.+.4)+since*.006;
                float k=mod(floor(a/TAU*4.+4.),4.);
                vec3 col=k<.5?${FIRE_C}:k<1.5?${ICE_C}:k<2.5?${SPARK_C}:${WIND_C};
                float arm=pow(abs(sin(a*2.)),.8);
                float n=fbm(u*.03+vec2(since*.004,0.));
                float in_=smoothstep(R,R*.4,r+(n-.5)*60.);
                float life=(1.-e)*(1.-e);
                ov(b,col*.55,in_*arm*(1.-e)*.5);
                b+=col*in_*arm*(.25+1.5*n*n)*life*1.5;
                b+=vec3(1.5)*exp(-r*r/3600.)*exp(-since/110.);
                for(int i=0;i<4;i++){
                  float f=float(i),g=f*1.5708+.7;
                  vec3 c=i==0?${FIRE_C}:i==1?${ICE_C}:i==2?${SPARK_C}:${WIND_C};
                  b+=sparks(p,G+vec2(cos(g),sin(g))*18.,since/1000.,f+20.,150.,c,.65,240.);
                  b+=c*exp(-sq((r-eo(e)*(120.+f*24.))/3.5))*life;
                }
              }
            }`,
            t,
            { q: [...first, ...second], k1: out },
          );
        }
      },
    };
  }
}
