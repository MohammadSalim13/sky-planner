// Liquid glass. Every widget is a slab with a rounded edge: the edge bends the landscape and catches the light,
// the middle is frosted, and the colour behind the words is kept calm enough to read.
import { COMMON } from "./landscape.js";
import { GROW } from "./place.js";

// The picture is shown a touch larger than the window, so it can drift a little behind the glass.
const PAN = `uniform vec2 uPan; vec2 pan(vec2 u){ return (u-.5)/${GROW}+.5+uPan; }`;
const FULL = `#version 300 es
precision highp float; out vec2 uv; void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); uv=p; gl_Position=vec4(p*2.-1.,0.,1.); }`;
const DOWN4 = `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform sampler2D t; uniform vec2 uT; void main(){ vec3 c=vec3(0.); for(int i=0;i<4;i++) c+=texture(t,uv+(vec2(i&1,i>>1)*2.-1.)*uT).rgb; o=vec4(c*.25,1.); }`;
const DOWN = `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform sampler2D t; uniform vec2 uT; void main(){ vec3 c=texture(t,uv).rgb*4.; for(int i=0;i<4;i++) c+=texture(t,uv+(vec2(i&1,i>>1)*2.-1.)*uT).rgb; o=vec4(c/8.,1.); }`;
const UP = `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform sampler2D t; uniform vec2 uT; void main(){ vec3 c=vec3(0.);
 c+=texture(t,uv+vec2(-uT.x*2.,0.)).rgb+texture(t,uv+vec2(uT.x*2.,0.)).rgb+texture(t,uv+vec2(0.,-uT.y*2.)).rgb+texture(t,uv+vec2(0.,uT.y*2.)).rgb;
 for(int i=0;i<4;i++) c+=texture(t,uv+(vec2(i&1,i>>1)*2.-1.)*uT).rgb*2.; o=vec4(c/12.,1.); }`;
