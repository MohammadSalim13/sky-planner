// Animals that stand in the photograph: real walking cycles, fur in shells, the same light as the land.
import { COMMON } from "./landscape.js";
const SHELLS = 16;
// How light each coat looks after dark: the wolf is a dark shape against the water or the mist, the fox a warm one in the grass.
const NIGHT = { wolf: 0.30, stag: 0.5, horse: 0.6, fox: 1.7 }, PALE = { wolf: 0.34, stag: 0.7 };

const VS = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
layout(location=0) in vec3 aP; layout(location=1) in vec2 aF; layout(location=2) in vec3 aN; layout(location=3) in uvec4 aJ; layout(location=4) in vec4 aW; layout(location=5) in vec4 aC;
uniform sampler2D tBones; uniform ivec4 uRow; uniform vec4 uRowW; uniform vec3 uLo,uSpan; uniform float uFur,uScale,uJaw,uShells; uniform vec2 uYaw;
uniform vec4 uCam;   // camera height, distance, focal (px), wind
uniform vec4 uBox;   // left, top, width, height in px around the feet
out vec3 vN,vC,vR,vW; out float vH,vL;
mat4x3 frame(int r,int b){ mat3x4 m; for(int i=0;i<3;i++) m[i]=texelFetch(tBones,ivec2(b*3+i,r),0); return transpose(m); }
mat4x3 bone(int b){ mat4x3 m=frame(uRow.x,b)*uRowW.x+frame(uRow.y,b)*uRowW.y; if(uRowW.z+uRowW.w>0.) m+=frame(uRow.z,b)*uRowW.z+frame(uRow.w,b)*uRowW.w; return m; }
void main(){
  float h=uShells<.5?0.:float(gl_InstanceID)/uShells; vec3 p=uLo+aP*uSpan, n=normalize(aN); float L=aF.x*uFur;
  if(aF.y>0.&&uJaw>0.){ vec2 q=p.zy-vec2(2.13,1.93); float a=-uJaw*.30*aF.y; p.zy=vec2(2.13,1.93)+vec2(q.x*cos(a)-q.y*sin(a),q.x*sin(a)+q.y*cos(a)); }
  vR=p; p+=(n*(1.-.32*h)+vec3(0.,-.26,-.62)*h)*L*h;                // hair leans back and hangs a little
  mat4x3 m=bone(int(aJ.x))*aW.x+bone(int(aJ.y))*aW.y+bone(int(aJ.z))*aW.z+bone(int(aJ.w))*aW.w;
  vec3 w=m*vec4(p,1.)*uScale, wn=mat3(m)*n;
  mat3 R=mat3(uYaw.x,0.,-uYaw.y, 0.,1.,0., uYaw.y,0.,uYaw.x); w=R*w; wn=normalize(R*wn);
  float d=uCam.y-w.z; vec2 px=vec2(w.x*uCam.z/d, (uCam.x-w.y)*uCam.z/d-uCam.x*uCam.z/uCam.y);
  gl_Position=vec4((px.x-uBox.x)/uBox.z*2.-1., 1.-(px.y-uBox.y)/uBox.w*2., -w.z/6.*.9, 1.);
  vN=wn; vC=aC.rgb; vH=h; vL=L; vW=w; }`;

const FS = `#version 300 es
precision highp float; in vec3 vN,vC,vR,vW; in float vH,vL; out vec4 o;
uniform vec3 uAmb,uSunC,uSunD,uRim,uMoonC,uMoonD,uHazeC; uniform float uNight,uSat,uHazeA; uniform vec3 uCoat;
${COMMON}
float strand(vec3 q){ vec3 a=abs(normalize(cross(dFdx(vR),dFdy(vR)))); vec2 k=a.x>a.y&&a.x>a.z?q.zy*vec2(.55,1.):(a.y>a.z?q.xz*vec2(1.,.55):q.xy); return hash(floor(k*46.))*.62+vnoise(k*15.)*.62; }
void main(){
  if(vH>0.){ if(vL<.004) discard; if(strand(vR)<vH*1.02) discard; }
  vec3 n=normalize(vN), v=normalize(vec3(0.,.10,1.)); vec3 al=pow(vC,vec3(2.2))*.62*uCoat; al=mix(al,dot(al,LW)*vec3(.80,.98,1.22),uNight*.62);
  float clump=.82+.36*vnoise(vR.zy*9.+vR.x*5.); al*=clump*mix(.55,1.18,vH); al*=.80+.42*vnoise(vR.zy*vec2(16.,30.)+vR.x*20.);
  float up=n.y*.5+.5; float backlit=smoothstep(.1,-.7,uSunD.z)*(1.-uNight*.5); vec3 amb=uAmb*mix(.40,1.08,up)*mix(1.,.62,backlit);
  float wrap=.35, ds=max((dot(n,uSunD)+wrap)/(1.+wrap),0.), dm=max((dot(n,uMoonD)+wrap)/(1.+wrap),0.);
  float edge=1.-abs(dot(n,v)); float rim=pow(edge,3.4)*(.35+.65*vH)*.8;
  vec3 c=al*(amb+uSunC*ds+uMoonC*dm)+rim*uRim*smoothstep(.46,1.,up);
  c=mix(c,uHazeC,uHazeA); float g=dot(c,LW); c=max(mix(vec3(g),c,uSat),0.); c=mix(c,.62+.38*(1.-exp(-(c-.62)/.38)),step(.62,c)); o=vec4(c,1.); }`;

const QVS = `#version 300 es
precision highp float; out vec2 uv,vT; uniform vec4 uRect; uniform vec2 uRes,uUse;
void main(){ vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1); uv=q; vT=vec2(q.x,1.-q.y)*uUse; vec2 p=(uRect.xy+q*uRect.zw)/uRes; gl_Position=vec4(p.x*2.-1.,1.-p.y*2.,0.,1.); }`;
const QFS = `#version 300 es
precision highp float; in vec2 uv,vT; out vec4 o; uniform sampler2D t; uniform vec4 uRect,uGrass; uniform float uA; uniform vec2 uTexel;
${COMMON}
void main(){
  vec4 c=vec4(0.); for(int i=0;i<4;i++) c+=texture(t,vT+(vec2(i&1,i>>1)-.5)*uTexel); c*=.25; if(c.a<.03) discard;
  vec2 px=uv*uRect.zw; float up=uGrass.x-px.y, X=(uRect.x+px.x)/uGrass.z, a=c.a*uA;      // feet stand in the grass
  if(uGrass.y>0.){ float bl=vnoise(vec2(X*.50+up*.10/uGrass.z,3.))*.55+vnoise(vec2(X*1.5-up*.22/uGrass.z,7.))*.45, g=uGrass.y*(.20+1.5*bl*bl); a*=smoothstep(g-uGrass.z*.8,g+uGrass.z*.8,up); }
  o=vec4(c.rgb/max(c.a,1e-3)*a,a); }`;
// A thin line of light: a meteor's trail, or a satellite when both ends are close.
const LVS = `#version 300 es
precision highp float; uniform vec4 uL; uniform vec2 uRes; uniform float uW; out vec2 q;
void main(){ vec2 e=vec2(gl_VertexID&1,gl_VertexID>>1), d=uL.zw-uL.xy; float n=max(length(d),.001); vec2 t=d/n, k=vec2(-t.y,t.x); vec2 p=uL.xy-t*uW+(d+t*2.*uW)*e.x+k*(e.y*2.-1.)*uW; q=vec2((e.x*(n+2.*uW)-uW)/n,e.y*2.-1.); gl_Position=vec4(p.x/uRes.x*2.-1.,1.-p.y/uRes.y*2.,0.,1.); }`;
const LFS = `#version 300 es
precision highp float; in vec2 q; out vec4 o; uniform vec4 uC; void main(){ float t=clamp(q.x,0.,1.), over=max(q.x-1.,0.)*30.; float k=uC.a*exp(-q.y*q.y*4.5)*pow(t,2.2)*exp(-over*over); o=vec4(uC.rgb*(k*k+k*.05),0.); }`;
const SFS = `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform float uA;
void main(){ vec2 q=uv*2.-1.; float d=dot(q,q); float a=(exp(-d*3.4)-.033)*uA*1.35*step(d,1.); o=vec4(0.,0.,0.,max(a,0.)); }`;
const PFS = `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform vec3 uC; uniform vec2 uP; uniform float uA;
${COMMON}
void main(){ vec2 q=uv*2.-1.; float d=length(q); float n=fbm(q*1.6+uP)*.75+fbm(q*3.7-uP*1.7)*.35; float a=smoothstep(1.,.05,d+.55*(n-.45))*uA*smoothstep(.12,.75,n); o=vec4(uC*a,a); }`;

// A small round light: a torch, a signal fire, the lamps of a plane.
const GFS = `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform vec3 uC; uniform float uA;
void main(){ vec2 q=uv*2.-1.; float d=dot(q,q); if(d>1.) discard; float f=(exp(-d*13.)+.30*exp(-d*4.2))*(1.-d); vec3 c=mix(uC,vec3(1.,.93,.78),exp(-d*30.)*.6); o=vec4(c*f*uA,0.); }`;

// The ferry on the river: its hull by day, its lamps by night, and both again upside down in the water.
const FVS = `#version 300 es
precision highp float; out vec2 uv; uniform vec4 uRect; uniform vec2 uRes;
void main(){ vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1); uv=q; vec2 p=(uRect.xy+q*uRect.zw)/uRes; gl_Position=vec4(p.x*2.-1.,1.-p.y*2.,0.,1.); }`;
const FFS = `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform sampler2D t; uniform vec3 uAmb,uSunC,uHazeC; uniform vec4 uB; uniform float uSat;   // uB: way, lamps, time, 1 for the part in the water
${COMMON}
const float LINE=.918;
vec4 at(vec2 q,float half_){ if(q.x<.004||q.x>.996||q.y<.004||q.y>LINE) return vec4(0.); return textureLod(t,vec2(uB.x>0.?q.x:1.-q.x,q.y*.5+half_*.5),0.); }
void main(){
  vec4 c=vec4(0.);
  if(uB.w<.5){
    vec4 d=at(vec2(uv.x,uv.y*LINE),0.), l=at(vec2(uv.x,uv.y*LINE),1.);
    c=vec4((d.rgb*(uAmb+uSunC*.7)+l.rgb*uB.y*1.05)*d.a,d.a);
  } else {
    float y=uv.y, wob=(vnoise(vec2(uv.x*22.,y*9.-uB.z*1.7))-.5)*.030*(.3+y)+(vnoise(vec2(uv.x*70.,y*26.-uB.z*3.1))-.5)*.014;
    for(int i=0;i<5;i++){ float s=y*(.62+.10*float(i)); vec2 q=vec2(uv.x+wob*(1.+float(i)*.25),LINE*(1.-s)); vec4 d=at(q,0.), l=at(q,1.); c+=vec4((d.rgb*(uAmb+uSunC*.5)*.55+l.rgb*uB.y*1.0)*d.a,d.a*.9); }
    c*=.2*(1.-smoothstep(.25,1.,y))*(.55+.6*vnoise(vec2(uv.x*30.,y*22.-uB.z*2.3)));
  }
  float g=dot(c.rgb,LW); c.rgb=max(mix(vec3(g),c.rgb,uSat),0.); o=c; }`;
const WFS = `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform vec3 uC; uniform vec4 uB;
${COMMON}
void main(){ float x=uB.x>0.?1.-uv.x:uv.x, y=uv.y; float n=vnoise(vec2(x*46.+uB.z*2.6,y*7.))*.6+vnoise(vec2(x*120.+uB.z*4.,y*15.))*.5; float a=(1.-smoothstep(.0,1.,x))*smoothstep(0.,.3,y)*(1.-smoothstep(.45+.4*x,1.,y))*smoothstep(.34,.85,n)*uB.w; o=vec4(uC*a,a); }`;

// ---- birds: wings, body and tail shaped by a few real measurements (metres)
export const BIRDS = {
  owl: { span: 1.65, chord: 0.36, fingers: 0.35, body: 0.115, neck: 0, legs: 0, tail: 0.24, id: 0 },
  eagle: { span: 2.1, chord: 0.46, fingers: 1, body: 0.105, neck: 0.12, legs: 0, tail: 0.34, id: 1 },
  crane: { span: 2.1, chord: 0.33, fingers: 0.7, body: 0.10, neck: 1, legs: 1, tail: 0.16, id: 2 },
  gull: { span: 1.3, chord: 0.21, fingers: 0.1, body: 0.075, neck: 0.08, legs: 0, tail: 0.17, id: 1.3 },
};
const BVS = `#version 300 es
precision highp float; layout(location=0) in vec4 a; uniform vec4 uK,uK2,uFlap; uniform vec3 uPose; uniform float uR; out vec3 vN; out vec4 vP;
vec3 wing(float side,float u,float v){
  float S=uK.x, wr=.46; float arm=min(u,wr), hand=max(u-wr,0.); float t1=uFlap.x*.85+.10, t2=t1*.55+uFlap.y; t2-=uFlap.z*.2;
  vec2 q=vec2(cos(t1),sin(t1))*arm+vec2(cos(t2),sin(t2))*hand; float bend=hand*hand*.16; q.y+=bend*(1.-uFlap.x*.6);
  float fw=.11*sin(min(u/wr,1.)*1.5708)-mix(.13,.17,step(.5,uK2.w))*hand*hand/.29-uFlap.z*hand*.7; float round_=pow(max(1.-pow(max(u-.50,0.)/.5,mix(2.6,3.6,uK.z)),0.),.5);
  float ch=uK.y*(mix(.98,.90,u)+.08*sin(u*3.14))*mix(round_,max(round_,.52*step(u,.999)),uK.z*.8); if(uK2.w>1.5) ch*=mix(1.,.80,u);
  float tw=-.10*u-.18*uFlap.y*u; float z=fw*S-(v-.24)*ch, cam=ch*.10*sin(v*3.14)*(1.-.5*u);
  return vec3(side*(q.x*S+uK.w*.55), q.y*S+cam+(v-.24)*ch*tw+uK.w*.35, z); }
