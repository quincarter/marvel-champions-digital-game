/**
 * The powers as they are painted: a figure cut from a card (`cut.py`) with its light, smoke, sparks and marks, drawn by
 * shaders on a 1100 x 730 canvas. `render.mjs` opens this in a browser and saves each as a sheet of frames. `over`
 * draws the power, `card` what it leaves on the card it hits and `mat` what it leaves on the table, at `t` ms from the
 * hit.
 */
import { blades } from "./blades.js";
import { energy } from "./energy.js";
import { magic } from "./magic.js";
import { parts, samples } from "./moves.js";
import { shots } from "./shots.js";
import { strength } from "./strength.js";
import { webs } from "./webs.js";

export const W = 1100,
  H = 730;
/** The middle of what is hit, and where the card that used it is. */
export const G = { x: 761, y: 218 },
  F = { x: 130, y: 545 };
export const c = document.createElement("canvas");
c.width = W;
c.height = H;
export const x = c.getContext("2d", { willReadFrequently: true });
const cl = (v) => Math.max(0, Math.min(1, v));
// Painted figures from the game's own cards, lit by GPU-rendered energy, fire, smoke, debris and refraction.
const gc = document.createElement("canvas");
gc.width = W;
gc.height = H;
const gl = gc.getContext("webgl2", { premultipliedAlpha: false, preserveDrawingBuffer: true });
/** How many moments of a fast figure are mixed into its blur. */
const BLUR = 24;
const LIB = `#version 300 es
precision highp float;
out vec4 O;
uniform sampler2D uB,uA;
uniform float t;
uniform vec2 F,G;
// where the figure was at each moment the blur mixes, the last of them now
const int NOW=${BLUR - 1};
uniform vec4 uX[NOW+1];
uniform vec2 uS;
uniform vec2 uP;
uniform float uAl,uK1,uK2;
#define TAU 6.2831853
float h1(float n){
  return fract(sin(n*127.1+3.7)*43758.5453);
}
float h2(vec2 p){
  p=fract(p*vec2(123.34,456.21));
  p+=dot(p,p+45.32);
  return fract(p.x*p.y);
}
vec2 h22(vec2 p){
  return vec2(h2(p),h2(p+17.17));
}
float ns(vec2 p){
  vec2 i=floor(p),f=fract(p);
  f=f*f*f*(f*(f*6.-15.)+10.);
  return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+1.),f.x),f.y);
}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<6;i++){s+=a*ns(p);p=mat2(1.6,1.2,-1.2,1.6)*p+7.3;a*=.5;}return s;}
float rdg(vec2 p){
  float a=.5,s=0.;
  for(int i=0;i<5;i++){
    s+=a*(1.-abs(2.*ns(p)-1.));
    p=mat2(1.6,1.2,-1.2,1.6)*p+3.1;
    a*=.5;
  }
  return s;
}
float P(float a,float b){
  return clamp((t-a)/(b-a),0.,1.);
}
float eo(float x){
  return 1.-pow(1.-x,3.);
}
float ei(float x){
  return x*x*x;
}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
vec2 seg(vec2 p,vec2 a,vec2 b){
  vec2 d=b-a;
  float k=clamp(dot(p-a,d)/max(dot(d,d),.001),0.,1.);
  return vec2(length(p-a-d*k),k);
}
vec3 base(vec2 p){return texture(uB,clamp(p/vec2(1100.,730.),0.,1.)).rgb;}
vec3 fire(float x){x=max(x,0.);return vec3(1.5,.42,.06)*x+vec3(.9,.85,.25)*x*x*1.3+vec3(.3,.5,.9)*pow(x,4.)*.9;}
vec3 tint(float x,vec3 c){x=max(x,0.);return c*x*1.4+mix(c,vec3(1),.6)*x*x+vec3(1)*pow(x,4.)*.6;}
struct L{vec3 c;};
void ov(inout vec3 b,vec3 c,float a){b=mix(b,c,clamp(a,0.,1.));}
vec2 shock(vec2 p,vec2 c,float R,float w,float k){
  vec2 d=p-c;
  float r=length(d)+.001,x=(r-R)/w;
  return -d/r*k*x*exp(-x*x)*2.3;
}
// fireball: returns light, writes smoke alpha
vec3 boom(vec2 p,vec2 c,float s,float size,vec3 col,bool isFire,out float sm,out float shade){
  vec2 d=(p-c)/size;
  float r=length(d),R=1.-exp(-s*11.);
  sm=0.;
  shade=0.;
  if(s<0.||r>2.2)return vec3(0);
  float a=atan(d.y,d.x);
 vec2 q=d*2.6/(.35+R*.9);
 float n=fbm(q+vec2(0.,s*1.6)+c*.01),m=rdg(q*1.9-d*s*2.5+4.);
 float body=smoothstep(0.,.42,R*1.02-r+(n-.5)*1.15);
 float life=clamp(1.-s/.62,0.,1.);
 float T=body*(n*.75+m*.75)*life*life*1.55;
 T+=exp(-r*r*(5.+s*30.))*exp(-s*9.)*2.6;
 sm=body*smoothstep(.02,.2,s)*clamp(1.-s/1.15,0.,1.)*.85*smoothstep(.25,.75,n);
 float n2=fbm(q+vec2(.12,-.12)+vec2(0.,s*1.6)+c*.01);
 shade=clamp(.45+(n-n2)*3.,0.,1.);
 return isFire?fire(T):tint(T,col);
 }
vec3 sparks(vec2 p,vec2 c,float s,float seed,float v,vec3 col,float life,float grav){
  vec3 o=vec3(0);
  if(s<0.||s>life*1.3)return o;
  for(int i=0;i<54;i++){
    float f=float(i)+seed*71.,a=h1(f)*TAU,sp=v*(.25+1.1*pow(h1(f+.3),1.6)),lf=life*(.45+.75*h1(f+.6));
    float q=s/lf;
    if(q>1.)continue;
    vec2 d=vec2(cos(a),sin(a)-.25);
 #define PO(z) (c+d*sp*(1.-exp(-(z)*5.))/5.*4.2+vec2(0.,grav*(z)*(z)))
 vec2 g=seg(p,PO(s),PO(max(0.,s-.045)));
 float b=(1.-q)*(1.-.6*g.y),w=1.1+1.5*h1(f+.9);
 o+=mix(vec3(1.3),col*1.6,smoothstep(0.,.5,q))*b*(exp(-g.x*g.x/(w*w))*1.5+.16*exp(-g.x/7.));
 }
 return o;
 }
// chiselled rock: facet shading
void rocks(inout vec3 b,vec2 p,vec2 c,float s,float seed,float n,vec3 ca,vec3 cb,float al){
  if(s<0.)return;
  for(int i=0;i<26;i++){
    if(float(i)>=n)break;
    float f=float(i)+seed*31.,a=-TAU*.5*(.03+.94*h1(f)),v=260.+430.*h1(f+.2),z=5.+20.*pow(h1(f+.4),2.2);
    vec2 q=p-(c+vec2(cos(a)*v*1.15,sin(a)*v*1.05)*s+vec2(0.,760.*s*s));
    if(dot(q,q)>z*z*5.)continue;
    q*=rot(f+s*(h1(f+.7)-.5)*16.);
    float d=-1e3;
    float k0=0.;
    for(int k=0;k<7;k++){
      float an=TAU*(float(k)+.55*h1(f+float(k)*.37))/7.;
      float e=dot(q,vec2(cos(an),sin(an)))-z*(.72+.45*h1(f*1.3+float(k)));
      if(e>d){
        d=e;
        k0=an;
      }
    }
 float aa=smoothstep(1.,-1.,d);
 if(aa<=0.)continue;
 float an=k0+(f+s*(h1(f+.7)-.5)*16.);
 float inner=smoothstep(-z*.42,-z*.36,d);
 float li=mix(.95,.55+.5*dot(vec2(cos(an),-sin(an)),vec2(-.5,.8)),inner);
 float g=fbm(q*.35+f);
 vec3 m=(h1(f+.55)>.45?ca:cb)*(li*.95+.1)*(.6+.8*g);
 ov(b,m,aa*al);
 }
 }
vec4 art(vec2 p,int i,float lod){
  vec2 q=(p-uX[i].xy)*rot(uX[i].w)/uX[i].z;
  vec2 uv=(q+uP*uS)/uS;
  if(uv.x<0.||uv.y<0.||uv.x>1.||uv.y>1.)return vec4(0);
  vec4 a=textureLod(uA,uv,lod);
  a.rgb*=a.a;
  return a;
}
vec4 artB(vec2 p){vec4 s=vec4(0);for(int i=0;i<=NOW;i++)s+=art(p,i,1.0);return s/float(NOW+1);}
void figure(inout vec3 b,vec2 p,vec3 lit,vec2 lp,float k){
  float sh=art(p-vec2(16.,26.),NOW,5.).a;
  ov(b,vec3(.01,.01,.03),sh*.5*uAl);
  vec4 a=artB(p);
  vec2 d=normalize(lp-p+.01);
  float rim=clamp(a.a-art(p+d*7.,NOW,3.).a,0.,1.);
  float fall=exp(-length(lp-p)/260.);
  vec3 c=a.rgb*(1.+lit*fall*k*1.2)+lit*rim*k*(.35+1.4*fall)*a.a;
  b=b*(1.-a.a*uAl)+c*uAl;
}
// fractured table: real pieces of the table, shifted and tilted
vec3 slabs(vec2 p,vec2 c,float R,float k,vec3 glow,float gla,float fade){
  vec2 d=(p-c)/vec2(1.,.82);
  d+=(vec2(fbm(p*.018),fbm(p*.018+9.))-.5)*26.;
  d+=(vec2(ns(p*.09),ns(p*.09+5.))-.5)*15.;
  float r=length(d),a=atan(d.y,d.x);
  const float N=19.;
  vec2 u=vec2(a/TAU*N,log(r/26.+.35)*1.55);
  vec2 id=floor(u),f=fract(u);
  float m=9.;
  vec2 mr,mg;
  for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
    vec2 g=vec2(i,j),w=id+g;
    w.x=mod(w.x,N);
    vec2 o=.12+.76*h22(w+3.);
    vec2 v=g+o-f;
    float e=dot(v,v);
    if(e<m){
      m=e;
      mr=v;
      mg=g;
    }
  }
  float bd=9.;
  vec2 bn=vec2(0);
  for(int j=-2;j<=2;j++)for(int i=-2;i<=2;i++){
    vec2 g=mg+vec2(i,j),w=id+g;
    w.x=mod(w.x,N);
    vec2 o=.12+.76*h22(w+3.);
    vec2 v=g+o-f;
    if(dot(mr-v,mr-v)>1e-5){
      vec2 nn=normalize(v-mr);
      float e=dot(.5*(mr+v),nn);
      if(e<bd){
        bd=e;
        bn=nn;
      }
    }
  }
 vec2 cw=id+mg;
 cw.x=mod(cw.x,N);
 vec2 rn=h22(cw+41.)-.5;
 float px=r*.42;
 float ed=bd*px;
 float env=smoothstep(R,R*.55,r)*fade;
 float deep=env*(.35+.65*smoothstep(330.,40.,r));
 vec2 off=rn*k*deep;
 vec3 b=base(p+off*1.6);
 float ti=dot(rn,vec2(-.8,-1.1))*deep;
 b*=1.+ti*1.25;
 b+=.05*ti;
 float w=mix(.0,1.,env)*(1.2+9.*smoothstep(330.,10.,r)*(.5+h2(cw)));
 float keep=step(.28,h2(cw+77.)+deep*.75);
 w*=keep;
 float crack=smoothstep(w,w-1.4,ed)*step(.02,env)*keep;
 vec2 dn=normalize(vec2(-bn.y,bn.x)+.001);
 float lip=smoothstep(w+4.5,w+.5,ed)*(1.-crack)*env*keep;
 b+=lip*(.10+.28*max(0.,dot(normalize(bn*vec2(1.,1.)),vec2(.4,.8))));
 float ao=smoothstep(w+16.,w,ed)*env*keep;
 b*=1.-.35*ao;
 vec3 in_=vec3(.012,.011,.016)+vec3(.09,.075,.07)*smoothstep(w*.2,w,ed)*fbm(p*.12);
 in_+=glow*gla*(.35+1.2*smoothstep(w,0.,ed))*exp(-r/240.);
 b=mix(b,in_,crack*min(1.,env*2.2));
 b+=glow*gla*ao*.35*exp(-r/200.);
 return b;
 }
vec3 bolt(vec2 p,vec2 a,vec2 b,float sd,float amp,float w,vec3 col){
  vec2 d=b-a;
  float l=length(d);
  d/=l;
  vec2 q=p-a;
  float x=dot(q,d),y=dot(q,vec2(-d.y,d.x)),k=clamp(x/l,0.,1.);
  float T=floor(t/34.)*7.3+sd;
  float o=((fbm(vec2(x*.011+T,T))-.5)*1.9+(ns(vec2(x*.07,T*3.))-.5)*.32)*amp*sin(3.1416*k);
  float e=abs(y-o)+max(0.,-x)+max(0.,x-l);
  return vec3(1.2)*exp(-e*e/(w*w))+col*(exp(-e/(w*2.2))*1.1+exp(-e/(w*11.))*.34);
}
vec3 fin(vec3 c){return clamp(c,0.,1.);}
`;
const VS = `#version 300 es
in vec2 a;void main(){gl_Position=vec4(a,0,1);}`;
const PR = {},
  TX = {};