// What falls between the window and the landscape. It is drawn on the way to the screen, so the landscape itself can rest.
const FALLING = `
uniform vec4 uFall;        // rain, snow, leaves, seconds
uniform vec4 uGust;        // how far the wind has carried the flakes, its slant, its strength, pixels per CSS pixel
uniform vec3 uDrop,uFlake,uLeaf; // their light
uniform vec2 uRes;
// One sheet of rain: thin streaks, each at its own pace.
float sheet(vec2 q,float wide,float len,float pace,float seed,float share,float fat){
  float c=floor(q.x/wide), r=hash(vec2(c,seed)), y=q.y/(len*6.)-uFall.w*pace*(.86+.28*r)+r*31., k=floor(y), pick=hash(vec2(c+seed*3.1,k));
  if(pick>share) return 0.;
  float b=(y-k)*6.-4.9*hash(vec2(c-k,seed+2.)), x=abs(q.x/wide-c-.12-.76*hash(vec2(k,c+seed)))*wide/fat;
  return smoothstep(0.,.65,b)*smoothstep(1.,.82,b)*smoothstep(1.,.2,x)*(.5+.5*pick/share);
}
// One layer of snow: a flake here and there on a grid that sinks, drifts and sways.
float flakes(vec2 q,float cell,float size,float sink,float seed,float share,float soft){
  q-=vec2(uGust.x,uFall.w)*sink; vec2 g=q/cell, k=floor(g); float r=hash(k+seed), r2=hash(k.yx+seed*1.7); if(r>share) return 0.;
  vec2 at=vec2(.26+.48*r2+.15*sin(uFall.w*(.6+r2)+r*55.),.26+.48*hash(k+seed+9.)), d=(g-k-at)*cell, way=normalize(vec2(.12+1.9*uGust.z,1.));
  float along=dot(d,way); d-=way*along*(1.-1./(1.+uGust.z*1.9));                              // in the wind it is a short stroke
  return smoothstep(size*(1.+soft),size*(1.-soft)*.5,length(d))*(.62+.38*r2);
}
vec3 fall(vec3 c,vec2 px,vec2 u){
  if(uFall.x>.003){
    float rain=uFall.x, lean=uGust.y; vec2 q=vec2(px.x-px.y*lean,px.y);
    float a=sheet(q,4.6,17.,7.2,1.,.50*rain+.16,.66)*.24+sheet(q,8.5,30.,6.8,2.,.56*rain+.12,.78)*.30+sheet(q,17.,52.,6.2,3.,.60*rain+.05,1.)*.33+sheet(q*vec2(1.,.97),44.,96.,5.4,4.,.70*rain*rain+.02,1.5)*.24;
    float mist=vnoise(vec2(q.x*.55,q.y*.024-uFall.w*9.))*vnoise(vec2(q.x*1.7+9.,q.y*.05-uFall.w*13.)); a+=mist*.30*rain;     // the far drops run together
    vec3 near=(texture(t,pan(u+vec2(.012,-.02))).rgb+texture(t,pan(u+vec2(-.014,-.012))).rgb+texture(t,pan(u+vec2(.003,.03))).rgb)*.33;
    c=mix(c,uDrop+near*.45,clamp(a,0.,1.)*(.54+.38*rain));
  }
  if(uFall.y>.003){
    float s=uFall.y, far=pow(s,.55); vec2 q=px;
    float a=flakes(q,15.,.72,27.,1.,.86*far,.5)*.50; a=max(a,flakes(q+31.,23.,1.05,40.,2.,.82*far,.5)*.62); a=max(a,flakes(q+77.,38.,1.6,60.,3.,.76*far,.45)*.76); a=max(a,flakes(q+133.,68.,2.5,92.,4.,.68*s+.10,.5)*.80);
    a=max(a,flakes(q+190.,140.,4.4,150.,5.,.60*s+.04,.75)*.58); a=max(a,flakes(q+260.,330.,9.5,255.,6.,.50*s,.95)*.34);
    c=mix(c,uFlake,a);
  }
  if(uFall.z>.02) for(int i=0;i<9;i++){                                                         // a few leaves in a gust
    float n=float(i), r=hash(vec2(n,3.)), span=mix(3.4,7.5,hash(vec2(n,8.))), turn=uFall.w/span+r*7., go=fract(turn), lap=floor(turn); if(hash(vec2(n,lap))>uFall.z) continue;
    float r2=hash(vec2(lap,n+5.)), size=mix(3.2,7.8,r2*r2), W=uRes.x/uGust.w, H=uRes.y/uGust.w; float side=uGust.y<0.?-1.:1.;
    vec2 at=vec2(side>0.?mix(-.08,1.08,go):mix(1.08,-.08,go),mix(.22,.86,hash(vec2(lap+2.,n)))+.10*go+.030*sin(go*19.+r*9.)+.012*sin(go*47.+r2*9.))*vec2(W,H), d=px-at;
    if(dot(d,d)>400.) continue;
    float w=uFall.w*(5.+4.*r)+n, ca=cos(w*.7+sin(w)), sa=sin(w*.7+sin(w)); d=mat2(ca,-sa,sa,ca)*d/size; d.y/=max(abs(cos(w*1.3)),.22);
    float shape=length(vec2(d.x,abs(d.y)+.62))-1.18, rib=smoothstep(.10,.02,abs(d.y)); shape=max(shape,abs(d.x)-.98);
    vec3 tint=mix(vec3(.62,.27,.05),mix(vec3(.80,.50,.10),vec3(.42,.36,.10),r),r2)*(.80+.40*sin(w*1.3))*(1.-.30*rib);
    c=mix(c,tint*uLeaf,smoothstep(.12,-.10,shape)*.94*smoothstep(0.,.05,go));
  }
  return c;
}`;
const COPY = (falling) => `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform sampler2D t; uniform float uGain,uTop; uniform vec2 uCorner; // how much deeper the sky is behind the clock, and the side the clock stands on
${COMMON}
${PAN}${falling ? FALLING : ""}
void main(){
  vec3 c=texture(t,pan(uv)).rgb*uGain; if(uGain>1.) c=mix(c,.55+.45*(1.-exp(-(c-.55)/.45)),step(.55,c));   // eyes used to the dark
  ${falling ? "c=fall(c,vec2(uv.x,1.-uv.y)*uRes/uGust.w,uv);" : ""}
  float top=1.-uv.y; c*=mix(1.,.54+.46*smoothstep(0.,.25,top),uTop);                                        // a deeper sky behind the clock and search
  c*=1.-uTop*uCorner.x*smoothstep(1.,0.,length((vec2(mix(uv.x,1.-uv.x,uCorner.y),top)-vec2(.07,.05))/vec2(.32,.24)));    // and under bright clouds a shade for the clock alone
  o=vec4(enc(c)+(hash(gl_FragCoord.xy)-.5)/255.,1.); }`;