vec3 body(float u,float v,float side){
  float th=v*6.28318, L=uK.w; float z,r;
  if(uK2.w<.5){ z=mix(.315,-.33,u); float hd=sqrt(max(1.-pow((u-.125)/.140,2.),0.)), bd=pow(max(1.-pow((u-.44)/(u<.44?.30:.58),2.),0.),.70); r=max(max(hd*.092,bd*.128),mix(.088,.0,smoothstep(.06,.40,abs(u-.22)*2.))); if(u<.03) r*=.93; r*=smoothstep(1.,.93,u); }
  else if(uK2.w<1.5){ z=mix(.42,-.36,u); r=L*pow(max(sin(pow(u,.86)*3.14159),0.),.85)*(1.-.30*smoothstep(.22,.10,u)); if(u<.05) r=L*.10*u/.05; }
  else { z=mix(.86,-.92,u); float b=smoothstep(.30,.46,u)*smoothstep(.72,.52,u); r=.020+.105*b+.022*smoothstep(.035,.06,u)*smoothstep(.12,.085,u); if(u<.045) r=.010*u/.045+.002; if(u>.68) r=mix(r,.012,smoothstep(.68,.76,u)); }
  return vec3(cos(th)*r,sin(th)*r*.92+(uK2.w>1.5?-.02*sin(u*3.14):0.),z); }
