/** Powers of light and energy: what the gems, hands and eyes of these heroes give off. */

export function energy(kit) {
  const { G, F, G2, SHK, FLASH, frame, pin, pt, stand, cl, lerpA, fx, at2, SPARKS } = kit;
  const GOLD = "vec3(1.25,.82,.16)";

  /**
   * Vision: he comes up through his card as a ghost, makes himself dense from the feet up, and the gem in his forehead
   * burns its own shape through what he looks at with one thin ray. Then he lets go of his mass and sinks away.
   */
  const vision = (() => {
    const BROW = [424, 144];
    const HOLD = 400;
    const S = stand(330, 306, 0.262, { d: 300, out: 690 });
    // He is pushed back a little for as long as the ray burns.
    const at = (q) => {
      const a = S.at(q);
      const push = 9 * Math.max(0, Math.min(1, (q + 60) / 60)) * (1 - Math.max(0, Math.min(1, (q - HOLD) / 200)));
      return { ...a, x: a.x - push, y: a.y + push * 0.3 };
    };
    return {
      card(t) {
        if (t < 0) return;
        G2(
          "visc",
          `
          {
            vec2 d=p-G;
            float on=1.-P(880.,1320.),R=68.*(.25+.75*eo(P(0.,${fx(HOLD)})))*P(0.,40.);
            float n=fbm(p*.05),n2=fbm(p*.16+4.),r=abs(d.x)*1.45+abs(d.y)+(n-.5)*20.+(n2-.5)*9.;
            float hot=exp(-max(t-${fx(HOLD - 60)},0.)/330.),e=r-R;
            // soot, fading out well inside the card
            ov(b,vec3(.07,.04,.02),smoothstep(46.,0.,e)*.78*on);
            // what is left of the card at the rim, lit from below
            ov(b,vec3(.2,.1,.03),smoothstep(7.,2.,e)*on);
            // through it: dark, with embers that go out
            ov(b,vec3(.012,.008,.01),smoothstep(1.,-3.,e)*on);
            float em=pow(ns(p*.13+vec2(0.,t*.002)),5.)*smoothstep(0.,-14.,e);
            b+=(vec3(1.6,1.25,.7)*exp(-e*e/7.)+${GOLD}*exp(-abs(e)/7.)*.9+vec3(1.,.3,.04)*(em*2.+exp(-abs(e)/18.)*.5))
              *(hot+.1)*on;
          }`,
          t,
        );
      },
      over(t) {
        const A = at(t);
        G2(
          "viso",
          SHK(16, 420) +
            `
          {
            // How dense he is: it rises through him from the feet, and leaves him the same way
            vec4 a=artB(p);
            float up=(p.y-uQ.y)/(uX[NOW].z*1000.);
            float w=mix(1.25,-.45,P(-350.,-150.)),v=mix(1.25,-.45,P(520.,720.));
            float k=smoothstep(w-.16,w+.16,up)*(1.-smoothstep(v-.16,v+.16,up));
            float edge=exp(-sq((up-w)/.07))+exp(-sq((up-v)/.07));
            float sh=art(p-vec2(16.,26.),NOW,5.).a;
            ov(b,vec3(.01,.01,.03),sh*.5*uAl*k);
            vec2 l=normalize(uQ.xy-p+.01);
            float near=exp(-length(uQ.xy-p)/150.),glow=P(-330.,-60.)*(1.-P(${fx(HOLD)},${fx(HOLD + 200)}));
            float rim=clamp(a.a-art(p+l*7.,NOW,3.).a,0.,1.);
            float thin=clamp(a.a-art(p,NOW,4.5).a*.9,0.,1.);
            vec3 solid=a.rgb*(1.+${GOLD}*near*glow*.45)+${GOLD}*rim*glow*(.15+near*.8);
            float lum=dot(a.rgb,vec3(.35,.5,.15));
            vec3 ghost=a.rgb*.3+vec3(.35,.95,.55)*(lum*.5+thin*.9);
            b=b*(1.-a.a*uAl*mix(.3,1.,k))+mix(ghost*.75,solid,k)*uAl+vec3(.95,1.1,.35)*edge*a.a*uAl*.5;
          }` +
            `b+=gather(p,uQ.xy,P(-430.,-70.),${GOLD})*uAl;` +
            `
          {
            // The ray: a white thread in a narrow sheath of gold, with light running along it
            float hd=P(-70.,0.),tl=ei(P(${fx(HOLD)},${fx(HOLD + 90)}));
            float on=P(-340.,-60.)*(1.-P(${fx(HOLD)},${fx(HOLD + 170)}));
            vec2 o=uQ.xy,q=p-o,d=normalize(G-o);
            float L=length(G-o),x=dot(q,d),y=abs(dot(q,vec2(-d.y,d.x))),u=x/L;
            float in_=smoothstep(tl-.01,tl+.01,u)*smoothstep(hd+.006,hd-.006,u)*step(.001,hd)*step(tl,.999);
            float run=.7+.6*ns(vec2(x*.03-t*.12,3.)),th=1.+.7*exp(-max(t,0.)/70.);
            b+=(vec3(1.7,1.6,1.3)*exp(-sq(y/(3.1*th)))+${GOLD}*(exp(-y/(5.*th))+exp(-y/24.)*.22)*run)*in_;
            // the gem itself, and its glare: a long thin star
            float r=length(q),g=abs(q.x)*1.45+abs(q.y);
            b+=(vec3(1.6,1.45,1.)*smoothstep(16.,8.,g)+${GOLD}*exp(-g/11.)*.9+${GOLD}*exp(-r/38.)*.4)*on*uAl;
            b+=vec3(1.3,1.05,.5)*(exp(-abs(q.y)/1.8)*exp(-abs(q.x)/64.)+exp(-abs(q.x)/1.8)*exp(-abs(q.y)/30.))*on*uAl;
            // where it burns
            float f=hd*(1.-P(${fx(HOLD)},${fx(HOLD + 120)}))*step(0.,t),c=length(p-G);
            b+=(vec3(1.6,1.45,1.1)*exp(-c*c/150.)+${GOLD}*(exp(-c/17.)*.9+exp(-c*c/3200.)*.28))
              *f*(.85+.3*ns(vec2(t*.05,1.)));
          }
          {
            // the blow goes out in the gem's shape
            float e=P(0.,430.);
            if(e>0.&&e<1.){
              float m=abs(p.x-G.x)*1.45+abs(p.y-G.y)-eo(e)*190.;
              b+=${GOLD}*(exp(-sq(m/5.))+.3*exp(-abs(m)/20.))*pow(1.-e,1.5)*1.1;
            }
          }` +
            SPARKS(0, 1, GOLD, 240) +
            SPARKS(130, 2, GOLD, 210) +
            SPARKS(270, 3, GOLD, 230) +
            FLASH("vec3(1.5,1.3,.9)"),
          t,
          {
            art: "vision",
            pin: pin("vision", ...BROW),
            at,
            blur: Math.max(18, frame.gap),
            al: S.al(t),
            q: [A.x, A.y, 0, 0],
          },
        );
      },
    };
  })();

  /**
   * Nova: a human rocket. He lights up over his card and goes helmet and fist first straight through what he hits with
   * a blue and gold comet behind him, and is gone past it while the comet still hangs there. He goes so fast that he
   * burns clean through: the hole left is the shape of his helmet, its edge molten and slowly cooling.
   */
  const nova = (() => {
    const HEAD = [318, 330];
    const FROM = [268, 436];
    const way = [G.x - FROM[0], G.y - FROM[1]];
    const dir = [way[0] / Math.hypot(...way), way[1] / Math.hypot(...way)];
    const DIR = at2(dir);
    const past = (d) => [G.x + dir[0] * d, G.y + dir[1] * d];
    const GOLDEN = "vec3(1.35,.86,.12)",
      BLUE = "vec3(.12,.5,1.5)";
    const at = (q) => {
      let x, y, s;
      if (q < -370) {
        const u = cl((q + 540) / 130),
          k = 1 - Math.pow(1 - u, 3),
          // He draws back before he goes
          wind = Math.sin(Math.PI * cl((q + 450) / 80)) * 24;
        x = lerpA(F.x + 40, FROM[0], k) - dir[0] * wind;
        y = lerpA(F.y - 30, FROM[1], k) - dir[1] * wind;
        s = lerpA(0.06, 0.232, k);
      } else if (q < 0) {
        const k = Math.pow((q + 370) / 370, 1.35);
        x = lerpA(FROM[0], G.x, k);
        y = lerpA(FROM[1], G.y, k);
        s = lerpA(0.232, 0.25, k);
      } else {
        // Through it: a moment in the blow, and away
        const u = cl(q / 380),
          d = 40 * cl(q / 70) + 215 * Math.pow(cl((q - 70) / 310), 1.3);
        [x, y] = past(d);
        s = lerpA(0.25, 0.09, Math.pow(u, 1.4));
      }
      return { x, y, s, r: 0.62 + 0.025 * Math.sin(q / 40) };
    };
    const al = (q) => Math.min(cl((q + 540) / 70), 1 - cl((q - 200) / 170));
    // Where his helmet is burnt through, upright so that it is known at once
    const BURN = { x: G.x, y: G.y - 2, s: 0.275, r: 0.1 };
    return {
      card(t) {
        if (t < -20) return;
        G2(
          "novc",
          `
          {
            vec2 dr=${DIR};
            float on=1.-P(1120.,1560.),op=P(-20.,60.);
            float hot=exp(-max(t-150.,0.)/640.);
            gouge(b,p,G-dr*140.,G+dr*140.,9.*op,op*1.15,hot*.6,vec3(1.,.5,.08),on);
            // the card charred round it
            scorch(b,p,G+vec2(0.,6.),83.*op,0.,on*.62,vec3(0.));
            // the shape of his helmet, its edge eaten and running
            vec2 w=p+(vec2(fbm(p*.05),fbm(p*.05+5.))-.5)*6.;
            float a=art(w,NOW,1.).a;
            // how near the hole: looked for all round, as its picture ends close to it
            float near=0.,far=0.;
            for(int i=0;i<10;i++){
              vec2 o=vec2(cos(float(i)*.6283),sin(float(i)*.6283));
              near+=art(w+o*6.,NOW,2.).a;
              far+=art(w+o*17.,NOW,3.).a;
            }
            near/=10.;
            far/=10.;
            float hole=smoothstep(.35,.65,a),out_=1.-hole;
            float soot=(ns(p*.13)-.5)*.3+(fbm(p*.04)-.5)*.5;
            ov(b,vec3(.14,.07,.03),smoothstep(0.,.2,far+soot*.4*far)*out_*.72*on*op);
            ov(b,vec3(.022,.011,.01),smoothstep(0.,.35,near+soot*.5*near)*out_*.95*on*op);
            // through the card: black, with embers that go out
            vec4 c=art(w,NOW,.8);
            ov(b,vec3(.015,.006,.008),hole*on*op);
            float em=pow(ns(p*.14+vec2(0.,t*.002)),6.);
            float lum=dot(c.rgb,vec3(.33));
            b+=vec3(1.5,.5,.06)*em*hole*(hot*1.2+.18)*on*op;
            // his star and his eyes are left in there, still hot
            float star=clamp((c.r-max(c.g*1.6,c.b*1.4))*2.4,0.,1.)*hole;
            float eyes=smoothstep(.72,.88,lum)*hole;
            b+=mix(vec3(.9,.1,.02),vec3(1.5,.7,.15),hot)*star*(.7+.3*hot)*on*op;
            b+=mix(vec3(1.,.55,.15),vec3(1.6,1.5,1.1),hot)*eyes*(.7+.3*hot)*on*op;
            b+=vec3(.55,.12,.02)*smoothstep(.2,.6,lum)*hole*(1.-star)*(1.-eyes)*hot*.45*on*op;
            // the molten edge, white at first and cooling to a dull red
            float rim=clamp((near-a*.62)*2.6,0.,1.)*out_+clamp((a-near)*3.,0.,1.)*hole;
            rim=clamp(rim,0.,1.);
            vec3 melt=mix(vec3(1.05,.16,.02),vec3(1.55,.68,.05),smoothstep(.12,.55,hot));
            melt=mix(melt,vec3(1.75,1.6,1.05),smoothstep(.6,1.,hot));
            float run=.6+.8*ns(p*.09+vec2(0.,-t*.003));
            ov(b,melt*run,rim*(.7+.3*hot)*on*op);
            b+=melt*(rim*.45*hot+smoothstep(0.,.45,near)*out_*.8*(hot*.85+.15)+far*out_*.5*hot)*on*op;
          }`,
          t,
          { art: "novahelm", pin: pin("novahelm", 334, 252), at: () => BURN, al: 1 },
        );
      },
      over(t) {
        const A = at(t);
        // The comet: from where it lit to just behind his head, and its tail comes after him
        const lead = at(Math.min(t, 260));
        const head = [lead.x - dir[0] * 20, lead.y - dir[1] * 20];
        const start = [FROM[0] - dir[0] * 150, FROM[1] - dir[1] * 150];
        const end = past(250);
        const gone = Math.pow(cl((t - 150) / 850), 1.25);
        const tail =
          t < -370
            ? [A.x - dir[0] * 190 * cl((t + 520) / 200), A.y - dir[1] * 190 * cl((t + 520) / 200)]
            : [lerpA(start[0], end[0], gone), lerpA(start[1], end[1], gone)];
        const op = cl((t + 500) / 120) * (1 - 0.35 * cl((t - 180) / 260)) * (1 - cl((t - 620) / 360));
        const wide = t < -370 ? 0.75 : 1 - 0.5 * cl((t - 60) / 700);
        G2(
          "novo",
          SHK(34, 520) +
            `
          {
            vec2 a=uQ.xy,c=uQ.zw,d=c-a;
            float L=max(length(d),1.);
            d/=L;
            vec2 m=vec2(-d.y,d.x);
            float x=dot(p-a,d),y=dot(p-a,m),k=clamp(x/L,0.,1.);
            float n=fbm(vec2((x-t*1.5)*.016,y*.055)),n2=fbm(vec2((x-t*2.3)*.04,y*.14+7.));
            float W=mix(5.,66.,pow(k,1.25))*uK2*(.72+.6*n);
            float yy=y+(n2-.5)*W*.5;
            float cap=max(0.,x-L),r=length(vec2(cap*1.3,yy))/max(W,1.);
            float e=smoothstep(-8.,30.,x)*uK1*smoothstep(0.,.25,k+.04);
            // thinned over the hole once he is through
            e*=1.-.94*P(110.,330.)*exp(-dot(p-G,p-G)/6800.);
            // deep blue paint first, so it shows on a light card as well
            ov(b,vec3(.01,.05,.28)+vec3(.02,.2,.5)*n2,smoothstep(1.15,.45,r)*e*.85);
            b+=${BLUE}*(exp(-sq((r-.72)/.24))*(.55+1.3*n2)+exp(-r*1.6)*.3)*e;
            float g=pow(clamp(1.-abs(2.*fbm(vec2((x-t*1.9)*.012,y*.085+3.))-1.),0.,1.),5.);
            b+=${GOLDEN}*(g*smoothstep(1.,.35,r)*1.25+exp(-sq(r/.34))*(.35+.9*n)*smoothstep(.15,.85,k))*e;
            b+=vec3(1.5,1.45,1.15)*exp(-sq(r/.17))*smoothstep(.45,1.,k)*e;
            // sparks shed along it
            for(int i=0;i<30;i++){
              float f=float(i),u=fract(h1(f)-t*.0011*(.5+h1(f+.2)));
              vec2 s0=a+d*L*u+m*(h1(f+.4)-.5)*150.*(1.-u*.4);
              vec2 g2=seg(p,s0,s0+d*(6.+16.*h1(f+.6)));
              b+=mix(${GOLDEN},vec3(.5,.8,1.5),step(.6,h1(f+.8)))*exp(-g2.x*g2.x/3.)*uK1*u*1.2;
            }
          }`,
          t,
          { q: [...tail, ...head], k1: op, k2: wide },
        );
        G2(
          "novh",
          `
          {
            // rings flung off sideways as he breaks through, seen edge on to his way
            vec2 dr=${DIR},m=vec2(-dr.y,dr.x);
            for(int i=0;i<3;i++){
              float f=float(i);
              float e=P(f*55.,f*55.+430.);
              if(e<=0.||e>=1.)continue;
              vec2 c=G+dr*(f*55.-40.);
              vec2 h=vec2(dot(p-c,dr)/.34,dot(p-c,m));
              float r=length(h)-eo(e)*(172.-f*32.)+(fbm(p*.04+f)-.5)*14.;
              vec3 col=i==1?vec3(.3,.7,1.7):${GOLDEN};
              ov(b,col*.5,exp(-sq(r/11.))*(1.-e)*.6);
              b+=(col*(exp(-sq(r/6.))+.3*exp(-abs(r)/22.))+vec3(1.)*exp(-sq(r/2.5)))*pow(1.-e,1.3);
            }
          }
          li=boom(p,G+${DIR}*14.,s,105.,vec3(1.,.66,.16),false,sm,sd);
          ov(b,mix(vec3(.05,.06,.1),vec3(.45,.46,.55),sd),sm*.55);
          b+=li*.5;
          {
            float sc=1.-P(560.,800.);
            rocks(b,p,G,s,4.,11.,vec3(.18,.13,.09),vec3(.75,.68,.55),sc);
            vec2 dr=${DIR},q=p-G;
            float u=dot(q,dr),v=dot(q,vec2(-dr.y,dr.x));
            // thrown out ahead of him
            float jet=exp(-sq(v/(12.+max(u,0.)*.3)))*smoothstep(0.,40.,u)*exp(-max(u,0.)/110.);
            b+=${GOLDEN}*jet*(.4+1.6*ns(vec2(v*.14,u*.03-t*.05)))*exp(-max(t,0.)/110.)*step(0.,t);
          }` +
            SPARKS(0, 1, GOLDEN, 225) +
            SPARKS(40, 2, "vec3(.4,.75,1.5)", 190) +
            FLASH("vec3(.8,.7,.45)"),
          t,
        );
        // Him, in front of it, with the air burning ahead of him
        G2(
          "novf",
          `
          {
            vec2 c=uQ.xy;
            float sz=uQ.z;
            // lit in his colours round the edge
            vec4 a=artB(p);
            float halo=0.;
            for(int i=0;i<6;i++){
              float an=float(i)*1.047;
              halo+=art(p+vec2(cos(an),sin(an))*13.,NOW,3.5).a;
            }
            float ring_=clamp(halo/6.-a.a,0.,1.)*uAl;
            ov(b,vec3(.05,.2,.7),ring_*.6);
            b+=vec3(.35,.75,1.7)*ring_*.8;
          }
          if(uAl>0.)figure(b,p,vec3(1.2,.92,.35),uQ.xy+${DIR}*160.,.16+.6*exp(-abs(t)/110.));
          {
            vec2 c=uQ.xy,dr=${DIR},q=p-c,m=vec2(-dr.y,dr.x);
            float on=uQ.w,sz=uQ.z;
            float u=dot(q,dr),v=dot(q,m);
            // the bow of hot air he pushes
            float fr=v*v/(190.*sz);
            float e=u-(112.*sz-fr)+(fbm(vec2(v*.05,t*.02))-.5)*16.;
            float span=smoothstep(145.*sz,30.*sz,abs(v));
            float n=.5+fbm(vec2(v*.09,u*.03-t*.03));
            b+=(vec3(1.6,1.5,1.2)*exp(-sq(e/3.5))+${GOLDEN}*exp(-abs(e)/10.)*.9*n+vec3(.2,.55,1.5)
              *exp(-max(-e,0.)/34.)*step(e,0.)*n*.35)*span*on;
          }`,
          t,
          {
            art: "nova",
            pin: pin("nova", ...HEAD),
            at,
            blur: Math.max(14, frame.gap * 0.8),
            al: al(t),
            q: [A.x, A.y, A.s / 0.22, cl((t + 300) / 90) * (1 - cl((t - 120) / 160))],
          },
        );
      },
    };
  })();

  /**
   * Ironheart: she hangs in the air and throws arrowheads of light from her repulsor, each one larger and brighter than
   * the last, the third as wide as the card. That one melts the heart of her reactor into it.
   */
  const ironheart = (() => {
    const HAND = [570, 392];
    const PINK = "vec3(1.35,.1,.42)",
      GILT = "vec3(1.35,.85,.2)";
    // when each lands, how long it flies, half as wide, as long, and where
    const SHOTS = [
      { q: -250, fly: 180, w: 30, l: 78, to: [-40, -50], kick: 10 },
      { q: -125, fly: 190, w: 50, l: 118, to: [40, 46], kick: 18 },
      { q: 0, fly: 200, w: 88, l: 196, to: [0, 0], kick: 34 },
    ];
    const S = stand(446, 372, 0.228, { d: 220, out: 430, r: -0.46 });
    const at = (q) => {
      const a = S.at(q);
      let back = 0;
      for (const { q: when, fly, kick } of SHOTS) {
        const since = q - when + fly;
        if (since > 0) back += kick * Math.exp(-since / 90) * cl(since / 60);
      }
      return { ...a, x: a.x - back, y: a.y + back * 0.4 };
    };
    return {
      card(t) {
        if (t < SHOTS[0].q - 20) return;
        G2(
          "irhc",
          SHOTS.map(
            ({ q, to, w }, i) =>
              `scorch(b,p,G+${at2(to)},${fx(16 + w * 0.52)}*eo(P(${fx(q - 10)},${fx(q + 150)})),
                exp(-max(t-${fx(q)},0.)/${fx(300 + i * 70)}),(1.-P(900.,1350.))*step(${fx(q - 10)},t),
                ${i === 2 ? "vec3(1.,.48,.1)" : "vec3(1.,.22,.42)"});`,
          ).join("") +
            `
          {
            // the last one melts her reactor's heart into it: metal that cools as iron does, dark and sooty,
            // its edge sharp and rimmed with embers that go out
            vec2 q=(p-G-vec2(0.,2.))*rot(.24);
            q+=(vec2(fbm(p*.033),fbm(p*.033+3.))-.5)*2.5+(vec2(ns(p*.13),ns(p*.13+8.))-.5)*1.2;
            float S=128.;
            vec2 h=vec2(abs(q.x),S*.56-q.y)/S;
            float dd;
            if(h.y+h.x>1.)dd=length(h-vec2(.25,.75))-.3535534;
            else{
              vec2 v1=h-vec2(0.,1.),v2=h-.5*max(h.x+h.y,0.);
              dd=sqrt(min(dot(v1,v1),dot(v2,v2)))*sign(h.x-h.y);
            }
            float t1=t-${fx(SHOTS[2].q)};
            float on=(1.-P(1120.,1560.))*step(0.,t1),hot=exp(-max(t1,0.)/520.);
            // the dip between its two humps, cut deeper
            float dip=exp(-sq(q.x/13.))*smoothstep(-.3,-.5,q.y/S)*13.;
            float e=dd*S+dip+(fbm(p*.09)-.5)*2.;
            // one bead has run from its point
            {
              vec2 a=G+vec2(1.,60.);
              float len=15.*eo(P(${fx(SHOTS[2].q + 60)},${fx(SHOTS[2].q + 600)}));
              vec2 g=seg(p,a,a+vec2(0.,len));
              e=min(e,g.x-mix(2.6,1.,g.y)-2.*smoothstep(.75,1.,g.y));
            }
            float wob=(fbm(p*.04+9.)-.5)*16.;
            ov(b,vec3(.11,.065,.04),smoothstep(18.,2.,e+wob)*.66*on);
            ov(b,vec3(.022,.018,.017),smoothstep(9.,3.,e+wob*.4)*.94*on);
            float in_=smoothstep(.8,-1.,e),deep=smoothstep(0.,-30.,e);
            float flow=fbm(p*.045+vec2(fbm(p*.03+vec2(0.,-t*.0006)),-t*.0004)*2.);
            float vein=pow(rdg(p*.052+4.),5.),plate=smoothstep(.42,.62,fbm(p*.075+2.));
            float heat=clamp(deep*.75+flow*.9-.3,0.,1.)*clamp(hot*1.6-.16,0.,1.2);
            // burnt iron: blue black, pitted, with soot lying on it and light along its upper slopes
            float grain=fbm(p*.11+3.),slope=fbm(p*.06+vec2(0.,2.5))-fbm(p*.06);
            vec3 iron=mix(vec3(.052,.05,.056),vec3(.19,.17,.165),smoothstep(.38,.72,grain));
            iron+=vec3(.2,.19,.2)*clamp(slope*2.2,0.,1.)*(1.-deep*.4);
            iron*=1.-.5*smoothstep(.55,.85,ns(p*.19+1.));
            vec3 pool=mix(iron,vec3(1.05,.42,.02),smoothstep(.08,.45,heat));
            pool=mix(pool,vec3(1.5,.72,.08),smoothstep(.4,.75,heat));
            pool=mix(pool,vec3(1.6,1.42,.95),smoothstep(.7,1.,heat));
            // dark skin forming on it, torn by the bright cracks
            float skin=max(plate,smoothstep(.5,.75,ns(p*.11+7.)))*(1.-vein*.8)*(1.-hot*.5)*(1.-deep*hot*.8);
            pool=mix(pool,iron,skin*.96*smoothstep(0.,.2,1.-hot));
            pool+=vec3(1.5,.7,.08)*vein*hot*1.25;
            ov(b,pool,in_*on);
            // its outline stays sharp
            ov(b,vec3(.01,.008,.008),exp(-sq((e-1.4)/1.5))*.95*on);
            // a raised lip, catching the light from above
            float lip=exp(-sq((e+5.)/2.2))*smoothstep(.25,.7,ns(p*.06+1.));
            ov(b,vec3(.34,.31,.3)*(.4+clamp(-q.y/S+.4,0.,1.)),lip*.6*on*(1.-hot));
            float run=.7+.6*ns(p*.08+vec2(0.,-t*.003));
            vec3 melt=mix(vec3(1.4,.62,.03),vec3(1.7,1.05,.3),smoothstep(.3,.7,hot));
            melt=mix(melt,vec3(1.75,1.55,1.15),smoothstep(.65,1.,hot));
            ov(b,melt*run,exp(-sq((e+1.)/3.))*clamp(hot*1.5-.2,0.,1.)*on);
            b+=melt*exp(-max(e,0.)/9.)*(1.-in_)*.5*hot*hot*on;
            // thin embers along the rim, going out one by one
            float ember=smoothstep(.42,.72,ns(p*.085+vec2(3.,t*.0012))+.28*(1.-P(250.,1050.))-.14*P(600.,1300.));
            b+=(vec3(1.5,.72,.06)*exp(-sq((e+1.2)/1.2))+vec3(.5,.2,0.)*exp(-abs(e+1.)/3.))*ember
              *(1.-P(950.,1450.))*on;
            // and it smokes
            vec2 u=p-G+vec2(0.,30.);
            float sm_=fbm(vec2(u.x*.045+sin(u.y*.04+t*.004)*.5,u.y*.022+t*.0025));
            ov(b,vec3(.6,.55,.55),smoothstep(.52,.85,sm_)*exp(-sq(u.x/42.))*smoothstep(20.,-20.,u.y)
              *smoothstep(-110.,-50.,u.y)*P(120.,300.)*on*.6);
          }`,
          t,
        );
      },
      over(t) {
        const A = at(t);
        const charge = SHOTS.reduce((most, { q, fly, w }) => {
          const go = q - fly;
          return Math.max(most, cl((t - go + 130) / 130) * (1 - cl((t - go) / 90)) * (w / 84));
        }, 0);
        G2("irho", SHK(18, 420) + `if(uAl>0.)figure(b,p,${PINK},uQ.xy,.1+uQ.z*.55);`, t, {
          art: "ironheart",
          pin: pin("ironheart", ...HAND),
          at,
          blur: Math.max(18, frame.gap),
          al: S.al(t),
          q: [A.x, A.y, charge, 0],
        });
        SHOTS.forEach(({ q, fly, w, l, to }, i) => {
          const go = q - fly;
          const from = at(Math.max(go, Math.min(t, go + 40)));
          if (t < go - 140 || t > q + 420) return;
          G2(
            "irha",
            `
            {
              vec2 h=uQ.xy,e=uQ.zw,d=normalize(e-h),m=vec2(-d.y,d.x);
              float D=length(e-h),W=uK1,Ln=uK2,since=uWas.x,fly=uWas.y,rank=uWas.z;
              vec2 q0=p-h;
              // it builds in her palm, ringed once for each one she has thrown
              float ch=clamp((since+130.)/130.,0.,1.)*(1.-smoothstep(0.,60.,since));
              if(ch>0.){
                float r=length(q0);
                b+=flare(p,h,14.+W*.55,${PINK},ch)*uAl;
                for(int j=0;j<3;j++){
                  if(float(j)>rank)break;
                  float R=20.+float(j)*15.+(1.-ch)*30.;
                  float an=atan(q0.y,q0.x)+t*.008*(j==1?-1.:1.);
                  float cut=smoothstep(-.35,.1,sin(an*3.+float(j)));
                  b+=(${GILT}*exp(-sq((r-R)/2.2))+${PINK}*exp(-abs(r-R)/7.)*.6)*cut*ch*uAl;
                }
              }
              float seen=0.;
              vec3 paint=vec3(0),light=vec3(0);
              float cover=0.;
              if(since>0.){
                float gone=exp(-max(since-fly,0.)/(30.+rank*22.));
                // mixed over the time between two frames, or it would show twice
                for(int j=0;j<8;j++){
                  float s1=since-uWas.w*.65*float(j)/8.;
                  if(s1<0.)continue;
                  float k=clamp(s1/fly,0.,1.);
                  k=mix(k,k*k,.35);
                  float grow=.45+.55*smoothstep(0.,.55,k)+max(0.,s1-fly)*.0022;
                  float Wd=W*grow,Lg=Ln*grow;
                  vec2 tip=h+d*(D*k+26.*(1.-k));
                  float x=dot(tip-p,d),y=abs(dot(p-tip,m));
                  float slope=Wd/sqrt(Wd*Wd+Lg*Lg*.4);
                  float dd=max(y*(Lg*.8)/Wd-x,x-(Lg*.64+y*(Lg*.36)/Wd))*slope;
                  float born=smoothstep(-6.,14.,dot(p-h,d));
                  float body=smoothstep(1.2,-1.2,dd)*born;
                  float n=fbm(vec2((x+t*.9)*.03,y*.09+rank*5.));
                  vec3 c=mix(${PINK}*.8,${GILT},smoothstep(-Wd*.34,-1.,dd));
                  c=mix(c,vec3(1.,.92,.9),smoothstep(-Wd*.1,-Wd*.34,dd)*smoothstep(Lg*.75,0.,x+n*30.));
                  c*=.85+.35*n;
                  paint+=c*body;
                  cover+=body;
                  float out_=max(dd,0.);
                  light+=(${PINK}*exp(-out_/(Wd*.24))*.55*(1.-body)+${GILT}*exp(-out_/4.)*.7*(1.-body)
                    +vec3(1.)*exp(-sq(dd/1.8))*.6)*born;
                  // what it drags behind
                  float tl=x-Lg*.75;
                  float st=exp(-sq(y/(Wd*.34)))*smoothstep(-10.,30.,tl)*exp(-max(tl,0.)/(Lg*.9))*born;
                  light+=(${PINK}*(.3+1.3*ns(vec2((x+t*1.6)*.022,y*.17)))+${GILT}*exp(-sq(y/(Wd*.12))))*st*.6;
                  seen+=1.;
                }
                if(seen>0.){
                  float al=cover/8.*gone;
                  ov(b,paint/max(cover,.001),al*.97);
                  b+=light/8.*gone*(.75+.18*rank);
                }
              }
              // and what it does there: rings, fire, sparks, all larger each time
              float hit=since-fly;
              if(hit>0.){
                float e1=clamp(hit/(260.+rank*90.),0.,1.);
                float r=length(p-e)+(fbm(p*.04+rank)-.5)*10.;
                if(e1<1.){
                  float R=eo(e1)*(70.+rank*75.);
                  b+=(${PINK}*(exp(-sq((r-R)/(4.+rank*2.5)))+.35*exp(-abs(r-R)/16.))
                    +${GILT}*exp(-sq((r-R*.72)/(3.+rank))))*pow(1.-e1,1.4);
                }
                float z=hit/1000.;
                li=boom(p,e,z,44.+rank*rank*19.,vec3(1.,.16,.36),false,sm,sd);
                ov(b,mix(vec3(.09,.03,.05),vec3(.55,.4,.44),sd),sm*.5);
                b+=li*(.6+.06*rank);
                b+=sparks(p,e,z,rank+2.,140.+rank*65.,${GILT},.5+rank*.18,280.);
                b+=sparks(p,e,z,rank+7.,110.+rank*55.,${PINK},.5+rank*.18,280.);
                b+=vec3(1.,.75,.7)*exp(-r*r/(900.+rank*1500.))*exp(-hit/(30.+rank*10.));
              }
            }`,
            t,
            {
              q: [from.x, from.y, G.x + to[0], G.y + to[1]],
              k1: w,
              k2: l,
              was: [t - go, fly, i, Math.max(18, frame.gap)],
            },
          );
        });
      },
    };
  })();

  /**
   * War Machine: everything at once. The gun on his shoulder walks a burst of tracers across it, and then a row of
   * small missiles comes over on its smoke and goes off one after another. The last is a dud: it sticks in the card,
   * coughs, blinks, and then goes off as the biggest blast of all.
   */
  const warMachine = (() => {
    const CHEST = [262, 350],
      MUZZLE = [357, 178],
      WRIST = [519, 238],
      RACK = [150, 292];
    const burst = (n, from, every, spread) =>
      Array.from({ length: n }, (_, i) => ({
        q: from + i * every,
        to: [
          -68 + (136 * i) / (n - 1) + ((i * 37) % 13) - 6,
          spread[1] - (spread[0] * i) / (n - 1) + ((i * 53) % 29) - 14,
        ],
        i,
      }));
    // the shoulder gun, and the one on his wrist with it
    const SHOULDER = burst(11, -385, 27, [96, 44]),
      ARM = burst(5, -357, 54, [-40, -30]);
    // Four go off one after another; the fifth sticks in the card, sputters, and then goes off for all of them
    const MISSILES = [
      [-50, 56],
      [-30, -54],
      [6, 52],
      [38, -56],
      [4, -6],
    ].map((to, i) => ({ to, go: -400 + i * 52, hit: i < 4 ? -140 + i * 60 : 190, i, dud: i === 4 }));
    const BLAST = 540;
    const S = stand(292, 416, 0.238, { d: 170, out: 690, r: -0.06 });
    const kickAt = (q) => {
      let back = 0;
      for (const { q: when } of SHOULDER) if (q > when - 45) back += 5 * Math.exp(-(q - when + 45) / 45);
      for (const { go } of MISSILES) if (q > go) back += 9 * Math.exp(-(q - go) / 70) * cl((q - go) / 20);
      return back;
    };
    const at = (q) => {
      const a = S.at(q),
        back = kickAt(q);
      return { ...a, x: a.x - back, y: a.y + back * 0.25 };
    };
    /** One gun's fire: flash at the muzzle, and each round on its way. */
    const tracers = (rounds, from, wide, t) => {
      for (const { q, to, i } of rounds) {
        const since = t - q + 45;
        if (since < 0 || since > 85) continue;
        G2(
          "wmt",
          `
          {
            vec2 h=uQ.xy,g=uQ.zw,d=normalize(g-h),m=vec2(-d.y,d.x);
            float q=uK1,W=uK2,D=length(g-h);
            vec2 u=p-h;
            float x=dot(u,d),y=dot(u,m);
            if(q<50.){
              float a=(1.-q/50.);
              float len=(38.+30.*h1(uWas.x))*W;
              float cone=exp(-abs(y)/(3.+max(x,0.)*.2*ns(vec2(x*.12,uWas.x*9.))+2.))*smoothstep(-4.,6.,x)
                *exp(-max(x,0.)/len);
              b+=fire(cone*2.1)*a;
              float r=length(u),an=atan(u.y,u.x);
              float star=pow(ns(vec2(an*5.,uWas.x*7.)),3.)*3.;
              b+=(vec3(1.4,1.15,.7)*exp(-r*r/(130.*W))+vec3(1.,.55,.15)*(exp(-r/(11.*W))+star*exp(-r/(17.*W))*.6))*a*W;
            }
            float k=q/45.;
            if(k<1.25){
              vec2 e=seg(p,h+d*D*clamp(k-.36,0.,1.),h+d*D*clamp(k,0.,1.));
              float w=3.2*W;
              ov(b,vec3(1.,.5,.08),smoothstep(w*1.9,w*.6,e.x)*e.y*.75*step(k,1.2));
              b+=(vec3(1.6,1.4,.95)*exp(-e.x*e.x/(w*w))+vec3(1.,.5,.1)*exp(-e.x/(w*3.))*.75)*smoothstep(0.,.5,e.y)
                *step(k,1.2);
            }
            float hit=(q-45.)/1000.;
            if(hit>0.){
              b+=sparks(p,g,hit*2.6,uWas.x+3.,80.,vec3(1.,.72,.3),.3,200.)*.8;
              float r=length(p-g);
              b+=vec3(1.4,1.,.5)*exp(-r*r/(150.*W))*exp(-hit*60.);
            }
          }`,
          t,
          { q: [...from, G.x + to[0], G.y + to[1]], k1: since, k2: wide, was: [i, 0, 0, 0] },
        );
      }
    };
    return {
      card(t) {
        if (t < SHOULDER[0].q - 10) return;
        const holes = [...SHOULDER.filter(({ i }) => i % 2 === 0), ...ARM.filter(({ i }) => i % 2 === 1)];
        G2(
          "wmc",
          MISSILES.filter(({ dud }) => !dud)
            .map(
              ({ to, hit, i }) =>
                `scorch(b,p,G+${at2(to)},${fx(27 + (i % 2) * 5)}*eo(P(${fx(hit)},${fx(hit + 130)})),
                exp(-max(t-${fx(hit)},0.)/360.),(1.-P(900.,1350.))*step(${fx(hit)},t),vec3(1.,.5,.1));`,
            )
            .join("") +
            holes.map(({ q, to, i }) => `if(t<1700.)hole(b,p,G+${at2(to)},(t-${fx(q)})/1000.,${fx(i + 1)});`).join("") +
            `
            {
              // what the last one leaves: the card blown open and burnt black
              vec2 c=G+${at2(MISSILES[4].to)};
              float op=eo(P(${fx(BLAST)},${fx(BLAST + 90)})),on=1.-P(1300.,1750.),since=max(t-${fx(BLAST)},0.);
              if(op>0.){
                scorch(b,p,c,64.*op,exp(-since/420.),on,vec3(1.,.46,.08));
                dent(b,p,c,50.*op,7.,on);
                vec2 d=p-c;
                float r=length(d*vec2(1.,.86))+(fbm(p*.055)-.5)*34.+(ns(p*.17)-.5)*8.,e=r-34.*op;
                ov(b,vec3(.005),smoothstep(2.,-2.,e)*on);
                b+=(vec3(1.6,1.2,.6)*exp(-e*e/8.)+vec3(1.1,.4,.03)*exp(-abs(e)/9.))*(exp(-since/520.)+.08)*on;
              }
            }`,
          t,
        );
      },
      over(t) {
        const pn = pin("warmachine", ...CHEST),
          A = at(t);
        const spot = (xy) => pt("warmachine", A, pn, ...xy);
        const muzzle = spot(MUZZLE),
          wrist = spot(WRIST);
        const heat = (rounds) =>
          rounds.reduce((most, { q }) => Math.max(most, t > q - 45 ? Math.exp(-(t - q + 45) / 40) : 0), 0);
        G2("wmo", SHK(20, 420) + `if(uAl>0.)figure(b,p,vec3(1.35,.8,.3),uQ.xy,.08+uQ.z*.45);`, t, {
          art: "warmachine",
          pin: pn,
          at,
          blur: Math.max(18, frame.gap),
          al: S.al(t),
          q: [...muzzle, Math.max(heat(SHOULDER), heat(ARM)), 0],
        });
        // brass out of the shoulder gun
        G2(
          "wmb",
          `
          {
            vec2 h=uQ.xy;
            for(int i=0;i<11;i++){
              float f=float(i),q=(t-(-345.+f*27.))/1000.;
              if(q<0.||q>.6)continue;
              vec2 o=h+vec2(-62.,4.)+vec2(-(60.+90.*h1(f)),-(190.+110.*h1(f+.4)))*q+vec2(0.,900.*q*q);
              vec2 u=rot(q*24.+f*2.)*(p-o);
              vec2 m=abs(u)-vec2(7.5,3.);
              float e=max(m.x,m.y),y=u.y/3.;
              ov(b,vec3(.05,.03,0.),smoothstep(2.6,1.,e)*(1.-q/.6));
              ov(b,vec3(.78,.53,.16)*(1.15-.8*y*y)+vec3(1.,.95,.7)*exp(-sq((y+.4)*4.))*.7,
                smoothstep(.8,-.4,e)*(1.-smoothstep(.45,.6,q)));
            }
          }`,
          t,
          { q: [...muzzle, 0, 0] },
        );
        tracers(SHOULDER, muzzle, 1.15, t);
        tracers(ARM, wrist, 0.8, t);
        const rack = spot(RACK);
        for (const { to, go, hit, i, dud } of MISSILES) {
          const since = t - go;
          if (since < 0 || t > (dud ? BLAST : hit) + 620) continue;
          const launch = at(go),
            from = pt("warmachine", launch, pn, ...RACK);
          G2(
            "wmm",
            `
            {
              vec2 a=uQ.xy,e=uQ.zw;
              float since=uK1,fly=uK2,i=uWas.x,gap=uWas.y;
              // up and over, each on its own line
              vec2 c1=a+vec2(-70.+i*46.,-235.+i*14.),c2=e+vec2(-190.+i*22.,-175.+i*26.);
              #define BZ(u) (mix(mix(mix(a,c1,u),mix(c1,c2,u),u),mix(mix(c1,c2,u),mix(c2,e,u),u),u))
              float k=pow(clamp(since/fly,0.,1.),1.35);
              float dens=0.,lit_=0.;
              float n=fbm(p*.045+vec2(i*7.,-t*.0009)),n2=fbm(p*.11+vec2(i*3.,t*.0006));
              vec2 was=BZ(0.);
              for(int j=1;j<=18;j++){
                float u=k*float(j)/18.;
                vec2 now=BZ(u);
                vec2 g=seg(p,was,now);
                was=now;
                float born=pow(k*(float(j-1)+g.y)/18.,1./1.35)*fly;
                float age=max(since-born,0.);
                float R=3.5+14.*(1.-exp(-age/170.));
                float d=g.x+(n-.5)*R*1.7+(n2-.5)*R*.8;
                float v=smoothstep(R,R*.25,d)*exp(-age/330.);
                if(v>dens){
                  dens=v;
                  lit_=exp(-age/55.);
                }
              }
              ov(b,mix(vec3(.26,.25,.27),vec3(.9,.87,.83),smoothstep(.3,.72,n2+n*.35)),dens*.9);
              b+=vec3(1.,.5,.1)*lit_*dens*1.2;
              if(since<fly){
                vec3 paint=vec3(0),light=vec3(0);
                float cover=0.;
                for(int j=0;j<5;j++){
                  float s1=since-gap*float(j)/5.;
                  if(s1<0.)continue;
                  float u=pow(clamp(s1/fly,0.,1.),1.35);
                  vec2 c=BZ(u);
                  vec2 v=normalize(BZ(min(u+.02,1.))-BZ(max(u-.02,0.))),m=vec2(-v.y,v.x);
                  float x=dot(p-c,v),y=dot(p-c,m);
                  float R=5.6*(1.-.75*smoothstep(8.,19.,x));
                  float body=length(vec2(max(abs(x-2.)-13.,0.),y))-R;
                  float fin=max(abs(y)-(5.+(-x-5.)*.75),abs(x+10.)-5.);
                  float d=min(body,fin);
                  float al=smoothstep(.9,-.5,d);
                  float nz=clamp(y/6.,-1.,1.);
                  vec3 col=mix(vec3(.58,.6,.65),vec3(.16,.17,.2),smoothstep(-.35,.9,nz));
                  col+=vec3(.6)*exp(-sq((nz+.5)*4.));
                  if(x>9.)col=vec3(.8,.12,.08)*(1.1-.6*max(nz,0.));
                  if(abs(x+3.)<1.6)col=vec3(.92,.72,.18);
                  float rim=smoothstep(2.4,.6,d);
                  paint+=col*al;
                  cover+=max(al,rim);
                  float back=-x-14.;
                  float fl=exp(-sq(y/(3.+max(back,0.)*.09)))*smoothstep(-3.,3.,back)
                    *exp(-max(back,0.)/(15.+9.*ns(vec2(t*.05,i+float(j)))));
                  light+=fire(fl*1.9)+vec3(1.,.55,.15)*exp(-length(p-c+v*17.)/9.)*.5;
                }
                ov(b,paint/max(cover,.001),cover/5.);
                b+=light/5.;
              }
              float boomed=(since-fly)/1000.;
              if(boomed>=0.&&uWas.z<.5){
                li=boom(p,e,boomed*1.9,78.+mod(i,2.)*20.,vec3(1.),true,sm,sd);
                ov(b,mix(vec3(.07,.05,.045),vec3(.48,.43,.4),sd),sm*.5);
                b+=li*.9;
                b+=sparks(p,e,boomed,i+3.,190.,vec3(1.,.68,.24),.4,340.);
                rocks(b,p,e,boomed,i+9.,4.,vec3(.12,.11,.11),vec3(.5,.44,.36),1.-smoothstep(.2,.36,boomed));
                float r=length(p-e);
                b+=vec3(1.4,1.15,.7)*exp(-r*r/2400.)*exp(-boomed*24.);
              }
            }`,
            t,
            {
              q: [...(since < 0 ? rack : from), G.x + to[0], G.y + to[1]],
              k1: since,
              k2: hit - go,
              was: [i, Math.max(18, frame.gap), dud ? 1 : 0, 0],
            },
          );
        }
        const dud = MISSILES[4];
        if (t < dud.hit) return;
        G2(
          "wmd",
          `
          {
            vec2 e=uQ.xy,v=uQ.zw,m=vec2(-v.y,v.x);
            float since=uK1,wait=uK2,left=since-wait;
            if(left<0.){
              // nose first in the card, shaking less and less
              float shake=sin(since*.23)*.17*exp(-since/75.);
              float fit=smoothstep(wait*.55,wait,since);
              shake+=sin(since*.9)*.05*fit;
              vec2 q=(p-e)*mat2(cos(shake),sin(shake),-sin(shake),cos(shake));
              float x=dot(q,v)/1.45+30.,y=dot(q,vec2(-v.y,v.x))/1.45;
              vec2 sq_=p-e-vec2(7.,15.);
              float sx=dot(sq_,v)/1.45+30.,sy=dot(sq_,vec2(-v.y,v.x))/1.45;
              ov(b,vec3(0.),smoothstep(11.,3.,length(vec2(max(abs(sx-8.)-20.,0.),sy)))*.5);
              // the card torn round where it went in
              vec2 d=p-e;
              float an=atan(d.y,d.x),torn=length(d*vec2(1.,1.25))-13.-9.*pow(ns(vec2(an*5.,3.)),2.);
              ov(b,vec3(.03,.02,.02),smoothstep(3.,-2.,torn));
              float R=9.5*(1.-.7*smoothstep(26.,40.,x));
              float body=length(vec2(max(abs(x-8.)-19.,0.),y))-R;
              float fin=max(abs(y)-(8.+(-x-4.)*.8),abs(x+13.)-8.);
              float d2=min(body,fin);
              float al=smoothstep(.9,-.5,d2)*step(x,29.);
              float nz=clamp(y/10.,-1.,1.);
              vec3 col=mix(vec3(.6,.62,.68),vec3(.15,.16,.19),smoothstep(-.35,.9,nz))+vec3(.65)*exp(-sq((nz+.45)*4.));
              if(x>18.)col=vec3(.82,.13,.08)*(1.1-.6*max(nz,0.));
              if(abs(x-2.)<3.)col=vec3(.95,.74,.18)*(1.1-.6*max(nz,0.));
              ov(b,vec3(.04),smoothstep(2.6,.8,d2)*step(x,30.));
              ov(b,col,al);
              vec2 tail=e-v*76.;
              // it coughs: fire that will not catch, smoke, sparks
              float cough=max(exp(-sq((since-55.)/22.)),max(exp(-sq((since-118.)/16.)),exp(-sq((since-150.)/11.))));
              float u=dot(p-tail,-v),w=dot(p-tail,m);
              float fl=exp(-sq(w/(4.+max(u,0.)*.3)))*smoothstep(-4.,3.,u)*exp(-max(u,0.)/(14.+16.*ns(vec2(t*.07,2.))));
              b+=fire(fl*1.8)*cough;
              for(int j=0;j<7;j++){
                float f=float(j),age=since-f*36.;
                if(age<0.)continue;
                vec2 c=tail+vec2(sin(f*2.3)*9.+age*.03,-age*(.11+.03*h1(f)));
                float r=5.+age*.07,d3=length(p-c)+(fbm(p*.06+f*5.)-.5)*r*1.6;
                ov(b,mix(vec3(.25,.24,.24),vec3(.75,.72,.68),fbm(p*.09+f)),smoothstep(r,r*.2,d3)*exp(-age/190.)*.85);
              }
              b+=sparks(p,tail,(since-50.)/1000.,21.,70.,vec3(1.,.7,.25),.16,420.);
              b+=sparks(p,tail,(since-116.)/1000.,33.,60.,vec3(1.,.7,.25),.14,420.);
              // then the light in its band blinks, faster and faster
              float beat=step(.5,fract(pow(max(since-wait*.5,0.)/(wait*.5),2.2)*3.5))*step(wait*.5,since);
              vec2 lamp=e-v*41.;
              float r=length(p-lamp);
              b+=(vec3(1.6,.5,.35)*exp(-r*r/14.)+vec3(1.,.08,.04)*exp(-r/11.)*.9)*beat;
              b+=fire(exp(-length(p-e)/(5.+22.*fit*fit))*fit*1.5);
            }else{
              // and all of it goes up at once
              float z=left/1000.;
              vec2 q=p;
              float k=clamp(left/520.,0.,1.);
              if(k<1.)q+=shock(p,e,30.+eo(k)*520.,30.,22.*(1.-k)*(1.-k));
              if(k<1.)b=mix(b,base(q),.0);
              li=boom(p,e,z*.8,172.,vec3(1.),true,sm,sd);
              ov(b,mix(vec3(.06,.04,.035),vec3(.46,.4,.37),sd),sm*.72);
              b+=li;
              vec3 l2=boom(p,e+vec2(-52.,30.),z-.03,96.,vec3(1.),true,sm,sd);
              ov(b,mix(vec3(.07,.05,.04),vec3(.45,.4,.37),sd),sm*.4);
              b+=l2*.75;
              l2=boom(p,e+vec2(58.,-24.),z-.07,90.,vec3(1.),true,sm,sd);
              ov(b,mix(vec3(.07,.05,.04),vec3(.45,.4,.37),sd),sm*.4);
              b+=l2*.7;
              float r=length(p-e);
              if(k<1.)b+=(vec3(1.5,1.25,.85)*exp(-sq((r-eo(k)*196.)/6.))+vec3(1.,.5,.1)*exp(-abs(r-eo(k)*196.)/20.)*.6)
                *pow(1.-k,1.4);
              b+=sparks(p,e,z,51.,270.,vec3(1.,.66,.22),.8,380.);
              b+=sparks(p,e,z-.02,57.,240.,vec3(1.,.82,.45),.7,380.);
              rocks(b,p,e,z,14.,18.,vec3(.13,.11,.1),vec3(.52,.45,.36),1.-smoothstep(.55,.8,z));
              b+=vec3(1.5,1.2,.8)*exp(-r*r/9000.)*exp(-left/45.);
            }
          }`,
          t,
          {
            q: [G.x + dud.to[0], G.y + dud.to[1], 0.8, 0.6],
            k1: t - dud.hit,
            k2: BLAST - dud.hit,
          },
        );
      },
    };
  })();
  /**
   * Wonder Man: an actor with fists full of ionic energy. One huge punch; then "take two": the clapperboard claps and
   * he does it again, bigger, with violet energy cracking over what he hits.
   */
  const wonderMan = (() => {
    const FIST = [196, 468];
    const ION = "vec3(.78,.1,1.35)";
    const HITS = [
      { q: -340, to: [-42, -46], R: 40, k: 1 },
      { q: 0, to: [18, 24], R: 66, k: 1.75 },
    ];
    const c1 = [G.x + HITS[0].to[0], G.y + HITS[0].to[1]],
      c2 = [G.x + HITS[1].to[0], G.y + HITS[1].to[1]];
    const CLAP = -150;
    const ez = (u) => 1 - Math.pow(1 - cl(u), 3);
    // where his fist is, how large he is and how he is turned
    const KEYS = [
      [-545, F.x + 110, F.y - 70, 0.07, -0.5],
      [-340, c1[0], c1[1], 0.205, -0.85],
      [-250, c1[0] - 18, c1[1] + 10, 0.205, -0.85],
      [-110, c2[0] - 190, c2[1] + 128, 0.2, -0.66],
      [-70, c2[0] - 176, c2[1] + 118, 0.215, -0.7],
      [0, c2[0], c2[1], 0.275, -0.88],
      [190, c2[0] + 8, c2[1] - 4, 0.27, -0.9],
      [520, c2[0] - 250, c2[1] + 190, 0.14, -0.55],
    ];
    // in to a blow faster and faster, away from it fast and then slow
    const EASE = [(u) => Math.pow(u, 2), ez, ez, (u) => u, (u) => Math.pow(u, 2.4), (u) => u, (u) => u * u];
    const at = (q) => {
      let i = 0;
      while (i < KEYS.length - 2 && q >= KEYS[i + 1][0]) i++;
      const a = KEYS[i],
        b = KEYS[i + 1],
        k = EASE[i](cl((q - a[0]) / (b[0] - a[0])));
      const hop = i === 0 ? -Math.sin(Math.PI * k) * 46 : 0;
      return {
        x: lerpA(a[1], b[1], k),
        y: lerpA(a[2], b[2], k) + hop,
        s: lerpA(a[3], b[3], k),
        r: lerpA(a[4], b[4], k),
      };
    };
    const al = (q) => Math.min(cl((q + 545) / 70), 1 - cl((q - 270) / 220));
    /** The black beads with violet light round them that ionic energy is painted with. */
    const krackle = (c, R, size, how, seed) => `
      {
        float on=${how};
        if(on>0.01&&length(p-${c})<(${R})*2.+30.){
          for(int i=0;i<34;i++){
            float f=float(i)+${fx(seed)};
            float a=h1(f)*TAU+floor(t/50.)*(h1(f+.2)-.5)*.5,r0=.55+.75*h1(f+.4);
            vec2 w=${c}+vec2(cos(a),sin(a))*(${R})*r0+(vec2(h1(f+floor(t/50.)*.13),h1(f+floor(t/50.)*.31+.5))-.5)*8.;
            float z=(1.6+${fx(size)}*pow(h1(f+.7),2.6))*on;
            float d=length(p-w)+(ns(p*.2+f)-.5)*2.;
            b+=${ION}*exp(-sq((d-z*1.3)/(z*.55+1.2)))*.75*on;
            ov(b,vec3(.025,.0,.05),smoothstep(z,z-1.6,d)*.95);
            b+=vec3(1.,.85,1.)*exp(-sq(length(p-w+vec2(z*.3))/(z*.22+.6)))*.55*on;
          }
        }
      }`;
    const cracksOn = ({ q, to, R }, i) => `
      if(t>${fx(q - 5)}){
        vec2 c=G+${at2(to)},d=p-c;
        float op=eo(P(${fx(q)},${fx(q + 90)})),on=1.-P(1350.,1750.);
        // gone before the card's edges, or it would end there in a straight line
        on*=(1.-smoothstep(78.,102.,abs(p.x-G.x)))*(1.-smoothstep(112.,141.,abs(p.y-G.y)));
        float since=max(t-${fx(q)},0.),hot=exp(-since/420.);
        float RR=${fx(R)};
        float ragged=length(d)+(fbm(p*.045+${fx(i)})-.5)*RR*.34,r=ragged/(RR*op+.01);
        // the card bruised violet round it
        ov(b,vec3(.16,.02,.25),smoothstep(1.45,.9,r)*.34*op*on);
        // a deep bowl beaten into it, lit from above: its near wall in shadow, its far wall and lip catching light
        float side=dot(normalize(d+.01),vec2(.45,.89));
        float bowl=smoothstep(1.04,.9,r),wall=smoothstep(.2,.95,r)*bowl;
        vec3 inside=mix(vec3(.03,.01,.05),vec3(.1,.07,.13),fbm(p*.08));
        ov(b,inside,bowl*(.62+.3*(1.-r))*on);
        ov(b,vec3(0.),wall*clamp(-side,0.,1.)*.85*on);
        b+=vec3(.62,.55,.66)*wall*clamp(side,0.,1.)*.62*op*on;
        float rim=exp(-sq((r-1.09)/.09));
        b+=vec3(.6,.57,.62)*rim*clamp(-side,0.,1.)*.75*op*on;
        ov(b,vec3(.02,.0,.03),rim*clamp(side+.2,0.,1.)*.7*op*on);
        // cracks with the light still in them, from the floor of it out past the lip
        float crk=0.,gl=0.,core=0.,lip=0.;
        for(int j=0;j<7;j++){
          float f=float(j)+${fx(i * 17 + 3)};
          float an=TAU*(float(j)+.75*h1(f))/7.;
          float L=RR*(1.05+1.*h1(f+.5))*op;
          vec2 e=vec2(cos(an),sin(an));
          float x=dot(d,e),side_=dot(d,vec2(-e.y,e.x));
          if(x<0.||x>L*1.05)continue;
          float y=side_+(ns(vec2(x*.065,f))-.5)*24.*smoothstep(0.,22.,x)+(ns(vec2(x*.22,f+7.))-.5)*8.;
          float k=clamp(1.-x/max(L,1.),0.,1.);
          float w=3.5*k+.25;
          float in_=smoothstep(w+.8,w-.6,abs(y))*step(.001,k);
          crk=max(crk,in_);
          core=max(core,smoothstep(w*.62+.5,w*.62-.7,abs(y))*smoothstep(0.,.35,k));
          lip=max(lip,exp(-sq((y-w-1.5)/1.))*k);
          gl=max(gl,exp(-abs(y)/(w*2.2+1.))*k);
          // a branch off it
          float bx=x-L*.46,by=side_-bx*(h1(f+.9)>.5?.8:-.8)+(ns(vec2(x*.2,f+3.))-.5)*11.;
          if(bx>0.&&bx<L*.34){
            float bk=1.-bx/(L*.34),bw=1.7*bk+.2;
            crk=max(crk,smoothstep(bw+.7,bw-.5,abs(by)));
            core=max(core,smoothstep(bw*.5+.4,bw*.5-.6,abs(by))*bk*.8);
            gl=max(gl,exp(-abs(by)/(bw*2.4+1.))*bk*.6);
          }
        }
        float beat=.86+.14*sin(since*.014+${fx(i * 2)});
        ov(b,vec3(.03,.0,.06),crk*on*op);
        vec3 lit=mix(vec3(.72,.08,1.15),vec3(1.5,1.1,1.6),hot*hot);
        ov(b,lit*(.85+.4*hot)*beat,core*on*op);
        b+=${ION}*gl*(.3+.6*hot)*beat*on*op+vec3(.6,.52,.66)*lip*.4*on*op;
        // and it lies pooled in the floor of the bowl
        float pool=exp(-sq(length(d)/(RR*.3)));
        b+=mix(${ION},vec3(1.4,1.,1.6),hot)*pool*(.22+.75*hot)*(.55+.9*fbm(p*.07+vec2(0.,t*.002)))*beat*on*op;
      }`;
    /** What one punch throws off where it lands. */
    const impact = ({ q, to, k }, i) => {
      const c = `(G+${at2(to)})`;
      return `
        {
          float since=t-${fx(q)};
          if(since>0.){
            float z=since/1000.;
            li=boom(p,${c},z*1.25,${fx(52 * k)},vec3(.72,.08,1.2),false,sm,sd);
            ov(b,mix(vec3(.05,.0,.09),vec3(.34,.16,.46),sd),sm*.5);
            b+=li*.75;
            float e=clamp(since/${fx(240 * k)},0.,1.);
            if(e<1.){
              float r=length(p-${c})+(fbm(p*.05+${fx(i)})-.5)*15.,R=eo(e)*${fx(112 * k)};
              ov(b,vec3(.1,.0,.16),exp(-sq((r-R*.9)/${fx(8 * k)}))*(1.-e)*.8);
              b+=(${ION}*(exp(-sq((r-R)/${fx(5 * k)}))+.4*exp(-abs(r-R)/18.))+vec3(1.)*exp(-sq((r-R)/2.4)))
                *pow(1.-e,1.3);
              for(int j=0;j<7;j++){
                float a=TAU*(float(j)+h1(float(j)+${fx(i * 9)}))/7.;
                vec2 far=${c}+vec2(cos(a),sin(a))*${fx(100 * k)}*(.5+eo(e)*.6);
                b+=bolt(p,${c},far,float(j)*5.+${fx(i)},24.,${fx(0.9 * k)},${ION})*pow(1.-e,1.5)*.85;
              }
            }
            b+=sparks(p,${c},z,${fx(i + 2)},${fx(105 * k)},vec3(.9,.3,1.3),.6,240.);
            float r=length(p-${c});
            b+=vec3(1.4,1.1,1.5)*exp(-r*r/${fx(1500 * k * k)})*exp(-since/${fx(34 * k)});
          }
        }`;
    };
    const STROKE = (a, b) => `d=min(d,seg(w,vec2(${a}),vec2(${b})).x);`;
    /** A film's clapperboard, made solid: slate, striped sticks on a hinge, chalk. */
    const board = (t) => {
      if (t < -335 || t > 290) return;
      const open = (q) => {
        if (q < CLAP - 55) return 0.52 * cl((q + 335) / 60);
        if (q < CLAP) return 0.52 * (1 - Math.pow((q - CLAP + 55) / 55, 2));
        return 0.07 * Math.abs(Math.sin(cl((q - CLAP) / 90) * Math.PI)) * (1 - cl((q - CLAP) / 90));
      };
      const come = ez((t + 335) / 110),
        leave = Math.pow(cl((t - 50) / 240), 2);
      const jolt = t > CLAP ? Math.exp(-(t - CLAP) / 50) : 0;
      const centre = [G.x + 62 + (1 - come) * 90 + leave * 150, G.y + 172 + (1 - come) * 40 + leave * 70 + jolt * 7];
      const size = (0.8 + 0.14 * come + 0.04 * jolt) * (1 - leave * 0.25);
      const gap = Math.max(18, frame.gap);
      G2(
        "wdmcl",
        `
        {
          float K=uK1,on=uK2;
          vec2 c=uQ.xy;
          vec2 u=rot(uQ.z)*(p-c)/K;
          vec2 sh=rot(uQ.z)*(p-c-vec2(13.,19.))/K;
          float soft=max(abs(sh.x)-128.,abs(sh.y-14.)-92.);
          ov(b,vec3(.0),smoothstep(16.,-10.,soft)*.5*on);
          vec2 hinge=vec2(-122.,-46.);
          // the thickness of it, seen below and to the right
          vec2 s3=u-vec2(6.,7.);
          vec2 m3=abs(s3-vec2(0.,26.))-vec2(122.,66.);
          float side=length(max(m3,0.))+min(max(m3.x,m3.y),0.)-6.;
          ov(b,mix(vec3(.09,.085,.09),vec3(.24,.22,.21),smoothstep(-90.,90.,-s3.x)),smoothstep(1.2,-1.,side)*on);
          // the slate
          vec2 m=abs(u-vec2(0.,26.))-vec2(122.,66.);
          float body=length(max(m,0.))+min(max(m.x,m.y),0.)-6.;
          float inb=smoothstep(1.,-1.,body)*on;
          float grime=fbm(u*.035+3.),scr=pow(ns(vec2(u.x*.5+u.y*1.3,u.x*.03-u.y*.02)),9.);
          vec3 slate=vec3(.055,.058,.067)+vec3(.06)*grime+vec3(.2)*scr+vec3(.07)*exp(-sq((u.x+u.y*1.4+30.)/42.));
          slate+=vec3(.36,.34,.32)*exp(-sq((body+4.)/1.8))*(.45+.55*smoothstep(40.,-80.,u.x+u.y));
          slate=mix(slate,vec3(.015),exp(-sq((body+.5)/1.2)));
          ov(b,slate,inb);
          // chalk: the ruled lines, TAKE and 2
          {
            vec2 w=u+(vec2(ns(u*.13),ns(u*.13+9.))-.5)*2.4;
            float d=1e3;
            ${STROKE("-113.,-14.", "113.,-14.")}
            ${STROKE("-113.,66.", "113.,66.")}
            ${STROKE("33.,-14.", "33.,66.")}
            float rule=smoothstep(2.,.6,d);
            d=1e3;
            ${STROKE("-108.,6.", "-82.,6.")}${STROKE("-95.,6.", "-95.,50.")}
            ${STROKE("-76.,50.", "-63.,6.")}${STROKE("-63.,6.", "-50.,50.")}${STROKE("-70.,34.", "-56.,34.")}
            ${STROKE("-40.,6.", "-40.,50.")}${STROKE("-40.,30.", "-18.,6.")}${STROKE("-32.,22.", "-16.,50.")}
            ${STROKE("-5.,6.", "-5.,50.")}${STROKE("-5.,6.", "19.,6.")}${STROKE("-5.,28.", "13.,28.")}
            ${STROKE("-5.,50.", "19.,50.")}
            float txt=smoothstep(4.4,2.6,d);
            d=1e3;
            ${STROKE("53.,6.", "64.,-3.")}${STROKE("64.,-3.", "86.,-3.")}${STROKE("86.,-3.", "97.,7.")}
            ${STROKE("97.,7.", "97.,17.")}${STROKE("97.,17.", "53.,55.")}${STROKE("53.,55.", "99.,55.")}
            float two=smoothstep(6.4,4.4,d);
            float grain=.62+.38*smoothstep(.25,.7,ns(u*.55))+.1*ns(u*1.3);
            ov(b,vec3(.93,.94,.9)*grain,max(max(txt,two),rule*.6)*inb);
            b+=vec3(.14)*exp(-d/9.)*inb;
          }
          // the fixed stick, and the one that claps, each striped
          for(int k=0;k<2;k++){
            vec2 v=u-hinge;
            if(k==1){
              float th=0.;
              th=uWas.x;
              v=vec2(v.x*cos(th)-v.y*sin(th),v.x*sin(th)+v.y*cos(th));
            }
            float lo=k==0?0.:-25.,hi=k==0?23.:-1.;
            vec2 mm=vec2(abs(v.x-122.)-128.,abs(v.y-(lo+hi)*.5)-(hi-lo)*.5);
            float e=max(mm.x,mm.y);
            // what lies under it in shadow, and its top face
            if(k==1)ov(b,vec3(0.),smoothstep(9.,-2.,max(mm.x-4.,abs(v.y-4.)-11.))*.45*on);
            float st=fract((v.x+(k==0?v.y-lo:hi-v.y)*1.15)/52.);
            float white=smoothstep(.0,.025,st)*smoothstep(.5,.475,st);
            vec3 col=mix(vec3(.045,.045,.052),vec3(.9,.89,.85),white)*(.88+.2*ns(v*.25))-vec3(.16)*scr*white;
            col*=1.12-.34*clamp((v.y-lo)/(hi-lo),0.,1.);
            col+=vec3(.45)*exp(-sq((v.y-lo-1.8)/1.3));
            col=mix(col,vec3(.01),smoothstep(-2.2,-.4,e));
            ov(b,col,smoothstep(1.,-.8,e)*on);
          }
          // the hinge: a steel plate with two screws
          {
            vec2 v=u-hinge-vec2(6.,-1.);
            float e=max(abs(v.x)-13.,abs(v.y)-20.);
            ov(b,vec3(.42,.43,.47)*(1.-v.y*.016)+vec3(.4)*exp(-sq((v.x+v.y+9.)/7.)),smoothstep(1.,-1.,e)*on);
            ov(b,vec3(.07),exp(-sq(e/1.1))*on);
            for(int j=0;j<2;j++){
              vec2 s0=v-vec2(0.,float(j)*22.-11.);
              float r=length(s0);
              ov(b,vec3(.72,.73,.76)*(1.-dot(s0,vec2(.07,.09))),smoothstep(5.,3.6,r)*on);
              ov(b,vec3(.08),max(exp(-sq((r-4.8)/.8)),exp(-sq((s0.x-s0.y)/1.))*step(r,4.))*on);
            }
          }
          // the clap: chalk dust off the sticks and a white snap
          float z=(t-${fx(CLAP)})/230.;
          if(z>0.&&z<1.){
            vec2 v=u-vec2(0.,-47.);
            float du=exp(-sq((abs(v.y)-z*38.)/(9.+z*26.)))*exp(-sq(max(abs(v.x)-118.-z*36.,0.)/28.));
            ov(b,vec3(.95,.93,.9),du*smoothstep(.3,.72,fbm(u*.07+vec2(0.,z*2.)))*(1.-z)*.95);
            b+=vec3(1.,.98,.92)*exp(-sq(v.y/(2.+z*9.)))*exp(-sq(v.x/150.))*exp(-z*9.)*1.5*on;
            for(int j=0;j<9;j++){
              float f=float(j),a=-2.7+f*.55+h1(f)*.2;
              vec2 o=vec2(112.,-47.)+vec2(cos(a)*1.3,sin(a))*(20.+z*40.);
              vec2 g=seg(u,o,o+vec2(cos(a)*1.3,sin(a))*22.*(1.-z));
              b+=vec3(1.3,1.25,1.)*exp(-g.x*g.x/5.)*(1.-z)*on;
            }
          }
        }`,
        t,
        {
          q: [...centre, 0.1 - jolt * 0.05 + (1 - come) * 0.35 + leave * 0.4, 0],
          k1: size,
          k2: cl((t + 335) / 45) * (1 - cl((t - 120) / 170)),
          was: [open(t - gap * 0.25), 0, 0, 0],
        },
      );
    };
    return {
      card(t) {
        if (t < HITS[0].q - 5) return;
        G2("wdmc", HITS.map(cracksOn).join(""), t);
      },
      over(t) {
        const pn = pin("wonderman", ...FIST),
          A = at(t),
          B = at(t - 70);
        // how full his fists are: bursting as each blow goes in
        const charge = Math.max(
          0.55 * cl((t + 520) / 150) * (1 - cl((t + 300) / 90)),
          cl((t + 130) / 100) * (1 - cl((t - 60) / 180)),
          0.35 * (1 - cl((t - 120) / 250)),
        );
        G2(
          "wdmtr",
          `
          {
            vec2 q=p;
            for(int i=0;i<2;i++){
              vec2 c=i==0?G+${at2(HITS[0].to)}:G+${at2(HITS[1].to)};
              float q0=i==0?${fx(HITS[0].q)}:${fx(HITS[1].q)};
              float e=clamp((t-q0)/420.,0.,1.);
              if(t>q0&&e<1.)q+=shock(p,c,30.+eo(e)*(i==0?250.:470.),26.,(i==0?13.:30.)*(1.-e)*(1.-e));
            }
            b=base(q);
            // violet light torn off behind his fist
            vec2 a=uQ.xy,h=uQ.zw,d=h-a;
            float L=length(d);
            if(L>20.&&uK1>0.){
              d/=L;
              float x=dot(p-a,d),y=dot(p-a,vec2(-d.y,d.x)),k=clamp(x/L,0.,1.);
              float n=fbm(vec2(x*.014-t*.014,y*.06));
              float W=8.+52.*k;
              float e=smoothstep(0.,L*.6,x)*smoothstep(L+8.,L-34.,x)*uK1;
              ov(b,vec3(.14,.0,.28),exp(-sq(y/(W*.8)))*smoothstep(.34,.7,n)*e*.85);
              b+=${ION}*(exp(-sq((abs(y)-W*.55*n*1.5)/6.))+.3*exp(-sq(y/W)))*e*.9;
              b+=vec3(1.4,1.,1.5)*pow(ns(vec2((x-t*2.)*.02,y*.16)),5.)*exp(-sq(y/(W*.6)))*e*1.5;
            }
          }`,
          t,
          {
            q: [B.x - (A.x - B.x) * 0.5, B.y - (A.y - B.y) * 0.5, A.x, A.y],
            k1: Math.max(cl((t + 500) / 80) * (1 - cl((t + 300) / 80)), cl((t + 80) / 40) * (1 - cl((t - 40) / 140))),
          },
        );
        G2(
          "wdmo",
          `
          if(uAl>0.){
            // lit violet round his edge
            float halo=0.;
            for(int i=0;i<8;i++){
              float an=float(i)*.7854;
              halo+=art(p+vec2(cos(an),sin(an))*12.,NOW,3.2).a;
            }
            float ring_=clamp(halo/8.-art(p,NOW,1.).a,0.,1.)*uAl;
            float n=fbm(p*.06+vec2(0.,t*.006));
            ov(b,vec3(.2,.0,.4),smoothstep(0.,.5,ring_)*uK1*.6);
            b+=${ION}*ring_*(.4+1.6*n)*uK1*1.5;
            figure(b,p,vec3(.85,.35,1.25),uQ.xy,.12+uK1*.35);
          }` + krackle("uQ.xy", "uK2", 10, "uK1*uAl", 3),
          t,
          {
            art: "wonderman",
            pin: pn,
            at,
            blur: Math.max(18, frame.gap),
            al: al(t),
            q: [A.x, A.y, 0, 0],
            k1: charge,
            k2: 250 * A.s,
          },
        );
        G2(
          "wdmf",
          `
          {
            // the ionic charge on the fist that leads
            vec2 h=uQ.xy;
            float on=uK1*uAl,R=uK2;
            if(on>0.){
              vec2 d=p-h;
              float r=length(d),an=atan(d.y,d.x);
              float n=fbm(vec2(an*3.,r*.03-t*.012));
              b+=${ION}*exp(-sq((r-R*(.85+.4*n))/(R*.16)))*(.3+n)*on*.8;
              b+=vec3(1.,.5,1.3)*exp(-r/(R*.5))*on*.35;
              for(int j=0;j<5;j++){
                float a=float(j)*1.26+floor(t/45.)*2.4;
                b+=bolt(p,h,h+vec2(cos(a),sin(a))*R*(1.5+h1(float(j)+floor(t/45.))),float(j)*7.,18.,.9,${ION})*on*.75;
              }
            }
          }` +
            HITS.map(impact).join("") +
            krackle(
              `(G+${at2(HITS[0].to)})`,
              "40.+eo(P(-340.,-100.))*55.",
              9,
              "step(-340.,t)*(1.-P(-210.,-100.))",
              41,
            ) +
            krackle(`(G+${at2(HITS[1].to)})`, "70.+eo(P(0.,420.))*90.", 14, "step(0.,t)*(1.-P(260.,460.))", 77),
          t,
          { q: [A.x, A.y, 0, 0], k1: charge * al(t), k2: 240 * A.s },
        );
        board(t);
      },
    };
  })();

  /**
   * Bishop: he takes in energy and gives it back. Ribbons of every color are drawn out of what he aims at and into him,
   * he burns brighter with each, and then all of it goes back out of his rifle at once and burns a great hole.
   */
  const bishop = (() => {
    const MUZZLE = [553, 450],
      CORE = [330, 300];
    const HOLD = 400;
    const HUE = `
      #define HUE(i) (i==0?vec3(1.6,.12,.08):i==1?vec3(1.6,.62,.02):i==2?vec3(1.5,1.25,.08):i==3?vec3(.16,1.35,.28):\\
        i==4?vec3(.06,.95,1.5):i==5?vec3(.28,.28,1.75):vec3(1.45,.1,1.15))
    `;
    // Where on the card each ribbon comes out
    const FROM = [
      [-62, -96],
      [48, -112],
      [78, -34],
      [22, 8],
      [-66, 22],
      [68, 78],
      [-34, 104],
    ];
    const S = stand(550, 228, 0.205, { d: 240, out: 560, r: -0.26 });
    const at = (q) => {
      const a = S.at(q);
      // drawn back a little as he fills, then one short, hard kick when it goes
      const push = 30 * cl((q + 30) / 40) * Math.exp(-Math.max(q - 10, 0) / 75);
      const draw = 12 * cl((q + 420) / 300) * (1 - cl((q + 80) / 60));
      return { ...a, x: a.x - push - draw, y: a.y + push * 0.12 + draw * 0.1 };
    };
    const charge = (t) => Math.pow(cl((t + 430) / 340), 1.2) * (1 - cl((t - 20) / 160));
    return {
      card(t) {
        if (t < -450) return;
        G2(
          "bshc",
          HUE +
            `
          {
            // where it is drawn out of it, each place glows and is left dull
            float dr=P(-450.,-380.)*(1.-P(-190.,-70.));
            if(dr>0.){
              for(int i=0;i<7;i++){
                vec2 o=G;
                ${FROM.map((o, i) => `if(i==${i})o+=${at2(o)};`).join("")}
                float r=length(p-o);
                ov(b,vec3(.02),exp(-r*r/420.)*.5*dr);
                b+=HUE(i)*(exp(-sq((r-16.+5.*sin(t*.03+float(i)))/3.5))+exp(-r/10.)*.7)*dr;
              }
            }
          }
          if(t>-5.){
            vec2 d=p-G;
            float op=eo(P(0.,110.)),on=1.-P(1300.,1750.),since=max(t,0.),hot=exp(-since/520.);
            float n=fbm(p*.04),n2=ns(p*.14);
            float r=length(d*vec2(1.,.88))+(n-.5)*38.+(n2-.5)*9.;
            float R=62.*op;
            // scorched black far round it, with streaks blown outwards
            float a=atan(d.y,d.x),streak=pow(ns(vec2(a*11.,2.)),3.)*46.+pow(ns(vec2(a*27.,7.)),4.)*20.;
            ov(b,vec3(.085,.05,.032),smoothstep(R+34.+streak,R,r)*.74*on*op);
            ov(b,vec3(.02,.016,.016),smoothstep(R+20.+streak*.4,R-2.,r)*.94*on*op);
            float ck=pow(rdg(p*.06+4.),9.)*smoothstep(R+30.,R,r)*smoothstep(R-6.,R+4.,r);
            // through the card: black, the far side of the burn catching a little light
            float in_=smoothstep(R+1.,R-2.,r);
            ov(b,vec3(.008,.006,.008),in_*on);
            float rr=length((d-vec2(-5.,-7.))*vec2(1.,.88))+(n-.5)*38.+(n2-.5)*9.;
            ov(b,vec3(.13,.07,.045)*(.5+n2),in_*smoothstep(R-6.,R+3.,rr)*on);
            // the lip round it, raised and charred
            ov(b,vec3(.17,.12,.1)*(.45+clamp(-d.y/R*.6+.5,0.,1.))*(.6+.7*ns(p*.24)),
              exp(-sq((r-R-5.)/3.4))*on*op);
            // its edge still burning, in all the colors it was hit with, going to orange and out
            float k=fract(a/TAU+.5+n*.35)*7.;
            int i0=int(floor(k)),i1=int(mod(floor(k)+1.,7.));
            vec3 many=mix(HUE(i0),HUE(i1),fract(k));
            vec3 rim=mix(vec3(1.5,.5,.03),many,smoothstep(.16,.62,hot));
            rim=mix(rim,vec3(1.7,1.55,1.25),smoothstep(.72,1.,hot));
            float ember=smoothstep(.3,.65,ns(p*.09+vec2(0.,t*.0015))+.35*hot);
            float edge=exp(-sq((r-R)/2.6));
            ov(b,rim*(.7+.5*ns(p*.12-t*.003)),edge*ember*(1.-P(950.,1600.))*on*op);
            b+=rim*(exp(-abs(r-R)/9.)*.6*hot+ck*1.5*hot)*on*op;
            float em=pow(clamp(fbm(rot(.6)*p*.13+vec2(0.,t*.002))*1.7-.55,0.,1.),3.)*in_
              *smoothstep(R*.15,R*.9,r);
            b+=rim*em*2.*(1.-P(700.,1500.))*on;
            // smoke
            vec2 u=p-G+vec2(0.,30.);
            float sm_=fbm(vec2(u.x*.04+sin(u.y*.035+t*.004)*.5,u.y*.02+t*.0022));
            ov(b,vec3(.55,.52,.52),smoothstep(.5,.84,sm_)*exp(-sq(u.x/48.))*smoothstep(20.,-30.,u.y)
              *smoothstep(-130.,-60.,u.y)*P(120.,320.)*on*.6);
          }`,
          t,
        );
      },
      over(t) {
        const pn = pin("bishop", ...MUZZLE),
          A = at(t),
          muzzle = [A.x, A.y],
          core = pt("bishop", A, pn, ...CORE),
          C = charge(t);
        if (t > -480 && t < -40) {
          // The ribbons: out of the card and into him, thick where they are torn out, thin where he takes them in
          G2(
            "bshs",
            HUE +
              `
            {
              vec2 h=uQ.xy;
              for(int i=0;i<7;i++){
                float f=float(i);
                vec2 e=G;
                ${FROM.map((o, i) => `if(i==${i})e+=${at2(o)};`).join("")}
                float q0=-455.+f*22.;
                float head=clamp((t-q0)/150.,0.,1.),tail=pow(clamp((t-q0-170.)/150.,0.,1.),1.6);
                if(head<=0.||tail>=1.)continue;
                vec2 d=h-e,m=normalize(vec2(-d.y,d.x));
                float bend=(mod(f,2.)*2.-1.)*(60.+70.*h1(f+.3))+(f-3.)*14.;
                vec2 c1=e+d*.22+m*bend*1.35,c2=e+d*.72+m*bend*.35;
                #define BZ(u) (mix(mix(mix(e,c1,u),mix(c1,c2,u),u),mix(mix(c1,c2,u),mix(c2,h,u),u),u))
                float best=1e4,along=0.;
                vec2 was=BZ(tail);
                for(int j=1;j<=20;j++){
                  float u=mix(tail,head,float(j)/20.);
                  vec2 now=BZ(u);
                  vec2 g=seg(p,was,now);
                  if(g.x<best){best=g.x;along=mix(tail,head,(float(j-1)+g.y)/20.);}
                  was=now;
                }
                float ends=smoothstep(0.,.14,along-tail+.02)*smoothstep(head+.02,head-.08,along);
                float n=fbm(vec2(along*13.-t*.021+f*3.,f));
                float W=mix(13.,4.,along)*(.55+.9*n)*(.4+.6*ends);
                float wav=best+(fbm(p*.05+vec2(f*4.,-t*.004))-.5)*11.*(1.-along);
                vec3 col=HUE(i);
                ov(b,col*.5,smoothstep(W*1.5,W*.3,wav)*.8);
                b+=col*(exp(-sq(wav/(W*.62)))*.9+exp(-wav/(W*1.6))*.3);
                b+=vec3(1.5)*exp(-sq(wav/(W*.17+.6)))*(.35+.9*pow(ns(vec2(along*22.-t*.03,f+5.)),3.))*ends;
                // beads of it running into him
                for(int k=0;k<4;k++){
                  float u=fract(float(k)*.25+t*.0029+f*.13);
                  if(u<tail||u>head)continue;
                  float r=length(p-BZ(u));
                  b+=(col*exp(-r/6.)+vec3(1.2)*exp(-r*r/9.))*.8*(1.-u*.4);
                }
              }
            }`,
            t,
            { q: [...core, 0, 0] },
          );
        }
        // Him: brighter with everything he takes in
        G2(
          "bsho",
          SHK(12, 150) +
            HUE +
            `
          if(uAl>0.){
            float C=uK1;
            float halo=0.;
            for(int i=0;i<8;i++){
              float an=float(i)*.7854;
              halo+=art(p+vec2(cos(an),sin(an))*(8.+16.*C),NOW,3.6).a;
            }
            float ring_=clamp(halo/8.-art(p,NOW,1.).a,0.,1.)*uAl;
            vec2 d=p-uQ.xy;
            float k=fract(atan(d.y,d.x)/TAU-t*.0016+fbm(p*.02)*.6)*7.;
            int i0=int(floor(k)),i1=int(mod(floor(k)+1.,7.));
            vec3 many=mix(HUE(i0),HUE(i1),fract(k));
            float n=fbm(p*.055+vec2(0.,t*.007));
            ov(b,many*.6,smoothstep(0.,.45,ring_)*C*.75);
            b+=many*ring_*(.4+2.1*n)*C*1.5;
            figure(b,p,mix(vec3(1.25,.55,.35),vec3(1.4,1.2,1.),C),uQ.xy,.1+C*.75);
            vec4 a=artB(p);
            b+=(many*.6+a.rgb)*a.a*uAl*C*C*.34*(.5+n);
          }`,
          t,
          {
            art: "bishop",
            pin: pn,
            at,
            blur: t > 0 && t < 520 ? 3 : Math.max(18, frame.gap),
            al: S.al(t),
            q: [...core, 0, 0],
            k1: C,
          },
        );
        G2(
          "bshf",
          HUE +
            `
          {
            vec2 h=uQ.xy,o=uQ.zw;
            float C=uK1;
            // what he holds, turning in the rifle
            if(C>0.){
              vec2 d=p-o;
              float r=length(d),an=atan(d.y,d.x);
              float k=fract(an/TAU+t*.003)*7.;
              int i0=int(floor(k)),i1=int(mod(floor(k)+1.,7.));
              b+=mix(HUE(i0),HUE(i1),fract(k))*exp(-r/(8.+30.*C))*C*.85*uAl;
              b+=vec3(1.4)*exp(-r*r/(60.+320.*C*C))*C*uAl;
              for(int j=0;j<7;j++){
                float a=float(j)*.9+floor(t/42.)*2.3;
                float far=30.+62.*C*h1(float(j)+floor(t/42.));
                b+=bolt(p,o,o+vec2(cos(a),sin(a))*far,float(j)*5.,16.,.9,HUE(j))*C*C*uAl*.7;
              }
              b+=flare(p,h,22.+30.*C,vec3(1.2,.7,.4),C*C)*uAl;
            }
            // and all of it at once
            float hd=P(-65.,5.),tl=ei(P(${fx(HOLD)},${fx(HOLD + 130)}));
            if(hd>0.&&tl<1.){
              vec2 d=G-h;
              float L=length(d);
              d/=L;
              float x=dot(p-h,d),y=dot(p-h,vec2(-d.y,d.x)),k=x/L;
              float env=smoothstep(tl-.02,tl+.06,k)*smoothstep(hd+.02,hd-.04,k);
              float swell=1.+.45*exp(-max(t,0.)/90.)+.05*sin(t*.07);
              float W=(9.+29.*smoothstep(0.,.3,k))*swell*(1.-tl*.7);
              float n=fbm(vec2(x*.018-t*.031,y*.04)),n2=fbm(vec2(x*.05-t*.066,y*.13+4.));
              float yy=y+(n-.5)*W*.5;
              float r=abs(yy)/W;
              ov(b,vec3(.05,.01,.12),smoothstep(1.75,.9,r+(n2-.5)*.7)*env*.62);
              // its colors side by side, boiling into one another
              float kk=clamp(yy/W*.5+.5+(n2-.5)*.38+sin(x*.035-t*.04)*.07,0.,.999)*7.;
              int i0=int(floor(kk)),i1=int(min(floor(kk)+1.,6.));
              vec3 col=mix(HUE(i0),HUE(i1),smoothstep(.3,.7,fract(kk)));
              ov(b,col*(.72+.55*n2),smoothstep(1.28,.82,r+(n2-.5)*.45)*env);
              for(int j=0;j<7;j++){
                float f=float(j);
                float s0=sin(x*(.026+.002*f)-t*.028+f*.9)*W*(.75+.5*h1(f));
                float e=abs(y-s0+(fbm(vec2(x*.03-t*.04,f*3.))-.5)*16.);
                ov(b,HUE(j),exp(-sq(e/4.2))*.75*env);
                b+=HUE(j)*(exp(-sq(e/3.))*.4+exp(-e/13.)*.14)*env;
              }
              b+=col*exp(-max(r-1.,0.)*2.6)*.16*env;
              float streak=pow(ns(vec2((x-t*2.2)*.016,y*.2)),4.);
              b+=vec3(1.6)*streak*smoothstep(1.1,.2,r)*env*.6;
              b+=vec3(1.6,1.55,1.4)*exp(-sq(r/.2))*env;
              b+=flare(p,h,44.,vec3(1.2,.8,.5),(1.-tl)*uAl);
              // a round head to it on the way out
              b+=flare(p,h+d*L*hd,W*1.05,vec3(1.4,.7,1.),(1.-smoothstep(.9,1.,hd))*.8);
              // sparks of every color thrown off its sides
              for(int j=0;j<28;j++){
                float f=float(j),u=fract(h1(f)+t*.0017*(.6+h1(f+.2)));
                if(u>hd||u<tl)continue;
                float side=h1(f+.5)>.5?1.:-1.;
                vec2 c=h+d*L*u+vec2(-d.y,d.x)*side*(W*.8+fract(t*.004+h1(f+.7))*44.);
                int ic=int(mod(f,7.));
                float rr=length(p-c);
                b+=(HUE(ic)*exp(-rr/3.4)+vec3(1.)*exp(-rr*rr/4.))*(1.-tl);
              }
            }
          }
          if(t>0.){
            float z=t/1000.;
            li=boom(p,G,z*1.35,125.,vec3(1.,.55,.18),true,sm,sd);
            ov(b,mix(vec3(.07,.05,.06),vec3(.45,.4,.42),sd),sm*.55);
            b+=li*.36;
            for(int i=0;i<7;i++){
              float f=float(i);
              float e=P(f*34.,f*34.+440.);
              if(e>0.&&e<1.){
                float r=length(p-G)+(fbm(p*.04+f)-.5)*14.;
                float R=eo(e)*(215.-f*18.);
                b+=HUE(i)*(exp(-sq((r-R)/5.))+.3*exp(-abs(r-R)/15.))*pow(1.-e,1.4);
              }
              if(i<6)b+=sparks(p,G,z-f*.035,f+2.,120.+f*24.,HUE(i),.6,260.)*.75;
            }
            rocks(b,p,G,z,5.,8.,vec3(.62,.55,.44),vec3(.3,.22,.17),1.-smoothstep(.4,.65,z));
            float r=length(p-G);
            b+=vec3(1.5,1.35,1.15)*exp(-r*r/3600.)*exp(-t/45.)*.7;
          }`,
          t,
          { q: [...muzzle, ...core], k1: C },
        );
      },
    };
  })();

  /**
   * Adam Warlock: a golden cocoon grows over his card, light breaks out of its cracks and it bursts. He rises out of it
   * and strikes with a golden blast full of stars, which leaves a window into space burnt through what it hit.
   */
  const warlock = (() => {
    const HAND = [452, 182],
      BASE = [272, 500];
    const C = [188, 462];
    const HOLD = 420;
    const HOME = [532, 288];
    const at = (q) => {
      const u = cl((q + 325) / 215),
        k = 1 - Math.pow(1 - u, 2.6),
        b = Math.pow(cl((q - 520) / 300), 2);
      const kick = 20 * cl((q + 30) / 50) * (1 - cl((q - HOLD) / 200));
      return {
        x: lerpA(258, HOME[0], k) - kick - b * 60,
        y: lerpA(430, HOME[1], k) + kick * 0.35 + 7 * Math.sin(q / 190) + b * 60,
        s: lerpA(0.12, 0.262, k),
        r: lerpA(-0.24, 0, k) + 0.012 * Math.sin(q / 150),
      };
    };
    const al = (q) => Math.min(cl((q + 325) / 60), 1 - cl((q - 540) / 220));
    /** A star with four points. */
    const TWINKLE = `
      #define GLINT(c,z) ((exp(-abs((c).x)/((z)*.13+.1))*exp(-abs((c).y)/((z)+.1))\\
        +exp(-abs((c).y)/((z)*.13+.1))*exp(-abs((c).x)/((z)+.1))+exp(-length(c)/((z)*.25+.1)))\\
        *(1.-smoothstep((z)*1.6,(z)*4.2+.5,length(c))))
    `;
    return {
      card(t) {
        if (t < -10) return;
        G2(
          "awkc",
          TWINKLE +
            `
          {
            vec2 d=p-G-vec2(0.,2.);
            float op=eo(P(0.,150.)),on=1.-P(1350.,1750.),since=max(t,0.),hot=exp(-since/430.);
            float a=atan(d.y,d.x);
            float n=fbm(p*.032+2.),n2=ns(p*.12);
            // torn ragged, longer to some corners than to others
            float R=(62.+15.*sin(a*5.+1.)*sin(a*2.+.4))*op;
            float r=length(d*vec2(1.04,.92))+(n-.5)*34.+(n2-.5)*8.;
            float e=r-R;
            ov(b,vec3(.14,.07,.02),smoothstep(30.,3.,e)*.72*on*op);
            ov(b,vec3(.025,.012,.012),smoothstep(12.,3.,e)*.9*on*op);
            float in_=smoothstep(1.,-1.5,e);
            if(in_>0.){
              // deep space: clouds of gas far off, turning slowly, and stars in two depths
              vec2 w=rot(since*.00012)*d;
              float c1=fbm(w*.022+vec2(3.,since*.00008)),c2=fbm(w*.036+c1*2.2+8.);
              vec3 sky=vec3(.012,.012,.045);
              sky=mix(sky,vec3(.1,.07,.36),smoothstep(.32,.68,c1));
              sky=mix(sky,vec3(.52,.07,.42),smoothstep(.5,.78,c2));
              sky=mix(sky,vec3(.03,.42,.55),smoothstep(.56,.8,fbm(w*.028-c2+1.))*.85);
              sky+=vec3(1.,.55,.18)*pow(smoothstep(.62,.9,c2),2.)*.8;
              // a far galaxy
              vec2 g=rot(.5)*(w-vec2(-18.,14.))*vec2(1.,2.1);
              float gr=length(g),ga=atan(g.y,g.x);
              sky+=vec3(.9,.75,1.)*(exp(-gr*gr/22.)+exp(-gr/11.)*(.25+.5*sq(sin(ga*2.-gr*.28+since*.0012))));
              for(int l=0;l<2;l++){
                float cell=l==0?9.:23.;
                vec2 q=w+vec2(since*(l==0?.002:.005),0.)+float(l)*31.;
                vec2 id=floor(q/cell),fr=q-(id+.5)*cell;
                vec2 off=(h22(id+float(l)*7.)-.5)*cell*.7;
                float br=step(l==0?.5:.62,h2(id+3.));
                float tw=.65+.35*sin(since*.012+h2(id)*40.);
                vec2 c=fr-off;
                sky+=mix(vec3(.75,.85,1.2),vec3(1.2,.95,.7),h2(id+9.))*br*tw
                  *(l==0?exp(-dot(c,c)/1.1):GLINT(c,5.5)*.8);
              }
              // its depth: dark under the upper edge
              float rr=length((d-vec2(6.,10.))*vec2(1.04,.92))+(n-.5)*34.+(n2-.5)*8.;
              sky*=1.-.62*smoothstep(-9.,3.,rr-R);
              ov(b,sky,in_*on);
            }
            // a lip of gold poured round it, white while it is hot
            float lw=4.6+2.4*ns(p*.07+5.);
            float li=dot(normalize(d+.01),vec2(-.45,-.8));
            float prof=clamp((e-1.)/lw,-1.,1.);
            vec3 gold=mix(vec3(.3,.15,.02),vec3(.95,.66,.09),clamp(.55-prof*li*.9+(fbm(p*.1)-.5)*.9,0.,1.));
            gold+=vec3(1.3,1.1,.6)*exp(-sq((prof+li*.5)*2.4))*(.35+.5*ns(p*.16+vec2(since*.002,0.)));
            gold=mix(gold,vec3(1.7,1.5,.9),smoothstep(.25,.9,hot));
            ov(b,gold,smoothstep(lw+1.,lw-1.,abs(e-1.))*on*op);
            ov(b,vec3(.05,.025,0.),exp(-sq((abs(e-1.)-lw-.6)/1.))*.75*on*op);
            b+=vec3(1.4,.9,.15)*(exp(-abs(e)/11.)*(.22+.8*hot))*on*op;
            // motes of gold lying and drifting over the card
            for(int i=0;i<34;i++){
              float f=float(i);
              vec2 c=G+(vec2(h1(f),h1(f+.31))-.5)*vec2(190.,260.);
              c+=vec2(sin(since*.002+f*2.)*7.,-since*(.008+.016*h1(f+.6)));
              vec2 q=p-c;
              if(dot(q,q)>400.)continue;
              float tw=sq(.5+.5*sin(since*.009+f*3.7));
              float z=2.+5.*pow(h1(f+.8),3.);
              float a_=P(60.+200.*h1(f+.2),300.+200.*h1(f+.2))*on;
              ov(b,vec3(.62,.36,.0),smoothstep(z*.75,z*.2,length(q))*a_*.85);
              b+=vec3(1.5,1.1,.3)*GLINT(q,z*(.5+1.3*tw))*a_*(.3+.7*tw);
            }
          }`,
          t,
        );
      },
      over(t) {
        const pn = pin("warlock", ...HAND),
          A = at(t),
          hand = [A.x, A.y],
          base = pt("warlock", A, pn, ...BASE);
        // The cocoon, then its pieces
        if (t < 80) {
          const grow = 1 - Math.pow(1 - cl((t + 560) / 130), 3);
          const crack = cl((t + 462) / 148);
          G2(
            "awkk",
            `
            {
              float grow=uK1,k=uK2,burst=t+312.;
              vec2 c=uQ.xy;
              float sz=grow*(1.+.05*sin(t*.045)*k+.1*k*k);
              vec2 d=(p-c)/max(sz,.01);
              float up=clamp(-d.y/124.,-1.,1.);
              float knot=(fbm(vec2(atan(d.y,d.x)*2.6,3.))-.5)*.09+sin(d.y*.1+d.x*.045)*.018;
              vec2 e=d/vec2(70.*(1.-.1*up-.06*up*up),136.)/(1.+knot);
              float rr=length(e);
              if(burst<0.&&sz>.02){
                // light standing round it
                float an=atan(d.y,d.x);
                float ray=pow(ns(vec2(an*9.,t*.004)),3.)*2.4+pow(ns(vec2(an*23.,5.-t*.006)),4.)*2.;
                float dist=max(rr-1.,0.)*90.;
                b+=vec3(1.3,.9,.18)*exp(-dist/24.)*(.35+.5*k)*step(.98,rr);
                b+=vec3(1.5,1.15,.35)*ray*exp(-dist/(14.+40.*k))*k*k*step(.98,rr)*.8;
                ov(b,vec3(0.),smoothstep(1.35,.85,length((p-c-vec2(14.,20.))/vec2(70.,136.)/sz))*.35*(1.-step(rr,1.)));
                float in_=smoothstep(1.015,.985,rr);
                if(in_>0.){
                  float nz=sqrt(max(0.,1.-rr*rr));
                  vec3 N=vec3(e*.95,nz);
                  vec2 uv=e/(nz*.55+.55);
                  // grown in plates and veins, wrapped round it
                  vec2 w=uv*vec2(3.1,3.9)+(vec2(fbm(uv*3.),fbm(uv*3.+7.))-.5)*1.3;
                  vec2 id=floor(w),fr=fract(w);
                  float f1=8.,f2=8.;
                  for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
                    vec2 g=vec2(i,j),o=h22(id+g+11.);
                    float dd=length(g+.1+.8*o-fr);
                    if(dd<f1){f2=f1;f1=dd;}else if(dd<f2)f2=dd;
                  }
                  float seam=f2-f1;
                  float h0=fbm(w*1.6),hx=fbm((w+vec2(.06,0.))*1.6),hy=fbm((w+vec2(0.,.06))*1.6);
                  // strands wound round and round it
                  float turn=uv.y*13.+uv.x*5.5+fbm(uv*2.4)*3.,strand=abs(fract(turn/3.1416)-.5)*2.;
                  N=normalize(N+vec3(.28,.8,0.)*cos(turn*2.)*.55);
                  N=normalize(N+vec3((h0-hx)*5.,(h0-hy)*5.,0.)+vec3(0.,0.,(1.-smoothstep(0.,.25,seam))*-.15));
                  vec3 l=normalize(vec3(-.5,-.62,.6));
                  float dif=clamp(dot(N,l),0.,1.);
                  float sp=pow(max(dot(reflect(-l,N),vec3(0,0,1)),0.),18.);
                  vec3 gold=mix(vec3(.2,.085,.008),vec3(.9,.57,.07),dif);
                  gold+=vec3(1.25,1.05,.55)*sp*.9+vec3(1.,.55,.08)*pow(1.-nz,2.5)*.65;
                  gold*=(.78+.42*fbm(w*3.4))*(.7+.4*smoothstep(0.,.55,strand));
                  gold*=1.-.55*(1.-smoothstep(0.,.14,seam));
                  gold+=vec3(1.4,1.,.25)*exp(-sq((seam-.17)/.07))*.22;
                  // cracking from one place, the light inside showing through
                  float reach=length((uv-vec2(-.12,-.18))*vec2(1.,.8))-k*2.1+(fbm(uv*4.)-.5)*.5;
                  float open=smoothstep(.06,-.2,reach)*step(.001,k);
                  float wid=(.035+.17*k*k)*(.5+ns(w*2.));
                  float cr=smoothstep(wid+.04,wid*.35,seam)*open;
                  gold=mix(gold,vec3(1.7,1.6,1.15),cr);
                  gold+=vec3(1.6,.95,.15)*exp(-seam/(.07+.18*k))*open*(.4+k);
                  gold+=vec3(1.5,1.2,.5)*pow(k,5.)*(.5+nz);
                  ov(b,gold,in_);
                }
                b+=vec3(1.5,1.1,.3)*exp(-abs(rr-1.)*18.)*(.25+k);
              }
              if(burst>0.&&burst<390.){
                // it bursts: curved pieces of the shell, thrown and turning
                float z=burst/390.,s_=burst/1000.;
                for(int i=0;i<18;i++){
                  float f=float(i);
                  float a=TAU*(f+h1(f))/18.;
                  float v=(210.+330.*h1(f+.3));
                  vec2 o=c+vec2(cos(a)*70.,sin(a)*108.)*(.4+.6*h1(f+.8))+vec2(cos(a),sin(a)-.25)*v*(s_-.9*s_*s_)
                    +vec2(0.,330.*s_*s_);
                  float sx=cos(burst*.014*(h1(f+.5)-.5)*2.+f*2.);
                  vec2 q=rot(a+burst*.007*(h1(f+.6)-.5))*(p-o);
                  float w=11.+17.*h1(f+.4),hh=(8.+15.*h1(f+.9))*(.25+.75*abs(sx));
                  q.x+=q.y*q.y/(w*2.4);
                  float e_=abs(q.x)/w+abs(q.y)/hh-1.+(ns(q*.22+f)-.5)*.45;
                  if(e_<.3){
                    float li=clamp(.5+q.y/hh*.5*sign(sx)+(ns(q*.15+f)-.5)*.7,0.,1.);
                    vec3 col=mix(vec3(.28,.12,.01),vec3(1.15,.8,.14),li)+vec3(1.2,1.05,.6)*exp(-sq((q.y/hh+.35)*4.))*.6;
                    if(sx<0.)col=mix(col,vec3(1.7,1.45,.8),.6);
                    col=mix(col,vec3(1.7,1.5,.9),exp(-sq(e_/.16))*.8);
                    float aa=smoothstep(.12,-.06,e_)*(1.-smoothstep(.65,1.,z));
                    ov(b,col,aa);
                  }
                }
                float r=length(p-c);
                b+=vec3(1.6,1.4,.8)*exp(-r*r/(4200.+burst*90.))*exp(-burst/75.)*1.4;
                float R=eo(clamp(burst/300.,0.,1.))*112.;
                b+=(vec3(1.5,1.05,.2)*exp(-abs(r-R)/13.)+vec3(1.4)*exp(-sq((r-R)/3.)))*pow(1.-min(burst/300.,1.),1.5);
                b+=sparks(p,c,s_,7.,230.,vec3(1.5,1.,.15),.55,220.);
              }
            }`,
            t,
            { q: [C[0], C[1] - 4 * cl((t + 500) / 180), 0, 0], k1: grow, k2: crack },
          );
        }
        const charge = cl((t + 230) / 150) * (1 - cl((t - HOLD) / 120));
        G2(
          "awko",
          SHK(26, 480) +
            TWINKLE +
            `
          {
            // the light he comes up on: it covers where his painting ends
            vec2 q=p-uQ.zw;
            float on=uK1*P(-310.,-230.);
            float n=fbm(vec2(q.x*.035,q.y*.03+t*.004));
            b+=vec3(1.35,.85,.12)*exp(-sq(q.x/105.)-sq(q.y/(34.+20.*n)))*on*(.35+.8*n);
          }
          if(uAl>0.){
            float halo=0.;
            for(int i=0;i<8;i++){
              float an=float(i)*.7854;
              halo+=art(p+vec2(cos(an),sin(an))*11.,NOW,3.2).a;
            }
            float ring_=clamp(halo/8.-art(p,NOW,1.).a,0.,1.)*uAl;
            ov(b,vec3(.62,.3,.0),smoothstep(0.,.5,ring_)*.5);
            b+=vec3(1.5,1.05,.2)*ring_*(.6+fbm(p*.05+vec2(0.,t*.005)))*(.7+exp(-max(t+150.,0.)/200.));
            figure(b,p,vec3(1.35,1.,.35),uQ.xy,.1+uK2*.32+.4*exp(-max(t+280.,0.)/120.));
            // newly out of it, he is all light
            vec4 a=artB(p);
            b=mix(b,vec3(1.35,1.05,.4),a.a*uAl*(1.-P(-300.,-170.))*.85);
          }
          {
            // the light at his waist goes on rising
            vec2 q=p-uQ.zw;
            float on=uK1*P(-300.,-200.);
            float n=fbm(vec2(q.x*.06,q.y*.045+t*.006));
            b+=vec3(1.4,.92,.16)*exp(-sq(q.x/88.)-sq((q.y-4.)/22.))*smoothstep(.25,.75,n)*on*1.25;
            for(int i=0;i<22;i++){
              float f=float(i),u=fract(h1(f)+t*.0009*(.6+h1(f+.4)));
              vec2 c=uQ.zw+vec2((h1(f+.2)-.5)*210.+sin(u*6.+f)*12.,40.-u*(170.+90.*h1(f+.7)));
              vec2 g=p-c;
              if(dot(g,g)<300.)b+=vec3(1.5,1.1,.28)*GLINT(g,3.+5.*h1(f+.9))*sin(3.1416*u)*on;
            }
          }`,
          t,
          {
            art: "warlock",
            pin: pn,
            at,
            blur: Math.max(18, frame.gap),
            al: al(t),
            q: [...hand, ...base],
            k1: al(t),
            k2: charge,
          },
        );
        G2(
          "awkf",
          TWINKLE +
            `
          {
            vec2 h=uQ.xy;
            float C=uK1;
            // a star gathering in his hand
            if(C>0.){
              vec2 q=p-h;
              float r=length(q);
              b+=gather(p,h,P(-240.,-60.),vec3(1.4,1.,.25));
              b+=vec3(1.4,.95,.15)*exp(-r/(12.+20.*C))*C*.8*uAl;
              b+=vec3(1.5,1.4,.9)*GLINT(rot(t*.0025)*q,6.+30.*C)*C*uAl*.75;
              float R=30.+26.*(1.-C);
              b+=vec3(1.4,1.,.3)*exp(-sq((r-R)/2.))*smoothstep(-.2,.4,sin(atan(q.y,q.x)*5.+t*.012))*C*uAl;
            }
            float hd=P(-75.,0.),tl=ei(P(${fx(HOLD)},${fx(HOLD + 130)}));
            if(hd>0.&&tl<1.){
              vec2 d=G-h;
              float L=length(d);
              d/=L;
              vec2 m=vec2(-d.y,d.x);
              float x=dot(p-h,d),y=dot(p-h,m),k=x/L;
              float env=smoothstep(tl-.02,tl+.07,k)*smoothstep(hd+.02,hd-.04,k);
              float W=(8.+34.*smoothstep(0.,.75,k))*(1.+.4*exp(-max(t,0.)/90.))*(1.-tl*.6);
              float n=fbm(vec2(x*.015-t*.024,y*.045)),n2=fbm(vec2(x*.045-t*.055,y*.12+9.));
              float yy=y+(n-.5)*W*.7;
              float r=abs(yy)/W;
              // the night round it
              ov(b,mix(vec3(.04,.02,.2),vec3(.42,.04,.42),n2),smoothstep(2.5,1.,r+(n2-.5)*1.4)*env*.85);
              vec3 gold=mix(vec3(1.35,.55,.0),vec3(1.5,1.12,.14),smoothstep(1.1,.35,r));
              ov(b,gold*(.8+.4*n2),smoothstep(1.2,.65,r+(n2-.5)*.75)*env);
              b+=vec3(1.4,.85,.1)*exp(-max(r-1.,0.)*3.4)*.18*env;
              float flow=pow(rdg(vec2((x-t*1.4)*.02,yy*.065)),5.);
              b+=vec3(1.4,1.2,.6)*flow*smoothstep(1.1,.2,r)*env;
              b+=vec3(1.6,1.55,1.25)*exp(-sq(r/.3))*env;
              // stars carried along in it
              for(int i=0;i<34;i++){
                float f=float(i),u=fract(h1(f)+t*.0013*(.5+h1(f+.2)));
                if(u>hd||u<tl)continue;
                vec2 c=h+d*L*u+m*(h1(f+.5)-.5)*(W*3.6)*(1.+.15*sin(t*.01+f));
                vec2 g=p-c;
                if(dot(g,g)>900.)continue;
                float z=4.+15.*pow(h1(f+.8),2.5);
                float tw=.6+.4*sin(t*.03+f*5.);
                ov(b,vec3(.18,.06,.2),smoothstep(z*.7,0.,length(g))*.5*(1.-tl));
                b+=mix(vec3(1.5,1.45,1.2),vec3(.7,.85,1.6),step(.7,h1(f+.9)))*GLINT(g,z)*tw*(1.-tl);
              }
              b+=flare(p,h,40.,vec3(1.4,.95,.2),(1.-tl)*uAl);
              b+=flare(p,h+d*L*hd,W*1.05,vec3(1.4,.9,.2),(1.-smoothstep(.9,1.,hd))*.85);
            }
          }
          if(t>0.){
            float z=t/1000.;
            li=boom(p,G,z*1.25,120.,vec3(1.,.7,.1),false,sm,sd);
            ov(b,mix(vec3(.08,.04,.16),vec3(.36,.18,.4),sd),sm*.5);
            b+=li*.45;
            vec2 q=p-G;
            float r=length(q);
            // one great star where it strikes, and rings of it going out
            float s0=exp(-t/150.);
            b+=vec3(1.5,1.3,.75)*GLINT(rot(.12+t*.0006)*q,150.*s0+4.)*s0;
            b+=vec3(1.4,1.1,.5)*GLINT(rot(.9)*q,90.*s0+2.)*s0*.6;
            for(int i=0;i<2;i++){
              float e=P(float(i)*80.,float(i)*80.+440.);
              if(e>0.&&e<1.){
                float R=eo(e)*(165.-float(i)*50.);
                float rr=r+(fbm(p*.04+float(i))-.5)*12.;
                b+=(vec3(1.5,1.05,.18)*(exp(-sq((rr-R)/5.))+.3*exp(-abs(rr-R)/17.))+vec3(1.)*exp(-sq((rr-R)/2.)))
                  *pow(1.-e,1.4);
              }
            }
            for(int i=0;i<26;i++){
              float f=float(i),a=h1(f+40.)*TAU,v=60.+110.*h1(f+41.);
              vec2 c=G+vec2(cos(a),sin(a))*v*(1.-exp(-z*5.));
              vec2 g=p-c;
              float tw=(1.-P(260.,520.))*(.6+.4*sin(t*.03+f));
              if(dot(g,g)<900.)b+=vec3(1.5,1.25,.55)*GLINT(g,3.+9.*pow(h1(f+42.),2.))*tw;
            }
            b+=sparks(p,G,z,11.,180.,vec3(1.5,1.,.15),.7,200.);
            b+=sparks(p,G,z-.12,19.,150.,vec3(.75,.5,1.5),.65,180.)*.7;
            b+=vec3(1.5,1.35,1.)*exp(-r*r/3200.)*exp(-t/40.)*.6;
          }`,
          t,
          { q: [...hand, 0, 0], k1: charge },
        );
      },
    };
  })();

  return {
    vision,
    nova,
    ironheart,
    "war-machine": warMachine,
    "wonder-man": wonderMan,
    bishop,
    "adam-warlock": warlock,
  };
}