const MAIN = ["void main(){vec2 p=vec2(gl_FragCoord.x,730.-gl_FragCoord.y);vec3 b;", "O=vec4(fin(b),1.);}"];
function prog(k, body) {
  if (PR[k]) return PR[k];
  const mk = (ty, s) => {
    const o = gl.createShader(ty);
    gl.shaderSource(o, s);
    gl.compileShader(o);
    if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw Error(k + ": " + gl.getShaderInfoLog(o));
    return o;
  };
  const g = gl.createProgram();
  gl.attachShader(g, mk(gl.VERTEX_SHADER, VS));
  gl.attachShader(g, mk(gl.FRAGMENT_SHADER, LIB + MAIN.join(body)));
  gl.linkProgram(g);
  if (!gl.getProgramParameter(g, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(g));
  return (PR[k] = g);
}
const vb = gl.createBuffer();
gl.bindBuffer(gl.ARRAY_BUFFER, vb);
gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
gl.enableVertexAttribArray(0);
gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
const bt = gl.createTexture();
let META = {};
export const loadArt = async (root, names) => {
  META = await (await fetch(root + "/cut/meta.json")).json();
  for (const n of names) {
    const b = await createImageBitmap(await (await fetch(root + "/cut/" + n + ".png")).blob(), {
      premultiplyAlpha: "none",
    });
    const o = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, o);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, b);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    for (const q of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, q, gl.CLAMP_TO_EDGE);
    TX[n] = { o, w: b.width, h: b.height };
  }
};
/** With a list in `to`, what would be drawn is written there and nothing is drawn: `render.mjs --stale`. */
export const drawn = { to: null };
function gpu(k, body, t, o = {}) {
  if (drawn.to) {
    const { at, ...rest } = o;
    return void drawn.to.push([body, t, rest, at ? [at(t), at(t - (o.blur ?? 18))] : null]);
  }
  const g = prog(k, body);
  gl.useProgram(g);
  gl.viewport(0, 0, W, H);
  gl.bindAttribLocation(g, 0, "a");
  const u = (n) => gl.getUniformLocation(g, n);
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, bt);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
  for (const [q, v] of [
    [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
    [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
    [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
    [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
  ])
    gl.texParameteri(gl.TEXTURE_2D, q, v);
  gl.uniform1i(u("uB"), 0);
  gl.uniform1f(u("t"), t);
  gl.uniform2f(u("F"), F.x + 30, F.y - 40);
  gl.uniform2f(u("G"), G.x, G.y);
  gl.uniform1f(u("uK1"), o.k1 ?? 0);
  gl.uniform1f(u("uK2"), o.k2 ?? 0);
  if (o.art) {
    const a = TX[o.art];
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, a.o);
    gl.uniform1i(u("uA"), 1);
    gl.uniform2f(u("uS"), a.w, a.h);
    gl.uniform2f(u("uP"), o.pin[0], o.pin[1]);
    gl.uniform1f(u("uAl"), o.al);
    const v = [];
    for (let i = 0; i < BLUR; i++) {
      // As long as from one frame to the next where most things are fastest, or they would show twice in between
      const q = o.at(t - (o.blur ?? 18) * (1 - i / (BLUR - 1)));
      v.push(q.x, q.y, q.s, q.r);
    }
    gl.uniform4fv(u("uX[0]"), v);
  }
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  x.save();
  x.setTransform(1, 0, 0, 1, 0, 0);
  x.globalAlpha = 1;
  x.drawImage(gc, 0, 0);
  x.restore();
}
const SHK = (k, w) =>
  `
    vec2 q=p;
    if(t>0.&&t<520.){
      float e=P(0.,520.);
      q+=shock(p,G,30.+eo(e)*${w}.,24.,${k}.*.34*(1.-e)*(1.-e));
    }
    b=base(q);
    if(t>0.&&t<260.)b*=1.+.9*exp(-t/70.)*exp(-length(p-G)/260.);`;
const lerpA = (a, b, k) => a + (b - a) * k;
export const FX3 = {
  "she-hulk": {
    quality: 0.62,
    mat(t) {
      if (t > 0)
        gpu(
          "sh-m",
          `
            float fd=1.-smoothstep(1250.,1750.,t);
            b=slabs(p,G+vec2(0.,40.),eo(P(0.,230.))*760.,34.*eo(P(0.,120.)),vec3(.45,1.3,.25),exp(-t/300.)*.8,fd);
            float ds=exp(-pow((length((p-G-vec2(0.,40.))/vec2(1.,.6))-eo(P(0.,700.))*520.)/120.,2.))
              *fbm(p*.014+t*.0006)*(1.-P(100.,760.));
            ov(b,vec3(.5,.47,.42),ds*.85);`,
          t,
        );
    },
    over(t) {
      const at = (q) => {
        const u = Math.min(1, Math.max(0, (q + 430) / 430)),
          k = u * u * u,
          b = Math.max(0, q - 170) / 260;
        return {
          x: lerpA(F.x + 120, G.x + 34, k) - b * b * 60,
          y: lerpA(F.y - 30, G.y - 4, k) - Math.sin(Math.PI * k) * 40 + b * b * 50,
          s: lerpA(0.05, 0.43, Math.pow(u, 1.7)) * (1 + (q > 0 ? 0.06 * Math.exp(-q / 60) : 0)),
          r: lerpA(-0.35, 0.04, k),
        };
      };
      const al = Math.min(cl((t + 430) / 90), 1 - cl((t - 200) / 230));
      gpu(
        "sh-o",
        SHK(54, 620) +
          `
            if(t<-10.){
              vec2 m=normalize(G-F);
              float al=dot(p-F,m),ac=abs(dot(p-F,vec2(-m.y,m.x)));
              float st=smoothstep(.62,.95,ns(vec2(ac*.11,floor(t/33.)+al*.0016)))*exp(-ac*ac/16000.)*P(-260.,-60.)
                *smoothstep(0.,200.,al);
              b+=vec3(.5,.9,.4)*st*.28;
            }` +
          `
            {
              float s=t/1000.;
              float sm,sd;
              vec3 li=boom(p,G,s,175.,vec3(.55,1.,.3),false,sm,sd);
              ov(b,mix(vec3(.08),vec3(.55,.52,.46),sd),sm*.7);
              b+=li*.8;
            }` +
          `if(uAl>0.)figure(b,p,vec3(.75,1.25,.5),G,exp(-max(t,0.)/160.)*step(-60.,t)+.12);` +
          `
            {
              float s=t/1000.;
              rocks(b,p,G+vec2(0.,70.),s,1.,26.,vec3(.42,.43,.5),vec3(.2,.42,.26),1.-P(900.,1100.));
              b+=sparks(p,G,s,1.,230.,vec3(.5,1.,.3),.8,300.);
              float r=length(p-G);
              b+=vec3(1.,1.2,.85)*exp(-r*r/5200.)*exp(-max(t,0.)/55.)*step(0.,t)*1.4;
            }`,
        t,
        { art: "punch", pin: [0.975, 0.185], at, al },
      );
    },
  },
  "spider-man-kick": {
    over(t) {
      const pv = { x: 430, y: -330 },
        ft = { x: G.x - 6, y: G.y + 6 };
      const at = (q) => {
        const u = cl((q + 520) / 520),
          k = Math.pow(u, 1.75),
          b = Math.max(0, q - 200) / 300,
          a = 1.25 * (1 - k) + b * b * 0.55 + (q > 0 ? -0.03 * Math.exp(-q / 50) : 0),
          c = Math.cos(a),
          s = Math.sin(a),
          dx = ft.x - pv.x,
          dy = ft.y - pv.y;
        return { x: pv.x + dx * c - dy * s, y: pv.y + dx * s + dy * c, s: 0.325, r: a - 0.38 };
      };
      const al = Math.min(cl((t + 500) / 60), 1 - cl((t - 260) / 200));
      const A = at(t),
        hx = A.x + (Math.cos(A.r) * (-0.955 * 1878) - Math.sin(A.r) * (-0.9 * 1191)) * A.s,
        hy = A.y + (Math.sin(A.r) * (-0.955 * 1878) + Math.cos(A.r) * (-0.9 * 1191)) * A.s;
      gpu(
        "kk-o",
        SHK(46, 520) +
          `
            {
              vec2 hnd=vec2(uK1,uK2),pv=vec2(430.,-330.);
              vec2 e=seg(p,hnd,pv);
              float tw=.5+.5*sin(e.y*900.+e.x*1.3);
              float w=3.4;
              float a=smoothstep(w+1.,w-.6,e.x)*uAl;
              ov(b,vec3(0.),smoothstep(12.,0.,seg(p-vec2(9.,14.),hnd,pv).x)*.3*uAl);
              ov(b,mix(vec3(.5,.56,.66),vec3(1.),tw*.6+.4*(1.-e.x/w)),a);
            }` +
          `
            {
              float s=t/1000.;
              float sm,sd;
              vec3 li=boom(p,G,s,135.,vec3(1.,.75,.35),true,sm,sd);
              ov(b,mix(vec3(.1),vec3(.7,.68,.66),sd),sm*.5);
              b+=li*.75;
            }` +
          `if(uAl>0.)figure(b,p,vec3(1.3,1.,.7),G,exp(-max(t,0.)/130.)*step(-50.,t)+.1);` +
          `
            {
              float s=t/1000.;
              b+=sparks(p,G,s,3.,235.,vec3(1.,.72,.3),.75,330.);
              vec2 d=p-G;
              float r=length(d),an=atan(d.y,d.x);
              float ry=pow(ns(vec2(an*9.,3.)),5.)*3.;
              b+=vec3(1.,.93,.8)*(exp(-r*r/3800.)*1.5+ry*exp(-r/110.)*smoothstep(10.,60.,r))*exp(-max(t,0.)/65.)
                *step(0.,t);
            }`,
        t,
        { art: "kick", pin: [0.972, 0.955], at, al, k1: hx, k2: hy },
      );
    },
  },
  "spider-man": {
    card(t) {
      if (t > 0)
        gpu(
          "sp-c",
          `
            b=base(p);
            vec2 d=p-G;
            d+=(vec2(ns(p*.03),ns(p*.03+4.))-.5)*10.;
            float r=length(d),a=atan(d.y,d.x);
            float R=eo(P(0.,150.))*240.,fd=1.-P(1250.,1600.);
            float n=13.,sa=a/TAU*n,k=fract(sa+.5)-.5,id=floor(sa+.5);
            float wob=(h1(mod(id,n))-.5)*.3;
            float l1=abs(k-wob)*TAU/n*r;
            float sag=1.-.12*cos((fract(sa)-.5)*6.28);
            float rr=r*sag;
            float l2=abs(fract(rr/34.+.5*h1(floor(rr/34.)))-.5)*34.;
            float e=min(l1,l2);
            float w=2.1+.9*ns(p*.2);
            float m=smoothstep(w+.9,w-.5,e)*step(r,R)*fd;
            float s2=smoothstep(w+6.,w,min(abs(k-wob)*TAU/n*length(d-vec2(4.,6.)),l2))*step(r,R)*fd;
            b*=1.-.35*s2*(1.-m);
            ov(b,mix(vec3(.6,.66,.76),vec3(1.05),smoothstep(w,0.,e)),m*.96);
            b+=vec3(1.)*exp(-r*r/900.)*fd*.55;`,
          t,
        );
    },
    over(t) {
      const at = (q) => {
        const u = cl((q + 520) / 330),
          k = 1 - Math.pow(1 - u, 3),
          b = cl((q - 260) / 320);
        return {
          x: lerpA(F.x + 10, 430, k) - b * b * 170,
          y: lerpA(F.y - 20, 420, k) - Math.sin(Math.PI * u) * 40 + b * b * 130,
          s: lerpA(0.05, 0.27, k) * (1 - 0.55 * b * b),
          r: lerpA(-0.5, -0.16, k) + 0.03 * Math.sin(q / 120),
        };
      };
      const al = Math.min(cl((t + 520) / 90), 1 - cl((t - 330) / 230));
      const A = at(t),
        hx = A.x,
        hy = A.y;
      gpu(
        "sp-o",
        SHK(20, 360) +
          `if(uAl>0.)figure(b,p,vec3(.9,1.,1.2),G,.18+.5*exp(-abs(t+150.)/80.));` +
          `
            {
              vec2 h=vec2(uK1,uK2);
              float a0=eo(P(-210.,0.)),z=ei(P(120.,360.));
              if(t>-210.&&z<1.){
                vec2 d=G-h;
                float l=length(d);
                d/=l;
                vec2 n=vec2(-d.y,d.x);
                float x=dot(p-h,d)/l;
                float env=step(z,x)*step(x,a0);
                for(int i=0;i<4;i++){
                  float f=float(i);
                  float y=dot(p-h,n)-(sin(x*(17.+f*3.)+f*1.7-t*.02)*(9.-7.*P(-60.,60.))
                    *sin(3.1416*clamp(x/max(a0,.01),0.,1.))+(f-1.5)*2.2);
                  float w=2.6+.7*sin(x*l*.35+f);
                  ov(b,vec3(0.),smoothstep(11.,0.,abs(y-13.))*.13*env);
                  ov(b,mix(vec3(.5,.57,.68),vec3(1.06),clamp(.55-y/w*.5,0.,1.)),smoothstep(w+.8,w-.5,abs(y))*env);
                }
                vec2 tip=mix(h,G,a0);
                float g=length(p-tip);
                ov(b,vec3(.95,.98,1.),smoothstep(17.,11.,g+6.*ns(p*.13+t*.05))*step(t,15.));
              }
            }` +
          `
            {
              float s=t/1000.;
              b+=sparks(p,G,s,5.,150.,vec3(.85,.93,1.),.5,260.)*.8;
              float r=length(p-G);
              b+=vec3(1.)*exp(-r*r/4200.)*exp(-max(t,0.)/60.)*step(0.,t);
            }`,
        t,
        { art: "spidey", pin: [0.868, 0.42], at, al, k1: hx, k2: hy },
      );
    },
  },
  venom: {
    over(t) {
      const at = (q) => {
        const u = cl((q + 440) / 440),
          k = Math.pow(u, 2.1),
          b = Math.max(0, q - 90) / 400;
        return {
          x: lerpA(F.x + 110, G.x - 88, k) + (q > 0 ? Math.sin(q * 0.06) * 9 * Math.exp(-q / 110) : 0) - b * b * 26,
          y:
            lerpA(F.y - 30, G.y - 34, k) -
            Math.sin(Math.PI * k) * 50 +
            (q > 0 ? Math.cos(q * 0.05) * 6 * Math.exp(-q / 110) : 0),
          s: lerpA(0.07, 0.37, Math.pow(u, 1.3)) * (1 + (q > 0 ? 0.07 * Math.exp(-q / 70) : 0)),
          r: lerpA(0.3, -0.1, k) + (q > 0 ? Math.sin(q * 0.045) * 0.05 * Math.exp(-q / 130) : 0),
        };
      };
      const ds = t < 0 ? 1 - cl((t + 450) / 170) : cl((t - 520) / 380);
      gpu(
        "vn-o",
        SHK(40, 480) +
          `
            {
              float gr=eo(P(-470.,-60.)),bk=ei(P(480.,860.));
              for(int i=0;i<7;i++){
                float f=float(i);
                vec2 a=F+vec2(-10.,(f-3.)*13.),e=G+vec2(cos(f*2.1)*120.,sin(f*1.7)*130.);
                vec2 d=e-a;
                float l=length(d);
                d/=l;
                vec2 n=vec2(-d.y,d.x);
                float x=dot(p-a,d)/l;
                if(x<-.02||x>1.02)continue;
                float off=(sin(x*(5.+f*.6)+f*2.4-t*.007)*(34.+f*5.)+(fbm(vec2(x*4.+f*3.,t*.0012))-.5)*90.)
                  *sin(3.1416*clamp(x,0.,1.));
                float tip=gr*(1.-bk);
                float w=(17.-f*.9)*smoothstep(tip,tip-.34,x)*(.75+.5*ns(vec2(x*16.-t*.006,f)));
                float y=dot(p-a,n)-off;
                float sy=y-15.;
                if(w>.5){
                  ov(b,vec3(0.),smoothstep(w*1.9,0.,abs(sy))*.33);
                  float q=y/w;
                  float aa=smoothstep(1.,1.-1.6/w,abs(q));
                  float nz=sqrt(max(0.,1.-q*q));
                  vec3 N=normalize(vec3(n*q,nz)+vec3(0.,0.,0.));
                  float gr2=ns(vec2(x*l*.05-t*.01,q*2.+f));
                  vec3 H=normalize(vec3(-.35,-.62,.7));
                  float sp=pow(max(dot(N,H),0.),38.)*(.7+.9*gr2),sp2=pow(max(dot(N,normalize(vec3(.6,.5,.5))),0.),9.);
                  vec3 m=vec3(.014,.016,.028)+vec3(.05,.07,.13)*nz*gr2+vec3(.85,.95,1.15)*sp+vec3(.30,.12,.42)*sp2*.55;
                  ov(b,m,aa);
                }
              }
            }` +
          `
            {
              vec2 pv=uX[NOW].xy;
              float n=fbm(p*.021+vec2(0.,t*.0006))*1.15+.25*ns(p*.09)-.15;
              float th=uK1*1.15;
              float keep=smoothstep(th,th+.05,n);
              float edge=(1.-smoothstep(th+.03,th+.2,n))*step(.001,uK1);
              float sh=art(p-vec2(18.,30.),NOW,5.).a;
              ov(b,vec3(0.,0.,.02),sh*.55*keep);
              vec4 a=artB(p);
              float lum=dot(a.rgb,vec3(.33));
              float hx=fbm(p*.05),hy=fbm(p*.05+vec2(.2,.2));
              float g=pow(clamp((hx-hy)*3.5+.45,0.,1.),5.);
              vec3 goo=vec3(.01,.012,.022)+vec3(.5,.62,.9)*g;
              vec3 cc=a.rgb*1.16;
              vec2 d=normalize(G-p+.01);
              float rim=clamp(a.a-art(p+d*7.,NOW,3.).a,0.,1.);
              cc+=vec3(.9,.35,.45)*rim*exp(-max(t,0.)/160.)*step(-40.,t)*a.a;
              cc=mix(cc,goo*a.a,edge);
              b=b*(1.-a.a*keep)+cc*keep;
            }` +
          `
            {
              float s=t/1000.;
              for(int i=0;i<30;i++){
                if(s<0.)break;
                float f=float(i),a=h1(f+2.)*TAU,v=160.+380.*h1(f+.4);
                vec2 c=G+vec2(cos(a),sin(a)-.3)*v*(s-.5*s*s)*1.3+vec2(0.,560.*s*s);
                float z=(3.+10.*pow(h1(f+.8),3.))*(1.-P(500.,800.));
                vec2 d=p-c;
                float q=length(d)/max(z,.1);
                if(q<1.1){
                  float nz=sqrt(max(0.,1.-q*q));
                  vec3 N=vec3(d/max(z,.1),nz);
                  float sp=pow(max(dot(N,normalize(vec3(-.4,-.6,.65))),0.),26.);
                  ov(b,vec3(.015,.018,.03)+vec3(.9,1.,1.2)*sp+vec3(.2,.1,.3)*pow(1.-nz,3.),smoothstep(1.,.86,q));
                }
              }
            }` +
          `
            {
              float r=length(p-G);
              b+=vec3(1.1,.75,.85)*exp(-r*r/4200.)*exp(-max(t,0.)/50.)*step(0.,t);
              b+=sparks(p,G,t/1000.,4.,190.,vec3(1.,.35,.45),.6,300.)*.8;
            }`,
        t,
        { art: "venom", pin: [1 - (205 - 87) / 541, (292 - 135) / 368], at, al: 1, k1: ds },
      );
    },
  },
};
// Second batch: the other powers, on the painted cut-outs.
const LIB2 = `
uniform vec4 uQ;uniform float uWv;
uniform vec4 uWas;
// beam from a to b: turbulent sheath, hot core
vec3 beam(vec2 p,vec2 a,vec2 b,float w,float head,float tail,vec3 col,float seed){
  vec2 d=b-a;
  float l=length(d);
  d/=l;
  vec2 q=p-a;
  float x=dot(q,d),y=dot(q,vec2(-d.y,d.x)),k=x/l;
  float e=smoothstep(tail-.02,tail+.03,k)*smoothstep(head+.015,head-.02,k);
  float n=fbm(vec2(x*.018-t*.03,y*.05+seed)),n2=fbm(vec2(x*.05-t*.055,y*.12+seed*3.));
  float W=w*(.62+.75*n)*smoothstep(-.02,.1,k);
  float r=abs(y+(n2-.5)*w*.5)/W;
  float core=exp(-r*r*9.)*(.75+.5*n2),sh=exp(-r*1.35)*(.35+1.2*n2);
  return (mix(col,vec3(1.),.8)*1.15*core+col*(sh*1.25+exp(-abs(y)/(w*2.2))*.26*smoothstep(0.,.3,k)
    *smoothstep(1.,.7,k)))*e;
}
vec3 flare(vec2 p,vec2 c,float r,vec3 col,float a){
  vec2 d=p-c;
  float l=length(d),an=atan(d.y,d.x);
  float ry=pow(ns(vec2(an*7.,t*.006)),4.)*2.2;
  return a*(vec3(1.15)*exp(-l*l/(r*r*.18))+col*(exp(-l/(r*.55))*.8+ry*exp(-l/(r*1.1))*.7));
}
// gathering motes drawn into c
vec3 gather(vec2 p,vec2 c,float s,vec3 col){
  vec3 o=vec3(0);
  if(s<=0.||s>=1.)return o;
  for(int i=0;i<26;i++){
    float f=float(i),a=h1(f)*TAU,k=fract(s*1.6+h1(f+.3));
    vec2 q=c+vec2(cos(a+k*1.6),sin(a+k*1.6))*(1.-k)*(60.+90.*h1(f+.7));
    float d=length(p-q);
    o+=col*exp(-d*d/5.)*k*1.4;
  }
  return o*s;
}
// scorch on a card: charred, glowing rim
void scorch(inout vec3 b,vec2 p,vec2 c,float R,float hot,float a,vec3 col){
  vec2 d=p-c;
  float n=fbm(p*.035+c),n2=fbm(p*.11+c);
  float r=length(d)+(n-.5)*R*1.1;
  float ch=smoothstep(R,R*.35,r);
  ov(b,vec3(.025,.018,.016)+.05*n2,ch*.82*a);
  ov(b,vec3(.10,.06,.035),smoothstep(R*1.5,R*.8,r)*.55*a);
  float ck=pow(rdg(p*.055+c),9.)*smoothstep(R*1.15,R*.3,r);
  b+=col*(ck*1.6+exp(-abs(r-R*.72)/5.)*.9)*hot*a;
}
// deep gouge: dark inside, lit lip
void gouge(inout vec3 b,vec2 p,vec2 a,vec2 c,float w,float pr,float hot,vec3 col,float al){
  vec2 d=c-a;
  float l=length(d);
  d/=l;
  vec2 q=p-a;
  float x=dot(q,d)/l;
  if(x<-.05||x>1.05)return;
  float bow=sin(3.1416*clamp(x,0.,1.));
  float y=dot(q,vec2(-d.y,d.x))+bow*l*.06+(ns(vec2(x*26.,a.x))-.5)*3.;
  float W=w*pow(bow,.6)*smoothstep(pr,pr-.12,x);
  if(W<.3)return;
  float r=y/W;
  float in_=smoothstep(1.,.75,abs(r));
  ov(b,vec3(0),smoothstep(2.1,.9,abs(r))*.4*al);
  b+=vec3(.9)*smoothstep(.5,0.,abs(r-1.15))*.55*al;
  ov(b,mix(vec3(.015,.014,.018),vec3(.16,.14,.14),smoothstep(-.2,1.,r)*ns(p*.3)),in_*al);
  b+=col*hot*(exp(-r*r*3.)*1.4+exp(-abs(y)/16.)*.3*bow)*al;
}
// bullet hole
void hole(inout vec3 b,vec2 p,vec2 c,float s,float seed){
  if(s<0.)return;
  vec2 d=p-c;
  float r=length(d),a=atan(d.y,d.x);
  float R=10.+2.*h1(seed);
  float w=(ns(vec2(a*3.,seed*9.))-.5)*4.;
  float rr=r+w;
  float cr=0.;
  for(int i=0;i<8;i++){
    float f=float(i)+seed*13.;
    float an=TAU*(float(i)+.7*h1(f))/8.,L=R+12.+34.*h1(f+.5);
    vec2 e=vec2(cos(an),sin(an));
    float x=dot(d,e),y=dot(d,vec2(-e.y,e.x))+(ns(vec2(r*.2,f))-.5)*7.;
    cr=max(cr,smoothstep(1.9*(1.-x/L)+.4,0.,abs(y))*step(R*.7,x)*step(x,L));
  }
  ov(b,vec3(.03),cr*.85);
  b+=.35*smoothstep(R+7.,R+2.,rr)*smoothstep(R-1.,R+2.,rr)*(dot(d/max(r,.1),vec2(.5,.85))*.9+.45);
  ov(b,vec3(.05,.04,.035),smoothstep(R+13.,R,rr)*.4);
  ov(b,vec3(.008),smoothstep(R+.8,R-1.2,rr));
  b+=vec3(1.5,.6,.15)*exp(-abs(rr-R)/2.)*exp(-s*7.)*1.4;
}
float sq(float x){return x*x;}
// a blow's dent: a bowl lit from above, creased outwards
void dent(inout vec3 b,vec2 p,vec2 c,float R,float seed,float a){
  vec2 d=p-c;
  float r=(length(d)+(fbm(p*.03+c)-.5)*R*.45)/R,an=atan(d.y,d.x);
  if(r>2.6||a<=0.)return;
  float li=dot(normalize(d+.01),vec2(.5,.86)),wall=smoothstep(1.08,.8,r)*smoothstep(.25,.75,r);
  ov(b,vec3(.015,.015,.025),(smoothstep(1.,.1,r)*mix(.85,.55,min(1.,R/60.))+wall*max(0.,-li)*.5)*a);
  b+=wall*max(0.,li)*.5*a;
  float cr=0.;
  for(int i=0;i<11;i++){
    float f=float(i)+seed*17.,g=TAU*(float(i)+.75*h1(f))/11.,l=R*(1.05+1.35*h1(f+.5)*min(1.,R/60.));
    vec2 e=vec2(cos(g),sin(g));
    float x=dot(d,e),y=dot(d,vec2(-e.y,e.x))+(ns(vec2(x*.07,f))-.5)*13.*min(1.,R/60.);
    cr=max(cr,smoothstep(3.4*min(1.,R/60.)*(1.-x/l)+.5,.2,abs(y))*step(R*.35,x)*step(x,l));
  }
  ov(b,vec3(.02),cr*.9*a);
}
// a leaf of beaten gold from c along an: coverage, and how lit
float leaf(vec2 p,vec2 c,float an,float l,float w,out float lit){
  vec2 q=(p-c)*rot(an);
  float x=q.x/l,W=w*pow(max(0.,sin(3.1416*clamp(x,0.,1.))),.7)*(1.15-.5*x);
  lit=.55+.5*sign(q.y)*-.6+.35*exp(-abs(q.y)*1.2)+.25*ns(q*.3);
  return x<0.||x>1.?0.:smoothstep(W,W-1.6,abs(q.y));
}
// painted figure with warp already applied by art()
float ring(float d,float r,float w){float e=abs(d-r);return exp(-e*e/(w*w))+.3*exp(-e/(w*4.));}
vec3 mandala(vec2 p,vec2 c,float R,float a,vec3 col,float sq){
  vec2 d=(p-c)/vec2(sq,1.);
  float l=length(d)/R;
  if(l>1.5||a<=0.)return vec3(0);
  float w=1.5/R,v=0.;
  v+=ring(l,1.,w*1.3)+ring(l,.9,w)+ring(l,.55,w)+ring(l,.3,w);
  float an=atan(d.y,d.x)+t*.0022;
  float tk=abs(fract(an/TAU*36.)-.5);
  v+=smoothstep(.2,.02,abs(tk-.0)*l)*step(.9,l)*step(l,1.)*.9;
 for(int k=0;k<4;k++){
   float s=k<2?1.:-1.;
   vec2 q=rot(s*t*.0016+float(k)*.7854)*d/R;
   float sz=k<2?.9:.55;
   vec2 m=abs(q);
   float e=max(m.x,m.y)-sz*.7071;
   v+=exp(-e*e/(w*w))*step(l,1.)*.9;
 }
 float rn=step(.55,ns(vec2(floor(an/TAU*40.),floor(l*16.))))*ring(fract(l*8.),.5,.18)*step(.56,l)*step(l,.89);
 v+=rn*.55;
 float fl=.75+.5*ns(vec2(an*5.,t*.02));
 v+=.05*smoothstep(1.,.2,l);
 return (col*v*1.1+vec3(1.,.9,.7)*pow(v,3.)*.25)*fl*a;
 }
// solid tube: returns coverage, writes cross pos and along pos
float tube(vec2 p,vec2 a,vec2 e,float amp,float ph,float tip,float w,out float q,out float x,out vec2 nn){
  vec2 d=e-a;
  float l=length(d);
  d/=l;
  nn=vec2(-d.y,d.x);
  x=dot(p-a,d)/l;
  q=9.;
  if(x<-.03||x>1.03)return 0.;
  float off=(sin(x*5.+ph)*.6+(fbm(vec2(x*3.5+ph,ph))-.5)*1.5)*amp*sin(3.1416*clamp(x,0.,1.));
  float W=w*smoothstep(tip,tip-.4,x);
  if(W<.6)return 0.;
  q=(dot(p-a,nn)-off)/W;
  return smoothstep(1.,1.-1.6/W,abs(q));
}
`;
const MAIN2 = [
  "void main(){vec2 p=vec2(gl_FragCoord.x,730.-gl_FragCoord.y);vec3 b=base(p);" +
    "float s=t/1000.;float sm,sd;vec3 li;",
  "O=vec4(fin(b),1.);}",
];
const WAVE = [
  "vec4 a=textureLod(uA,uv,lod)",
  "uv+=uWv*vec2(sin(uv.y*7.-t*.011),cos(uv.x*8.-t*.013))*length(uv-uP);vec4 a=textureLod(uA,clamp(uv,0.,1.),lod)",
];
/** Every shader function a power may use, and what is round each power's own code. */
export const LIBRARY = LIB + LIB2;
export const AROUND = [VS, ...MAIN, ...MAIN2, ...WAVE, BLUR, prog, prog2, gpu, G2, loadArt]
  .join("\n")
  .replace(/\/\/.*$/gm, "");
const LIBX = LIB.replace(WAVE[0], WAVE[1]).replace(
  "uniform float uAl,uK1,uK2;",
  "uniform float uAl,uK1,uK2;uniform vec4 uQ;uniform float uWv;",
);
function prog2(k, body) {
  if (PR[k] && PR[k].body !== body) throw new Error(`two shaders are called ${k}: give one of the powers another name`);
  if (PR[k]) return PR[k];
  const mk = (ty, s) => {
    const o = gl.createShader(ty);
    gl.shaderSource(o, s);
    gl.compileShader(o);
    if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw Error(k + ": " + gl.getShaderInfoLog(o));
    return o;
  };
  const g = gl.createProgram();
  gl.attachShader(g, mk(gl.VERTEX_SHADER, VS));
  gl.attachShader(
    g,
    mk(gl.FRAGMENT_SHADER, LIBX + LIB2.replace("uniform vec4 uQ;uniform float uWv;", "") + MAIN2.join(body)),
  );
  gl.bindAttribLocation(g, 0, "a");
  gl.linkProgram(g);
  if (!gl.getProgramParameter(g, gl.LINK_STATUS)) throw Error(k + gl.getProgramInfoLog(g));
  g.body = body;
  return (PR[k] = g);
}
function G2(k, body, t, o = {}) {
  if (drawn.to) return gpu(k, body, t, { al: 1, ...o });
  const g = prog2(k, body);
  gl.useProgram(g);
  const u = (n) => gl.getUniformLocation(g, n);
  gl.uniform4f(u("uQ"), ...(o.q ?? [0, 0, 0, 0]));
  gl.uniform4fv(u("uWas"), o.was ?? [0, 0, 0, 0]);
  gl.uniform1f(u("uWv"), o.wv ?? 0);
  PR[k] = g;
  gpu(k, body, t, { al: 1, ...o });
}
const pin = (n, X, Y) => {
  const m = META[n];
  if (!m) throw new Error(`no cut-out of ${n}: run scripts/powers/cut.py`);
  let a = ((X - m.x0) * m.k) / m.w;
  if (m.flip) a = 1 - a;
  return [a, ((Y - m.y0) * m.k) / m.h];
};
const pt = (n, A, pn, X, Y) => {
  const m = META[n],
    q = pin(n, X, Y),
    dx = (q[0] - pn[0]) * m.w * A.s,
    dy = (q[1] - pn[1]) * m.h * A.s;
  return [A.x + dx * Math.cos(A.r) - dy * Math.sin(A.r), A.y + dx * Math.sin(A.r) + dy * Math.cos(A.r)];
};
const FIG = (lit, k, from = "G") => `if(uAl>0.)figure(b,p,${lit},${from},${k});`;
const BOOM = (sz, c, f, a = 0.8, at = "G", s = "s") =>
  `li=boom(p,${at},${s},${sz}.,${c},${f},sm,sd);ov(b,mix(vec3(.06),vec3(.5,.47,.45),sd),sm*.6);b+=li*${a};`;
const FLASH = (c, at = "G", since = "t") =>
  `{float r=length(p-${at});b+=${c}*exp(-r*r/5000.)*exp(-max(${since},0.)/45.)*step(0.,${since})*.55;}`;
// hero leans out of the card and stands at (X,Y); pin is the firing hand
const stand = (X, Y, s, o = {}) => {
  const i = o.in ?? -560,
    d = o.d ?? 260,
    out = o.out ?? 420;
  return {
    at: (q) => {
      const u = cl((q - i) / d),
        k = 1 - Math.pow(1 - u, 3),
        b = cl((q - out) / 320),
        kick = o.kick && q > o.kick0 ? o.kick * Math.exp(-(q - o.kick0) / 110) : 0;
      return {
        x: lerpA(F.x + 30, X, k) - b * b * 150 - kick,
        y: lerpA(F.y - 10, Y, k) - Math.sin(Math.PI * u) * 36 + b * b * 120 + kick * 0.35,
        s: lerpA(s * 0.25, s, k) * (1 - 0.5 * b * b),
        r: lerpA(-0.4, o.r ?? 0, k) + 0.02 * Math.sin(q / 130),
      };
    },
    al: (q) => Math.min(cl((q - i) / 90), 1 - cl((q - out - 60) / 230)),
  };
};
Object.assign(
  FX3,
  (() => {
    const o = {};
    const beamer = (name, art, X, Y, st, px, col, w, sz, extra = "", lit) => {
      o[name] = {
        card(t) {
          if (t > -60)
            G2(name + "c", `scorch(b,p,G+vec2(0.,6.),uK1,exp(-max(t,0.)/380.),1.-P(850.,1300.),${col});`, t, {
              k1: 62 * cl((t + 60) / 320),
            });
        },
        over(t) {
          const pn = pin(art, ...px),
            S = st,
            A = S.at(t);
          G2(
            name + "o",
            SHK(20, 420).replace("b=base(q);", "b=base(q);") +
              FIG(lit ?? col, ".14+.75*P(-300.,-90.)*(1.-P(300.,420.))").replace(",G,", ",vec2(uK1,uK2),") +
              `
                {
                  vec2 h=vec2(uK1,uK2);
                  b+=gather(p,h,P(-420.,-90.),${col});
                  float hd=P(-90.,0.),tl=ei(P(300.,430.));
                  if(hd>0.&&tl<1.)b+=beam(p,h,G,${w}.*(1.+.5*exp(-max(t,0.)/60.)),hd,tl,${col},3.);
                  b+=flare(p,h,${name === "cyclops" ? 26 : 54}.,${col},P(-400.,-80.)*(1.-P(290.,400.))*uAl);
                }` +
              extra +
              BOOM(sz, col, "false", 0.85) +
              `b+=sparks(p,G,s,1.,230.,${col},.85,280.);b+=sparks(p,G,s-.14,2.,200.,${col},.7,280.);` +
              FLASH("vec3(1.,.95,.85)"),
            t,
            { art, pin: pn, at: S.at, al: S.al(t), k1: A.x, k2: A.y },
          );
        },
      };
    };
    beamer(
      "iron-man",
      "iron",
      455,
      395,
      stand(455, 395, 0.2, { kick: 16, kick0: -90 }),
      [575, 245],
      "vec3(.35,.72,1.25)",
      25,
      125,
      "",
      "vec3(.35,.5,.7)",
    );
    beamer(
      "captain-marvel",
      "cap",
      452,
      385,
      stand(452, 385, 0.235, { kick: 12, kick0: -90 }),
      [474, 217],
      "vec3(1.,.66,.16)",
      27,
      150,
      `
        for(int i=0;i<7;i++){
          float f=float(i);
          if(t<-70.||t>360.)break;
          vec2 h=vec2(uK1,uK2);
          b+=bolt(p,h,mix(h,G,P(-90.,0.)),f*3.1,70.,1.1,vec3(1.,.55,.12))*.22;
        }`,
    );
    beamer(
      "cyclops",
      "cyc",
      350,
      335,
      stand(350, 335, 0.25, {}),
      [322, 158],
      "vec3(1.,.05,.04)",
      34,
      135,
      `
        {
          vec2 h=vec2(uK1,uK2),d=normalize(G-h),q=p-h;
          float x=dot(q,d),y=dot(q,vec2(-d.y,d.x)),L=length(G-h);
          float on=step(-90.,t)*(1.-P(330.,430.));
          float e=pow(ns(vec2(x*.05-t*.05,floor(y/5.))),5.)*exp(-abs(y)/34.)*step(0.,x)*step(x,L*P(-90.,0.));
          b+=vec3(1.3,.1,.06)*e*on*1.6;
        }`,
      "vec3(.30,.04,.04)",
    );
    o["spectrum"] = {
      card(t) {
        if (t > 0) G2("spc", `scorch(b,p,G,54.*P(0.,300.),exp(-t/380.),1.-P(850.,1300.),vec3(.8,.7,1.));`, t);
      },
      over(t) {
        const S = stand(440, 380, 0.235, {}),
          pn = pin("spec", 512, 282),
          A = S.at(t);
        G2(
          "spo",
          SHK(18, 420) +
            FIG("vec3(1.,.95,.8)", ".14+.6*P(-300.,-90.)*(1.-P(300.,420.))").replace(",G,", ",vec2(uK1,uK2),") +
            `
              {
                vec2 h=vec2(uK1,uK2),d=G-h;
                float L=length(d);
                d/=L;
                vec2 q=p-h;
                float x=dot(q,d)/L,y=dot(q,vec2(-d.y,d.x));
                float hd=P(-110.,0.)*1.02,tl=ei(P(300.,430.))*1.12;
                vec3 C[5]=vec3[5](vec3(1.,.12,.18),vec3(1.,.55,.08),vec3(.2,1.,.3),vec3(.12,.5,1.),vec3(.75,.2,1.));
                for(int i=0;i<5;i++){
                  float f=float(i);
                  float yy=sin(x*(9.+f*1.3)-t*.022+f*1.256)*(38.-4.*f)*sin(3.1416*clamp(x,0.,1.));
                  float n=fbm(vec2(x*9.-t*.02,f*7.+y*.05));
                  float W=6.+5.*n;
                  float e=abs(y-yy+(n-.5)*8.);
                  float en=smoothstep(tl-.02,tl+.05,x)*smoothstep(hd+.01,hd-.03,x);
                  b+=(vec3(1.1)*exp(-e*e/(W*W*.35))+C[i]*(exp(-e/W)*1.1+exp(-e/26.)*.3))*en;
                }
                b+=flare(p,h,56.,vec3(1.,.85,.45),P(-400.,-80.)*(1.-P(290.,400.))*uAl);
                for(int i=0;i<5;i++){
                  float f=float(i);
                  float e=P(f*55.,f*55.+420.);
                  if(e>0.&&e<1.){
                    float r=length(p-G);
                    b+=C[i]*exp(-pow((r-eo(e)*(210.+f*16.))/(9.),2.))*(1.-e)*1.3;
                  }
                }
              }` +
            BOOM(140, "vec3(.8,.75,1.)", "false", 0.7) +
            `
              b+=sparks(p,G,s,1.,240.,vec3(1.,.4,.3),.8,240.);
              b+=sparks(p,G,s,2.,240.,vec3(.3,.7,1.),.8,240.);
              b+=sparks(p,G,s,3.,240.,vec3(.5,1.,.4),.8,240.);` +
            FLASH("vec3(1.)"),
          t,
          { art: "spec", pin: pn, at: S.at, al: S.al(t), k1: A.x, k2: A.y },
        );
      },
    };
    const SH = [-210, -110, 0, 110, 210],
      HO = [
        [-34, -46],
        [26, -70],
        [2, 8],
        [-44, 48],
        [40, 42],
      ];
    o["nick-fury"] = {
      card(t) {
        const u = SH.map((q, i) => `hole(b,p,G+vec2(${HO[i][0]}.,${HO[i][1]}.),(t-${q}.)/1000.,${i + 1}.);`)
          .join("")
          .replace(/--/g, "+");
        if (t > -210 && t < 1700) G2("nfc", u, t);
      },
      over(t) {
        const S = stand(440, 390, 0.24, { in: -700 }),
          pn = pin("fury", 512, 236);
        let kk = 0;
        for (const q of SH) if (t > q - 30) kk = Math.max(kk, 9 * Math.exp(-(t - q + 30) / 40));
        const at = (q) => {
            const a = S.at(q);
            return { ...a, x: a.x - kk, r: a.r - kk * 0.006 };
          },
          A = at(t);
        G2(
          "nfo",
          FIG("vec3(1.3,.85,.4)", "uK1*0.+.12+uQ.x").replace(",G,", ",uQ.zw,") +
            `
              float T[5]=float[5](-210.,-110.,0.,110.,210.);
              vec2 Hs[5]=vec2[5](vec2(-34.,-46.),vec2(26.,-70.),vec2(2.,8.),vec2(-44.,48.),vec2(40.,42.));
              vec2 h=uQ.zw;
              for(int i=0;i<5;i++){
                float f=float(i),q=t-T[i]+38.;
                if(q<0.)continue;
                vec2 g=G+Hs[i];
                vec2 d=normalize(g-h);
                if(q<50.){
                  float a=1.-q/50.;
                  vec2 u=p-h;
                  float x=dot(u,d),y=dot(u,vec2(-d.y,d.x));
                  float cone=exp(-abs(y)/(3.+max(x,0.)*.12+5.*ns(vec2(x*.1,f*9.))))*smoothstep(-4.,6.,x)
                    *exp(-max(x,0.)/38.);
                  b+=fire(cone*1.9)*a;
                  b+=vec3(1.3,1.,.6)*exp(-dot(u,u)/260.)*a*1.4;
                  b+=vec3(1.,.6,.25)*exp(-length(u)/70.)*a*.5;
                }
                if(q<40.){
                  float k=q/40.;
                  vec2 e=seg(p,mix(h,g,max(0.,k-.35)),mix(h,g,min(1.,k+.1)));
                  b+=vec3(1.4,1.1,.7)*exp(-e.x*e.x/4.)*e.y+vec3(1.,.5,.15)*exp(-e.x/9.)*.4*e.y;
                }
 float c=q/1000.;
 if(c<.8){
   vec2 o=h+vec2(-34.,-6.)+vec2(-(120.+60.*h1(f)),-(250.+80.*h1(f+.4)))*c+vec2(0.,760.*c*c);
   vec2 u=rot(c*22.+f)*(p-o);
   vec2 m=abs(u)-vec2(8.,3.1);
   float e=max(m.x,m.y);
   float y=u.y/3.1;
   ov(b,vec3(.75,.5,.16)*(1.15-.9*y*y)+vec3(1.,.95,.7)*exp(-pow((y+.4)*4.,2.))*.7,smoothstep(.9,-.4,e));
 }
 }`,
          t,
          { art: "fury", pin: pn, at, al: S.al(t), q: [(kk / 9) * 0.9, 0, A.x + 4, A.y] },
        );
        SH.forEach((q, i) => {
          const z = t - q;
          if (z < 0 || z > 620) return;
          G2(
            "nfs",
            `
              float z=uQ.x/1000.;
              vec2 g=uQ.zw;
              b+=sparks(p,g,z,uQ.y+4.,150.,vec3(1.,.7,.3),.45,260.);
              float r=length(p-g);
              float pf=smoothstep(.55,.2,r/(20.+90.*(1.-exp(-z*6.)))+(fbm(p*.03+uQ.y)-.5)*.8)
                *(1.-P(uQ.x*0.+40.,560.)*0.)*(1.-clamp(z/.56,0.,1.));
              ov(b,vec3(.55,.53,.5),pf*.55*fbm(p*.03+uQ.y-z));`,
            t,
            { q: [z, i, G.x + HO[i][0], G.y + HO[i][1]] },
          );
        });
      },
    };
    o["rogue"] = {
      card(t) {
        if (t > 0)
          G2(
            "rgc",
            `
              float g=eo(P(60.,650.)),fd=1.-P(1350.,1650.);
              vec2 d=p-G+vec2(0.,26.);
              float r=length(d);
              vec2 w=p+(vec2(fbm(p*.02),fbm(p*.02+7.))-.5)*50.;
              float v1=1.-abs(2.*ns(w*.021+3.)-1.),v2=1.-abs(2.*ns(w*.048+9.)-1.),v3=1.-abs(2.*ns(w*.1+5.)-1.);
              float reach=g*230.;
              float m=smoothstep(reach,reach-60.,r+30.*ns(p*.05));
              float wd=.045*(1.-.5*r/230.);
              float a1=smoothstep(1.-wd*1.1,1.,v1),a2=smoothstep(1.-wd*1.2,1.,v2),a3=smoothstep(1.-wd,1.,v3)*.7;
              float v=max(a1,max(a2*.9,a3*.6))*m*fd;
              float hl=max(smoothstep(.86,.97,v1),smoothstep(.88,.97,v2)*.7)*m*fd;
              float gr=dot(b,vec3(.33));
              b=mix(b,vec3(gr)*vec3(.72,.78,.8),m*fd*.72);
              ov(b,vec3(.20,.10,.26),hl*.55);
              ov(b,vec3(.05,.015,.07),v);
              b+=vec3(.35,1.,.35)*v*(.5+.5*sin(r*.06+t*.012))*.55*(1.-P(700.,1000.));`,
            t,
          );
      },
      over(t) {
        const S = stand(350, 400, 0.215, { out: 640 }),
          pn = pin("rogue", 280, 420),
          A = S.at(t),
          mo = pt("rogue", A, pn, 330, 283);
        G2(
          "rgo",
          FIG("vec3(1.,.5,.75)", ".14+.3*P(-340.,-120.)*(1.-P(0.,200.))+.5*P(250.,500.)*(1.-P(620.,760.))").replace(
            ",G,",
            ",vec2(uK1,uK2),",
          ) +
            `
              {
                float k=P(-340.,0.);
                k=k*k*(3.-2.*k);
                vec2 h=vec2(uK1,uK2);
                vec2 tg=G-vec2(0.,26.);
                vec2 c=mix(h,tg,k)+vec2(0.,-60.*sin(3.1416*k));
                float on=P(-340.,-280.)*(1.-P(950.,1300.));
                float z=mix(10.,58.,k)*(1.+.25*exp(-pow((t-20.)/45.,2.)));
                if(on>0.){
                  for(int i=0;i<18;i++){
                    float f=float(i),kk=clamp(k-f*.022,0.,1.);
                    if(t>120.)break;
                    vec2 q=mix(h,tg,kk)+vec2(0.,-60.*sin(3.1416*kk))+(h22(vec2(f,3.))-.5)*40.*sin(3.1416*kk);
                    float d=length(p-q);
                    b+=vec3(1.,.3,.6)*exp(-d*d/(8.+f))*(1.-f/18.)*1.1;
                  }
 vec2 u=rot(.16)*(p-c)/z;
 float ax=abs(u.x);
 float top=-.40*(1.-pow(ax,1.9))+.16*exp(-u.x*u.x*46.)-.05*exp(-pow((ax-.33)*6.,2.)),bot=.52
   *pow(max(0.,1.-pow(ax,2.)),.72);
 float mid=.035*cos(u.x*5.)-.01;
 float gap=.035*(1.-ax);
 float inU=min(u.y-top,mid-gap-u.y),inL=min(bot-u.y,u.y-mid-gap);
 float e=max(inU,inL);
 float A=smoothstep(-.012,.02,e)*step(ax,1.);
 float cr=ns(vec2(u.x*26.+sin(u.y*3.)*1.5,u.y*3.));
 float up=step(u.y,mid);
 float yy=up>.5?(u.y-top)/max(mid-top,.02):(u.y-mid)/max(bot-mid,.02);
 float vol=sin(3.1416*clamp(yy,0.,1.));
 float gl3=pow(clamp(1.-abs(yy-(up>.5?.45:.38))*3.2,0.,1.),3.)*exp(-pow((ax-.22)*3.2,2.))*(.5+.9*cr);
 vec3 m=mix(vec3(.38,.01,.07),vec3(.92,.07,.2),vol*(.55+.5*cr))+vec3(1.,.72,.78)*gl3*.85;
 float pr=P(40.,160.);
 m=mix(m,vec3(.85,.05,.2)*(.55+.7*cr),pr);
 float al=A*on*mix(1.,smoothstep(.18,.5,cr+vol*.35)*.95,pr);
 float d=length((p-c)/vec2(1.,.75));
 b+=vec3(1.,.22,.5)*exp(-d/(z*.9))*.55*on*(1.-pr*.7);
 ov(b,vec3(.1,0.,.03),smoothstep(-.10,.03,e)*step(ax,1.06)*.5*on*(1.-pr));
 ov(b,m,al);
 }
 float dr=P(260.,420.)*(1.-P(700.,860.));
 if(dr>0.)for(int i=0;i<5;i++){
   float f=float(i);
   vec2 a=tg,e=h+vec2(-20.,40.);
   vec2 d=e-a;
   float l=length(d);
   d/=l;
   float x=dot(p-a,d)/l,y=dot(p-a,vec2(-d.y,d.x));
   float yy=sin(x*(6.+f)+f*1.7-t*.012)*(34.-3.*f)*sin(3.1416*clamp(x,0.,1.));
   float w=3.+3.*ns(vec2(x*9.-t*.02,f));
   float fl=.35+.9*ns(vec2(x*14.-t*.03,f*5.));
   float en=smoothstep(0.,.05,x)*smoothstep(P(260.,480.)*1.05,P(260.,480.)*1.05-.1,x);
   float e2=abs(y-yy);
   b+=(vec3(.5,.85,.5)*exp(-e2*e2/(w*w))+vec3(.12,.8,.22)*exp(-e2/(w*2.6))*.55)*en*fl*dr;
 }
 }` +
            `b+=sparks(p,G-vec2(0.,26.),s,1.,130.,vec3(1.,.35,.6),.6,120.)*.9;`,
          t,
          { art: "rogue", pin: pn, at: S.at, al: S.al(t), k1: mo[0], k2: mo[1] },
        );
      },
    };
    o["drs"] = {
      over(t) {
        const S = stand(330, 400, 0.2, { in: -700, out: 760 }),
          pn = pin("strange", 440, 290),
          A = S.at(t);
        const OR = "vec3(1.,.5,.1)";
        G2(
          "dra",
          SHK(22, 380) +
            `b+=mandala(p,G,eo(P(-330.,-60.))*165.,P(-330.,-200.)*(1.-P(240.,520.)),${OR},1.);` +
            FIG("vec3(1.,.7,.3)", ".14+.45*P(-400.,-200.)*(1.-P(500.,700.))").replace(",G,", ",vec2(uK1,uK2),") +
            `
              b+=mandala(p,vec2(uK1+8.,uK2),eo(P(-460.,-260.))*62.,P(-460.,-330.)*(1.-P(560.,720.)),${OR},.62);
              b+=flare(p,vec2(uK1,uK2),38.,${OR},P(-460.,-260.)*(1.-P(560.,720.))*.8);`,
          t,
          { art: "strange", pin: pn, at: S.at, al: S.al(t), k1: A.x, k2: A.y },
        );
        // the cloak: glides over, winds up, slaps, dusts itself off, bows, leaves
        const K = (a, b) => cl((t - a) / (b - a)),
          at = (q) => {
            const k = (a, b) => {
              const v = cl((q - a) / (b - a));
              return v * v * (3 - 2 * v);
            };
            const fly = k(-620, -230),
              wind = k(-230, -70),
              hit = Math.pow(cl((q + 70) / 70), 2),
              rec = k(60, 330),
              bow = k(430, 620) - k(740, 900),
              off = Math.pow(cl((q - 930) / 380), 2);
            return {
              x: lerpA(F.x + 60, G.x - 150, fly) - wind * 46 + hit * 150 - rec * 120 - off * 520,
              y:
                lerpA(F.y - 60, G.y - 4, fly) -
                Math.sin(Math.PI * fly) * 70 -
                wind * 20 +
                hit * 14 -
                rec * 6 +
                bow * 26 +
                off * 230 +
                rec * (1 - off) * Math.sin(q * 0.011) * 6,
              s: lerpA(0.05, 0.168, fly) * (1 + hit * 0.1 - rec * 0.1) * (1 - off * 0.65),
              r: -wind * 0.55 + hit * 1.05 - rec * 0.5 + bow * 0.62 + rec * (1 - bow) * Math.sin(q * 0.04) * 0.05,
            };
          };
        G2(
          "drb",
          FIG("vec3(1.,.55,.3)", ".15+.5*exp(-abs(t)/120.)") +
            `
              {
                li=boom(p,G,s,105.,${OR},false,sm,sd);
                b+=li*.55;
                b+=sparks(p,G,s,1.,210.,${OR},.8,260.);
                b+=sparks(p,G,s,7.,170.,vec3(1.,.75,.3),.7,260.);
              }` +
            FLASH("vec3(1.,.8,.5)*.7"),
          t,
          {
            art: "cloak",
            pin: [0.5, 0.42],
            at,
            al: Math.min(K(-620, -540), 1 - K(1180, 1310)),
            wv: 0.035 + 0.03 * Math.abs(Math.sin(t * 0.006)),
          },
        );
      },
    };
    o["gambit"] = {
      card(t) {
        if (t > 0)
          G2(
            "gbc",
            `
              scorch(b,p,G+vec2(-24.,-30.),46.*P(0.,200.),exp(-t/420.),1.-P(850.,1300.),vec3(1.,.2,.55));
              scorch(b,p,G+vec2(34.,26.),44.*P(90.,300.),exp(-max(t-90.,0.)/420.),1.-P(850.,1300.),vec3(1.,.2,.55));
              scorch(b,p,G+vec2(-6.,66.),38.*P(180.,400.),exp(-max(t-180.,0.)/420.),1.-P(850.,1300.),vec3(1.,.2,.55));`,
            t,
          );
      },
      over(t) {
        const S = stand(400, 340, 0.235, { out: 480 }),
          pn = pin("gambit", 310, 170),
          A = S.at(t);
        const PK = "vec3(1.,.16,.55)";
        G2(
          "gba",
          SHK(26, 420) +
            FIG(PK, ".16+.5*P(-420.,-150.)*(1.-P(200.,420.))").replace(",G,", ",vec2(uK1,uK2),") +
            `
              b+=flare(p,vec2(uK1,uK2),44.,${PK},P(-460.,-260.)*(1.-P(180.,340.))*.8);
              b+=gather(p,vec2(uK1,uK2),P(-480.,-160.),${PK});`,
          t,
          { art: "gambit", pin: pn, at: S.at, al: S.al(t), k1: A.x, k2: A.y },
        );
        const T = [0, 90, 180],
          E = [
            [-24, -30],
            [34, 26],
            [-6, 66],
          ];
        T.forEach((T0, i) => {
          const u = t - T0;
          if (u < -260 || u > 700) return;
          const P = (q) => {
            const k = cl((q - T0 + 240) / 240),
              e = Math.pow(k, 1.4),
              x = lerpA(A.x + 20, G.x + E[i][0], e),
              y = lerpA(A.y - 10, G.y + E[i][1], e) - Math.sin(Math.PI * e) * (90 - 70 * i);
            return {
              x,
              y,
              s: lerpA(0.07, 0.15, Math.min(1, k * 1.6)),
              r: -1.5 + k * (1.75 + 0.12 * i) + (i - 1) * 0.14,
            };
          };
          const c1 = P(t - 60),
            c2 = P(t - 120);
          G2(
            "gbk",
            `
              {
                float u=uQ.x;
                vec2 c=uX[NOW].xy;
                if(u<0.){
                  vec2 a=vec2(uK1,uK2),d=uQ.zw;
                  for(int j=0;j<2;j++){
                    vec2 s0=j==0?c:a,s1=j==0?a:d;
                    vec2 e=seg(p+(vec2(fbm(p*.03+t*.004),fbm(p*.03-t*.004+5.))-.5)*34.,s0,s1);
                    float kk=(float(j)+e.y)*.5;
                    float w=mix(22.,5.,kk);
                    float n=fbm(p*.045+vec2(t*.006,-t*.004));
                    float T=exp(-e.x/w)*(1.-kk)*(.35+1.5*n);
                    b+=tint(T*.95,vec3(1.,.13,.5));
                  }
                }
              }` +
              `
                if(uAl>0.){
                  ov(b,vec3(.12,0.,.06),smoothstep(70.,20.,length(p-uX[NOW].xy))*.5);
                  figure(b,p,vec3(.5,.1,.25),uX[NOW].xy,.1);
                  float r=length(p-uX[NOW].xy);
                  float n=fbm(p*.05+vec2(0.,t*.01));
                  b+=tint(smoothstep(46.,74.,r)*exp(-(r-56.)/24.)*n*1.1,vec3(1.,.14,.5))*.8;
                }` +
              `
                {
                  float z=uQ.x/1000.;
                  vec2 c=uX[NOW].xy;
                  li=boom(p,c,z,105.,vec3(1.,.14,.52),false,sm,sd);
                  ov(b,mix(vec3(.07,.02,.05),vec3(.5,.38,.44),sd),sm*.55);
                  b+=li*.85;
                  b+=sparks(p,c,z,uQ.y+1.,210.,vec3(1.,.25,.6),.75,280.);
                  b+=sparks(p,c,z,uQ.y+5.,150.,vec3(1.,.7,.4),.6,280.)*.7;
                }`,
            t,
            {
              art: "ace",
              pin: [0.5, 0.45],
              at: P,
              al: u < 0 ? cl((u + 260) / 40) : 0,
              k1: c1.x,
              k2: c1.y,
              q: [u, i, c2.x, c2.y],
            },
          );
        });
      },
    };
    o["msm"] = {
      over(t) {
        const S = stand(330, 430, 0.2, { out: 520 }),
          pn = pin("msm", 405, 345),
          A = S.at(t);
        const at = (q) => {
          const k = cl((q + 330) / 330),
            e = Math.pow(k, 2.2),
            b = cl((q - 170) / 330),
            bb = b * b * (3 - 2 * b);
          const B = S.at(q);
          return {
            x: lerpA(lerpA(B.x + 30, G.x - 8, e), B.x + 30, bb),
            y: lerpA(lerpA(B.y - 40, G.y + 6, e), B.y - 40, bb) - Math.sin(Math.PI * e) * 60 * (1 - bb),
            s: lerpA(lerpA(0.05, 0.285, Math.pow(k, 1.5)), 0.05, bb) * (1 + (q > 0 ? 0.1 * Math.exp(-q / 60) : 0)),
            r: lerpA(0.3, 0.72, e) + (q > 0 ? Math.sin(q * 0.05) * 0.05 * Math.exp(-q / 120) : 0),
          };
        };
        const fp = pin("fist", 565, 350),
          B = at(t),
          w = pt("fist", B, fp, 512, 478);
        G2("msa", SHK(34, 520) + FIG("vec3(1.,.85,.6)", ".14"), t, { art: "msm", pin: pn, at: S.at, al: S.al(t) });
        const al = Math.min(cl((t + 330) / 50), 1 - cl((t - 440) / 70));
        if (al > 0)
          G2(
            "msb",
            `
              {
                vec2 a=vec2(uK1,uK2),e=uQ.xy;
                vec2 d=e-a;
                float l=max(length(d),1.);
                d/=l;
                vec2 n=vec2(-d.y,d.x);
                float x=dot(p-a,d)/l;
                if(x>-.02&&x<1.02){
                  float y=dot(p-a,n)-sin(3.1416*x)*(-26.)-sin(x*7.-t*.012)*7.*sin(3.1416*x);
                  float W=mix(11.,uQ.z,pow(clamp(x,0.,1.),1.6));
                  float q=y/W;
                  ov(b,vec3(0.),smoothstep(1.9,.6,abs(q-.5))*.35*uAl);
                  float aa=smoothstep(1.,1.-1.5/W,abs(q));
                  float nz=sqrt(max(0.,1.-q*q));
                  float lam=clamp(nz*.75-q*.55,0.,1.);
                  float fo=fbm(vec2(x*l*.06+q*1.3,q*1.4));
                  float fold=smoothstep(.45,.62,fo);
                  vec3 m=mix(vec3(.30,.02,.06),vec3(.86,.10,.13),smoothstep(.1,.85,lam))*(.72+.4*fold);
                  m+=vec3(1.,.6,.55)*pow(max(0.,nz*.8-q*.55),9.)*.45;
                  m*=smoothstep(1.,.86,abs(q))*.9+.1;
                  ov(b,m,aa*uAl);
                }
              }` +
              `if(uAl>0.){figure(b,p,vec3(1.,.85,.6),G,.12+.4*exp(-abs(t)/120.));}` +
              BOOM(135, "vec3(1.,.8,.45)", "true", 0.5) +
              `
                rocks(b,p,G+vec2(0.,60.),s,3.,13.,vec3(.42,.43,.5),vec3(.5,.45,.42),1.-P(800.,1000.));
                b+=sparks(p,G,s,1.,240.,vec3(1.,.8,.35),.8,300.);` +
              FLASH("vec3(1.,.95,.8)"),
            t,
            { art: "fist", pin: fp, at, al, k1: A.x, k2: A.y, q: [w[0], w[1], META.fist.w * B.s * 0.2, 0] },
          );
      },
    };
    o["wolverine"] = {
      card(t) {
        const g = (T, dir) =>
          [-1, 0, 1]
            .map((i) => {
              const ox = i * 34;
              return dir > 0
                ? `
                  gouge(b,p,G+vec2(${(-118 + ox).toFixed(1)},${(-128 - ox * 0.35).toFixed(1)}),G
                    +vec2(${(78 + ox).toFixed(1)},${(128 - ox * 0.35).toFixed(1)}),${8.5 - Math.abs(i)}.,
                    P(${T - 40}.,${T + 50}.)*1.15,exp(-max(t-${T}.,0.)/170.),vec3(1.,.55,.18),fd);`
                : `
                  gouge(b,p,G+vec2(${(112 + ox).toFixed(1)},${(-124 + ox * 0.35).toFixed(1)}),G
                    +vec2(${(-82 + ox).toFixed(1)},${(126 + ox * 0.35).toFixed(1)}),${8.5 - Math.abs(i)}.,
                    P(${T - 40}.,${T + 50}.)*1.15,exp(-max(t-${T}.,0.)/170.),vec3(1.,.55,.18),fd);`;
            })
            .join("")
            .replace(/(\d\.\d)\./g, "$1");
        if (t > -40) G2("wvc", "float fd=1.-P(1350.,1650.);" + g(0, 1) + g(230, -1), t);
      },
      over(t) {
        const at = (q) => {
          const u = cl((q + 430) / 430),
            k = u * u * u,
            b = cl((q - 60) / 170),
            bk = Math.pow(cl((q - 420) / 320), 2);
          const j = Math.sin(Math.PI * b);
          return {
            x: lerpA(F.x + 90, G.x - 112, k) + j * 40 - bk * 200,
            y: lerpA(F.y - 30, G.y + 52, k) - Math.sin(Math.PI * k) * 70 - j * 58 + bk * 140,
            s: lerpA(0.05, 0.225, Math.pow(u, 1.5)) * (1 - 0.5 * bk),
            r: lerpA(-0.5, 0.12, k) + (q > 0 ? -0.42 * Math.sin(Math.PI * b) + 0.16 * b : 0),
          };
        };
        const al = Math.min(cl((t + 430) / 70), 1 - cl((t - 440) / 230));
        G2(
          "wvo",
          SHK(18, 360) +
            FIG("vec3(1.,.8,.5)", ".12+.6*exp(-abs(t)/90.)+.6*exp(-abs(t-230.)/90.)") +
            `
              for(int k=0;k<2;k++){
                float T=float(k)*230.;
                float q=t-T;
                if(q>-70.&&q<150.){
                  float a=P(T-70.,T+40.),f=1.-P(T+20.,T+150.);
                  for(int i=-1;i<2;i++){
                    float o=float(i)*34.;
                    vec2 s0=k==0?G+vec2(-150.+o,-165.):G+vec2(146.+o,-160.),s1=k==0?G+vec2(112.+o,165.):G
                      +vec2(-116.+o,162.);
                    vec2 d=s1-s0;
                    float l=length(d);
                    d/=l;
                    float x=dot(p-s0,d)/l;
                    float y=dot(p-s0,vec2(-d.y,d.x))+sin(3.1416*clamp(x,0.,1.))*l*.06;
                    float w=7.*pow(max(0.,sin(3.1416*clamp(x,0.,1.))),.7);
                    float e=abs(y);
                    b+=(vec3(1.2)*exp(-e*e/(w*w*.25+.3))+vec3(.55,.75,1.)*exp(-e/(w+1.))*.5)*step(0.,x)
                      *smoothstep(a,a-.1,x)*smoothstep(a-.75,a-.2,x)*f;
                  }
                }
                b+=sparks(p,G+vec2(k==0?30.:-30.,30.),q/1000.,float(k)+2.,260.,vec3(1.,.7,.3),.7,380.)*1.1;
                b+=sparks(p,G,q/1000.,float(k)+8.,190.,vec3(1.,.8,.5),.6,380.);
              }`,
          t,
          { art: "wolv", pin: [0.55, 0.5], at, al },
        );
      },
    };
    o["magneto"] = {
      quality: 0.62,
      over(t) {
        const S = stand(360, 350, 0.19, { in: -800, d: 320, out: 520 }),
          pn = pin("mag", 326, 230),
          A = S.at(t),
          hn = pt("mag", A, pn, 497, 188);
        const MG = "vec3(.62,.42,1.)";
        G2(
          "mga",
          `
            vec2 q=p;
            if(t>0.&&t<520.){
              float e=P(0.,520.);
              q+=shock(p,G,30.+eo(e)*600.,26.,20.*(1.-e)*(1.-e));
            }{
              float pl=P(-500.,-60.)*(1.-P(-60.,20.));
              float r=length(p-G);
              q+=(p-G)/max(r,1.)*sin(r*.11+t*.03)*5.*pl*exp(-r/190.);
            }
            b=base(q);` +
            FIG("vec3(.3,.22,.55)", ".16+.5*P(-520.,-120.)*(1.-P(300.,520.))").replace(",G,", ",vec2(uK1,uK2),") +
            `b+=flare(p,vec2(uK1,uK2),60.,${MG},P(-520.,-150.)*(1.-P(260.,460.)));
 for(int i=0;i<5;i++){
   float f=float(i);
   float k=fract(P(-560.,30.)*1.6+f*.2);
   float on=P(-560.,-440.)*(1.-P(-20.,40.));
   if(on<=0.)break;
   float R=(1.-k)*230.+26.;
   float r=length((p-G)*vec2(1.,1.15));
   float e=abs(r-R+4.*sin(atan(p.y-G.y,p.x-G.x)*6.+t*.02));
   b+=${MG}*(exp(-e*e/7.)+.35*exp(-e/12.))*k*on;
 }
 for(int i=0;i<4;i++){
   float f=float(i);
   if(t<-420.||t>180.)break;
   b+=bolt(p,vec2(uK1,uK2),G+(h22(vec2(f,floor(t/60.)))-.5)*90.,f*4.,60.,1.2,${MG})*.55*P(-420.,-250.)*(1.-P(60.,180.));
 }`,
          t,
          { art: "mag", pin: pn, at: S.at, al: S.al(t), k1: hn[0], k2: hn[1] },
        );
        G2(
          "mgb",
          `
            for(int i=0;i<22;i++){
              float f=float(i);
              float a=h1(f)*TAU,R=150.+110.*h1(f+.2);
              float gth=eo(P(-620.+f*8.,-260.+f*6.)),hit=ei(P(-130.+f*3.,0.+f*5.));
              vec2 orb=vec2(cos(a+t*.0016),sin(a+t*.0016)*.8)*R;
              vec2 src=vec2(h1(f+.5)*1100.,780.);
              vec2 c=mix(mix(src,G+orb,gth),G+orb*.16,hit);
              float aft=max(0.,t-f*5.)/1000.;
              if(aft>0.)c+=vec2(cos(a),sin(a)-.6)*(150.+260.*h1(f+.8))*aft+vec2(0.,720.*aft*aft);
              if(gth<=0.)continue;
              float z=11.+15.*h1(f+.4);
              vec2 q=p-c;
              if(dot(q,q)>z*z*9.)continue;
              float ang=mix(f+t*.004,atan(G.y-c.y,G.x-c.x),P(-240.,-130.)*step(t,f*5.))+aft*12.*(h1(f+.6)-.5);
              q*=mat2(cos(ang),sin(ang),-sin(ang),cos(ang));
              q=vec2(dot(p-c,vec2(cos(ang),sin(ang))),dot(p-c,vec2(-sin(ang),cos(ang))));
              float L=z*1.9,w=z*.42*(1.-.75*smoothstep(-.2,1.,q.x/L));
              float e=max(abs(q.y)-w,abs(q.x+q.y*.35)-L);
              float aa=smoothstep(.9,-.6,e);
              float fc=q.y/w;
              float br=fbm(vec2(q.x*.07+f,q.y*.9+f));
              vec3 m=mix(vec3(.16,.17,.2),vec3(.62,.65,.7),step(fc,-.1)*.75+.2*br)+vec3(.9,.95,1.)
                *exp(-pow((fc+.1)*7.,2.))*.55;
              m*=.7+.55*br;
              m+=vec3(.35,.2,.75)*.35*(1.-hit);
              float sh_=smoothstep(7.,-3.,max(abs(q.y-5.)-w,abs(q.x)-L));
              ov(b,vec3(0),sh_*.3*(1.-P(900.,1100.)));
              ov(b,m,aa*(1.-P(900.,1100.)));
            }` +
            BOOM(190, MG, "false", 0.95) +
            `b+=sparks(p,G,s,1.,290.,vec3(1.,.75,.4),.85,360.);b+=sparks(p,G,s,2.,240.,${MG},.8,200.);` +
            FLASH("vec3(1.)"),
          t,
        );
      },
    };
    o["thor"] = {
      fade: 130,
      quality: 0.62,
      mat(t) {
        if (t > 0)
          G2(
            "thm",
            `
              float fd=1.-smoothstep(1250.,1750.,t);
              b=slabs(p,G+vec2(0.,30.),eo(P(0.,200.))*420.,18.*eo(P(0.,120.)),vec3(.35,.7,1.6),exp(-t/380.)*1.2,fd);`,
            t,
          );
      },
      card(t) {
        if (t > 0) G2("thc", `scorch(b,p,G,58.*P(0.,200.),exp(-t/380.),1.-P(850.,1300.),vec3(.4,.75,1.4));`, t);
      },
      over(t) {
        const pv = { x: G.x - 350, y: G.y + 170 };
        const pn = pin("mjol", 455, 250);
        const at = (q) => {
          const w = cl((q + 460) / 250),
            k = Math.pow(cl((q + 190) / 190), 2.6),
            b = Math.pow(cl((q - 260) / 330), 2);
          const a = -1.25 * (w * w * (3 - 2 * w)) * (1 - k) + b * -0.9 + (q > 0 ? -0.05 * Math.exp(-q / 60) : 0);
          // Raised, it is held low enough in the frame for the whole of its head to show.
          const low = 190 * w * w * (3 - 2 * w) * (1 - k);
          const R = { x: G.x - pv.x - 14, y: G.y - pv.y - 10 };
          return {
            x: pv.x + R.x * Math.cos(a) - R.y * Math.sin(a) - b * 140,
            y: pv.y + R.x * Math.sin(a) + R.y * Math.cos(a) + b * 110 + low,
            s: 0.235 * (1 - 0.35 * b),
            r: a + 0.1,
          };
        };
        const al = Math.min(cl((t + 460) / 110), 1 - cl((t - 320) / 230)),
          A = at(t);
        G2(
          "tho",
          SHK(44, 560) +
            `
              {
                float dk=P(-460.,-200.)*(1.-P(300.,700.));
                float n=fbm(p*.006+vec2(t*.0004,0.));
                ov(b,vec3(.03,.04,.09),dk*smoothstep(330.,0.,p.y)*(.35+.6*n));
              }` +
            FIG("vec3(.6,.85,1.5)", ".16+.5*P(-300.,0.)*exp(-max(t,0.)/260.)").replace(",G,", ",vec2(uK1,uK2),") +
            `
              {
                vec2 h=vec2(uK1,uK2);
                for(int i=0;i<4;i++){
                  float f=float(i);
                  float on=P(-330.,-200.)*(1.-P(-10.,120.));
                  if(on>0.)b+=bolt(p,h+(h22(vec2(f,floor(t/50.)))-.5)*150.,h,f*5.,40.,1.2,vec3(.35,.65,1.5))*on*.7;
                }
                float q=t;
                if(q>-20.&&q<330.){
                  float a=(q<90.||(q>140.&&q<200.)||(q>250.))?1.:.25;
                  a*=1.-P(180.,330.)*.6;
                  b+=bolt(p,vec2(G.x+70.,-20.),G,1.,120.,4.2,vec3(.35,.65,1.5))*a;
                  b+=bolt(p,vec2(G.x-120.,-20.),G,7.,110.,2.2,vec3(.35,.65,1.5))*a*.7;
                  for(int i=0;i<6;i++){
                    float f=float(i);
                    float an=f*1.05+.3;
                    b+=bolt(p,G,G+vec2(cos(an),sin(an))*(150.+90.*h1(f)),f*3.+11.,50.,1.3,vec3(.35,.65,1.5))*a*.75
                      *(1.-P(140.,330.));
                  }
                }
              }` +
            BOOM(165, "vec3(.45,.75,1.4)", "false", 0.9) +
            `
              rocks(b,p,G+vec2(0.,60.),s,5.,18.,vec3(.42,.43,.5),vec3(.3,.34,.42),1.-P(900.,1100.));
              b+=sparks(p,G,s,1.,290.,vec3(.5,.8,1.5),.85,300.);
              b+=sparks(p,G,s,2.,220.,vec3(1.,.8,.5),.8,320.);` +
            FLASH("vec3(1.,1.05,1.3)*1.2"),
          t,
          { art: "mjol", pin: pn, at, al, k1: A.x, k2: A.y },
        );
      },
    };
    o["phoenix"] = {
      card(t) {
        if (t > 0) G2("phc", `scorch(b,p,G,90.*P(0.,320.),exp(-t/520.)*1.2,1.-P(850.,1300.),vec3(1.,.42,.08));`, t);
      },
      over(t) {
        const at = (q) => {
          const u = cl((q + 640) / 300),
            k = 1 - Math.pow(1 - u, 3),
            d = Math.pow(cl((q + 260) / 260), 2.2),
            b = Math.pow(cl((q - 170) / 380), 1.5);
          return {
            x: lerpA(lerpA(F.x + 50, 400, k), G.x - 70, d) - b * 60,
            y: lerpA(lerpA(F.y, 330, k), G.y + 6, d) - b * 70,
            s: lerpA(0.05, 0.2, k) * (1 + 0.18 * d),
            r: lerpA(-0.2, 0.05, k) + 0.16 * d,
          };
        };
        const A = at(t),
          al = Math.min(cl((t + 640) / 100), 1 - cl((t - 190) / 260));
        G2(
          "pho",
          SHK(24, 460) +
            `
              {
                vec2 c=vec2(uK1,uK2);
                float on=P(-520.,-260.)*(1.-P(160.,420.));
                vec2 q=(p-c)/vec2(1.,1.);
                float ax=abs(q.x);
                float fl=sin(t*.013)*.25;
                float sp=eo(P(-520.,-240.));
                float span=330.*sp;
 float mid=-30.-ax*(.62+fl)+ax*ax*.00145;
 float y=q.y-mid;
 float u=ax/max(span,1.);
 float thick=max(4.,168.*pow(max(0.,1.-u),.55)*(.45+.55*smoothstep(0.,.35,u)));
 vec2 fp=vec2(q.x*.014+sign(q.x)*(-t*.0032),q.y*.014-t*.0052);
 float n=fbm(fp*1.6+vec2(0.,2.)),m=rdg(vec2(ax*.03-t*.004,y*.011+n));
 float fe=.5+.5*sin(ax*.16+y*.02+n*5.);
 float lo=smoothstep(thick*(1.1+.8*fe),0.,y)*smoothstep(-20.-26.*n,6.,y);
 float T=lo*(.35+1.05*n)*(.6+.75*m)*1.35;
 T*=smoothstep(1.04,.72,u);
 float tl=0.;
 if(q.y>0.){
   float w=34.+q.y*.28;
   tl=exp(-pow((q.x+q.y*.18+sin(q.y*.03-t*.01)*12.)/w,2.))*smoothstep(260.,20.,q.y)*(.25+1.2*n);
 }
 T+=tl*.9;
 float hd=exp(-dot(q+vec2(0.,20.),q+vec2(0.,20.))/9000.)*(.3+n)*.8;
 T+=hd;
 ov(b,vec3(.16,.03,.01),clamp(T*.9,0.,.75)*on);
 b+=fire(T)*on;
 for(int i=0;i<34;i++){
   float f=float(i);
   float k=fract(h1(f)+t*.0011*(.6+h1(f+.3)));
   vec2 e=c+vec2((h1(f+.5)-.5)*560.+18.*sin(t*.01+f),40.-k*260.);
   float d=length(p-e);
   b+=vec3(1.5,.6,.12)*exp(-d*d/3.5)*(1.-k)*on*1.3;
 }
 }` +
            FIG("vec3(1.4,.7,.2)", ".35").replace(",G,", ",vec2(uK1,uK2),") +
            `
              li=boom(p,G,s,215.,vec3(1.),true,sm,sd);
              ov(b,mix(vec3(.05,.035,.03),vec3(.45,.36,.3),sd),sm*.65);
              b+=li*.95;
              b+=sparks(p,G,s,1.,290.,vec3(1.,.5,.12),1.,120.);
              b+=sparks(p,G,s-.04,2.,230.,vec3(1.,.7,.25),1.,60.);` +
            FLASH("vec3(1.,.85,.6)"),
          t,
          { art: "phx", pin: pin("phx", 345, 250), at, al, k1: A.x, k2: A.y },
        );
      },
    };
    o["storm"] = {
      quality: 0.62,
      card(t) {
        if (t > 0)
          G2("stc", `scorch(b,p,G,60.*P(0.,260.),exp(-max(t-300.,0.)/300.),1.-P(850.,1300.),vec3(.45,.75,1.5));`, t);
      },
      skyFade: 190,
      sky(t) {
        G2(
          "sto-s",
          SHK(20, 420) +
            `
              {
                float on=P(-620.,-240.)*(1.-P(620.,1000.));
                vec2 q=p*vec2(.0042,.0075);
                vec2 w=vec2(fbm(q+vec2(t*.00016,0.)),fbm(q+vec2(4.,t*.0001)));
                float n=fbm(q*1.7+w*1.9+vec2(t*.00025,0.)),n2=fbm(q*1.7+w*1.9+vec2(t*.00025-.05,.09));
                float cov=smoothstep(330.,40.,p.y+130.*(w.x-.5)*2.)*smoothstep(.22,.55,n+.18);
                float lit=clamp(.42+(n-n2)*3.4,0.,1.);
                float fl=0.;
                for(int k=0;k<3;k++){
                  float T=float(k)*170.;
                  fl+=exp(-max(t-T,0.)/70.)*step(T,t);
                }
                vec3 cl=mix(vec3(.045,.05,.09),vec3(.36,.39,.5),lit*lit)+vec3(.5,.65,1.1)*fl
                  *exp(-pow((p.x-G.x)/330.,2.))*(.3+.9*n);
                ov(b,cl,cov*on*.96);
                b*=1.-.28*on*(1.-cov);
                float rx=p.x+p.y*.16;
                float rn=pow(h2(vec2(floor(rx/2.2),floor((p.y-t*2.1+h1(floor(rx/2.2))*900.)/46.))),26.);
                b+=vec3(.5,.6,.8)*rn*on*.55;
              }` +
            `
              for(int k=0;k<3;k++){
                float f=float(k),T=f*170.,q=t-T;
                if(q>-15.&&q<150.){
                  float a=(1.-P(T+50.,T+150.))*(h1(floor(t/30.)+f)>.25?1.:.45);
                  vec2 g=G+vec2((f-1.)*38.,(f-1.)*-24.);
                  vec2 o=vec2(G.x+(f-1.)*-170.+40.,30.);
                  b+=bolt(p,o,g,f*9.+2.,150.,3.8,vec3(.4,.65,1.6))*a;
                  b+=bolt(p,mix(o,g,.35),g+vec2(150.*(f-.8),40.),f*5.+1.,70.,1.3,vec3(.4,.65,1.6))*a*.6;
                  b+=bolt(p,mix(o,g,.55),g+vec2(-130.,-40.+f*60.),f*6.+4.,60.,1.1,vec3(.4,.65,1.6))*a*.5;
                }
                li=boom(p,G+vec2((f-1.)*38.,(f-1.)*-24.),q/1000.,95.,vec3(.5,.75,1.5),false,sm,sd);
                ov(b,mix(vec3(.05),vec3(.4,.42,.5),sd),sm*.4);
                b+=li*.7;
                b+=sparks(p,G,q/1000.,f+2.,230.,vec3(.6,.85,1.5),.7,320.);
              }`,
          t,
        );
      },
      over(t) {
        const S = stand(350, 360, 0.27, { d: 340, out: 620 }),
          pn = pin("storm", 300, 250),
          A = S.at(t),
          h = pt("storm", A, pn, 612, 182);
        G2(
          "sto",
          FIG("vec3(.6,.8,1.4)", ".16+.5*(exp(-abs(t)/90.)+exp(-abs(t-170.)/90.)+exp(-abs(t-340.)/90.))").replace(
            ",G,",
            ",vec2(uK1,uK2),",
          ) +
            `
              if(t>-300.&&t<420.)b+=bolt(p,vec2(uK1,uK2),vec2(uK1+40.,-10.),3.,80.,1.5,vec3(.4,.65,1.6))*.7
                *P(-300.,-200.)*(1.-P(300.,420.));`,
          t,
          { art: "storm", pin: pn, at: S.at, al: S.al(t), k1: h[0], k2: h[1] },
        );
      },
    };
    o["hawkeye"] = {
      over(t) {
        const S = stand(420, 390, 0.235, { in: -760, d: 280, out: 420 }),
          pn = pin("hawk", 525, 283),
          A = S.at(t);
        G2("hwa", FIG("vec3(1.,.8,.6)", ".14"), t, { art: "hawk", pin: pn, at: S.at, al: S.al(t) });
        const T = [-110, 0, 110],
          E = [
            [-30, -44],
            [8, 6],
            [-24, 58],
          ];
        T.forEach((T0, i) => {
          const u = t - T0;
          if (u < -130 || u > 1250) return;
          const ex = G.x + E[i][0],
            ey = G.y + E[i][1],
            dir = Math.atan2(ey - A.y, ex - A.x) + (i - 1) * 0.05;
          const P = (q) => {
            const k = cl((q - T0 + 130) / 130),
              z = q - T0;
            const wob = z > 0 ? Math.sin(z * 0.085) * 0.09 * Math.exp(-z / 190) : 0;
            return { x: lerpA(435, ex, k), y: lerpA(385, ey, k), s: 0.25, r: dir + 0.38 + wob };
          };
          G2(
            "hwb",
            `
              {
                float u=uQ.x;
                if(u<0.){
                  vec2 e=seg(p,uX[NOW].xy,uX[NOW].xy-normalize(vec2(uK1,uK2)-vec2(435.,385.))*190.);
                  b+=vec3(.8,.9,1.)*exp(-e.x*e.x/14.)*(1.-e.y)*.55;
                }
                if(u>0.){
                  float r=length(p-vec2(uK1,uK2));
                  ov(b,vec3(.015),smoothstep(11.,6.,r+4.*ns(p*.3))*uAl*.9);
                }
              }` +
              FIG("vec3(1.,.9,.8)", ".1+.5*exp(-abs(uQ.x)/70.)") +
              `
                {
                  float z=uQ.x/1000.;
                  vec2 c=vec2(uK1,uK2);
                  b+=sparks(p,c,z,uQ.y+2.,190.,vec3(1.,.8,.45),.55,360.);
                  li=boom(p,c,z,58.,vec3(1.,.8,.5),true,sm,sd);
                  ov(b,vec3(.55,.53,.5)*(.5+sd*.6),sm*.5);
                  b+=li*.5;
                  float r=length(p-c);
                  b+=vec3(1.1,1.,.8)*exp(-r*r/900.)*exp(-max(z,0.)*22.)*step(0.,z);
                }`,
            t,
            {
              art: "arrow",
              pin: pin("arrow", u > 0 ? 440 : 472, u > 0 ? 228 : 214),
              at: P,
              al: Math.min(cl((u + 130) / 20), 1 - cl((t - 1000) / 250)),
              k1: ex,
              k2: ey,
              q: [u, i, 0, 0],
            },
          );
        });
      },
    };
    const CUT = [
      [-130, -60, 140, 70, 0],
      [120, -110, -120, 100, 130],
      [-60, -150, 50, 150, 260],
    ];
    o["gamora"] = {
      card(t) {
        if (t > -20)
          G2(
            "gmc",
            "float fd=1.-P(1350.,1650.);" +
              CUT.map(
                (c) =>
                  `
                    gouge(b,p,G+vec2(${c[0]}.,${c[1]}.),G+vec2(${c[2]}.,${c[3]}.),6.,P(${c[4] - 20}.,${c[4] + 40}.)
                      *1.15,exp(-max(t-${c[4]}.,0.)/190.),vec3(.45,1.,.35),fd);`,
              ).join(""),
            t,
          );
      },
      over(t) {
        const at = (q) => {
          const u = cl((q + 420) / 420),
            k = u * u * u,
            bk = Math.pow(cl((q - 440) / 300), 2);
          let j = 0;
          for (const c of CUT) j += Math.exp(-Math.pow((q - c[4]) / 55, 2));
          return {
            x: lerpA(F.x + 90, G.x - 200, k) + j * 26 - bk * 190,
            y: lerpA(F.y - 30, G.y + 48, k) - Math.sin(Math.PI * k) * 60 + bk * 140,
            s: lerpA(0.05, 0.235, Math.pow(u, 1.5)) * (1 - 0.5 * bk),
            r: lerpA(-0.4, 0.02, k) + j * 0.14,
          };
        };
        const al = Math.min(cl((t + 420) / 70), 1 - cl((t - 460) / 230));
        G2(
          "gmo",
          SHK(14, 320) +
            FIG("vec3(.75,1.,.6)", ".12+.4*(exp(-abs(t)/80.)+exp(-abs(t-130.)/80.)+exp(-abs(t-260.)/80.))") +
            CUT.map((c, i) =>
              `
                {
                  float q=t-${c[4]}.;
                  if(q>-60.&&q<170.){
                    vec2 m=G+vec2(${(c[0] + c[2]) / 2},${(c[1] + c[3]) / 2}).xy*1.0;
                    vec2 d=normalize(vec2(${c[2] - c[0]}.,${c[3] - c[1]}.));
                    float L=230.;
                    vec2 u=p-m;
                    float x=dot(u,d)/L,y=dot(u,vec2(-d.y,d.x))+x*x*46.;
                    float a=P(${c[4] - 60}.,${c[4] + 30}.)*2.2-1.1,f=1.-P(${c[4] + 20}.,${c[4] + 170}.);
                    float w=17.*max(0.,1.-x*x);
                    float e=y/max(w,.5);
                    float body=smoothstep(1.,-.1,e)*smoothstep(-.12,0.,e);
                    float ed=exp(-y*y/5.);
                    float env=step(abs(x),1.)*smoothstep(a,a-.12,x)*smoothstep(a-1.9,a-.5,x)*f;
                    b+=(vec3(1.25)*ed+vec3(.55,1.,.5)*body*.5*(.5+ns(vec2(x*30.,y*.4)))+vec3(.4,1.,.4)*exp(-abs(y)/15.)
                      *.22)*env;
                  }
                  b+=sparks(p,G+vec2(${(c[2] * 0.3).toFixed(1)},${(c[3] * 0.3).toFixed(1)}),q/1000.,${i + 2}.,250.,
                    vec3(1.,.85,.5),.6,380.);
                }`
                .replace(/vec2\((-?\d+),(-?\d+)\)\.xy/, "vec2($1.,$2.)")
                .replace(/vec2\((-?[\d.]+),(-?[\d.]+)\)\.xy/, "vec2(float($1),float($2))"),
            ).join(""),
          t,
          { art: "gam", pin: [0.55, 0.5], at, al },
        );
      },
    };
    o["groot"] = {
      over(t) {
        const S = stand(270, 420, 0.2, { in: -820, d: 340, out: 760 }),
          pn = pin("groot", 330, 300),
          A = S.at(t);
        const h = pt("groot", A, pn, 420, 260);
        G2(
          "gro",
          SHK(24, 460) +
            `
              {
                vec2 q0=vec2(uK1,uK2);
                float gr=eo(P(-430.,-20.)),bk=ei(P(560.,900.)),sq=exp(-pow((t-20.)/90.,2.));
                float tip=gr*(1.-bk)*1.25;
                for(int i=0;i<9;i++){
                  float f=float(i);
                  float an=f*.72+.4;
                  vec2 a=q0+vec2(-20.+f*3.,(f-4.)*11.),e=G+vec2(cos(an)*(96.-16.*sq),sin(an)*(122.-18.*sq));
                  float q,x;
                  vec2 nn;
                  float W=(20.-f*.9)*(1.+.12*sq);
                  float q2,x2;
                  vec2 n2;
                  float shd=tube(p-vec2(9.,16.),a,e,120.+f*9.,f*1.9,tip,W*1.25,q2,x2,n2);
                  ov(b,vec3(0.),shd*.38);
                  float aa=tube(p,a,e,120.+f*9.,f*1.9,tip,W,q,x,nn);
                  if(aa>0.){
                    float nz=sqrt(max(0.,1.-q*q));
                    float l=length(e-a);
                    float g=rdg(vec2(x*l*.018+f*3.,q*1.9+f+.25*sin(x*19.+f)));
                    float g2=fbm(vec2(x*l*.09+f,q*5.));
                    vec3 N=normalize(vec3(nn*q,nz)+vec3(nn*(g-.6)*.9,0.));
                    float lam=max(dot(N,normalize(vec3(-.4,-.7,.62))),0.);
                    vec3 m=mix(vec3(.17,.10,.05),vec3(.72,.53,.28),lam*(.55+.6*g2));
                    m*=.30+.95*smoothstep(.45,.85,g);
                    m+=vec3(.9,.78,.45)*pow(lam,7.)*.3;
                    ov(b,m,aa);
                  }
 // wraps: a coil crossing the card
 }
 for(int i=0;i<5;i++){
 float f=float(i);
 float k=eo(P(-90.+f*40.,120.+f*40.))*(1.-bk);
 if(k<=0.)continue;
 float yy=G.y-96.+f*48.;
 float dr=f<2.5?1.:-1.;
 vec2 a=vec2(G.x-dr*132.,yy+18.*dr),e=vec2(G.x+dr*132.,yy-20.);
 float q,x,q2,x2;
 vec2 nn,n2;
 float W=12.5+2.*sin(f*2.);
 float shd=tube(p-vec2(5.,10.),a,e,30.,f*2.7,k*1.4,W*1.2,q2,x2,n2);
 ov(b,vec3(0.),shd*.45);
 float aa=tube(p,a,e,30.,f*2.7,k*1.4,W,q,x,nn);
 if(aa>0.){
   float nz=sqrt(max(0.,1.-q*q));
   float g=rdg(vec2(x*5.+f*3.,q*1.9+f)),g2=fbm(vec2(x*24.+f,q*5.));
   vec3 N=normalize(vec3(nn*q,nz)+vec3(nn*(g-.6)*.9,0.));
   float lam=max(dot(N,normalize(vec3(-.4,-.7,.62))),0.);
   vec3 m=mix(vec3(.17,.10,.05),vec3(.74,.55,.3),lam*(.55+.6*g2));
   m*=.30+.95*smoothstep(.45,.85,g);
   ov(b,m,aa);
 }
 }
 }` +
            FIG("vec3(1.,.9,.6)", ".14") +
            `
              rocks(b,p,G,s,2.,20.,vec3(.5,.35,.18),vec3(.34,.5,.16),1.-P(800.,1000.));
              li=boom(p,G,s,120.,vec3(1.,.85,.5),false,sm,sd);
              ov(b,mix(vec3(.15,.11,.07),vec3(.6,.5,.36),sd),sm*.5);
              b+=li*.25;
              for(int i=0;i<16;i++){
                float f=float(i),k=fract(h1(f)+t*.00035);
                vec2 c=mix(vec2(uK1,uK2),G,h1(f+.2))+vec2(40.*sin(t*.002+f*3.),60.-150.*k);
                float d=length(p-c);
                b+=vec3(1.,.85,.35)*(exp(-d*d/5.)+.25*exp(-d/7.))*sin(3.1416*k)*P(-400.,0.)*(1.-P(700.,1000.));
              }`,
          t,
          { art: "groot", pin: pn, at: S.at, al: S.al(t), k1: h[0], k2: h[1] },
        );
      },
    };
    return o;
  })(),
);
/** How long after the one before it the frame being drawn is, in ms: `render.mjs` says so. */
export const frame = { gap: 18 };
const KIT = parts({ G, F, G2, SHK, FIG, BOOM, FLASH, cl, lerpA, pin, pt, stand, frame });
Object.assign(FX3, strength(KIT), blades(KIT), energy(KIT), magic(KIT), shots(KIT), webs(KIT));
/** The ready-made moves as they come, to be looked at. */
export const SAMPLES = samples(KIT);
