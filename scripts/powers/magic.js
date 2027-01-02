/** Powers of magic, mind and nature: hexes, portals and ice. */

export function magic(kit) {
  const { G, G2, SHK, FLASH, frame, pin, pt, cl, lerpA, fx, at2 } = kit;
  const smear = () => Math.max(18, frame.gap);
  const smooth = (u) => u * u * (3 - 2 * u);

  /**
   * Iceman: a bridge of ice builds itself under him from his card, and he slides along its tip. His blast freezes the
   * whole card he attacks: frost creeps in from the edges and a thick faceted sheet of ice stays on it. Being a
   * show-off, he rides up to it and slaps it in passing, which leaves his handprint melted into the frost; the ice
   * creaks, cracks and sheds a little snow. Then the bridge breaks up and falls away.
   */
  const iceman = (() => {
    const track = (x) => {
      if (x > 542) return 934 - x;
      const u = cl((x - 112) / 430);
      return 520 - 128 * u - 48 * Math.sin(2 * Math.PI * u);
    };
    const FB =
      "\n#define U(x) clamp(((x)-112.)/430.,0.,1.)\n" +
      "#define FB(x) ((x)>542.?934.-(x):520.-128.*U(x)-48.*sin(6.2832*U(x)))\n";
    const SLAP = 590;
    const way = (q) => {
      const u = cl((q + 520) / 370);
      return lerpA(135, 482, (u + smooth(u)) / 2);
    };
    const at = (q) => {
      const u = cl((q + 520) / 370),
        aim = smooth(cl((q + 210) / 130)),
        go = cl((q - 320) / (SLAP - 320)),
        on = (go + smooth(go)) / 2,
        off = cl((q - SLAP) / 320),
        x = q < 360 ? way(q) : lerpA(482, 648, on),
        slope = Math.atan((track(x + 20) - track(x - 20)) / 40),
        kick = q > -90 ? 9 * Math.exp(-Math.max(0, q - 40) / 200) * cl((q + 90) / 60) * (1 - on) : 0;
      return {
        x: x - kick + 150 * off,
        y: track(x) + 4 + kick * 0.5 - 70 * off + 90 * off * off,
        s: lerpA(0.07, 0.265, smooth(Math.min(1, u * 1.35))) * (1 - 0.18 * off),
        r: lerpA(slope * 0.55 + 0.04 * Math.sin(q / 60), -0.5, aim) - 0.22 * on - 0.4 * off,
      };
    };
    const al = (q) => Math.min(cl((q + 530) / 70), 1 - cl((q - 690) / 190));

    /** The bridge, in chunks that stay together until it breaks. `uK1` is how far along it has grown. */
    const BRIDGE = `
      {
        float born=P(-545.,-470.);
        // cold mist rolling off the underside
        float dv=p.y-FB(p.x);
        float mx=smoothstep(uK1+60.,uK1-70.,p.x)*smoothstep(30.,150.,p.x);
        float mist=smoothstep(.34,.82,fbm(p*.017+vec2(-t*.0009,-t*.0004)));
        ov(b,mix(vec3(.62,.78,.92),vec3(.96,.99,1.),fbm(p*.04)),
          mist*exp(-sq((dv-62.)/38.))*mx*born*.62*(1.-P(860.,1200.)));
        for(int k=0;k<10;k++){
          float f=float(k);
          float fall=max(t-690.-h1(f+3.)*90.-(9.-f)*7.,0.)/700.;
          float cx=139.5+f*55.;
          vec2 c=vec2(cx,FB(cx)+14.);
          vec2 q=p-vec2((h1(f)-.5)*90.*fall,860.*fall*fall-30.*fall*h1(f+1.));
          q=c+(q-c)*rot((h1(f+5.)-.5)*3.2*fall);
          float cid=clamp(floor((q.x-112.+(ns(vec2(q.y*.09,3.))-.5)*24.)/55.),0.,9.);
          if(cid!=f||q.x<80.||q.x>uK1+50.)continue;
          float gone=1.-P(850.+h1(f+7.)*90.,1060.+h1(f+7.)*90.);
          if(gone<=0.)continue;
          float y0=FB(q.x),sl=(FB(q.x+4.)-FB(q.x-4.))/8.;
          float n=(q.y-y0)/sqrt(1.+sl*sl*.6),vd=q.y-y0;
          float jag=(fbm(q*.07)-.5)*40.;
          float m=smoothstep(uK1+6.,uK1-16.,q.x+jag)*smoothstep(92.,130.,q.x+jag*.4)*born*gone;
          if(m<=0.)continue;
          float th=mix(32.,58.,U(q.x))*(1.-.35*P(542.,660.)*step(542.,q.x))+(fbm(vec2(q.x*.045,2.))-.5)*22.;
          float top=-13.+(ns(vec2(q.x*.08,7.))-.5)*8.;
          // icicles hang from it, and get longer for a moment after it is laid
          for(int j=0;j<2;j++){
            float w=j==0?25.:15.;
            float xx=q.x+float(j)*7.3,id=floor(xx/w),fr=fract(xx/w)-.5;
            float h=h1(id+float(j)*37.);
            float age=clamp((uK1-q.x)/90.,0.,1.);
            float L=(j==0?18.+86.*h*h:10.+40.*h)*(.35+.65*age);
            float dd=(vd-th+9.)/L;
            if(dd<0.||dd>1.)continue;
            float hw=w*.44*pow(1.-dd,1.3)*(.6+.55*h1(id+3.))+.25;
            float dx=fr*w+(h1(id+9.)-.5)*3.*dd;
            float cov=smoothstep(hw+.8,hw-.8,abs(dx));
            float sd=dx/max(hw,1.);
            vec3 ic=mix(vec3(.16,.46,.82),vec3(.82,.96,1.),smoothstep(.7,-.7,sd));
            ic+=vec3(.55,.5,.4)*exp(-sq((sd+.35)*4.5));
            ic*=1.-.35*smoothstep(.65,1.,sd);
            ov(b,ic,cov*m*(.96-.3*dd*(1.-dd)));
          }
          float body=smoothstep(top-1.,top+1.,n)*smoothstep(th+1.4,th-1.4,n+(ns(q*.22)-.5)*5.);
          if(body>0.){
            // facets frozen inside: the nearest two of scattered points
            vec2 u=vec2(q.x*.043,n*.075),ui=floor(u);
            float d1=9.,d2=9.,hc=0.;
            for(int a=-1;a<=1;a++)for(int d=-1;d<=1;d++){
              vec2 g=ui+vec2(a,d);
              float l=length(g+h22(g)-u);
              if(l<d1){d2=d1;d1=l;hc=h2(g+5.);}else if(l<d2)d2=l;
            }
            float ed=d2-d1,face=smoothstep(top+17.,top+19.,n);
            float dep=clamp((n-top-19.)/max(th-top-19.,1.),0.,1.);
            vec3 side=mix(vec3(.34,.72,.97),vec3(.03,.15,.43),pow(dep,.8));
            side*=.62+.85*hc;
            side+=vec3(.5,.72,.85)*smoothstep(.09,.0,ed)*(.3+.6*step(.5,hc));
            side+=vec3(.35,.6,.75)*pow(max(0.,sin(q.x*.21+fbm(q*.04)*9.)),10.)*(1.-dep*.5);
            vec3 up=mix(vec3(.97,1.,1.),vec3(.62,.86,1.),clamp((n-top)/18.,0.,1.));
            up*=.86+.3*ns(vec2(q.x*.025+n*.05,n*.42));
            up+=vec3(.25)*smoothstep(.08,0.,ed);
            vec3 ic=mix(up,side,face);
            ic+=vec3(.9,.95,1.)*exp(-sq((n-top-18.)/1.8));
            ic+=vec3(.9,.97,1.)*exp(-sq((n-top-.8)/1.1))*.7;
            ic+=vec3(.35,.7,.9)*exp(-sq((n-th+3.)/2.2));
            // freshly grown ice is brighter
            ic+=vec3(.55,.8,1.)*exp(-max(uK1-q.x,0.)/34.)*P(-560.,-500.)*(1.-P(-200.,-60.));
            ov(b,ic,body*m*mix(.97,.9,face));
          }
          // it cracks before it falls
          float e=abs(fract((q.x-112.+(ns(vec2(q.y*.09,3.))-.5)*24.)/55.+.5)-.5)*55.;
          ov(b,vec3(.96,1.,1.),smoothstep(2.4,.4,e)*body*m*P(640.,690.));
        }
        // crystals bursting out at the front while it grows
        float live=P(-520.,-460.)*(1.-P(-150.,-60.))+P(320.,350.)*(1.-P(520.,580.));
        if(live>0.){
          vec2 o=vec2(uK1-14.,FB(uK1-14.)+8.);
          for(int i=0;i<9;i++){
            float f=float(i),an=-1.5+2.3*h1(f+1.),l=(18.+38.*h1(f+2.))*(.6+.4*sin(t*.05+f*2.));
            vec2 q=(p-o)*rot(an);
            float x=q.x/l,hw=7.*(1.-x)*(.5+h1(f+4.));
            float cov=step(0.,x)*step(x,1.)*smoothstep(hw+.8,hw-.8,abs(q.y));
            ov(b,q.y<0.?vec3(.93,.99,1.):vec3(.28,.62,.93),cov*live*.93);
          }
        }
        // ice thrown up behind him as he slides
        for(int i=0;i<60;i++){
          float f=float(i),tb=-500.+f*6.2,age=(t-tb)/1000.;
          if(age<0.||age>.36||tb>-150.)continue;
          float u=clamp((tb+520.)/370.,0.,1.),xx=mix(135.,482.,mix(u,u*u*(3.-2.*u),.5));
          vec2 v=vec2(-90.-180.*h1(f),-160.-190.*h1(f+.3));
          vec2 c=vec2(xx+(h1(f+.6)-.5)*44.,FB(xx))+v*age+vec2(0.,700.*age*age);
          vec2 q=(p-c)*rot(f+age*14.);
          float z=(2.5+6.*pow(h1(f+.8),2.))*(1.-age/.36);
          float cov=smoothstep(z+.8,z-.8,abs(q.x)+abs(q.y)*1.9);
          ov(b,q.y<0.?vec3(.97,1.,1.):vec3(.35,.7,.96),cov*.95);
        }
        // glitter in the cold air round it
        vec2 gi=floor(p/27.);
        vec2 gc=(gi+.15+.7*h22(gi))*27.;
        float near=exp(-sq((gc.y-FB(gc.x)-16.)/62.))*smoothstep(uK1+50.,uK1-20.,gc.x)*step(90.,gc.x);
        float tw=pow(max(0.,sin(t*.017+h2(gi+2.)*TAU)),8.)*step(.45,h2(gi+4.));
        vec2 d=p-gc;
        b+=vec3(.8,.93,1.)*tw*near*born*(1.-P(880.,1200.))
          *(exp(-dot(d,d)/3.)*1.3+.6*(exp(-abs(d.x)*1.3-abs(d.y)/4.)+exp(-abs(d.y)*1.3-abs(d.x)/4.)));
      }`;

    /** He is made of ice: the painting's greys are turned to deep and bright blues, and his trunks kept dark. */
    const FIGURE = `
      if(uAl>0.){
        float sh=art(p-vec2(14.,22.),NOW,5.).a;
        ov(b,vec3(.01,.03,.09),sh*.42*uAl);
        vec4 a=artB(p);
        if(a.a>.002){
          vec3 c=a.rgb/a.a;
          float lum=dot(c,vec3(.3,.55,.15));
          float warm=clamp((c.g-c.b)*9.+.25,0.,1.);
          vec3 ice=mix(vec3(.015,.07,.22),vec3(.13,.43,.78),smoothstep(.08,.5,lum));
          ice=mix(ice,vec3(.55,.83,1.),smoothstep(.46,.76,lum));
          ice=mix(ice,vec3(.98,1.,1.),smoothstep(.8,.97,lum));
          vec3 col=mix(c*vec3(.75,.85,1.2),ice,max(warm,smoothstep(.42,.6,lum))*.94);
          // light inside him, moving as he does
          col+=vec3(.1,.35,.6)*pow(max(0.,sin((p.x+p.y*1.7)*.055+fbm(p*.03)*7.+t*.006)),6.)*smoothstep(.35,.7,lum);
          float rim=clamp(a.a-art(p+vec2(-5.,-6.),NOW,3.).a,0.,1.);
          float low=clamp(a.a-art(p+vec2(6.,6.),NOW,3.).a,0.,1.);
          col+=vec3(.7,.92,1.)*rim*.8+vec3(.1,.45,.9)*low*.6;
          col+=vec3(.6,.85,1.)*exp(-length(uQ.xy-p)/70.)*P(-220.,-40.)*(1.-P(240.,420.))*.55;
          b=b*(1.-a.a*uAl)+col*a.a*uAl;
        }
        // a glint on him now and then
        vec2 gi=floor(p/34.);
        vec2 gc=(gi+.2+.6*h22(gi))*34.;
        vec2 d=p-gc;
        float tw=pow(max(0.,sin(t*.012+h2(gi)*TAU)),14.)*step(.6,h2(gi+7.));
        b+=vec3(.9,.97,1.)*tw*art(gc,NOW,1.).a*uAl
          *(exp(-dot(d,d)/4.)+exp(-abs(d.x)*1.2-abs(d.y)/6.)+exp(-abs(d.y)*1.2-abs(d.x)/6.))*.9;
      }`;

    /** The blast from his fist: a white stream with ice turning in it, widening onto the card. */
    const BLAST = `
      {
        vec2 h=uQ.xy,d=G-h;
        float L=length(d);
        d/=L;
        vec2 nn=vec2(-d.y,d.x);
        float x=dot(p-h,d),y=dot(p-h,nn),u=x/L;
        float hd=P(-90.,0.),tl=ei(P(190.,330.));
        float in_=smoothstep(tl-.04,tl+.03,u)*smoothstep(hd+.05,hd-.03,u)*step(.001,hd)*step(tl,.999);
        float w=7.+46.*pow(clamp(u,0.,1.),1.4);
        float n=fbm(vec2(x*.022-t*.022,y*.06));
        float yy=y+(n-.5)*w*.9;
        ov(b,mix(vec3(.25,.62,.97),vec3(.9,.98,1.),smoothstep(.35,.75,n)),exp(-sq(yy/(w*.72)))*in_*.9);
        b+=vec3(1.)*exp(-sq(yy/(w*.22)))*in_*.9+vec3(.15,.5,.95)*exp(-abs(yy)/(w*.9))*in_*.5;
        for(int i=0;i<3;i++){
          float ph=x*.055-t*.032+float(i)*2.094;
          float sy=y-sin(ph)*w*.85;
          b+=vec3(.75,.93,1.)*exp(-sq(sy/2.2))*in_*(.35+.65*smoothstep(-.4,1.,cos(ph)));
        }
        for(int i=0;i<30;i++){
          float f=float(i),k=fract(h1(f)+t*.0042);
          if(k>hd||k<tl||hd<=0.)continue;
          float wk=7.+46.*pow(k,1.4);
          vec2 c=h+d*L*k+nn*(h1(f+.4)-.5)*wk*2.3;
          vec2 q=p-c;
          vec2 r=vec2(dot(q,d),dot(q,nn));
          float z=(5.+10.*h1(f+.7))*(.4+.6*k);
          float cov=smoothstep(z+.9,z-.9,abs(r.x)*.75+abs(r.y)*2.4);
          ov(b,r.y<0.?vec3(.97,1.,1.):vec3(.18,.52,.9),cov*step(tl,.999));
        }
        b+=gather(p,h,P(-300.,-80.),vec3(.6,.88,1.))*uAl;
        b+=flare(p,h,30.,vec3(.35,.75,1.),P(-290.,-90.)*(1.-P(190.,340.)))*uAl;
      }`;

    /** What the blast throws up where it lands, and the smack of his hand. */
    const IMPACT = `
      {
        float e=P(0.,430.);
        if(e>0.&&e<1.){
          float r=length(p-G)-eo(e)*180.+(fbm(p*.045)-.5)*56.;
          ov(b,mix(vec3(.55,.8,1.),vec3(1.),fbm(p*.08)),exp(-sq(r/15.))*pow(1.-e,1.3));
        }
        float vap=exp(-sq((length((p-G)/vec2(.82,1.))-150.-eo(P(0.,900.))*40.)/42.));
        ov(b,vec3(.82,.91,1.),vap*smoothstep(.4,.8,fbm(p*.02+vec2(t*.0006,-t*.001)))*.6*P(0.,90.)*(1.-P(560.,1000.)));
        // splinters of ice knocked out of it
        if(t>25.){
          float fade=1.-P(420.,560.);
          for(int i=0;i<26;i++){
            float f=float(i),a=TAU*h1(f+70.),v=.3+.9*h1(f+71.);
            vec2 c=G+vec2(cos(a),sin(a)-.35)*v*145.*(1.-exp(-s*6.))+vec2(0.,520.*s*s);
            vec2 q=(p-c)*rot(a+s*(h1(f+72.)-.5)*14.);
            float z=7.+19.*pow(h1(f+73.),2.),hw=z*.3;
            float e=abs(q.x)/z+abs(q.y-(q.x>0.?q.x*.18:0.))/hw-1.;
            float cov=smoothstep(.16,-.16,e)*fade;
            vec3 col=q.y<0.?mix(vec3(.6,.86,1.),vec3(1.),smoothstep(z,-z,q.x)):mix(vec3(.08,.34,.72),vec3(.4,.74,1.),
              smoothstep(-z,z,q.x));
            ov(b,col,cov*.93);
            b+=vec3(.8,.94,1.)*exp(-sq(e*hw/1.3))*fade*.7;
          }
        }
        b+=sparks(p,G,s,2.,170.,vec3(.55,.82,1.),.7,260.);
        vec2 d=p-G;
        float r=length(d),an=atan(d.y,d.x);
        float ry=pow(ns(vec2(an*8.,3.)),5.)*3.;
        b+=vec3(.85,.95,1.)*(exp(-r*r/4200.)*1.3+ry*exp(-r/110.)*smoothstep(12.,60.,r))*exp(-max(t,0.)/70.)
          *step(0.,t);
        b+=sparks(p,G+vec2(-40.,20.),(t-590.)/1000.,8.,150.,vec3(.75,.92,1.),.45,340.);
      }`;

    return {
      card(t) {
        if (t < 0) return;
        G2(
          "icec",
          `
          vec2 d=p-G,hs=vec2(104.,145.);
          vec2 q=abs(d)-(hs-15.);
          // how far in from the card's edge
          float e=15.-length(max(q,0.))-min(max(q.x,q.y),0.);
          // its outline is broken ice, not the card's ruled edge
          e-=5.+22.*fbm(p*.06+11.);
          float creep=eo(P(0.,440.));
          float nz=fbm(p*.028+3.),fern=rdg(p*.055);
          float reach=creep*230.*(.5+nz)-6.;
          float ei_=e+(fern-.5)*34.;
          float ragged=smoothstep(0.,2.5,e);
          float ice=smoothstep(reach+2.,reach-9.,ei_)*P(0.,30.)*ragged;
          float rim=smoothstep(70.,0.,e);
          // the sheet: a clear blue, thicker and whiter at the edges
          ov(b,mix(vec3(.4,.72,.97),vec3(.86,.96,1.),rim*rim),(.2+.5*rim*rim)*ice);
          // facets, each leaning its own way: lit or shaded, as if the card showed through bent
          vec2 u=(p-G)/vec2(40.,52.)+(vec2(ns(p*.035),ns(p*.035+9.))-.5)*.5,ui=floor(u);
          float d1=9.,d2=9.;
          vec2 id=vec2(0.),to1=vec2(0.),to2=vec2(0.);
          for(int a=-1;a<=1;a++)for(int c=-1;c<=1;c++){
            vec2 g=ui+vec2(a,c);
            vec2 v=g+h22(g)-u;
            float l=length(v);
            if(l<d1){d2=d1;to2=to1;d1=l;to1=v;id=g;}else if(l<d2){d2=l;to2=v;}
          }
          vec2 tilt=h22(id+21.)-.5;
          float lit=dot(tilt,vec2(-.9,-1.2))+dot(u-ui-.5,vec2(-.12,-.18));
          ov(b,lit>0.?vec3(.93,.985,1.):vec3(.05,.24,.55),clamp(abs(lit),0.,1.)*.4*ice);
          float ed=dot((to1+to2)*.5,normalize(to2-to1+1e-4))*42.;
          float keep=step(.42,h2(id+44.))*.75+.25;
          ov(b,vec3(.03,.2,.48),smoothstep(9.,1.5,ed)*.5*keep*ice);
          ov(b,vec3(.94,.99,1.),smoothstep(1.6,.4,ed)*.45*keep*ice);
          // a thick bevelled rim, lit from above
          vec2 nrm=normalize(sign(d)*(max(q,0.)+vec2(step(q.y,q.x),step(q.x,q.y))*.01));
          float l2=dot(nrm,vec2(-.55,-.83));
          float bev=smoothstep(17.,12.,e+(ns(p*.11)-.5)*9.);
          ov(b,mix(vec3(.1,.38,.72),vec3(.97,1.,1.),clamp(l2*.9+.45+(ns(p*.09+4.)-.5)*.9,0.,1.)),bev*.9*ice);
          ov(b,vec3(.97,1.,1.),exp(-sq((e-16.+(ns(p*.11)-.5)*9.)/1.6))*.85*ice);
          ov(b,vec3(.04,.2,.45),exp(-sq((e-20.+(ns(p*.11)-.5)*9.)/2.4))*.4*ice);
          // icicles frozen down from the top edge
          float w=17.,ix=floor((p.x-G.x)/w),fr=fract((p.x-G.x)/w)-.5;
          float L=(16.+58.*pow(h1(ix+4.),2.))*eo(P(180.,620.));
          float dd=(d.y+hs.y-12.)/max(L,1.);
          if(dd>0.&&dd<1.){
            float hw=w*.4*pow(1.-dd,1.3)+.2,sx=fr*w;
            vec3 ic=mix(vec3(.18,.5,.85),vec3(.92,.99,1.),smoothstep(.6,-.6,sx/hw));
            ov(b,ic+vec3(.4)*exp(-sq((sx/hw+.35)*4.)),smoothstep(hw+.8,hw-.8,abs(sx))*.95*ice);
          }
          // frost ferns at the edges and along the front as it creeps
          float ff=pow(rdg(p*.075+7.),6.);
          ov(b,vec3(.95,.99,1.),clamp(ff*smoothstep(52.,0.,e)*1.5,0.,1.)*ice);
          ov(b,vec3(.97,1.,1.),smoothstep(30.,0.,reach-ei_)*ice*(1.-P(380.,560.))*(.35+ff));
          // cracks from where the blast struck
          vec2 c=p-G-vec2(8.,-22.);
          float cr=0.;
          for(int i=0;i<9;i++){
            float f=float(i),g=TAU*(f+.7*h1(f))/9.,l=34.+74.*h1(f+.5);
            vec2 v=vec2(cos(g),sin(g));
            float x=dot(c,v),y=dot(c,vec2(-v.y,v.x))+(ns(vec2(x*.09,f))-.5)*11.;
            cr=max(cr,smoothstep(2.2*(1.-x/l)+.4,.1,abs(y))*step(3.,x)*step(x,l));
          }
          ov(b,vec3(.98,1.,1.),cr*.9*ice);
          ov(b,vec3(.95,.99,1.),exp(-dot(c,c)/260.)*.8*ice);
          // the shine lying on it, and one glint that runs across
          float dg=dot(d,vec2(.82,.57));
          b+=vec3(.75,.9,1.)*(exp(-sq((dg+74.)/11.))*.34+exp(-sq((dg+50.)/3.))*.5+exp(-sq((dg-88.)/5.))*.28)*ice;
          b+=vec3(.9,.97,1.)*exp(-sq((dg-mix(-200.,200.,P(1050.,1500.)))/14.))*.55*ice*step(1050.,t)*step(t,1500.);
          // bubbles caught in it
          vec2 bi=floor(p/23.);
          vec2 bc=(bi+.2+.6*h22(bi+8.))*23.;
          float br=1.5+3.*h2(bi+1.),bd=length(p-bc);
          ov(b,vec3(.95,1.,1.),exp(-sq((bd-br)/.9))*step(.82,h2(bi+3.))*.7*ice);
          // his hand, melted into it where he slapped it
          if(t>590.){
            vec2 h=(p-G-vec2(-36.,26.))*rot(.5)/1.62;
            float sd=(length((h-vec2(0.,9.))/vec2(16.,18.))-1.)*16.;
            sd=min(sd,seg(h,vec2(-11.,-3.),vec2(-21.,-29.)).x-4.6);
            sd=min(sd,seg(h,vec2(-4.,-7.),vec2(-7.,-40.)).x-5.);
            sd=min(sd,seg(h,vec2(4.,-7.),vec2(8.,-39.)).x-5.);
            sd=min(sd,seg(h,vec2(11.,-2.),vec2(22.,-27.)).x-4.4);
            sd=min(sd,seg(h,vec2(-12.,16.),vec2(-31.,0.)).x-5.6);
            sd=(sd+(ns(p*.17)-.5)*2.6)*1.62;
            float melt=P(590.,690.);
            // water running down from it
            float run=P(690.,1550.);
            for(int i=0;i<2;i++){
              float f=float(i),x=h.x-(f*15.-6.)-(ns(vec2(h.y*.09,f))-.5)*4.;
              float len=(i==0?30.:13.)*run;
              float dr=seg(vec2(x,h.y),vec2(0.,22.),vec2(0.,22.+len)).x-.9;
              dr=min(dr,length(vec2(x,h.y-22.-len))-2.4*step(.02,run));
              sd=min(sd,dr*1.62+.6);
            }
            float cov=smoothstep(1.,-1.,sd);
            ov(b,vec3(.86,.96,1.),smoothstep(17.,3.,sd)*(1.-cov)*(.35+.6*pow(rdg(p*.13),3.))*melt);
            b=mix(b,base(p),cov*.86*melt);
            ov(b,vec3(.02,.19,.42),cov*.2*melt);
            vec2 gr=vec2(dFdx(sd),dFdy(sd));
            float side=dot(gr/max(length(gr),.001),vec2(.45,.89));
            float lip=exp(-sq((sd+1.6)/2.2))*melt;
            ov(b,side<0.?vec3(.02,.17,.4):vec3(1.),lip*clamp(abs(side)*1.4,0.,1.)*.95);
            ov(b,vec3(.96,1.,1.),exp(-sq((sd-1.8)/1.6))*melt*(side<0.?.9:.35));
            vec2 hp=p-G-vec2(-36.,26.);
            b+=vec3(.9,.97,1.)*exp(-dot(hp,hp)/1300.)*exp(-(t-590.)/70.);
            // the creak: fine cracks run on from it in jerks
            float jerk=eo(P(660.,710.))*.42+eo(P(830.,870.))*.33+eo(P(1030.,1070.))*.25;
            if(jerk>0.){
              float hair=0.,dark=0.;
              for(int i=0;i<7;i++){
                float f=float(i),g=TAU*(f+.8*h1(f+31.))/7.,l=(75.+115.*h1(f+13.))*jerk;
                vec2 v=vec2(cos(g),sin(g));
                for(int j=0;j<2;j++){
                  vec2 w=hp-float(j)*vec2(1.2,1.8);
                  float x=dot(w,v),y=dot(w,vec2(-v.y,v.x))+(ns(vec2(x*.075,f+7.))-.5)*15.+(ns(vec2(x*.3,f))-.5)*3.;
                  // a branch off each
                  float bx=x-30.-14.*h1(f),by=y-bx*(h1(f+4.)>.5?.62:-.62)+(ns(vec2(x*.21,f+3.))-.5)*5.;
                  float line=max(smoothstep(1.5*(1.-x/l)+.5,0.,abs(y))*step(24.,x)*step(x,l),
                    smoothstep(1.1,0.,abs(by))*step(0.,bx)*step(bx,34.)*step(x,l));
                  if(j==0)hair=max(hair,line);else dark=max(dark,line);
                }
              }
              ov(b,vec3(.01,.12,.3),dark*.75*ice);
              ov(b,vec3(.98,1.,1.),hair*ice);
            }
          }
          // snow shaken off it
          for(int i=0;i<40;i++){
            float f=float(i),born=i<20?665.+f*7.:f<30.?835.+(f-20.)*9.:1035.+(f-30.)*12.;
            float age=(t-born)/1000.;
            if(age<0.||age>.75)continue;
            vec2 o=G+vec2((h1(f+51.)-.5)*180.,-115.+170.*h1(f+52.)*h1(f+53.));
            vec2 c=o+vec2(sin(age*9.+f)*5.,age*(45.+60.*h1(f+54.))+age*age*70.);
            float z=1.4+2.6*h1(f+55.);
            float fa=min(1.,age*12.)*(1.-smoothstep(.45,.75,age));
            ov(b,vec3(.05,.25,.5),smoothstep(z+1.6,z-.4,length(p-c-vec2(1.5,2.)))*.5*fa);
            ov(b,vec3(1.),smoothstep(z+.8,z-.8,length(p-c))*fa);
          }
          vec2 gi=floor(p/44.);
          vec2 gc=(gi+.2+.6*h22(gi))*44.;
          vec2 v=p-gc;
          float tw=pow(max(0.,sin(t*.008+h2(gi)*TAU)),10.)*step(.55,h2(gi+5.));
          b+=vec3(1.)*tw*ice*(exp(-dot(v,v)/5.)+exp(-abs(v.x)*1.1-abs(v.y)/7.)+exp(-abs(v.y)*1.1-abs(v.x)/7.));`,
          t,
        );
      },
      over(t) {
        const pn = pin("iceman", 340, 482),
          A = at(t),
          hand = pt("iceman", at(Math.min(340, Math.max(t, -90))), pn, 222, 480);
        // The bridge stays where it was laid when he leaves it.
        const grown =
          t < -150 ? way(t) + 52 : t < 320 ? lerpA(534, 556, cl((t + 150) / 90)) : lerpA(556, 672, cl((t - 320) / 200));
        G2("iceo", FB + SHK(22, 430) + BRIDGE + FIGURE + BLAST + IMPACT + FLASH("vec3(1.1,1.25,1.4)"), t, {
          art: "iceman",
          pin: pn,
          at,
          blur: smear() * (t < -150 ? 1.5 : 1),
          al: al(t),
          k1: grown,
          q: [...hand, A.x, A.y],
        });
      },
    };
  })();

  /**
   * Scarlet Witch: she rises from her card in her own chaos magic, and hexes what she looks at. Reality splits: the
   * card shows red copies of itself from other realities, which snap together not quite right, and the warp stays.
   */
  const scarletWitch = (() => {
    const HEX = "vec3(1.25,.06,.2)";
    const at = (q) => {
      const u = cl((q + 560) / 300),
        k = 1 - Math.pow(1 - u, 3),
        b = Math.pow(cl((q - 640) / 330), 2),
        push = q > -20 ? 14 * Math.exp(-Math.max(0, q - 60) / 220) * cl((q + 20) / 60) : 0;
      return {
        x: lerpA(190, 352, k) - push - 130 * b,
        y: lerpA(560, 326, k) + Math.sin(q / 170) * 7 + push * 0.3 + 120 * b,
        s: lerpA(0.07, 0.262, k) * (1 - 0.45 * b),
        r: lerpA(-0.35, 0.1, k) + 0.025 * Math.sin(q / 190),
      };
    };
    const al = (q) => Math.min(cl((q + 550) / 90), 1 - cl((q - 700) / 240));

    /** A chaos orb at `h`: a hot heart, wisps turning round it and dark between them. */
    const orb = (h, r, on) => `
      {
        vec2 d=p-${h};
        float l=length(d)/${r},an=atan(d.y,d.x),on=${on};
        if(on>0.&&l<5.){
          vec2 v=vec2(cos(an+l*2.2-t*.009),sin(an+l*2.2-t*.009));
          float n=fbm(v*1.7+vec2(l*1.6-t*.006,3.)),n2=fbm(v*2.6-vec2(0.,l*2.4-t*.008));
          float wisp=pow(smoothstep(.35,.85,n),2.)*exp(-sq((l-1.25)/.75));
          ov(b,vec3(.07,0.,.05),smoothstep(.45,.75,n2)*exp(-sq((l-1.5)/.6))*on*.75);
          b+=(${HEX}*(wisp*2.1+exp(-l*1.5)*.55)+vec3(1.,.55,.7)*pow(wisp,3.)*2.+vec3(.8,.5,.65)*exp(-l*l*9.))*on;
        }
      }`;

    /** Ribbons of the hex, from both hands to what she looks at. */
    const RIBBONS = `
      {
        float go=P(-210.,-5.),tail=ei(P(30.,190.));
        if(go>0.&&tail<1.){
          for(int i=0;i<6;i++){
            float f=float(i);
            vec2 a=i<3?uWas.xy:uWas.zw;
            vec2 e=G+vec2(cos(f*2.4),sin(f*2.4))*22.;
            vec2 dd=e-a;
            float len=length(dd);
            dd/=len;
            float x=dot(p-a,dd)/len;
            if(x<-.01||x>min(go*1.15,1.))continue;
            float off=(sin(x*5.+f*1.9-t*.0075)*.6+(fbm(vec2(x*3.5+f*1.9-t*.003,f))-.5)*1.5)
              *(30.+8.*f)*sin(3.1416*clamp(x,0.,1.));
            float keep=smoothstep(tail-.08,tail+.02,x)*smoothstep(0.,.08,x)*smoothstep(go*1.15,go*1.15-.18,x);
            float l=abs(dot(p-a,vec2(-dd.y,dd.x))-off);
            if(i==2||i==5){
              ov(b,vec3(.09,0.,.06),smoothstep(13.,4.,l)*keep*.85);
              b+=${HEX}*exp(-sq((l-9.)/2.6))*keep*.9;
            }else{
              float n=.55+.9*ns(vec2(x*18.-t*.03,f));
              b+=(${HEX}*(exp(-l/7.)*1.25*n+exp(-l/26.)*.22)+vec3(1.25,.85,.95)*exp(-sq(l/2.4))*n)*keep;
            }
          }
          // small sigils riding the ribbons
          vec2 h=(uWas.xy+uWas.zw)*.5;
          for(int i=0;i<3;i++){
            float k=go*1.15-float(i)*.3;
            if(k<.08||k>1.||k<tail)continue;
            vec2 c=mix(h,G,k)+vec2(0.,sin(k*9.+float(i)*2.)*26.);
            b+=mandala(p,c,20.+18.*k,(1.-tail)*.75,${HEX},.62);
          }
        }
      }`;

    /** The hex taking hold: sigils, space twisting round it, and pieces of it thrown out and pulled back. */
    const IMPACT = `
      {
        vec2 d=p-G;
        float r=length(d),an=atan(d.y,d.x);
        float on=P(-10.,60.)*(1.-P(300.,500.));
        if(on>0.){
          float tw=3.2*eo(P(0.,200.))-3.6*eo(P(260.,360.));
          float arm=sin(an*5.+r*.055-tw*3.-t*.004);
          float env=exp(-sq((r-128.)/56.))*on;
          ov(b,vec3(.06,0.,.05),smoothstep(.2,.9,-arm)*env*.4);
          b+=(${HEX}*pow(max(arm,0.),14.)*.26)*env;
        }
        b+=mandala(p,G,80.+100.*eo(P(-20.,200.)),P(-40.,0.)*(1.-P(20.,130.))*.7,${HEX},1.);
        float snap=exp(-abs(t-365.)/45.);
        b+=vec3(1.3,.7,.85)*exp(-r*r/3400.)*snap*.75*step(200.,t);
        b+=${HEX}*exp(-sq((r-mix(170.,0.,P(270.,370.)))/5.))*step(270.,t)*step(t,370.)*.9;
        b+=sparks(p,G,s,7.,180.,${HEX},.7,120.)+sparks(p,G,(t-365.)/1000.,9.,200.,vec3(1.,.35,.6),.5,120.);
        b+=vec3(1.3,.8,.9)*exp(-r*r/4200.)*exp(-max(t,0.)/60.)*step(0.,t);
      }`;

    /**
     * The card as it is in other realities: red shades of it, each a little off, that drift apart and snap back onto
     * it. Drawn on the table round the card and on the card alike, so they lie just as large as it does.
     */
    const GHOSTS = `
      {
        float apart=eo(P(0.,190.))*(1.+.12*P(190.,290.))*(1.-ei(P(290.,365.)));
        float on=P(0.,40.)*(1.-P(370.,440.));
        if(on>0.){
          for(int i=0;i<4;i++){
            float f=float(i);
            vec2 off=i==0?vec2(-100.,-14.):i==1?vec2(96.,26.):i==2?vec2(-46.,56.):vec2(48.,-26.);
            float turn=i==0?-.22:i==1?.2:i==2?.09:-.11;
            vec2 q=(p-G-off*apart)*rot(turn*apart);
            float row=floor(q.y/11.);
            q.x+=sin(q.y*.07+t*.019+f*2.)*3.*apart+(h1(row+floor(t/40.)+f)-.5)*13.*apart*step(.78,h1(row*3.+f));
            vec2 k=abs(q)-vec2(94.,135.);
            float e=length(max(k,0.))+min(max(k.x,k.y),0.)-10.;
            if(e>14.)continue;
            vec3 col=i==1?vec3(1.,.16,.5):i==2?vec3(.75,.05,.3):vec3(1.,.07,.16);
            float in_=smoothstep(1.,-1.,e);
            // what is on a card, as a shade of one: its name, its picture and its words
            float title=in_*smoothstep(1.5,0.,max(abs(q.x)-80.,abs(q.y+118.)-11.));
            float artbox=max(abs(q.x)-82.,abs(q.y+33.)-62.);
            float words=max(abs(q.x)-80.,abs(q.y-82.)-42.);
            float lines=step(.5,fract(q.y/13.))*step(abs(q.x),68.-22.*h1(floor(q.y/13.)+f))*step(words,-8.);
            float pic=fbm(q*.034+f*7.)*smoothstep(1.,-1.,artbox);
            ov(b,col*.22,in_*.42*on);
            ov(b,col,(title*.75+smoothstep(.38,.75,pic)*.65+lines*.7)*on*.8);
            ov(b,vec3(1.,.5,.6),(exp(-sq(artbox/1.1))+exp(-sq(words/1.1)))*in_*on*.7);
            ov(b,vec3(1.,.8,.85),exp(-sq((e+3.)/1.4))*on*.9);
            b+=col*(exp(-abs(e)/3.5)*.4+in_*step(.5,fract((q.y+t*.06)/7.))*.05)*on;
          }
        }
      }`;

    /** The warp the card is left with. */
    const WARP = `
          vec2 d=p-G,hs=vec2(104.,145.);
          float r=length(d*vec2(1.,.8));
          float on=P(0.,40.);
          // how far the card is twisted: hard over, thrown back past straight, and left a little wrong
          float amt=3.3*eo(P(0.,210.))-3.9*eo(P(260.,365.))+1.55*eo(P(365.,540.));
          float sw=(amt+.95*P(380.,560.))*exp(-r/96.)+.14*sin(r*.075-t*.004)*on;
          vec2 q=d*rot(sw);
          q*=1.-.22*exp(-r/60.)*amt/3.;
          float a=atan(q.y,q.x),rq=length(q);
          float reach=smoothstep(30.+eo(P(0.,190.))*170.,eo(P(0.,190.))*150.,r);
          float env=reach*on*smoothstep(6.,32.,min(hs.x-abs(d.x),hs.y-abs(d.y)));
          // light and shadow of a surface wrung round: ridges that catch it and troughs that do not
          float arm=a*4.+rq*.05;
          float lit=cos(arm)*exp(-r/140.);
          float tw=clamp(abs(amt)/2.,.45,1.);
          ov(b,vec3(.08,0.,.06),clamp(-lit*1.4,0.,1.)*.74*tw*env*smoothstep(8.,40.,r));
          ov(b,vec3(1.,.62,.7),clamp(lit*1.3,0.,1.)*.5*tw*env*smoothstep(8.,40.,r));
          ov(b,vec3(.65,0.,.12),(.14+.2*exp(-r/70.))*env);
          // the frames a card is made of, one inside another, wrung round with it
          vec2 k=abs(q)/vec2(1.,1.39);
          float ring=pow(pow(k.x,5.)+pow(k.y,5.),.2);
          float ln=abs(fract(ring/21.+.5)-.5)*21.;
          vec2 k2=abs(q-vec2(3.,3.8))/vec2(1.,1.39);
          float sh=abs(fract(pow(pow(k2.x,5.)+pow(k2.y,5.),.2)/21.+.5)-.5)*21.;
          float glow=(.16+.84*exp(-r/80.))*env;
          ov(b,vec3(.07,0.,.04),smoothstep(2.6,.6,sh)*.75*glow);
          ov(b,vec3(1.,.13,.27),smoothstep(2.2,.5,ln)*glow*(.8+.2*sin(t*.008+rq*.08)));
          b+=(vec3(.9,.06,.18)*exp(-ln/5.)*.45+vec3(1.,.7,.8)*smoothstep(1.1,0.,ln)*exp(-r/55.))*glow;
          // slips where it did not come back together
          float wrong=P(365.,440.);
          for(int i=0;i<3;i++){
            float f=float(i),y=d.y-(-62.+58.*f+14.*h1(f+2.))-d.x*(h1(f)-.5)*.5;
            float band=smoothstep(9.,7.,abs(y))*wrong*smoothstep(104.,70.,abs(d.x+(h1(f+4.)-.5)*60.));
            vec2 qs=(d+vec2((i==1?-13.:15.),0.))*rot(sw);
            vec2 gs=abs(qs)/vec2(1.,1.39);
            float ls=abs(fract(pow(pow(gs.x,5.)+pow(gs.y,5.),.2)/21.+.5)-.5)*21.;
            ov(b,vec3(.13,0.,.12),band*.5);
            ov(b,vec3(1.,.5,.65),smoothstep(2.,.4,ls)*band);
            ov(b,vec3(.35,.95,1.),exp(-sq((y+8.5)/1.2))*band*.55);
            b+=vec3(1.,.1,.25)*exp(-sq((y-8.5)/1.6))*wrong*smoothstep(90.,40.,abs(d.x))*.9;
          }
          // her mark, burnt into the middle of it
          b+=mandala(p,G,44.,P(330.,520.)*(.2+.3*exp(-max(t-420.,0.)/300.)),vec3(1.,.07,.22),1.);
          ov(b,vec3(.05,0.,.04),exp(-r*r/200.)*env*.7);
          b+=vec3(1.,.1,.3)*exp(-r*r/900.)*env*.5;
          // motes still coming off it
          vec2 gi=floor((p+vec2(0.,t*.03))/25.);
          vec2 gc=(gi+.2+.6*h22(gi))*25.-vec2(0.,t*.03);
          vec2 v=p-gc;
          b+=vec3(1.,.2,.4)*exp(-dot(v,v)/6.)*step(.68,h2(gi+3.))*env*(.5+.5*sin(t*.01+h2(gi)*TAU));`;

    return {
      mat(t) {
        if (t > 0 && t < 440) G2("swim", GHOSTS, t);
      },
      card(t) {
        if (t >= 0) G2("swic", WARP + GHOSTS, t);
      },
      over(t) {
        const pn = pin("wanda", 340, 300),
          A = at(t),
          left = pt("wanda", A, pn, 214, 252),
          right = pt("wanda", A, pn, 478, 240);
        G2(
          "swio",
          SHK(24, 460) +
            `
            {
              // her sigil turning behind her, in red smoke
              float on=P(-500.,-300.)*(1.-P(520.,760.));
              vec2 c=uQ.xy+vec2(0.,-14.);
              float r=length(p-c);
              float n=fbm(p*.019+vec2(0.,t*.0012)),n2=fbm(p*.036-vec2(t*.001,0.));
              ov(b,mix(vec3(.16,0.,.13),vec3(.75,.02,.17),n2),
                smoothstep(.42,.78,n)*exp(-sq((r-96.)/72.))*on*.8*uAl);
              b+=mandala(p,c,168.*eo(P(-500.,-220.))+1.,on*.55,vec3(1.,.03,.16),1.);
            }` +
            `
            if(uAl>0.){
              float sh=art(p-vec2(16.,26.),NOW,5.).a;
              ov(b,vec3(.04,0.,.03),sh*.5*uAl);
              vec4 a=artB(p);
              vec2 h=(uWas.xy+uWas.zw)*.5;
              vec2 d=normalize(h-p+.01);
              float rim=clamp(a.a-art(p+d*7.,NOW,3.).a,0.,1.);
              float out_=clamp(a.a-art(p-d*9.,NOW,3.).a,0.,1.);
              float near=max(exp(-length(uWas.xy-p)/80.),exp(-length(uWas.zw-p)/80.));
              float power=P(-340.,-100.)*(1.-P(380.,600.));
              vec3 c=a.rgb*(1.+vec3(1.,.2,.35)*near*power*.7)
                +vec3(1.,.25,.4)*rim*(.25+near)*power*a.a+vec3(.8,.05,.5)*out_*.55*a.a;
              b=b*(1.-a.a*uAl)+c*uAl;
              // the magic licks up round the hem, where the painting ends
              float y=(p.y-uQ.y)/(uX[NOW].z*1000.);
              float n=fbm(vec2(p.x*.028,p.y*.02+t*.004));
              float hem=smoothstep(.5,.82,y+n*.34)*art(p-vec2(0.,22.),NOW,4.5).a;
              b+=${HEX}*pow(smoothstep(.34,.82,n),2.)*hem*1.*uAl;
              ov(b,vec3(.35,0.,.12),smoothstep(.62,.9,y+n*.3)*a.a*.55*uAl);
            }` +
            `b+=gather(p,uWas.xy,P(-420.,-120.),${HEX})*uAl+gather(p,uWas.zw,P(-400.,-100.),${HEX})*uAl;` +
            RIBBONS +
            orb("uWas.xy", "(20.+7.*P(-250.,-20.))", "P(-400.,-200.)*(1.-P(360.,560.))*uAl") +
            orb("uWas.zw", "(20.+7.*P(-250.,-20.))", "P(-370.,-170.)*(1.-P(360.,560.))*uAl") +
            IMPACT +
            FLASH("vec3(1.4,.6,.8)"),
          t,
          {
            art: "wanda",
            pin: pn,
            at,
            blur: smear(),
            al: al(t),
            q: [A.x, A.y, 0, 0],
            was: [...left, ...right],
          },
        );
      },
    };
  })();

  /**
   * Cable: he steps out of a small blue time portal with his gun, his eye flashes, and he fires. Then time itself runs
   * backwards: the sparks fly back in, the hole closes and the shot goes back into the gun. It lands again, far harder.
   */
  const cable = (() => {
    const BACK = 170,
      TURNED = 340,
      AGAIN = 480;
    const PORTAL = 188;
    /** The first shot's own clock: forward, then all the way back to before it was fired. */
    const first = (q) => (q < BACK ? q : q < TURNED ? lerpA(BACK, -96, smooth((q - BACK) / (TURNED - BACK))) : -96);
    const FIRST_T = `float T=t<${fx(BACK)}?t:t<${fx(TURNED)}?
      mix(${fx(BACK)},-96.,smoothstep(0.,1.,(t-${fx(BACK)})/${fx(TURNED - BACK)})):-96.;`;
    const at = (q) => {
      const come = cl((q + 480) / 300),
        k = 1 - Math.pow(1 - come, 2.4),
        gone = smooth(cl((q - 830) / 250)),
        w = first(q);
      // Each shot kicks him back; the first kick runs backwards with everything else.
      let back = 0;
      if (w > -90) back = 24 * Math.exp(-(w + 90) / 90) * cl((w + 90) / 25);
      if (q > AGAIN - 90) back += 44 * Math.exp(-(q - AGAIN + 90) / 140) * cl((q - AGAIN + 90) / 70);
      return {
        x: lerpA(250, 510, k) - back - 300 * gone,
        y: lerpA(356, 318, k) + back * 0.35 + 34 * gone,
        s: lerpA(0.15, 0.232, k) * (1 - 0.22 * gone),
        r: lerpA(-0.06, -0.24, k) - back * 0.004,
      };
    };
    const al = (q) => Math.min(cl((q + 480) / 60), 1 - cl((q - 1020) / 90));
    const opening = (q, a, b) => Math.max(0, Math.min(cl((q - a) / 120), 1 - cl((q - b) / 130)));
    const open = (q) => opening(q, -560, -180) + opening(q, 760, 1060);

    const portal = `
      {
        float op=uK2;
        if(op>0.){
          vec2 c=vec2(${fx(PORTAL)},372.),d=(p-c)/vec2(74.,168.)/max(op,.05);
          float r=length(d),an=atan(d.y,d.x);
          float n=fbm(vec2(cos(an-r*3.+t*.011),sin(an-r*3.+t*.011))*2.2+vec2(r*2.4+t*.004,0.));
          ov(b,mix(vec3(.005,.02,.12),vec3(.05,.35,.8),smoothstep(.3,.8,n)*r),smoothstep(1.02,.94,r)*.93*op);
          b+=(vec3(.15,.65,1.4)*pow(smoothstep(.42,.85,n),2.)*smoothstep(1.,.5,r)*1.4
            +vec3(.9,1.,1.2)*exp(-r*r*14.))*op;
          float e=(r-1.)*74.*op+(fbm(vec2(an*6.,t*.012))-.5)*11.;
          b+=(vec3(1.1,1.25,1.3)*exp(-sq(e/3.))+vec3(.1,.6,1.5)*(exp(-abs(e)/9.)*.9+exp(-abs(e)/28.)*.3))*op;
          // it is a way through time: a dial turns backwards round it
          float tk=abs(fract(an/TAU*24.+t*.0022)-.5);
          b+=vec3(.35,.85,1.3)*smoothstep(.2,.05,tk)*smoothstep(3.,1.,abs(e-15.))*op;
          b+=vec3(.25,.7,1.2)*exp(-sq((e-24.)/1.3))*step(.3,fract(an/TAU*3.-t*.0016))*op*.9;
        }
      }`;

    const FIGURE = `
      if(uAl>0.){
        // what is still inside the portal cannot be seen
        float edge=p.x-uK1+(fbm(p*.045+vec2(0.,t*.01))-.5)*22.;
        float seen=smoothstep(-2.,3.,edge);
        float sh=art(p-vec2(16.,26.),NOW,5.).a;
        ov(b,vec3(.01,.01,.04),sh*.46*uAl*seen);
        vec4 a=artB(p)*seen;
        vec2 l=normalize(uQ.xy-p+.01);
        float rim=clamp(a.a-art(p+l*7.,NOW,3.).a*seen,0.,1.);
        float blue=clamp(a.a-art(p-vec2(8.,0.),NOW,3.).a,0.,1.);
        float near=exp(-length(uQ.xy-p)/170.),glow=P(-250.,-90.)*(1.-P(${fx(AGAIN + 90)},${fx(AGAIN + 330)}));
        vec3 c=a.rgb*(1.+vec3(1.,.65,.2)*near*glow*.65)+vec3(1.,.75,.3)*rim*glow*(.15+near)*a.a
          +vec3(.15,.7,1.5)*blue*a.a*(.25+.75*uK2);
        c+=vec3(.5,1.,1.5)*exp(-max(edge,0.)/9.)*a.a*uK2;
        // while time runs back he is washed blue and torn into slices
        float st=P(${fx(BACK)},${fx(BACK + 25)})*(1.-P(${fx(TURNED - 25)},${fx(TURNED)}));
        c=mix(c,vec3(dot(c,vec3(.33)))*vec3(.45,.85,1.35),st*.55);
        b=b*(1.-a.a*uAl)+c*uAl;
        if(st>0.){
          float row=floor(p.y/15.),off=(h1(row+floor(t/34.))-.5)*56.;
          float gh=art(p+vec2(off,0.),NOW,1.5).a;
          float ln=.55+.45*step(.5,fract(p.y/5.));
          b+=vec3(.1,.7,1.3)*gh*(1.-a.a*.75)*st*uAl*ln*.6;
          b+=vec3(.2,.8,1.4)*exp(-sq((fract(p.y/15.)-.5)*9.))*a.a*st*.3*step(.6,h1(row+3.));
        }
      }`;

    /**
     * A slug of plasma from the muzzle that lands on `to` at `q` on the clock `T`, `big` times as thick, and what it
     * bursts into.
     */
    const shot = (clock, q, to, big, seed) => {
      const Q = (a, b) => `clamp((T-${fx(a)})/${fx(b - a)},0.,1.)`;
      return `
      {
        ${clock}
        vec2 h=uQ.xy,e=G+${at2(to)},d=e-h;
        float L=length(d),big=${fx(big)};
        d/=L;
        float x=dot(p-h,d),y=dot(p-h,vec2(-d.y,d.x));
        float k=${Q(q - 90, q)},hd=k*L,tl=${Q(q - 30, q + 90)}*L;
        if(k>0.&&tl<L){
          float in_=smoothstep(tl-6.,tl+24.,x)*smoothstep(hd+12.,hd-8.,x);
          float n=fbm(vec2(x*.03-T*.03,y*.08+${fx(seed)}));
          float w=(10.+10.*smoothstep(hd-80.,hd-8.,x))*big;
          float yy=abs(y+(n-.5)*9.*big);
          b+=(vec3(1.5,1.4,1.15)*exp(-sq(yy/(w*.42)))+vec3(1.4,.62,.08)*exp(-sq(yy/w))
            +vec3(1.,.32,.02)*exp(-yy/(w*1.1))*.5*(.5+n))*in_;
          vec2 tip=p-mix(h,e,k);
          if(k<1.)b+=(vec3(1.6,1.5,1.2)*exp(-dot(tip,tip)/(150.*big*big))+vec3(1.4,.7,.1)*exp(-length(tip)/(14.*big)));
          // rings of force shed on the way
          for(int i=1;i<4;i++){
            float rx=L*float(i)*.25,age=(hd-rx)/L;
            if(age<0.)continue;
            float rr=length(vec2((x-rx)*3.,y))-(18.+70.*age)*big;
            b+=vec3(1.3,.8,.3)*exp(-sq(rr/4.))*max(0.,1.-age*2.6)*.8;
          }
        }
        // the muzzle flash
        float fl=exp(-max(T-${fx(q - 90)},0.)/55.)*step(${fx(q - 90)},T);
        vec2 m=p-h;
        float mx=dot(m,d),my=dot(m,vec2(-d.y,d.x));
        b+=flare(p,h,52.*big,vec3(1.4,.75,.15),fl)*uAl;
        b+=vec3(1.5,1.1,.5)*(exp(-abs(my)/((3.+max(mx,0.)*.18)*big))*exp(-mx/(60.*big))*step(0.,mx)
          +exp(-abs(mx-6.)/4.)*exp(-abs(my)/(34.*big)))*fl*uAl;
        // the burst
        float z=(T-${fx(q)})/1000.;
        float sm2,sd2;
        vec3 l2=boom(p,e,z,${fx(Math.min(140, 105 * big))},vec3(1.,.7,.3),true,sm2,sd2);
        ov(b,mix(vec3(.08),vec3(.42,.38,.36),sd2),sm2*.5);
        b+=l2*.85;
        b+=sparks(p,e,z,${fx(seed)},185.,vec3(1.,.66,.18),.7,300.);
        float ee=${Q(q, q + 280)};
        if(ee>0.&&ee<1.){
          float r=length(p-e)-eo(ee)*120.*big;
          b+=vec3(1.3,.85,.4)*(exp(-sq(r/(4.*big)))+.3*exp(-abs(r)/16.))*pow(1.-ee,1.4);
        }
        float r=length(p-e);
        b+=vec3(1.4,1.25,.9)*exp(-r*r/(3200.*big*big))*exp(-max(z,0.)*1000./55.)*step(0.,z);
      }`;
    };

    /** While time runs back over what it hit: a dial, its hands going the wrong way, and lines drawn into it. */
    const REWIND = `
      {
        float on=P(${fx(BACK - 10)},${fx(BACK + 25)})*(1.-P(${fx(TURNED - 20)},${fx(TURNED + 25)}));
        if(on>0.){
          float u=P(${fx(BACK)},${fx(TURNED)});
          vec2 d=p-G-vec2(-8.,-4.);
          float r=length(d),an=atan(d.y,d.x);
          float e=r-mix(165.,18.,u);
          b+=(vec3(.8,1.1,1.3)*exp(-sq(e/3.))+vec3(.1,.55,1.4)*exp(-abs(e)/13.))*on;
          float e2=r-mix(200.,60.,u);
          b+=vec3(.15,.6,1.4)*exp(-sq(e2/4.))*on*.7;
          float tk=abs(fract(an/TAU*12.+u*.6)-.5);
          b+=vec3(.35,.85,1.3)*smoothstep(.07,.02,tk)*exp(-sq((r-108.)/8.))*on*.7;
          b+=vec3(.25,.7,1.25)*(exp(-sq((r-130.)/1.6))+exp(-sq((r-90.)/1.))*.6)*on;
          for(int i=0;i<2;i++){
            float a=-u*(i==0?13.:3.4)+float(i)*2.4;
            vec2 v=vec2(cos(a),sin(a));
            float x=dot(d,v),y=abs(dot(d,vec2(-v.y,v.x)));
            float l=i==0?100.:66.;
            b+=(vec3(.7,1.,1.3)*exp(-sq(y/(2.6*(1.15-x/l))))+vec3(.1,.5,1.2)*exp(-y/9.)*.6)
              *step(0.,x)*smoothstep(l,l*.7,x)*on;
          }
          float band=step(.72,h1(floor(p.y/9.)+floor(t/34.)*3.));
          b+=vec3(.1,.5,1.1)*band*exp(-sq((p.x-G.x)/150.))*exp(-sq((p.y-G.y)/130.))*on*.42;
        }
      }`;

    const EYE = `
      {
        float on=P(-265.,-215.)*(1.-P(-150.,-60.))+.35*P(-150.,-60.)*(1.-P(640.,760.));
        vec2 q=p-uQ.zw;
        float r=length(q);
        b+=(vec3(1.6,1.5,1.1)*exp(-r*r/30.)+vec3(1.4,.85,.1)*exp(-r/11.)*.9)*on*uAl;
        float big=exp(-sq((t+205.)/60.));
        b+=vec3(1.5,1.15,.45)*(exp(-abs(q.y)/2.)*exp(-abs(q.x)/90.)+exp(-abs(q.x)/2.)*exp(-abs(q.y)/30.)
          +exp(-r/30.)*.5)*big*uAl;
        // and it burns blue as he turns time back
        float turn=P(${fx(BACK - 50)},${fx(BACK)})*(1.-P(${fx(TURNED - 40)},${fx(TURNED + 20)}));
        b+=vec3(.3,.9,1.6)*(exp(-abs(q.y)/2.)*exp(-abs(q.x)/70.)+exp(-abs(q.x)/2.)*exp(-abs(q.y)/24.)+exp(-r/16.))
          *turn*uAl;
      }`;

    /** A hole burnt through, `R` wide, `z` seconds old and `open` from 0 to 1. */
    const hole = (to, z, open, R, seed, crater) => `
      {
        vec2 c=G+${at2(to)},d=p-c;
        float z=${z},open=${open},R=${fx(R)}*eo(clamp(z/.06,0.,1.))*open;
        if(z>=0.&&open>0.){
          float an=atan(d.y,d.x),n=fbm(p*.07+${fx(seed)});
          float r=length(d)+((ns(vec2(an*3.4,${fx(seed)}))-.5)*8.+(n-.5)*8.)*open;
          float cool=exp(-z/.5);
          // charred round it
          ov(b,vec3(.07,.045,.03),smoothstep(R*3.,R*1.1,r+(fbm(p*.04+${fx(seed)})-.5)*34.*open)*.8*open);
          ov(b,vec3(.02,.012,.01),smoothstep(R*1.75,R*1.05,r)*.92*open);
          // glowing cracks running out of it
          float cr=pow(rdg(p*.075+${fx(seed)}),8.)*smoothstep(R*2.8,R,r);
          b+=vec3(1.4,.42,.04)*cr*(.35+1.4*cool)*open;
          ${
            crater
              ? `// and the card split round it
          float sp=0.,gl=0.;
          for(int i=0;i<9;i++){
            float f=float(i),g=TAU*(f+.7*h1(f+60.))/9.,l=R*(2.2+2.3*h1(f+61.));
            vec2 v=vec2(cos(g),sin(g));
            float x=dot(d,v),y=dot(d,vec2(-v.y,v.x))+(ns(vec2(x*.08,f))-.5)*12.;
            float w=4.4*(1.-x/l);
            sp=max(sp,smoothstep(w+.6,.2,abs(y))*step(R*.6,x)*step(x,l));
            gl=max(gl,exp(-abs(y)/5.)*step(R*.6,x)*max(0.,1.-x/l));
          }
          ov(b,vec3(.015,.008,.006),sp*.95);
          b+=vec3(1.4,.5,.05)*gl*(.25+1.1*cool);`
              : ""
          }
          // the molten lip, and the dark through it
          float lip=exp(-sq((r-R)/3.4));
          b+=(vec3(1.5,.5,.06)*lip+vec3(1.3,1.,.45)*exp(-sq((r-R)/1.5))*cool
            +vec3(1.,.28,.02)*exp(-abs(r-R)/8.)*.5)*(.42+.58*cool)*open;
          ov(b,vec3(.004,.002,.004),smoothstep(R-1.5,R-4.,r));
          b+=vec3(.25,.07,.01)*smoothstep(R*.2,R-3.,r)*smoothstep(R,R-4.,r);
          // embers
          vec2 gi=floor(p/11.);
          vec2 gc=(gi+.2+.6*h22(gi))*11.;
          vec2 v=p-gc;
          b+=vec3(1.5,.6,.08)*exp(-dot(v,v)/3.5)*step(.8,h2(gi+${fx(seed)}))*smoothstep(R*2.6,R,r)
            *step(R,r)*(.4+.6*sin(t*.02+h2(gi)*TAU))*(.25+cool)*open;
          // smoke still rising
          vec2 u=d+vec2((fbm(vec2(d.y*.04+t*.003,${fx(seed)}))-.5)*34.,0.);
          float sm=exp(-sq(u.x/(R*.45-u.y*.14)))*smoothstep(-4.,-22.,u.y)*smoothstep(-110.,-30.,u.y)
            *smoothstep(.34,.75,fbm(p*.045+vec2(0.,t*.0035)))*min(1.,z/.25)*open;
          ov(b,vec3(.56,.53,.52),sm*.75);
        }
      }`;
    const SPOT = [-26, -22];

    return {
      card(t) {
        if (t < 0) return;
        const closing = `(1.-smoothstep(${fx(BACK)},${fx(TURNED - 20)},t))`;
        G2(
          "cabc",
          `if(t<${fx(TURNED)}){${FIRST_T}${hole(SPOT, "max(T,0.)/1000.", closing, 18, 2, false)}}` +
            hole([2, 4], `(t-${fx(AGAIN)})/1000.`, "1.", 31, 5, true),
          t,
        );
      },
      over(t) {
        const pn = pin("cable", 128, 222),
          A = at(t),
          muzzle = pt("cable", A, pn, 134, 214),
          eye = pt("cable", A, pn, 478, 133);
        // Where the portal hides him up to: off to the left once he is out.
        const cut = t < 600 ? lerpA(PORTAL, -40, cl((t + 230) / 100)) : lerpA(-40, PORTAL, cl((t - 760) / 90));
        G2(
          "cabo",
          SHK(28, 440) +
            portal +
            FIGURE +
            EYE +
            `b+=gather(p,uQ.xy,P(-340.,-95.),vec3(1.4,.8,.2))*uAl;
             b+=flare(p,uQ.xy,28.,vec3(1.4,.75,.15),P(-280.,-100.)*(1.-P(-85.,-20.)))*uAl;
             b+=gather(p,uQ.xy,P(${fx(TURNED - 20)},${fx(AGAIN - 85)}),vec3(1.4,.8,.2))*uAl;
             b+=flare(p,uQ.xy,46.,vec3(1.4,.75,.15),P(${fx(TURNED)},${fx(AGAIN - 100)})
               *(1.-P(${fx(AGAIN - 85)},${fx(AGAIN - 40)})))*uAl;` +
            shot(FIRST_T, 0, SPOT, 0.74, 1) +
            REWIND +
            shot("float T=t;", AGAIN, [2, 4], 1.75, 4) +
            `
            {
              // the second time the whole air jumps
              float ee=P(${fx(AGAIN)},${fx(AGAIN + 420)});
              if(ee>0.&&ee<1.){
                float r=length((p-G)/vec2(1.,.8))-eo(ee)*200.;
                b+=vec3(1.2,.95,.7)*(exp(-sq(r/6.))+.25*exp(-abs(r)/30.))*pow(1.-ee,1.6);
              }
              rocks(b,p,G,step(${fx(AGAIN)},t)*(t-${fx(AGAIN - 50)})/1000.-step(t,${fx(AGAIN)}),4.,12.,
                vec3(.3,.24,.2),vec3(.6,.35,.15),1.-P(760.,940.));
            }`,
          t,
          {
            art: "cable",
            pin: pn,
            at,
            blur: smear(),
            al: al(t),
            k1: cut,
            k2: open(t),
            q: [...muzzle, ...eye],
          },
        );
      },
    };
  })();

  /**
   * Nightcrawler: BAMF. He is gone from his card in a burst of brimstone, cuts in at the enemy from one side after
   * another, faster each time, lands the last blow in the middle, then crouches on the card to enjoy it and is gone.
   */
  const nightcrawler = (() => {
    const GONE = -370,
      PERCH = 400,
      AWAY = 1200;
    /** Each cut: when he is there from and to, where, how big, how he is turned, mirrored or not, and from where. */
    const CUTS = [
      { on: -340, off: -220, x: 628, y: 292, s: 0.215, r: 0, flip: true, dir: [0.9, -0.45] },
      { on: -220, off: -120, x: 882, y: 204, s: 0.2, r: -1.1, flip: false, dir: [-0.8, 0.6] },
      { on: -120, off: -45, x: 762, y: 366, s: 0.205, r: 1.1, flip: false, dir: [0, -1] },
      { on: -45, off: 300, x: 608, y: 272, s: 0.262, r: 0.75, flip: true, dir: [0.87, 0.5] },
    ];
    const MID = 2 * G.x;
    const where = (c) => (q) => {
      const k = cl((q - c.on) / 60),
        back = 90 * Math.pow(1 - k, 3) - 14 * cl((q - c.on - 70) / 260),
        x = c.x - c.dir[0] * back;
      return { x: c.flip ? MID - x : x, y: c.y - c.dir[1] * back, s: c.s, r: c.flip ? -c.r : c.r };
    };
    const atHome = (q) => {
      const k = smooth(cl((q + 560) / 150));
      return { x: 268, y: 408 + 30 * (1 - k), s: 0.185 * (0.85 + 0.15 * k), r: 0.05 * (1 - k) };
    };
    const atPerch = (q) => {
      const land = cl((q - PERCH) / 160),
        squash = Math.sin(Math.PI * cl((q - PERCH - 60) / 260));
      return {
        x: 761,
        y: 248 - 40 * Math.pow(1 - land, 2) + 12 * squash + 3 * Math.sin(q / 190),
        s: 0.228,
        r: 0.03 * Math.sin(q / 260),
      };
    };

    /**
     * Brimstone: a burst of black and violet smoke at `c`, born at `on`. It boils, is lit from above, throws embers and
     * is gone in `life` milliseconds.
     */
    const bamf = (c, on, R, seed, life = 620) => `
      {
        float age=(t-${fx(on)})/${fx(life)};
        if(age>0.&&age<1.){
          vec2 c=vec2(${fx(c[0])},${fx(c[1])}),d=(p-c)/${fx(R)};
          float grow=.35+.75*eo(clamp(age*3.,0.,1.))+.25*age;
          float r=length(d)/grow;
          if(r<2.3){
            vec2 w=d*2.3+vec2(${fx(seed)},-age*1.9);
            w+=1.5*(vec2(fbm(w+age*1.3),fbm(w+7.3-age))-.5);
            float n=fbm(w*1.25),n2=fbm((w+vec2(-.22,-.3))*1.25);
            float body=smoothstep(1.4,.55,r+(.5-n)*1.7);
            float al=body*(1.-smoothstep(.45,1.,age+(n-.5)*.6));
            vec3 col=mix(vec3(.012,.002,.025),vec3(.15,.025,.23),smoothstep(.38,.75,n));
            col+=vec3(.34,.08,.48)*clamp((n-n2)*4.,0.,1.);
            col+=vec3(.26,.0,.2)*smoothstep(.65,1.25,r+(.5-n))*.7;
            // thinned out before the edge of the picture, which would else cut it off straight
            ov(b,col,min(al*1.15,.98)*smoothstep(2.,46.,p.y)*smoothstep(2.,30.,p.x));
          }
          float flash=exp(-age*${fx(life)}/34.);
          b+=(vec3(.6,.2,.9)*exp(-dot(d,d)*7.)+vec3(.3,.04,.5)*exp(-length(d)*3.2))*flash*.7;
          // the ring of air he leaves behind, and embers of brimstone
          float rr=length(p-c)-${fx(R)}*(.4+1.7*eo(clamp(age*2.2,0.,1.)));
          b+=vec3(.45,.16,.7)*exp(-sq(rr/9.))*max(0.,1.-age*3.2)*.55;
          b+=sparks(p,c,age*${fx(life / 1000)},${fx(seed + 3)},${fx(R * 2.1)},vec3(.8,.18,.6),.35,300.);
          b+=sparks(p,c,age*${fx(life / 1000)},${fx(seed + 9)},${fx(R * 1.7)},vec3(1.1,.6,.1),.35,80.);
        }
      }`;

    /** A cut of the saber through the air over the card's middle, bright for a blink. */
    const swish = (on, angle, len, off) => `
      {
        float age=(t-${fx(on)})/170.;
        if(age>0.&&age<1.){
          vec2 d=(p-G-vec2(${fx(off[0])},${fx(off[1])}))*rot(${fx(angle)});
          float x=d.x/${fx(len)},y=d.y+26.*x*x-7.;
          float run=smoothstep(0.,.06,eo(clamp(age*2.6,0.,1.))*2.3-1.15-x);
          float taper=max(0.,1.-x*x);
          float a=run*(1.-smoothstep(.3,1.,age))*step(abs(x),1.);
          ov(b,vec3(.35,.05,.6),exp(-sq((y-7.)/(9.*taper+.5)))*a*.8*taper);
          b+=(vec3(1.5,1.45,1.6)*exp(-sq(y/(4.5*taper+.3)))+vec3(.9,.3,1.4)*exp(-abs(y)/(16.*taper+1.))*.6)*a*taper;
        }
      }`;

    /** The slashes the saber leaves in the card. */
    const SLASHES = [
      [-340, -0.42, 94, [-4, -18]],
      [-220, 2.35, 98, [10, 4]],
      [-120, -1.5, 112, [-20, 10]],
      [0, 0.62, 116, [0, 0]],
    ];
    const scars = SLASHES.map(
      ([on, angle, len, off], i) => `
      if(t>${fx(on)}){
        vec2 d=(p-G-vec2(${fx(off[0])},${fx(off[1])}))*rot(${fx(angle)});
        float x=d.x/${fx(len)},y=d.y+(ns(vec2(d.x*.09,${fx(i)}))-.5)*3.;
        float taper=max(0.,1.-x*x)*step(abs(x),1.);
        float w=${fx(i === 3 ? 6.5 : 3)}*taper;
        float hot=exp(-max(t-${fx(on)},0.)/520.);
        ov(b,vec3(.05,0.,.07),smoothstep(w*2.6,w*.4,abs(y))*.75*step(.01,taper));
        ov(b,vec3(.015,0.,.02),smoothstep(w,w*.2,abs(y))*step(.01,taper));
        ov(b,vec3(1.,.87,.95),exp(-sq((y-w-1.)/1.1))*taper*.85);
        b+=mix(vec3(.75,.05,.8),vec3(1.5,.8,1.1),hot)*exp(-abs(y)/(3.+9.*hot))*taper*(.2+.8*hot);
      }`,
    ).join("");

    /** What is left: smoke that curls over the card and drifts off it. */
    const CURLS = `
      {
        float on=P(${fx(AWAY)},${fx(AWAY + 220)});
        if(on>0.){
          float age=(t-${fx(AWAY)})/1000.;
          vec2 d=p-G-vec2(0.,-18.*age);
          float r=length(d*vec2(1.,.75));
          float a=atan(d.y,d.x)+age*1.7+r*.021;
          vec2 q=vec2(cos(a),sin(a))*r*.021;
          q+=1.3*(vec2(fbm(q+age),fbm(q+5.-age*.7))-.5);
          float n=fbm(q*1.5+vec2(0.,age*.8));
          float wisp=smoothstep(.47,.72,n)*smoothstep(175.,50.,r);
          float keep=1.-.5*smoothstep(.4,1.,age);
          ov(b,mix(vec3(.07,.01,.13),vec3(.46,.12,.6),smoothstep(.55,.85,n)),wisp*on*keep*.82);
          b+=vec3(1.4,.7,.2)*step(.975,h2(floor((p+vec2(0.,age*34.))/9.)))*wisp*on*.8;
        }
      }`;

    const FIGURE = (lit, mp) => `
      if(uAl>0.){
        vec2 m=${mp};
        figure(b,m,${lit},vec2(G.x,G.y),.16);
        vec4 a=artB(m);
        float out_=clamp(a.a-art(m+vec2(9.,6.),NOW,3.).a,0.,1.);
        b+=vec3(.7,.1,.85)*out_*a.a*.55*uAl;
        // he comes out of the smoke dark, and takes the light as it clears
        float veil=smoothstep(.4,.75,fbm(p*.03+vec2(0.,-t*.006)));
        ov(b,vec3(.18,.02,.27),veil*a.a*uK1*uAl);
      }`;

    const R = 92;
    return {
      mat(t) {
        if (t > AWAY - 20) G2("ncm", CURLS, t);
      },
      card(t) {
        if (t >= -340) G2("ncc", scars + CURLS, t);
      },
      over(t) {
        const steps = CUTS.filter((c) => t >= c.on && t < c.off);
        const home = pin("kurt", 355, 350);
        // The smoke he goes and comes in lies behind him.
        G2(
          "ncb",
          bamf([268, 408], GONE, 132, 1, 760) +
            bamf([618, 298], -340, R, 2, 520) +
            bamf([618, 298], -220, R, 4, 560) +
            bamf([892, 170], -220, R, 5, 480) +
            bamf([892, 170], -120, R, 6, 520) +
            bamf([762, 378], -120, R * 0.9, 7, 440) +
            bamf([762, 378], -45, R, 8, 500) +
            bamf([590, 180], -45, R, 11, 500) +
            bamf([614, 208], 300, 128, 12, 620) +
            bamf([761, 232], PERCH - 30, 136, 14, 620) +
            bamf([761, 226], AWAY, 158, 15, 820),
          t,
        );
        // The card he leaves from and the smoke of it.
        if (t < GONE)
          G2("nch", FIGURE("vec3(1.,.45,.6)", "p"), t, {
            art: "kurt",
            pin: home,
            at: atHome,
            blur: smear(),
            al: cl((t + 560) / 70),
            k1: cl((t - GONE + 60) / 60),
          });
        for (const c of steps)
          G2("ncs" + (c.flip ? "f" : ""), FIGURE("vec3(1.,.5,.75)", c.flip ? "vec2(2.*G.x-p.x,p.y)" : "p"), t, {
            art: "kurt",
            pin: home,
            at: where(c),
            blur: 22,
            al: 1,
            k1: Math.max(1 - cl((t - c.on) / 60), c === CUTS[3] ? cl((t - c.off + 60) / 60) : 0),
          });
        if (t >= PERCH && t < AWAY + 40)
          G2("ncp", FIGURE("vec3(1.,.55,.7)", "p"), t, {
            art: "kurtperch",
            pin: pin("kurtperch", 353, 300),
            at: atPerch,
            blur: smear(),
            al: 1,
            k1: Math.max(1 - cl((t - PERCH) / 130), cl((t - AWAY + 40) / 70)),
          });
        const eyes =
          t >= PERCH
            ? ((A) => {
                const pn = pin("kurtperch", 353, 300);
                return [...pt("kurtperch", A, pn, 352, 87), ...pt("kurtperch", A, pn, 391, 85)];
              })(atPerch(t))
            : [0, 0, 0, 0];
        G2(
          "ncf",
          `{
            // his eyes, which are the last of him to be seen
            float grin=P(${fx(PERCH + 160)},${fx(PERCH + 300)})*(1.-P(${fx(AWAY - 20)},${fx(AWAY + 120)}));
            float wink=1.+1.4*exp(-sq((t-${fx(PERCH + 520)})/90.));
            vec2 a=p-uWas.xy,c=p-uWas.zw;
            float lo=(exp(-dot(a,a)/9.)+exp(-dot(c,c)/9.))*wink+(exp(-length(a)/9.)+exp(-length(c)/9.))*.3;
            b+=vec3(1.5,1.05,.15)*lo*grin;
          }` +
            swish(-332, -0.42, 110, [-6, -18]) +
            swish(-212, 2.35, 98, [10, 4]) +
            swish(-113, -1.5, 112, [-20, 10]) +
            swish(-12, 0.62, 170, [0, 0]) +
            `{
              // the last blow lands
              float ee=P(0.,380.);
              if(ee>0.&&ee<1.){
                float r=length((p-G)/vec2(1.,.82))-eo(ee)*215.;
                b+=vec3(1.1,.6,1.4)*(exp(-sq(r/5.))+.3*exp(-abs(r)/26.))*pow(1.-ee,1.5);
              }
              b+=flare(p,G,70.,vec3(1.4,.7,1.4),exp(-max(t,0.)/90.)*step(0.,t));
              b+=sparks(p,G,t/1000.,21.,330.,vec3(1.4,.7,1.1),.8,380.);
            }`,
          t,
          { was: eyes },
        );
      },
    };
  })();

  /**
   * Shadowcat: she runs at the enemy see-through, goes right through it without touching it and turns solid on the
   * far side, the card glitching where she passed. Lockheed stays behind and sets it alight.
   */
  const shadowcat = (() => {
    const SOLID = 210,
      FIRE = 180,
      OUT = 900;
    const LOCK = [552, 384];
    const at = (q) => {
      const u = cl((q + 540) / 820),
        // quick through the middle, settling on the far side
        k = 1 - Math.pow(1 - u, 1.7),
        a = [240, 430],
        b = [748, 20],
        c = [912, 326],
        x = (1 - k) * (1 - k) * a[0] + 2 * k * (1 - k) * b[0] + k * k * c[0],
        y = (1 - k) * (1 - k) * a[1] + 2 * k * (1 - k) * b[1] + k * k * c[1];
      return {
        x,
        y: y + 4 * Math.sin(q / 150) * cl((q - 300) / 200),
        s: 0.218 * (0.72 + 0.28 * smooth(cl((q + 540) / 260))),
        r: lerpA(-0.24, 0.3, smooth(cl((q + 320) / 480))) * (1 - cl((q - 140) / 240)),
      };
    };
    const al = (q) => Math.min(cl((q + 550) / 90), 1 - cl((q - 930) / 220));
    const phase = (q) => Math.max(1 - cl((q - 120) / (SOLID - 80)), cl((q - 880) / 160));

    const dragon = (q) => {
      const come = cl((q + 250) / 380),
        k = 1 - Math.pow(1 - come, 3),
        leave = smooth(cl((q - OUT - 130) / 300)),
        puff = q > FIRE ? Math.exp(-(q - FIRE) / 150) * cl((q - FIRE) / 50) : 0,
        x = lerpA(300, LOCK[0], k) - 22 * puff - 110 * leave;
      return {
        // mirrored, to face the card
        x: 2 * LOCK[0] - x,
        y: lerpA(470, LOCK[1], k) + 7 * Math.sin(q / 95) + 16 * puff + 60 * leave,
        s: 0.19 * (0.7 + 0.3 * k),
        r: -(0.08 * Math.sin(q / 130) - 0.12 * puff + 0.2 * (1 - k)),
      };
    };
    const dragonAl = (q) => Math.min(cl((q + 250) / 110), 1 - cl((q - OUT - 180) / 220));

    const FIGURE = `
      if(uAl>0.){
        float ph=uK1;
        vec2 m=p;
        // slices of her slip sideways while she is not all here
        float row=floor(p.y/7.),tick=floor(t/42.);
        m.x+=(h1(row*1.7+tick)-.5)*46.*ph*step(.86,h1(row+tick*3.));
        float flick=1.-ph*.22*step(.72,h1(tick+5.));
        // where she was a moment ago
        for(int i=0;i<2;i++){
          float g=art(m,i*(NOW/3),2.).a*(i==0?.2:.34)*ph*uAl;
          b+=vec3(.12,.5,1.1)*g*(.55+.45*step(.5,fract(p.y/6.)));
        }
        float sh=art(m-vec2(16.,26.),NOW,5.).a;
        ov(b,vec3(.01,.01,.04),sh*.5*uAl*(1.-ph));
        // only the last few moments of her, so that the painting stays sharp in all that speed
        vec4 a=(art(m,NOW,1.)+art(m,NOW-1,1.)+art(m,NOW-2,1.)+art(m,NOW-3,1.))*.25;
        vec3 solid=a.rgb/max(a.a,.01);
        float lum=dot(solid,vec3(.35,.55,.1));
        vec3 ghost=mix(vec3(.06,.32,.78),vec3(.55,.9,1.1),smoothstep(.02,.42,lum));
        ghost=mix(ghost,vec3(.96,1.,1.),smoothstep(.4,.8,lum));
        // the lines of the painting stay, drawn in light
        float blurred=dot(art(m,NOW,3.5).rgb,vec3(.35,.55,.1))/max(art(m,NOW,3.5).a,.01);
        ghost+=vec3(.5,.8,1.)*clamp((lum-blurred)*1.9,-.35,.6);
        ghost*=.86+.14*step(.35,fract((p.y-t*.08)/4.));
        float see=a.a*mix(1.,.74,ph)*flick*uAl;
        ov(b,mix(solid,ghost,ph),see);
        float in4=art(m+vec2(4.,0.),NOW,1.).a*art(m-vec2(4.,0.),NOW,1.).a*art(m+vec2(0.,4.),NOW,1.).a
          *art(m-vec2(0.,4.),NOW,1.).a;
        float edge=clamp(a.a-in4,0.,1.);
        b+=vec3(.45,.85,1.5)*edge*ph*uAl*1.1;
        float out_=clamp(art(m,NOW,4.5).a-a.a,0.,1.);
        b+=vec3(.15,.55,1.4)*out_*ph*uAl*.9;
        // she is gathering herself together again: a bright line sweeps up her
        float sweep=p.y-mix(uQ.y+150.,uQ.y-170.,P(${fx(SOLID - 120)},${fx(SOLID + 110)}));
        b+=vec3(.8,1.,1.4)*exp(-abs(sweep)/5.)*a.a*step(${fx(SOLID - 120)},t)*step(t,${fx(SOLID + 110)})*uAl;
        // bits of her light left hanging in the air
        vec2 gi=floor((p+vec2(-t*.05,0.))/13.);
        vec2 gp=abs(fract((p+vec2(-t*.05,0.))/13.)-.5);
        float near=art(m+vec2(52.,0.),NOW,4.).a+art(m+vec2(26.,0.),NOW,4.).a;
        b+=vec3(.3,.8,1.4)*step(.86,h2(gi+tick*.1))*step(max(gp.x,gp.y),.24)*clamp(near,0.,1.)*(1.-a.a)*ph*uAl;
      }`;

    /**
     * Lockheed, as violet as he is. His card paints him by the light of his own fire and crops his wings, so the
     * colors are laid over again by how light the painting is, and the wings are drawn whole, behind him, beating.
     * `c` is where a pixel lies on the card scan he was cut from.
     */
    const DRAGON = `
      if(uAl>0.){
        vec2 m=vec2(2.*${fx(LOCK[0])}-p.x,p.y);
        float sc=uX[NOW].z;
        vec2 c=((m-uX[NOW].xy)*rot(uX[NOW].w)/sc+uP*uS)/3.+vec2(243.,98.);
        // which way the fire is, as the painting lies
        vec2 hot=normalize(vec2(-1.,-.45));
        float beat=sin(t*.0145);
        // two wings of skin stretched on long fingers
        for(int side=0;side<2;side++){
          vec2 root=side==0?vec2(478.,268.):vec2(372.,236.);
          float way=side==0?1.:-1.;
          vec2 w=(c-root)*vec2(way,1.);
          w=w*rot(-(beat*.34-.05));
          w.y/=1.-.2*max(-beat,0.);
          w/=side==0?1.08:.92;
          // hooked at the wrist, and scooped between one finger and the next
          const vec2 v[17]=vec2[17](vec2(-14.,-12.),vec2(34.,-76.),vec2(62.,-136.),vec2(80.,-124.),vec2(148.,-172.),
            vec2(226.,-198.),vec2(200.,-152.),vec2(200.,-112.),vec2(252.,-60.),vec2(204.,-56.),vec2(178.,-32.),
            vec2(206.,36.),vec2(158.,14.),vec2(122.,14.),vec2(84.,84.),vec2(46.,48.),vec2(-6.,52.));
          float d=dot(w-v[0],w-v[0]),sg=1.;
          for(int i=0,j=16;i<17;j=i,i++){
            vec2 e=v[j]-v[i],q=w-v[i],bb=q-e*clamp(dot(q,e)/dot(e,e),0.,1.);
            d=min(d,dot(bb,bb));
            bvec3 k=bvec3(w.y>=v[i].y,w.y<v[j].y,e.x*q.y>e.y*q.x);
            if(all(k)||all(not(k)))sg=-sg;
          }
          d=sg*sqrt(d)*sc*3.;
          float in_=smoothstep(.9,-.9,d);
          ov(b,vec3(.05,.01,.12),smoothstep(2.4,.8,d)*uAl);
          if(in_<=0.)continue;
          // the fingers, and the skin sagging dark between them
          vec2 el=vec2(70.,-122.);
          float bone=min(seg(w,vec2(0.,0.),el).x,seg(w,el,v[2]).x);
          float thin=min(min(seg(w,el,v[4]).x,seg(w,el,v[6]).x),seg(w,el,v[8]).x);
          float reach=clamp(length(w-el)/170.,0.,1.);
          vec3 col=mix(vec3(.22,.09,.48),vec3(.55,.3,.86),smoothstep(5.,60.,thin)*(1.-.35*reach));
          col*=.82+.3*fbm(w*.035+float(side)*7.);
          col=mix(col,vec3(.13,.05,.3),smoothstep(11.,6.,bone));
          col+=vec3(.5,.38,.85)*exp(-sq((bone-5.)/2.2))*.55+vec3(.34,.24,.62)*exp(-sq(thin/2.4));
          col*=side==0?1.:.72;
          col+=vec3(1.,.42,.05)*exp(-sq((d+2.5)/2.))*uK2*.5*float(side);
          ov(b,col,in_*uAl);
        }
        float sh=art(m-vec2(14.,22.),NOW,5.).a;
        ov(b,vec3(.01,.0,.04),sh*.46*uAl);
        vec4 a=artB(m);
        if(a.a>0.){
          vec3 o=a.rgb/a.a;
          float lum=dot(o,vec3(.3,.55,.15));
          vec4 soft=art(m,NOW,3.6);
          float near=dot(soft.rgb/max(soft.a,.01),vec3(.3,.55,.15));
          float l=clamp(smoothstep(.1,.86,lum)+(lum-near)*1.5,0.,1.);
          // darker down his back, paler on his chest and belly
          float belly=smoothstep(1.15,.55,length((c-vec2(392.,405.))/vec2(88.,135.)));
          vec3 col=mix(vec3(.035,.012,.1),vec3(.22,.12,.55),smoothstep(0.,.45,l));
          col=mix(col,vec3(.5,.34,.9),smoothstep(.42,.74,l));
          col=mix(col,vec3(.8,.68,1.),smoothstep(.74,1.,l));
          col=mix(col,mix(vec3(.26,.15,.52),vec3(.76,.62,.97),smoothstep(.22,.84,l)),belly*.85);
          col*=1.-.28*smoothstep(440.,560.,c.x);
          // the light in his throat, only while he breathes it out
          float throat=exp(-dot(c-vec2(347.,276.),c-vec2(347.,276.))/1500.)*uK2;
          col=mix(col,vec3(1.,.88,.55),throat);
          ov(b,col,a.a*uAl);
          vec2 hm=vec2(-.9,-.43);
          float rim=clamp(a.a-art(m+hm*6.,NOW,2.).a,0.,1.);
          b+=vec3(1.3,.55,.06)*rim*uK2*uAl*.9;
          float cold=clamp(a.a-art(m-hm*5.,NOW,2.).a,0.,1.);
          b+=vec3(.45,.35,1.)*cold*uAl*.55;
        }
        // an outline, so that his head and horns stand off whatever is behind
        float edge=clamp(art(m,NOW,3.).a*1.7-a.a,0.,1.);
        ov(b,vec3(.03,.0,.08),edge*(1.-a.a)*.8*uAl);
        // yellow eyes
        for(int i=0;i<2;i++){
          vec2 e=(c-(i==0?vec2(387.,230.):vec2(340.,207.)))*rot(-.35)*vec2(1.,2.1);
          float r=length(e);
          ov(b,vec3(1.,.9,.15),smoothstep(11.,8.,r)*uAl);
          ov(b,vec3(.05,.0,.05),smoothstep(3.,1.5,length(e*vec2(1.8,.5)))*uAl);
          b+=vec3(1.,.75,.1)*exp(-r/9.)*.4*uAl;
        }
      }`;

    /** The cone of fire, out of the dragon's mouth at `uQ.xy`, over the card. */
    const CONE = `
      {
        float go=P(${fx(FIRE)},${fx(FIRE + 170)}),off=P(${fx(OUT - 150)},${fx(OUT + 60)});
        if(go>0.&&off<1.){
          vec2 h=uQ.xy,d=normalize(G+vec2(6.,-6.)-h);
          float x=dot(p-h,d),y=dot(p-h,vec2(-d.y,d.x));
          float len=430.*eo(go),from=off*len;
          float u=clamp(x/430.,0.,1.);
          float w=7.+150.*pow(u,1.05);
          vec2 q=vec2(x*.017-t*.0085,y/(w*.5+12.)*1.5);
          float n=fbm(q+vec2(0.,fbm(q*1.8+t*.002)*.9));
          float n2=fbm(q*2.6+vec2(-t*.006,7.));
          float v=abs(y)/w+(.52-n)*1.5+(.5-n2)*.5;
          float along=smoothstep(from-20.,from+70.,x)*(1.-smoothstep(len*.74,len,x+(n-.5)*190.))*step(0.,x);
          float fire=smoothstep(1.06,.5,v)*along;
          float heat=clamp(1.25-v-u*.62+(n2-.5)*.7,0.,1.);
          // sooty smoke rolling round the outside and off the end
          float soot=smoothstep(1.55,.95,v)*(1.-fire)*along*smoothstep(.2,.7,u);
          ov(b,mix(vec3(.04,.02,.02),vec3(.3,.12,.07),n2),soot*.75);
          vec3 col=mix(vec3(.5,.03,.0),vec3(1.,.28,.0),smoothstep(.05,.36,heat));
          col=mix(col,vec3(1.,.68,.05),smoothstep(.32,.62,heat));
          col=mix(col,vec3(1.,.97,.7),smoothstep(.62,.9,heat));
          ov(b,col,min(fire*1.25,.97));
          b+=col*fire*smoothstep(.45,.85,heat)*.45;
          b+=vec3(1.,.38,.03)*exp(-max(v-.7,0.)*2.6)*along*.3*(1.-fire);
          // the white of it at his teeth
          vec2 mm=p-h;
          b+=(vec3(1.4,1.1,.6)*exp(-dot(mm,mm)/220.)+vec3(1.,.5,.05)*exp(-length(mm)/38.)*.7)*go*(1.-off);
          // embers carried along
          for(int i=0;i<34;i++){
            float f=float(i),k=fract(h1(f+3.)+t/430.);
            float ex=k*500.,ey=(h1(f+9.)-.5)*(20.+ex*.95)+sin(t*.012+f)*9.;
            vec2 e=vec2(x-ex,y-ey);
            e.x*=.35;
            b+=vec3(1.5,.75,.1)*exp(-dot(e,e)/3.5)*(1.-k)*step(from,ex)*step(ex,len+60.);
          }
        }
        // the table lit by it
        b+=vec3(1.,.4,.05)*exp(-length(p-G)/150.)*smoothstep(300.,100.,length(p-G))*go*(1.-off)*.22;
      }`;

    /** Where she went through: the card cannot make up its mind where its own pieces are. */
    const GLITCH = `
      {
        float on=P(-150.,-60.),fresh=1.-P(280.,760.);
        vec2 d=p-G;
        float r=length(d*vec2(1.,.8));
        float tick=floor(t/55.);
        float reach=40.+120.*eo(P(-150.,120.));
        float area=smoothstep(reach,reach*.35,r+(h1(floor(p.y/14.)+tick)-.5)*70.*fresh)*on;
        if(area>0.){
          // torn strips, each shoved to one side, red and blue parted at their ends
          float row=floor(p.y/9.),hr=h1(row*2.3+tick);
          float sx=(h1(row+tick*5.)-.5)*150.;
          float len=22.+70.*h1(row*5.+tick);
          float strip=step(.6,hr)*smoothstep(len,len-2.,abs(d.x-sx*.6))*area*fresh;
          ov(b,mix(vec3(.01,.05,.18),vec3(.1,.55,.95),h1(row+tick+2.)),strip*.72);
          b+=vec3(1.,.08,.35)*strip*smoothstep(len-9.,len-4.,-(d.x-sx*.6))*.9;
          b+=vec3(.05,.95,1.)*strip*smoothstep(len-9.,len-4.,d.x-sx*.6)*.9;
          b+=vec3(.6,.9,1.3)*strip*step(.8,fract(p.y/9.))*.6;
          // and squares of it dropped out altogether
          vec2 gi=floor(p/15.),gf=fract(p/15.);
          float hc=h2(gi+tick*.37);
          float cell=step(.86,hc)*step(.08,gf.x)*step(.08,gf.y)*area*fresh;
          ov(b,hc>.945?vec3(.75,.97,1.):vec3(0.,.01,.06),cell*.85);
        }
        // what stays: her outline in cold light, the spot still shimmering round it
        float keep=P(-40.,80.);
        float ring=r+sin(atan(d.y,d.x)*5.+t*.006)*5.;
        for(int i=0;i<3;i++){
          float f=float(i),rr=ring-(34.+27.*f)*(.6+.4*eo(P(-60.,500.)));
          float broke=step(.32,ns(vec2(atan(d.y,d.x)*5.+f*9.,floor(t/220.)*.4)));
          b+=vec3(.15,.6,1.25)*(exp(-sq(rr/1.8))*.9+exp(-abs(rr)/9.)*.22)*keep*broke*(1.-.24*f);
        }
        ov(b,vec3(.05,.2,.55),exp(-sq(r/70.))*keep*.34);
        float scan=step(.6,fract((p.y+t*.03)/5.));
        b+=vec3(.1,.45,.9)*scan*exp(-sq(r/62.))*keep*.3;
        vec2 si=floor(p/7.);
        b+=vec3(.6,.9,1.4)*step(.975,h2(si+floor(t/120.)*.7))*exp(-sq(r/90.))*keep;
      }`;

    /** The card alight, and then burnt round its edges. */
    const SCORCH = `
      {
        float z=P(${fx(FIRE + 90)},${fx(OUT - 60)});
        if(z>0.){
          vec2 d=p-G,hs=vec2(104.,145.);
          vec2 in2=hs-abs(d);
          float e=min(in2.x,in2.y);
          float n=fbm(p*.045+3.),n2=fbm(p*.13);
          // it starts on the side the fire comes from
          float side=clamp(.5+dot(d,vec2(-.62,.4))/240.,0.,1.);
          float deep=(4.+26.*n*n+24.*side)*smoothstep(0.,.75,z*1.35-(1.-side)*.5);
          float v=e+(n2-.5)*11.;
          float burnt=smoothstep(deep+2.,deep-7.,v);
          float ash=smoothstep(deep*.5,deep*.18,v);
          ov(b,vec3(.16,.06,.015),smoothstep(deep+18.,deep,v)*.55*step(.5,deep));
          ov(b,mix(vec3(.02,.012,.01),vec3(.11,.085,.07),n2),burnt*.96*step(.5,deep));
          ov(b,vec3(.005),ash*smoothstep(.45,.65,ns(p*.12))*step(.5,deep));
          float cool=exp(-max(t-${fx(OUT)},0.)/650.);
          float glow=exp(-sq((v-deep)/3.4))*step(.5,deep)*(.35+.65*smoothstep(.35,.65,ns(p*.09+t*.004)));
          b+=mix(vec3(.75,.12,.0),vec3(1.4,.75,.1),cool)*glow*(.45+.75*cool);
          float cr=pow(rdg(p*.085),9.)*burnt;
          b+=vec3(1.2,.34,.02)*cr*cool*.9;
          // little flames still on it
          float lick=fbm(vec2(p.x*.07,p.y*.05+t*.006));
          float fl=smoothstep(.58,.8,lick)*exp(-sq((v-deep+4.)/9.))*step(.5,deep);
          float dying=1.-P(${fx(OUT + 250)},${fx(OUT + 900)});
          b+=mix(vec3(1.,.25,0.),vec3(1.3,.85,.2),smoothstep(.65,.85,lick))*fl*dying*1.25;
        }
      }`;

    /** The soot it leaves on the table round the card. */
    const SOOT = `
      {
        float z=P(${fx(FIRE + 160)},${fx(OUT)});
        vec2 d=p-G,k=abs(d)-vec2(104.,145.);
        float out_=length(max(k,0.))+(fbm(p*.06)-.5)*22.;
        float side=clamp(.5+dot(d,vec2(-.62,.4))/240.,0.,1.);
        float n=fbm(p*.03+9.);
        ov(b,vec3(.02,.012,.01),exp(-max(out_,0.)/(5.+20.*n*side))*z*(.25+.65*side));
        float cool=exp(-max(t-${fx(OUT)},0.)/600.);
        vec2 ei_=floor(p/11.),ec=(ei_+.2+.6*h22(ei_))*11.-p;
        b+=vec3(1.4,.5,.03)*exp(-dot(ec,ec)/2.5)*step(.82,h2(ei_+floor(t/190.)*.3))*exp(-max(out_,0.)/18.)*z*cool;
      }`;

    return {
      mat(t) {
        if (t > FIRE + 150) G2("shm", SOOT, t);
      },
      card(t) {
        if (t < -150) return;
        G2("shc", GLITCH + SCORCH, t);
      },
      over(t) {
        const pn = pin("kitty", 330, 270),
          A = at(t);
        const dn = pin("lockheed", 390, 330),
          D = dragon(t),
          // the pin's own mirror image: where his mouth is on the table
          m = pt("lockheed", D, dn, 350, 268),
          mouth = [2 * LOCK[0] - m[0], m[1]];
        G2("shf", FIGURE, t, {
          art: "kitty",
          pin: pn,
          at,
          blur: t < 120 ? 150 : smear(),
          al: al(t),
          k1: phase(t),
          q: [A.x, A.y, 0, 0],
        });
        const burning = cl((t - FIRE) / 90) * (1 - cl((t - OUT + 100) / 150));
        if (dragonAl(t) > 0)
          G2("shd", DRAGON, t, {
            art: "lockheed",
            pin: dn,
            at: dragon,
            blur: smear(),
            al: dragonAl(t),
            k2: burning,
            q: [...mouth, 0, 0],
          });
        G2(
          "shx",
          CONE +
            `{
              // the air parting as she goes in and as she comes out
              for(int i=0;i<2;i++){
                float on=i==0?-70.:70.,age=(t-on)/330.;
                if(age<0.||age>1.)continue;
                vec2 d=p-G-vec2(i==0?-64.:66.,0.);
                float r=length(d*vec2(2.1,1.))-(30.+150.*eo(age));
                b+=vec3(.3,.75,1.4)*(exp(-sq(r/3.5))+.25*exp(-abs(r)/18.))*pow(1.-age,1.6);
              }
              b+=sparks(p,G,(t+40.)/1000.,31.,250.,vec3(.5,.95,1.5),.6,60.);
            }`,
          t,
          { q: [...mouth, 0, 0] },
        );
      },
    };
  })();

  /**
   * Jubilee: fireworks off her fingertips. Bolts of plasma go up from her hands and burst on the enemy in the shapes
   * of real shells, three in quick succession and then the big one, whose glitter is still coming down long after.
   */
  const jubilee = (() => {
    const PINK = [1.35, 0.12, 0.72],
      GOLD = [1.35, 0.82, 0.1],
      BLUE = [0.12, 0.62, 1.45],
      VIOLET = [0.75, 0.2, 1.4];
    const v3 = (c) => `vec3(${c.map(fx).join(",")})`;
    const BIG = 520;
    const at = (q) => {
      const u = cl((q + 550) / 330),
        k = 1 - Math.pow(1 - u, 3),
        gone = smooth(cl((q - 780) / 300));
      let push = 0;
      for (const on of [-200, -60, 80, 320])
        if (q > on) push += 13 * Math.exp(-(q - on) / 110) * cl((q - on) / 40) * (on === 320 ? 2 : 1);
      return {
        x: lerpA(190, 356, k) - push - 90 * gone,
        y: lerpA(450, 304, k) + 5 * Math.sin(q / 170) + 40 * gone,
        s: 0.282 * (0.6 + 0.4 * k),
        r: lerpA(-0.16, 0.02, k) - push * 0.002,
      };
    };
    const al = (q) => Math.min(cl((q + 555) / 80), 1 - cl((q - 850) / 220));

    /**
     * One shell bursting at `c`, `R` across, born at `on`: `n` stars that fly out, slow, sag and twinkle. `tail` is how
     * long a streak each draws (in seconds of its own flight), `fall` how heavy it is.
     */
    const shell = (c, on, R, n, colA, colB, o = {}) => {
      const { life = 0.75, tail = 0.07, fall = 120, drag = 6, seed = 1, crackle = false } = o;
      return `
      {
        float age=(t-${fx(on)})/1000.;
        if(age>0.&&age<${fx(life * 1.25)}){
          vec2 c=vec2(${fx(c[0])},${fx(c[1])});
          float bright=1.-smoothstep(${fx(life * 0.5)},${fx(life)},age);
          // the light of it on whatever lies under
          b+=${v3(colA)}*exp(-length(p-c)/${fx(R * 0.6)})*smoothstep(300.,90.,length(p-c))*exp(-age/.16)*.55;
          float flash=exp(-age/.035)*.7;
          vec2 d0=p-c;
          b+=(vec3(1.5,1.4,1.4)*exp(-dot(d0,d0)/${fx(R * R * 0.012)})
            +${v3(colA)}*exp(-length(d0)/${fx(R * 0.22)}))*flash;
          if(abs(d0.x)<${fx(R * 1.35)}&&d0.y<${fx(R * 1.2 + fall * life * life)}&&d0.y>-${fx(R * 1.3)}){
            for(int i=0;i<${n};i++){
              float f=float(i),h=h1(f*1.37+${fx(seed)}),h3=h1(f*2.91+${fx(seed + 5)});
              // a shell is a ball: most of its stars show near the rim of it
              float a=TAU*(f+.5*h1(f+${fx(seed + 2)}))/${fx(n)},sp=i%3==0?.35+.45*h:.82+.2*h;
              vec2 dir=vec2(cos(a),sin(a))*sp*${fx(R)};
              float life=${fx(life)}*(.72+.4*h3);
              if(age>life*1.12)continue;
              float s0=max(0.,age-${fx(tail)}*(.6+h));
              vec2 p0=c+dir*(1.-exp(-age*${fx(drag)}))+vec2(0.,${fx(fall)}*age*age);
              vec2 p1=c+dir*(1.-exp(-s0*${fx(drag)}))+vec2(0.,${fx(fall)}*s0*s0);
              vec2 pm=(p0+p1)*.5;
              pm=c+dir*(1.-exp(-(age+s0)*.5*${fx(drag)}))+vec2(0.,${fx(fall)}*(age+s0)*(age+s0)*.25);
              vec2 g=seg(p,p0,pm),g2=seg(p,pm,p1);
              float dd=g.x,along=g.y*.5;
              if(g2.x<dd){dd=g2.x;along=.5+g2.y*.5;}
              float k=1.-smoothstep(life*.55,life,age);
              // twinkling as it dies
              float tw=age>life*.45?step(.42,h2(vec2(f,floor(t/38.))))*1.5:1.;
              vec3 col=mix(${v3(colA)},${v3(colB)},smoothstep(.1,.5,age/life+h*.25-.1));
              // (gone before the top of the picture, which would else cut a star in half)
              float fade=(1.-.85*along)*k*tw*smoothstep(4.,46.,p.y);
              b+=col*(exp(-dd*dd/4.8)*1.3+exp(-dd/6.)*.28)*fade;
              vec2 hd=p-p0;
              b+=vec3(1.3,1.25,1.2)*exp(-dot(hd,hd)/3.4)*k*tw
                *(1.-smoothstep(.0,life*.75,age)*.65)*smoothstep(4.,46.,p.y);
              ${
                crackle
                  ? `// and each breaks again, into a little bright star of its own
              float ca=age-life*.5-.12*h;
              if(ca>0.&&ca<.16){
                vec2 w=p-p0;
                float rr=length(w),an=atan(w.y,w.x)+h*6.;
                float spokes=pow(abs(cos(an*3.)),14.);
                b+=mix(vec3(1.5,1.45,1.3),col,.35)*spokes*exp(-rr/(3.+60.*ca))*(1.-ca/.16)*step(rr,26.)*1.3;
              }`
                  : ""
              }
            }
          }
          b+=${v3(colA)}*exp(-sq((length(d0)-${fx(R)}*.9*(1.-exp(-age*6.)))/${fx(R * 0.2)}))*bright*exp(-age/.2)*.25;
        }
      }`;
    };

    /** A bolt of her plasma from one of her hands (`from`) to where it bursts. */
    const bolt = (from, to, off, on, col, seed) => `
      {
        float k=P(${fx(off)},${fx(on)});
        if(k>0.&&t<${fx(on + 90)}){
          vec2 a=${from},e=vec2(${fx(to[0])},${fx(to[1])}),d=e-a;
          float L=length(d);
          d/=L;
          float x=dot(p-a,d),y=dot(p-a,vec2(-d.y,d.x));
          float u=clamp(x/L,0.,1.),head=k*k*.4+k*.6,tl=max(0.,head-.5)+P(${fx(on)},${fx(on + 90)});
          float in_=smoothstep(tl,tl+.3,u)*step(u,head)*step(0.,x)*step(x,L);
          float yy=y-sin(u*11.-t*.03+${fx(seed)})*13.*sin(u*3.14159);
          b+=(vec3(1.4,1.35,1.4)*exp(-sq(yy/2.2))+${v3(col)}*(exp(-sq(yy/6.))*.9+exp(-abs(yy)/17.)*.35))*in_;
          vec2 tip=p-mix(a,e,head);
          if(k<1.)b+=vec3(1.5,1.4,1.4)*exp(-dot(tip,tip)/50.)+${v3(col)}*exp(-length(tip)/15.);
          // sparks shaken off along the way
          for(int i=0;i<18;i++){
            float f=float(i),w=(f+h1(f+${fx(seed)}))/18.;
            if(w>head)continue;
            float ag=(head-w)*${fx((on - off) / 1000)};
            vec2 q=mix(a,e,w)+(vec2(h1(f+${fx(seed + 1)}),h1(f+${fx(seed + 2)}))-.5)*(30.+260.*ag)+vec2(0.,500.*ag*ag);
            vec2 v=p-q;
            b+=mix(vec3(1.4),${v3(col)},.7)*exp(-dot(v,v)/3.)*max(0.,1.-ag*5.)*(1.-P(${fx(on)},${fx(on + 90)}));
          }
        }
      }`;

    const FIGURE = `
      if(uAl>0.){
        figure(b,p,vec3(1.,.4,.7),uQ.xy,.12);
        vec4 a=artB(p);
        vec2 lc=G-p;
        float out_=clamp(a.a-art(p+normalize(lc)*8.,NOW,3.).a,0.,1.);
        // lit by what is going off
        vec3 lamp=vec3(0.);
        lamp+=${v3(PINK)}*exp(-sq((t-40.)/110.));
        lamp+=${v3(GOLD)}*exp(-sq((t-180.)/110.));
        lamp+=${v3(BLUE)}*exp(-sq((t-320.)/110.));
        lamp+=vec3(1.3,.7,.9)*step(${fx(BIG)},t)*exp(-max(t-${fx(BIG)},0.)/300.)*1.4;
        b+=lamp*(out_*.8+.12)*a.a*uAl;
      }`;

    /** Her hands at work: plasma crackling between the fingers. */
    const HANDS = `
      {
        float on=P(-430.,-300.)*(1.-P(${fx(BIG - 60)},${fx(BIG + 140)}));
        for(int i=0;i<2;i++){
          vec2 h=i==0?uQ.xy:uQ.zw,d=p-h;
          float r=length(d),an=atan(d.y,d.x);
          if(r>90.||on<=0.)continue;
          vec3 col=i==0?${v3(PINK)}:${v3(GOLD)};
          float n=ns(vec2(an*5.+float(i)*7.,floor(t/34.)*3.3)),n2=ns(vec2(an*11.,r*.09-t*.02));
          float ray=pow(max(0.,n*n2*1.9),5.);
          b+=(col*exp(-r/15.)*.75+vec3(1.4,1.35,1.4)*exp(-r*r/60.)+mix(col,vec3(1.2),.35)*ray*exp(-r/30.)*1.6)*on;
          for(int j=0;j<14;j++){
            float f=float(j)+float(i)*20.,k=fract(h1(f)+t/260.);
            float a=h1(f+2.)*TAU;
            vec2 v=d-vec2(cos(a),sin(a))*(6.+k*52.)-vec2(0.,k*k*26.);
            b+=(j%3==0?${v3(BLUE)}:j%3==1?${v3(PINK)}:${v3(GOLD)})*exp(-dot(v,v)/3.)*(1.-k)*on*1.3;
          }
        }
      }`;

    /** The glitter that comes down for a long while after. `uK1` is 1 on the card, where it also burns. */
    const GLITTER = `
      {
        float on=P(${fx(BIG + 180)},${fx(BIG + 420)});
        if(on>0.){
          float age=(t-${fx(BIG)})/1000.;
          vec2 d=p-G;
          for(int i=0;i<3;i++){
            float f=float(i),cell=17.+6.*f;
            vec2 q=p+vec2(sin(p.y*.02+t*.002+f*2.)*7.,-t*(.045+.022*f));
            vec2 gi=floor(q/cell),gc=(gi+.2+.6*h22(gi+f*13.))*cell-q;
            float h=h2(gi+f*31.);
            float area=smoothstep(1.,.55,length(d/vec2(196.,215.)));
            if(h<.72)continue;
            float tw=step(.45,h2(gi+floor(t/70.+h*9.)));
            vec3 col=h<.8?${v3(PINK)}:h<.87?${v3(GOLD)}:h<.94?${v3(BLUE)}:vec3(1.3);
            float pt_=exp(-dot(gc,gc)/(2.2+f));
            float ray=exp(-abs(gc.x)*1.6-abs(gc.y)/3.)+exp(-abs(gc.y)*1.6-abs(gc.x)/3.);
            b+=col*(pt_*1.5+ray*.6)*tw*area*on;
          }
        }
      }`;

    /** What the sparks leave on the card: pinpricks of scorch, each still glowing in its own color. */
    const SMOULDER = `
      {
        float on=P(40.,200.);
        vec2 gi=floor(p/22.);
        for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
          vec2 g=gi+vec2(x,y);
          float h=h2(g+5.);
          if(h<.72)continue;
          vec2 c=(g+.15+.7*h22(g+8.))*22.;
          float born=h<.8?h*220.:${fx(BIG)}+h2(g+9.)*420.;
          if(t<born)continue;
          vec2 v=p-c;
          float r=length(v)+(ns(p*.35)-.5)*3.;
          float sz=1.6+3.6*h2(g+2.);
          ov(b,vec3(.1,.04,.03),smoothstep(sz*2.4,sz*.8,r)*.7*on);
          ov(b,vec3(.015,.008,.008),smoothstep(sz,sz*.5,r)*.9*on);
          float cool=exp(-(t-born)/620.);
          float breathe=.6+.4*sin(t*.011+h*40.);
          vec3 col=h<.82?${v3(PINK)}:h<.91?${v3(GOLD)}:${v3(BLUE)};
          b+=mix(col*.7,vec3(1.4,.75,.35),cool*.5)*(exp(-sq((r-sz*.9)/1.3))+exp(-r/9.)*.35)*cool*breathe;
        }
      }`;

    return {
      mat(t) {
        if (t > BIG + 180) G2("jum", GLITTER, t);
      },
      card(t) {
        if (t >= 0) G2("juc", SMOULDER + GLITTER, t);
      },
      over(t) {
        const pn = pin("jubilee", 390, 330),
          A = at(t),
          left = pt("jubilee", A, pn, 228, 250),
          right = pt("jubilee", A, pn, 570, 362);
        // Where her hands were when each bolt left them.
        const hand = (q, which) => at2(pt("jubilee", at(q), pn, ...(which ? [570, 362] : [228, 250])));
        G2(
          "jub",
          bolt(hand(-200, 1), [712, 170], -200, 0, PINK, 3) +
            bolt(hand(-60, 0), [826, 280], -60, 140, GOLD, 11) +
            bolt(hand(80, 1), [810, 128], 80, 280, BLUE, 19),
          t,
        );
        G2("juf", FIGURE, t, {
          art: "jubilee",
          pin: pn,
          at,
          blur: smear(),
          al: al(t),
          q: [A.x, A.y, 0, 0],
        });
        G2("juh", HANDS, t, { q: [...left, ...right] });
        // The three quick ones.
        G2(
          "jus",
          shell([716, 180], 0, 158, 60, PINK, VIOLET, { seed: 2, life: 0.6 }) +
            shell([822, 274], 140, 138, 36, GOLD, [1.4, 0.45, 0.05], { seed: 13, life: 0.6, crackle: true }) +
            shell([814, 148], 280, 146, 56, BLUE, [0.2, 1.1, 1.3], { seed: 23, life: 0.6 }),
          t,
        );
        // And the big one, three shells in one: a wide pink and violet peony, a gold willow and a blue heart.
        G2(
          "juv",
          bolt(hand(320, 0), [748, 222], 320, BIG, PINK, 29) +
            bolt(hand(320, 1), [776, 214], 320, BIG, GOLD, 37) +
            shell([761, 222], BIG, 282, 100, PINK, VIOLET, { seed: 41, life: 1.05, tail: 0.1, fall: 60, drag: 3.8 }) +
            shell([761, 208], BIG + 60, 226, 46, GOLD, [1.4, 0.5, 0.02], {
              seed: 57,
              life: 1.25,
              tail: 0.42,
              fall: 130,
              drag: 3,
            }) +
            shell([761, 226], BIG + 30, 124, 44, BLUE, [0.7, 1.25, 1.4], { seed: 71, life: 0.8, crackle: true }) +
            `b+=flare(p,G,52.,vec3(1.4,.6,.9),step(${fx(BIG)},t)*exp(-max(t-${fx(BIG)},0.)/70.));`,
          t,
        );
      },
    };
  })();

  return { iceman, "scarlet-witch": scarletWitch, cable, nightcrawler, shadowcat, jubilee };
}