const VS = `#version 300 es
precision highp float; uniform vec4 uBox; uniform vec2 uRes; uniform float uGrow; out vec2 vPx;
void main(){ vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1); vPx=uBox.xy-uGrow+q*(uBox.zw+2.*uGrow); gl_Position=vec4(vPx.x/uRes.x*2.-1.,1.-vPx.y/uRes.y*2.,0.,1.); }`;
const FS = `#version 300 es
precision highp float; in vec2 vPx; out vec4 o;
uniform sampler2D tScene,tSoft,tDeep; uniform vec2 uRes; uniform vec4 uBox; uniform float uR,uPx;    // box in pixels, corner, pixels per CSS pixel
uniform vec4 uTint;        // colour laid over the blurred picture, and how much
uniform vec4 uLens;        // edge width, bend, how clear the middle is, brightness limit (above 0 floor, below 0 ceiling)
uniform vec4 uShadow;      // drop, softness, strength, dark edge
uniform vec4 uGlow;        // hover, press, touch x, touch y
uniform vec3 uPointer;     // x, y, strength
uniform vec4 uLight;       // direction, rim strength, white or accent fill share
uniform vec3 uRim; uniform float uA,uFill;
${COMMON}
${PAN}
// a corner that eases into the side, not a plain quarter circle
float sdf(vec2 p,vec2 b,float r){ vec2 q=abs(p)-b+r; vec2 m=max(q,0.); float k=2.35; return min(max(q.x,q.y),0.)+pow(pow(m.x,k)+pow(m.y,k)+1e-6,1./k)-r; }
void main(){
  vec2 h=uBox.zw*.5, p=vPx-uBox.xy-h; float r=min(uR,min(h.x,h.y)); float d=sdf(p,h,r);
  float cov=smoothstep(.65,-.65,d); vec4 res=vec4(0.);
  if(uShadow.z>0.&&cov<1.){ float sd=sdf(p-vec2(0.,uShadow.x),h-uShadow.y*.12,r); float s=1.-smoothstep(-uShadow.y*.35,uShadow.y,sd); float near=exp(-max(d,0.)/(2.2*uPx))*.35; res=vec4(0.,0.,0.,clamp((s*s*.95+near)*uShadow.z,0.,1.)*uA*(1.-cov)); }
  if(cov>0.){
    vec2 e=vec2(.75,0.); vec2 g=vec2(sdf(p+e.xy,h,r)-sdf(p-e.xy,h,r),sdf(p+e.yx,h,r)-sdf(p-e.yx,h,r)); g/=max(length(g),1e-4);
    float b=clamp(1.+d/uLens.x,0.,1.), curve=1.-sqrt(max(1.-b*b,0.)); vec2 off=-g*curve*uLens.y;
    vec3 c;
    if(uFill<1.){
      vec2 u0=(vPx+off)/uRes; u0.y=1.-u0.y; u0=pan(u0); vec2 du=off/uRes*vec2(1.,-1.);
      float clear=clamp(uLens.z+smoothstep(.38,1.,b)*.70,0.,1.);
      vec3 deep=texture(tDeep,u0).rgb; vec3 soft=vec3(texture(tSoft,u0+du*.10).r,texture(tSoft,u0).g,texture(tSoft,u0-du*.10).b);
      vec3 sharp=vec3(texture(tScene,u0+du*.10).r,texture(tScene,u0).g,texture(tScene,u0-du*.10).b);
      vec3 q=mix(deep,soft,smoothstep(0.,.55,clear)); q=mix(q,sharp,smoothstep(.50,1.,clear)*.72);
      float l=dot(q,LW); float day=step(0.,uLens.w); q=max(mix(vec3(l),q,mix(.46,mix(.62,1.22,smoothstep(.10,.42,l)),day)),0.); c=enc(q);
      float t=uTint.a*mix(1.,.66,smoothstep(.62,1.,b)); vec3 tone=uTint.rgb*mix(1.,mix(1.42,1.06,clamp((p.y+h.y)/(2.*h.y),0.,1.)),1.-day); c=mix(c,tone,t);
      float y=dot(c,vec3(.299,.587,.114));
      if(uLens.w>0.) c=mix(c,vec3(1.),clamp((uLens.w-y)/max(1.-y,.02),0.,1.)*(1.-.45*smoothstep(.74,1.,b))); else if(uLens.w<0.) c*=min(1.,mix(-uLens.w/max(y,1e-3),1.,.40*smoothstep(.74,1.,b)));
    } else c=uTint.rgb;
    c=mix(c,uTint.rgb,uFill);
    // light: a thin bright line where the edge faces the sun or moon, a fainter one opposite, and one near the pointer
    float line=smoothstep(-1.55*uPx,-.45*uPx,d); float face=dot(g,uLight.xy); float spec=.16+1.05*pow(max(face,0.),2.4)+.55*pow(max(-face,0.),3.);
    vec2 toP=vPx-uPointer.xy; float pd=dot(toP,toP); float reach=110.*uPx; float near=exp(-pd/(reach*reach))*uPointer.z;
    c+=uRim*line*(spec*uLight.z+near*.55); c+=uRim*exp(d/(5.5*uPx))*(.035+.10*max(face,0.))*uLight.z;
    float wide=170.*uPx; c+=uRim*uGlow.x*(.018+.060*exp(-pd/(wide*wide)));
    vec2 tq=vPx-uGlow.zw; float spread=(90.+120.*uGlow.y)*uPx; c+=uRim*uGlow.y*(.05+.16*exp(-dot(tq,tq)/(spread*spread)));
    c*=1.-uShadow.w*smoothstep(-1.15*uPx,.35*uPx,d);
    c+=(hash(gl_FragCoord.xy)-.5)/255.; float a=cov*uA; res=vec4(clamp(c,0.,1.)*a,a)+res*(1.-a);
  }
  o=res;
}`;