vec3 tail(float u,float v){ float w=(u-.5)*2.; float len=uK2.z; float sp=mix(.26,.62,v); float e=1.-.16*w*w; return vec3(w*sp*len*.62, .012-.05*v*len, -.24-v*len*e); }
vec3 at(vec4 a){ return a.x<.5?wing(a.y,a.z,a.w):(a.x<1.5?body(a.z,a.w,0.):tail(a.z,a.w)); }
void main(){
  vec3 p=at(a), e1=at(vec4(a.xy,a.z+.01,a.w))-p, e2=at(vec4(a.xy,a.z,a.w+.01))-p; vec3 n=normalize(cross(e1,e2)+1e-7); if(a.x<.5) n*=-a.y; if(a.x>.5&&a.x<1.5) n=normalize(vec3(p.xy,.0)+vec3(0,0,1e-4));
  float cy=cos(uPose.x),sy=sin(uPose.x),cp=cos(uPose.y),sp=sin(uPose.y),cr=cos(uPose.z),sr=sin(uPose.z),cv=cos(uFlap.w),sv=sin(uFlap.w);
  mat3 R=mat3(1,0,0, 0,cv,sv, 0,-sv,cv)*mat3(cy,0,-sy, 0,1,0, sy,0,cy)*mat3(1,0,0, 0,cp,sp, 0,-sp,cp)*mat3(cr,sr,0, -sr,cr,0, 0,0,1);
  vec3 w=R*p; vN=R*n; vP=a; gl_Position=vec4(w.xy/uR,-w.z/uR*.5,1.); }`;
const BFS = `#version 300 es
precision highp float; in vec3 vN; in vec4 vP; out vec4 o; uniform vec4 uK,uK2; uniform vec3 uAmb,uSunC,uSunD,uRim,uMoonC,uMoonD,uHazeC; uniform float uNight,uSat,uHazeA;
${COMMON}
vec3 owl(float u,float v){ float a=abs(fract(v-.25+.5)-.5)*2.;            // 0 crown, 1 chin
  vec3 c=mix(vec3(.40,.30,.19),vec3(.66,.56,.42),smoothstep(.45,.95,a)); float st=vnoise(vec2(u*44.,v*70.)); c*=.55+.75*st; if(u>.25) c*=mix(1.,.62,smoothstep(.62,.72,vnoise(vec2(u*16.,v*90.)))*smoothstep(.3,.7,a));
  float face=smoothstep(.105,.085,u); c=mix(c,vec3(.50,.40,.28),face*.6); c=mix(c,vec3(.14,.10,.07),smoothstep(.085,.10,u)*smoothstep(.125,.108,u)*.6);
  vec2 e=vec2((a-.42)*2.2,(u-.052)*16.); float d=length(e); c=mix(c,vec3(.04,.03,.02),smoothstep(.30,.16,d)*.9); return c; }
