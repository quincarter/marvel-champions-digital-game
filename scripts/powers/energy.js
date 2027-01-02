/** Powers of light and energy: what the gems, hands and eyes of these heroes give off. */

export function energy(kit) {
  const { G2, SHK, FLASH, frame, pin, stand, fx, SPARKS } = kit;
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
  return { vision };
}