export class Glass {
  constructor(stage) {
    this.stage = stage;
    this.down4 = stage.program(FULL, DOWN4);
    this.down = stage.program(FULL, DOWN);
    this.up = stage.program(FULL, UP);
    this.plain = stage.program(FULL, COPY(false));
    this.slab = stage.program(VS, FS);
    this.levels = [4, 8, 16, 32].map(() => stage.target(1, 1));
    this.soft = stage.target(1, 1);
    this.mid = stage.target(1, 1);
    this.deep = stage.target(1, 1);
  }
  pass({ p, u }, from, to, spread = 1) {
    const gl = this.stage.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, to.buffer);
    gl.viewport(0, 0, to.width, to.height);
    gl.useProgram(p);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, from.texture);
    gl.uniform1i(u.t, 0);
    gl.uniform2f(u.uT, spread / from.width, spread / from.height);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  // Frosted copies of the picture, from slightly to very blurred.
  frost() {
    const { stage, levels, soft, mid, deep } = this;
    const gl = stage.gl;
    const { width: W, height: H } = stage.picture;
    [4, 8, 16, 32].forEach((k, i) => stage.fit(levels[i], Math.max(2, Math.round(W / k)), Math.max(2, Math.round(H / k))));
    stage.fit(soft, levels[0].width, levels[0].height);
    stage.fit(mid, levels[2].width, levels[2].height);
    stage.fit(deep, levels[1].width, levels[1].height);
    gl.disable(gl.BLEND);
    gl.disable(gl.SCISSOR_TEST);
    gl.bindVertexArray(stage.empty);
    this.pass(this.down4, stage.picture, levels[0]);
    this.pass(this.down, levels[0], levels[1]);
    this.pass(this.up, levels[1], soft);
    this.pass(this.down, levels[1], levels[2]);
    this.pass(this.down, levels[2], levels[3]);
    this.pass(this.up, levels[3], mid);
    this.pass(this.up, mid, deep);
  }
  // Puts the picture on screen and lays the glass over it. Sizes in CSS pixels.
  show(slabs, look, density) {
    const { stage } = this;
    const gl = stage.gl;
    const { width: W, height: H } = stage;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, W, H);
    gl.disable(gl.BLEND);
    gl.disable(gl.SCISSOR_TEST);
    gl.disable(gl.DEPTH_TEST);
    gl.bindVertexArray(stage.empty);
    const bind = (unit, target) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, target.texture); };
    const { fall } = look;
    const copy = fall ? (this.falling ??= stage.program(FULL, COPY(true))) : this.plain;
    gl.useProgram(copy.p);
    bind(0, stage.picture);
    gl.uniform1i(copy.u.t, 0);
    gl.uniform1f(copy.u.uGain, look.gain ?? 1);
    gl.uniform1f(copy.u.uTop, look.top ?? 0);
    gl.uniform2fv(copy.u.uCorner, look.corner ?? [0, 0]);
    gl.uniform2f(copy.u.uPan, look.pan?.[0] ?? 0, look.pan?.[1] ?? 0);
    if (fall) {
      gl.uniform4f(copy.u.uFall, fall.rain, fall.snow, fall.leaves, fall.time);
      gl.uniform4f(copy.u.uGust, fall.push, fall.slant, fall.wind, density);
      gl.uniform3fv(copy.u.uDrop, fall.drop);
      gl.uniform3fv(copy.u.uFlake, fall.flake);
      gl.uniform3fv(copy.u.uLeaf, fall.leaf);
      gl.uniform2f(copy.u.uRes, W, H);
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (!slabs.length) return;

    const { p, u } = this.slab;
    gl.useProgram(p);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    bind(1, this.soft);
    bind(2, this.deep);
    gl.uniform1i(u.tScene, 0);
    gl.uniform1i(u.tSoft, 1);
    gl.uniform1i(u.tDeep, 2);
    gl.uniform2f(u.uRes, W, H);
    gl.uniform1f(u.uPx, density);
    gl.uniform3f(u.uPointer, look.pointer[0] * density, look.pointer[1] * density, look.pointer[2]);
    gl.uniform3fv(u.uRim, look.rim);
    gl.uniform2f(u.uPan, look.pan?.[0] ?? 0, look.pan?.[1] ?? 0);
    for (const s of slabs) {
      if (s.alpha < 0.004) continue;
      const grow = s.fill >= 1 ? 2 : (s.drop + s.blur * 1.3) * density + 2;
      gl.uniform4f(u.uBox, s.x * density, s.y * density, s.w * density, s.h * density);
      gl.uniform1f(u.uGrow, grow);
      gl.uniform1f(u.uR, s.radius * density);
      gl.uniform4f(u.uTint, ...s.tint);
      gl.uniform4f(u.uLens, s.edge * density, s.bend * density, s.clear, s.limit);
      gl.uniform4f(u.uShadow, s.drop * density, s.blur * density, s.shade, s.dark);
      gl.uniform4f(u.uGlow, s.hover, s.press, s.touch[0] * density, s.touch[1] * density);
      gl.uniform4f(u.uLight, look.light[0], look.light[1], s.shine, 0);
      gl.uniform1f(u.uA, s.alpha);
      gl.uniform1f(u.uFill, s.fill);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    gl.disable(gl.BLEND);
  }
}