void main(){
  float u=vP.z,v=vP.w; vec3 al; bool top=gl_FrontFacing;
  if(vP.x<.5){
    float tip=smoothstep(.62,.80,u); float nF=mix(9.,6.,tip); 
    if(uK.z>.2&&u>.66){ float f=(1.-v)*6.+ (u-.66)*1.5; float slot=abs(fract(f)-.5)*2.; float deep=smoothstep(.70,1.,u)*uK.z; if(slot>1.-.62*deep) discard; float over=1.-abs(v-.42)*1.25; if(u>.80+.20*over) discard; }
    float sc=abs(fract(u*17.)-.5)*2.; if(v>.94+.06*(1.-sc*sc)) discard;
    float quill=smoothstep(.30,.55,v); float bar=sin(v*24.+sin(u*17.*6.28)*.35);
    vec3 cov=uK2.w<.5?vec3(.42,.32,.21):(uK2.w<1.5?vec3(.17,.115,.07):vec3(.44,.45,.46)), fl=uK2.w<.5?vec3(.52,.41,.28):(uK2.w<1.5?vec3(.115,.085,.06):vec3(.38,.39,.40)); if(uK2.w>1.5) fl=mix(fl,vec3(.05),smoothstep(.45,.6,u)+smoothstep(.78,.9,v));
    al=mix(cov,fl,quill); if(uK2.w<.5) al*=mix(1.,.50,smoothstep(.0,.8,bar)*quill)*(.72+.5*vnoise(vec2(u*60.,v*22.))); else al*=.82+.34*vnoise(vec2(u*50.,v*14.)); al*=1.-.22*smoothstep(.75,1.,sc)*quill;
  } else if(vP.x<1.5){ al=uK2.w<.5?owl(u,v):(uK2.w<1.5?mix(vec3(.34,.22,.10),vec3(.15,.10,.06),smoothstep(.12,.32,u)):mix(vec3(.10),vec3(.45),smoothstep(.10,.34,u))); if(uK2.w>1.5&&u>.72) al=vec3(.07); }
  else { float sc=abs(fract(u*6.)-.5)*2.; if(v>.95+.05*(1.-sc*sc)) discard; al=uK2.w<.5?vec3(.46,.36,.24)*(sin(v*20.)>.2?.55:1.):(uK2.w<1.5?vec3(.13,.095,.065):vec3(.30)); }
  if(uK2.w>1.1&&uK2.w<1.5){ al=vP.x<.5?mix(vec3(.60,.63,.66),vec3(.10),smoothstep(.80,.92,u)):vec3(.90,.90,.88); if(vP.x>.5&&vP.x<1.5&&u<.06) al=vec3(.85,.58,.16); }
  al*=.62; al=mix(al,dot(al,LW)*vec3(.80,.98,1.22),uNight*.55); vec3 n=normalize(vN); if(n.z<0.&&vP.x!=1.) n=-n; float up=n.y*.5+.5;
  float thin=vP.x<.5?.35:0.; float ds=max(dot(n,uSunD)*.7+.3,0.)+thin*max(-uSunD.z,0.)*.5, dm=max(dot(n,uMoonD)*.7+.3,0.);
  float rim=pow(1.-abs(n.z),2.4); vec3 c=al*(uAmb*mix(.42,1.08,up)*(1.+.7*uNight)+uSunC*ds+uMoonC*dm)+rim*uRim*.30*up; c=mix(c,uHazeC,uHazeA); float g=dot(c,LW); c=max(mix(vec3(g),c,uSat),0.); c=mix(c,.62+.38*(1.-exp(-(c-.62)/.38)),step(.62,c)); o=vec4(c,1.); }`;

export class Wildlife {
  constructor(stage) {
    this.s = stage; const gl = (this.gl = stage.gl); this.kind = {}; this.wait = {};
    this.body = stage.program(VS, FS); this.quad = stage.program(QVS, QFS); this.shade = stage.program(QVS, SFS); this.puff = stage.program(QVS, PFS); this.bird = stage.program(BVS, BFS); this.line = stage.program(LVS, LFS); this.lamp = stage.program(QVS, GFS); this.hull = stage.program(FVS, FFS); this.foam = stage.program(FVS, WFS); this.birdMesh();
    this.fbo = gl.createFramebuffer(); this.tex = gl.createTexture(); this.depth = gl.createRenderbuffer(); this.size = [0, 0];
  }
  async load(name) {
    if (this.kind[name]) return this.kind[name];
    if (name === "ferry") return (this.wait.ferry ??= this.s.image("city/ferry.webp", { srgb: true }).then((texture) => (this.kind.ferry = { texture })));
    return (this.wait[name] ??= (async () => {
      const gl = this.gl, url = (f) => new URL(f, import.meta.url);
      this.meta = this.meta ?? await (await fetch(url("animals.json"))).json();
      const m = this.meta[name], b = await (await fetch(url(name + ".bin"))).arrayBuffer();
      const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(b, 0, m.io), gl.STATIC_DRAW);
      const at = (i, n, t, norm, off) => { gl.enableVertexAttribArray(i); norm === null ? gl.vertexAttribIPointer(i, n, t, m.stride, off) : gl.vertexAttribPointer(i, n, t, norm, m.stride, off); };
      at(0, 3, gl.UNSIGNED_SHORT, true, 0); at(1, 2, gl.UNSIGNED_BYTE, true, 6); at(2, 3, gl.BYTE, true, 8); at(3, 4, gl.UNSIGNED_BYTE, null, 12); at(4, 4, gl.UNSIGNED_BYTE, true, 16); at(5, 4, gl.UNSIGNED_BYTE, true, 20);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(b, m.io, m.tris * 3), gl.STATIC_DRAW); gl.bindVertexArray(null);
      const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, m.bones * 3, m.frames, 0, gl.RGBA, gl.HALF_FLOAT, new Uint16Array(b, m.mo, m.bones * 12 * m.frames));
      for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST);
      return (this.kind[name] = { ...m, vao, bones: t });
    })());
  }
  rows(m, clip, t) { const c = m.clips[clip], f = t * c.fps, i = Math.floor(f), a = f - i, n = c.count, k = (v) => (c.loop ? ((v % n) + n) % n : Math.min(Math.max(v, 0), n - 1)); return [c.start + k(i), c.start + k(i + 1), 1 - a, a]; }
  target(w, h) {
    const gl = this.gl; if (this.size[0] >= w && this.size[1] >= h) return; const W = Math.max(w, this.size[0]), H = Math.max(h, this.size[1]); this.size = [W, H];
    gl.bindTexture(gl.TEXTURE_2D, this.tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.SRGB8_ALPHA8, W, H, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.bindRenderbuffer(gl.RENDERBUFFER, this.depth); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, W, H);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.tex, 0); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, this.depth);
  }
  begin(w, h) {
    const gl = this.gl; this.target(w, h); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo); gl.viewport(0, 0, w, h); gl.disable(gl.SCISSOR_TEST); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  }
  light(u, L, env, haze) {
    const gl = this.gl; gl.uniform3fv(u.uAmb, L.amb); gl.uniform3fv(u.uSunC, env.sunC); gl.uniform3fv(u.uSunD, env.sunDir); gl.uniform3fv(u.uMoonC, env.moonC); gl.uniform3fv(u.uMoonD, env.moonDir); gl.uniform3fv(u.uRim, env.rim); gl.uniform3fv(u.uHazeC, env.haze); gl.uniform1f(u.uHazeA, haze || 0); gl.uniform1f(u.uNight, L.night); gl.uniform1f(u.uSat, L.sat);
  }
  rect(u, W, H, x, y, w, h) { const gl = this.gl; gl.uniform2f(u.uRes, W, H); gl.uniform4f(u.uRect, x, y, w, h); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
  into(out, W, H) { const gl = this.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, out); gl.viewport(0, 0, W, H); gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.bindVertexArray(this.s.empty); }
  place(out, W, H, x, y, box, w, h, alpha, grass) {
    const gl = this.gl, { p, u } = this.quad; gl.useProgram(p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tex); gl.uniform1i(u.t, 0); gl.uniform2f(u.uUse, w / this.size[0], h / this.size[1]); gl.uniform1f(u.uA, alpha); gl.uniform4f(u.uGrass, -box[1], grass, Math.max(1, W / 1500), 0); gl.uniform2f(u.uTexel, 1 / this.size[0], 1 / this.size[1]); this.rect(u, W, H, x + box[0], y + box[1], box[2], box[3]);
  }
  // Where a standing animal meets the ground, and how many pixels one metre takes there.
  spot(x, y, cov, W) { const [s, fx, hy, asp] = cov, g = this.s.geo, X = (x - fx) * s + W / 2, Y = hy + (y - g.horizon) * (s / asp), focal = s * g.f, dist = focal / Math.max(g.metre(y) * s, 0.1); return { X, Y, focal, dist, metre: focal / dist }; }
  // a: { kind, x, y (photo position of the feet), yaw (degrees, 0 faces us, 90 faces right), clip, t, from, fromT, blend, alpha, grass, haze }
  animal(a, L, cov, out, W, H, env) {
    const m = this.kind[a.kind]; if (!m) return; const gl = this.gl, { X, Y, focal, dist, metre } = this.spot(a.x, a.y, cov, W), size = m.scale * (a.size || 1), k = metre * size, yaw = (a.yaw * Math.PI) / 180;
    const reach = Math.max(-m.lo[2], m.hi[2], m.hi[0]) + 0.5, box = [-reach * k, -(m.hi[1] * 1.22 + 0.2) * k, 2 * reach * k, (m.hi[1] * 1.22 + 0.55) * k], q = Math.min(2, 1400 / box[2]), w = Math.ceil(box[2] * q), h = Math.ceil(box[3] * q);
    this.begin(w, h); const { p, u } = this.body; gl.useProgram(p); gl.bindVertexArray(m.vao); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, m.bones); gl.uniform1i(u.tBones, 0);
    const b = a.from && a.blend < 1 ? a.blend : 1, r = this.rows(m, a.clip, a.t), f = a.from ? this.rows(m, a.from, a.fromT) : r;
    gl.uniform4i(u.uRow, r[0], r[1], f[0], f[1]); gl.uniform4f(u.uRowW, r[2] * b, r[3] * b, f[2] * (1 - b), f[3] * (1 - b));
    gl.uniform2f(u.uYaw, Math.cos(yaw), Math.sin(yaw)); gl.uniform3fv(u.uLo, m.lo); gl.uniform3f(u.uSpan, m.hi[0] - m.lo[0], m.hi[1] - m.lo[1], m.hi[2] - m.lo[2]);
    gl.uniform1f(u.uFur, m.fur); gl.uniform1f(u.uScale, size); gl.uniform1f(u.uJaw, a.jaw || 0); gl.uniform4f(u.uCam, 1.7, dist, focal, 0); gl.uniform4fv(u.uBox, box); this.light(u, L, env, a.haze); const lift = 1 + (((this.s.geo.floor ? PALE[a.kind] : null) ?? NIGHT[a.kind] ?? 1) - 1) * L.night; gl.uniform3fv(u.uCoat, (a.coat || [1, 1, 1]).map((v) => v * lift));
    gl.uniform1f(u.uShells, 0); gl.drawElements(gl.TRIANGLES, m.tris * 3, gl.UNSIGNED_SHORT, 0); const n = k > 16 ? SHELLS : 9; gl.uniform1f(u.uShells, n); gl.drawElementsInstanced(gl.TRIANGLES, m.tris * 3, gl.UNSIGNED_SHORT, 0, n + 1);
    this.into(out, W, H); const al = a.alpha ?? 1, len = (m.hi[2] - m.lo[2]) * 0.5 * k, sw = len * (0.35 + 0.65 * Math.abs(Math.sin(yaw))) * 1.1, sh = Math.max(len * 0.17, 2);
    { const { p, u } = this.shade; gl.useProgram(p); gl.uniform1f(u.uA, 0.44 * al); this.rect(u, W, H, X - sw, Y - sh * 0.9, sw * 2, sh * 2); }
    this.place(out, W, H, X, Y, box, w, h, al, (a.grass ?? 0.72) * k); gl.disable(gl.BLEND);
  }
  // Breath in the cold: parts are [x, y, radius, alpha, seed] in pixels.
  breath(parts, colour, out, W, H) { const gl = this.gl; this.into(out, W, H); const { p, u } = this.puff; gl.useProgram(p); gl.uniform3fv(u.uC, colour); for (const [x, y, r, a, k] of parts) { gl.uniform2f(u.uP, k, k * 1.7); gl.uniform1f(u.uA, a); this.rect(u, W, H, x - r, y - r, r * 2, r * 2); } gl.disable(gl.BLEND); }
  streak(x0, y0, x1, y1, width, rgb, a, out, W, H) { const gl = this.gl, { p, u } = this.line; this.into(out, W, H); gl.blendFunc(gl.ONE, gl.ONE); gl.useProgram(p); gl.uniform4f(u.uL, x0, y0, x1, y1); gl.uniform2f(u.uRes, W, H); gl.uniform1f(u.uW, width); gl.uniform4f(u.uC, ...rgb, a); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.disable(gl.BLEND); }
  glows(list, out, W, H) { const gl = this.gl, { p, u } = this.lamp; this.into(out, W, H); gl.blendFunc(gl.ONE, gl.ONE); gl.useProgram(p); for (const { x, y, r, colour, a } of list) { gl.uniform3fv(u.uC, colour); gl.uniform1f(u.uA, a); this.rect(u, W, H, x - r * 2.4, y - r * 2.4, r * 4.8, r * 4.8); } gl.disable(gl.BLEND); }
  // b: { x, y (where the middle of the hull meets the water), metre (pixels per metre), way, t }
  boat(b, light, env, lamps, out, W, H) {
    const { gl } = this, w = 38 * b.metre, h = 38 * 0.401 * b.metre * 0.918; this.into(out, W, H);
    const draw = ({ p, u }, x, y, wide, tall, under) => { gl.useProgram(p); gl.uniform2f(u.uRes, W, H); gl.uniform4f(u.uRect, x, y, wide, tall); gl.uniform4f(u.uB, b.way, lamps, b.t, under); if (u.uSat) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.kind.ferry.texture); gl.uniform1i(u.t, 0); gl.uniform3fv(u.uAmb, light.amb); gl.uniform3fv(u.uSunC, light.sun); gl.uniform1f(u.uSat, light.sat); } else gl.uniform3fv(u.uC, light.amb.map((v, i) => (v + light.sun[i]) * 0.62)); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };
    const left = b.x - w / 2; draw(this.hull, left, b.y, w, h * 1.5, 1); draw(this.hull, left, b.y - h, w, h, 0);
    draw(this.foam, b.way > 0 ? left - w * 0.9 : left + w * 0.86, b.y - b.metre * 0.9, w * 1.04, b.metre * 3.2, 0.42); gl.disable(gl.BLEND);
  }
  birdMesh() {
    const gl = this.gl, v = [], f = []; const grid = (part, side, nu, nv) => { const o = v.length / 4; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) v.push(part, side, i / nu, j / nv); for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = o + i * (nv + 1) + j, b = a + nv + 1; f.push(a, b, a + 1, a + 1, b, b + 1); } };
    grid(0, 1, 26, 8); grid(0, -1, 26, 8); grid(1, 0, 26, 16); grid(2, 0, 12, 6); this.nBird = f.length;
    this.birdVao = gl.createVertexArray(); gl.bindVertexArray(this.birdVao); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(f), gl.STATIC_DRAW); gl.bindVertexArray(null);
  }
  // b: { kind: owl | eagle | crane, px, py (pixels), metre (pixels per metre), yaw, pitch, roll, view (degrees above us), flap (-1..1 wing height), fold, alpha, haze }
  fly(b, L, out, W, H, env) {
    const gl = this.gl, K = BIRDS[b.kind], r = K.span * 0.5 * b.metre * 1.18, box = [-r, -r, 2 * r, 2 * r], q = r < 24 ? 4 : Math.min(2, 1200 / (2 * r)), w = Math.ceil(2 * r * q), rad = Math.PI / 180;
    this.begin(w, w); const { p, u } = this.bird; gl.useProgram(p); gl.bindVertexArray(this.birdVao); gl.uniform4f(u.uK, K.span * 0.5, K.chord, K.fingers, K.body); gl.uniform4f(u.uK2, K.neck, K.legs, K.tail, K.id); gl.uniform3f(u.uPose, b.yaw * rad, (b.pitch || 0) * rad, (b.roll || 0) * rad); gl.uniform4f(u.uFlap, b.flap || 0, b.wrist || 0, b.fold || 0, (b.view || 0) * rad); gl.uniform1f(u.uR, r / b.metre); this.light(u, b.dark ? { ...L, amb: L.amb.map((v) => v * 0.16) } : L, b.dark ? { ...env, sunC: env.sunC.map((v) => v * 0.16) } : env, b.haze);
    gl.drawElements(gl.TRIANGLES, this.nBird, gl.UNSIGNED_SHORT, 0); this.into(out, W, H); this.place(out, W, H, b.px, b.py, box, w, w, b.alpha ?? 1, 0); gl.disable(gl.BLEND);
  }
}
