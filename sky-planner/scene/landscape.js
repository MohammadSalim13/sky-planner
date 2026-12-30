// The landscape: one real photograph, relit by a physically computed sky. Each place adds its own part.
export const VERT = `#version 300 es
precision highp float; out vec2 uv;
void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); uv=p; gl_Position=vec4(p*2.-1.,0.,1.); }`;

export const COMMON = `
const vec3 LW=vec3(.2126,.7152,.0722);
float hash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float vnoise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
vec3 enc(vec3 c){ c=clamp(c,0.,1.); return mix(c*12.92,1.055*pow(max(c,1e-5),vec3(1./2.4))-.055,step(.0031308,c)); }
vec3 dec(vec3 c){ return mix(c/12.92,pow((max(c,0.)+.055)/1.055,vec3(2.4)),step(.04045,c)); }
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<4;i++){ s+=a*vnoise(p); p=mat2(1.6,1.2,-1.2,1.6)*p; a*=.5; } return s; }
`;

export const FRAG = (name) => `#version 300 es
#define ${name.toUpperCase()}
precision highp float; precision highp sampler3D;
in vec2 uv; out vec4 o;
uniform vec2 uRes; uniform vec4 uCover;           // s (px per photo width), focus x, horizon y (px from top), aspect
uniform float uTime;                               // seconds, for water and mist
uniform sampler2D tLand,tMask,tRipple,tCloud,tBase; uniform sampler3D tSky;
uniform vec4 uGeo;                                 // y0, horizon, focal, the row where the sky's colours begin
uniform vec2 uClouds;                              // the rows the clouds stand between: first, height
uniform vec3 uSun;                                 // photo x, photo y, altitude index in the sky table (0..1)
uniform float uSunK;                               // sky brightness from the sun
uniform vec3 uSunTint; uniform float uDisc;        // colour and strength of the visible disc
uniform vec4 uMoon;                                // photo x, photo y, altitude index, sky brightness from the moon
uniform vec3 uNightHi,uNightLo;                    // the sky's own glow after dark
uniform vec3 uLand,uMount,uDirect;                 // ambient on the meadow, on the mountains, direct light
uniform float uFlat;                               // 0 the photo's own light, 1 evenly lit
uniform vec3 uCloudLit,uCloudAmb; uniform float uCloudX,uCloudAmt;
uniform vec3 uHaze;                               // strength, share of high sky in its colour, saturation
uniform float uMist,uNight,uTwi; uniform float uGlitter,uMoonGlitter; uniform vec3 uMoonTint;
uniform float uSat;
uniform sampler2D tMoon; uniform vec4 uMoonDisc;     // radius, phase (radians), tilt, strength
uniform vec3 uStars;                               // sidereal time, latitude, strength of the night sky
uniform float uFlow,uCloud2;                       // seconds as the wind counts them, for water, mist and smoke; a second layer of loose clouds
uniform vec4 uDeck;                                // the closed cover: how much, how dark, and how far the wind has carried it
uniform vec3 uDeckC;                               // its colour, seen from below
uniform sampler2D tSnow;                           // the ground in winter: in which order it turns white, and below that how its snow looks
uniform vec4 uAir;                                 // fog, drops on the water, wet ground, snow on the ground
uniform vec4 uStorm;                               // lightning: strength and column; wind on the water; dirty air
#ifdef CITY
#define CLOUDS_END .86
#else
#define CLOUDS_END 1.
#endif
#ifndef LAKE
uniform sampler2D tLights,tSwitch;                 // what every window gives, and when it is switched on
uniform vec4 uLights;                              // share switched on, share gone to bed, brightness, glow of the town in the air
#endif
#ifdef VALLEY
uniform sampler2D tHill,tHillSnow;                 // the near hill, and the same in winter
uniform vec4 uFort,uHill;                          // where the fortress and the hill are: left, top, width, height
uniform vec2 uWind;                                // strength on the hill, and which side the hill is on
#endif
${COMMON}
vec3 skyAt(float elev,float daz,float alt){           // degrees
  float y=pow(clamp((elev+2.)/47.,0.,1.),1./1.7), x=pow(clamp(daz/180.,0.,1.),1./1.8);
  return texture(tSky,vec3((x*23.+.5)/24.,(y*39.+.5)/40.,(alt*31.+.5)/32.)).rgb;
}
vec3 cover(float h){ return uDeckC*mix(mix(.92,1.06,h),mix(1.34,.78,h),uDeck.y); }   // a thin cover is brightest overhead, a heavy one at the horizon
vec3 air(vec2 p,float elev,float az){
  float sa=degrees(atan((uSun.x-.5)/uGeo.z)), ma=degrees(atan((uMoon.x-.5)/uGeo.z));
  vec3 c=skyAt(elev,abs(az-sa),uSun.z)*uSunK;
  c+=skyAt(elev,abs(az-ma),uMoon.z)*uMoon.w;
  float h=clamp(elev/28.,0.,1.);
  c*=mix(vec3(.93,1.035,.99),mix(vec3(1.04,.97,.95),vec3(.70,.98,1.30),pow(h,.6)),uTwi);   // the blue hour
  c+=mix(uNightLo,uNightHi,pow(h,.55));
  return c;
}
vec3 sky(vec2 p,float elev,float az){ return mix(air(p,elev,az),cover(clamp(elev/28.,0.,1.)),uDeck.x); }
const vec3 SNOW=vec3(.90,.945,1.03);
vec2 winter(sampler2D t,vec2 u){ u=clamp(u,.0015,.9985); float s=texture(t,vec2(u.x*.5,.66667+u.y*.33333)).r; return vec2(texture(t,vec2(u.x,u.y*.66667)).r*1.25,s*s); }
// The closed cover is a ceiling: its folds get small and flat towards the horizon. Gives its light and how much of the sky it hides.
vec2 ceiling(float elev,float az){
  float z=1./(sin(radians(max(elev,0.)))+.085); vec2 q=vec2(tan(radians(az))*z*1.15,z*1.3)+uDeck.zw;
  float a=fbm(q*.40+3.), b=fbm(q*.98+vec2(a*2.1,-a*1.3)+9.), d=fbm(q*2.5+vec2(b*1.8,a)+21.), n=smoothstep(.24,.70,a*.48+b*.36+d*.16);
  float fold=(n-.5)*mix(.36,.74,uDeck.y)*exp(-z*.095)*(1.-.85*uAir.x*uAir.x), open=(1.-uDeck.x)*1.45-.30;
  return vec2(1.-fold,smoothstep(open-.18,open+.28,n));
}
// The Milky Way where it really is: this pixel's direction, turned into the galaxy's own coordinates.
vec3 galaxy(float az,float elev){
  float A=radians(az), h=radians(elev), sl=sin(uStars.y), cl=cos(uStars.y);
  float sd=sl*sin(h)-cl*cos(h)*cos(A), H=atan(sin(A),cos(A)*sl+tan(h)*cl), ra=uStars.x-H, cd=sqrt(max(1.-sd*sd,0.));
  vec3 e=vec3(cd*cos(ra),cd*sin(ra),sd);
  float b=degrees(asin(clamp(dot(e,vec3(-.86766615,-.19807637,.45598378)),-1.,1.))), l=degrees(atan(dot(e,vec3(.49410943,-.44482963,.74698224)),dot(e,vec3(-.05487556,-.87343709,-.48383502))));
  float n=fbm(vec2(l*.055,b*.15)+3.7), m=fbm(vec2(l*.15,b*.40)+n*1.5+11.), fine=fbm(vec2(l*.80,b*1.15)+m*2.);
  float bulge=exp(-l*l/2400.), wide=mix(7.5,11.,bulge), band=exp(-b*b/(wide*wide))*.78+exp(-b*b/420.)*.26;
  float rift=smoothstep(.49,.70,m+.12*(fine-.4))*exp(-(b-1.)*(b-1.)/(20.+26.*bulge));
  float glow=band*(.42+.95*bulge)*(.58+.70*n)*(.60+.80*fine)*(1.-.80*rift);
  // countless faint stars, thicker where the galaxy is
  vec2 q=vec2(l*cos(radians(b)),b)/.17, k=floor(q); vec2 o2=vec2(hash(k+7.1),hash(k+3.3))*.7+.15; float r=hash(k+vec2(19.,5.)), chance=.055+.34*band*(1.-.7*rift); vec2 dq=(fract(q)-o2)*uCover.x*.0041;
  float dust=step(r,chance)*pow(1.-r/chance,3.5)*exp(-dot(dq,dq)*1.15);
  vec3 tint=mix(vec3(.62,.74,1.),vec3(1.,.85,.68),clamp(bulge*1.15*exp(-b*b/110.),0.,1.));
  return (tint*glow+mix(vec3(.80,.88,1.),vec3(1.,.90,.78),hash(k+2.))*dust*3.4)*smoothstep(.5,13.,elev);
}
void main(){
  vec2 px=vec2(uv.x,1.-uv.y)*uRes; float s=uCover.x, asp=uCover.w;
  vec2 p=vec2((px.x-uRes.x*.5)/s+uCover.y, uGeo.y+(px.y-uCover.z)/(s/asp));
  float az=degrees(atan((p.x-.5)/uGeo.z)), elev=degrees(atan((uGeo.y-p.y)/asp/uGeo.z*cos(radians(az)))), high=degrees(atan((uGeo.w-p.y)/asp/uGeo.z*cos(radians(az))));
  // ---- sky
#ifdef CITY
  float up_=max(high,0.); high=up_+3.4*exp(-up_/7.);                                     // over a town the lowest sky is dust and haze, never pure orange
#endif
  vec3 c=air(p,max(high,-.5),az);
#ifdef VALLEY
  c=mix(c,vec3(dot(c,LW))*vec3(1.14,1.,.78),exp(-max(high,0.)/6.)*.45*uFlat*(1.-uNight));   // mountain air: gold at the horizon, never lemon
#endif
#ifdef CITY
  float dust=exp(-up_/6.)*.42*(1.-uNight); c=mix(c,vec3(dot(c,LW))*vec3(1.10,1.,.90),dust);
  vec3 town=vec3(.090,.050,.024)*uLights.w;                                             // its lamps in the air: warm at the roofs, clean navy above
  c*=mix(vec3(1.),vec3(.80,.62,.46),uNight*exp(-up_/14.)); c+=town*exp(-up_/6.5);
  // dirty air lies over the town in a brown layer, with cleaner sky above it
  float grime=uStorm.w, layer=0.; vec3 dirt=vec3(0.);
  if(grime>0.){
    float edge=mix(8.,15.,grime); layer=1.-smoothstep(edge*.35,edge*1.75,elev+1.1*sin(az*.085+1.)+.6*sin(az*.21+2.));
    dirt=sky(p,2.5,az); dirt=dot(dirt,LW)*mix(vec3(1.08,1.,.84),vec3(1.10,.94,.66),grime)*mix(.98,.80,grime)+town*(.7+1.5*grime);
    c=mix(c,vec3(dot(c,LW))*vec3(1.03,1.,.94),.42*grime); c=mix(c,dirt,layer*min(.97,grime*1.5)); }
#endif
  vec2 lid=vec2(1.); if(uDeck.x>0.) lid=ceiling(elev,az);
  if(uStars.z>.01&&elev>.5) c+=galaxy(az,elev)*uStars.z*vec3(.060,.064,.076);
  // ---- the moon, with its true phase and tilt
  if(uMoonDisc.w>0.){
    vec2 q=(p-uMoon.xy)*vec2(1.,1./asp)/uMoonDisc.x; float md=length(q);
    c+=uMoonTint*uMoonDisc.w*(.030*exp(-md*.55)+.012*exp(-md*.16));
    if(md<1.06){ float ct=cos(uMoonDisc.z),st=sin(uMoonDisc.z); vec2 m=mat2(ct,st,-st,ct)*q; float z=sqrt(max(1.-dot(m,m),0.));
      vec3 n=vec3(m.x,-m.y,z), l=vec3(sin(uMoonDisc.y),0.,-cos(uMoonDisc.y)); float lit=smoothstep(-.03,.16,dot(n,l)); vec3 tx=texture(tMoon,vec2(m.x*.5+.5,m.y*.5+.5)).rgb;
      vec3 face=tx*(lit*1.75+.012)*mix(vec3(1.),uMoonTint/max(max(uMoonTint.r,uMoonTint.g),uMoonTint.b),.75); float a=smoothstep(1.03,.97,md); c=mix(c,c*mix(1.,.9,uNight)+face*uMoonDisc.w,a); }
  }
  // ---- clouds: real ones, lit by the hour
  vec2 cu=vec2(p.x/.88+uCloudX,(p.y-uClouds.x)/uClouds.y); vec4 cl=texture(tCloud,cu);
  float ca=clamp(cl.r*uCloudAmt,0.,1.)*smoothstep(-.04,.12,cu.y)*smoothstep(CLOUDS_END,CLOUDS_END-.16,cu.y); float cs=cl.g*1.1;
  vec2 toSun=(p-uSun.xy)*vec2(1.,1./asp); float sd=length(toSun);
  vec3 cc=uCloudAmb*(.62+.38*cs)+uCloudLit*cs*(1.+.9*exp(-sd*sd*14.));
#ifdef CITY
  cc+=(mix(uNightLo,uNightHi,.35)*.75+town*1.5*exp(-up_/13.))*uNight;                       // a lit town lights its clouds from below
#endif
  c=mix(c,cc,ca*.96);
  if(uCloud2>0.){ vec2 c2=vec2(.31-p.x/.66+uCloudX*1.6,(p.y-uClouds.x)/uClouds.y*.90+.07); vec4 k=texture(tCloud,c2);
    float a2=clamp(k.r*uCloud2,0.,1.)*smoothstep(-.04,.12,c2.y)*smoothstep(CLOUDS_END,CLOUDS_END-.16,c2.y), s2=k.g*1.1; c=mix(c,uCloudAmb*(.62+.38*s2)+uCloudLit*s2*(1.+.9*exp(-sd*sd*14.)),a2*.94); ca=max(ca,a2); }
  if(uDeck.x>0.){
    vec3 roof=cover(clamp(elev/28.,0.,1.))*lid.x;
    if(uStorm.x>0.) roof+=vec3(.50,.55,.74)*uStorm.x*(.10+.62*exp(-pow((p.x-uStorm.y)/.20,2.)-pow((elev-13.)/13.,2.)))*(.35+.95*lid.x*lid.x*.6);   // lightning inside the clouds
    c=mix(c,roof,lid.y); ca=max(ca,lid.y); }
#ifdef CITY
  c+=uSunTint*uDisc*grime*(.16*exp(-sd*7.)+.10*exp(-sd*2.6));                               // a pale sun with a wide halo
#endif
  // ---- the sun itself
  if(uDisc>0.){ float r=.0062; float d=exp(-pow(sd/(r*.64),2.)); c+=mix(uSunTint,vec3(1.,.93,.80),.45)*uDisc*d*34.+uSunTint*uDisc*(.55*exp(-sd*42.)+.10*exp(-sd*11.)+.9*exp(-sd*150.))*(1.-ca*.55); }
  vec3 fogC=vec3(0.);
  if(uAir.x>0.){
    fogC=mix(sky(p,1.,az),sky(p,9.,az),.45); fogC=mix(vec3(dot(fogC,LW)),fogC,.7);
#ifdef CITY
    fogC+=town*.8;
#endif
    c=mix(c,fogC,min(1.,uAir.x*1.3)*exp(-max(elev,0.)/(3.5+42.*uAir.x*uAir.x))); }
  vec3 skyc=c;
  // ---- land
  vec2 lu=vec2(p.x,(p.y-uGeo.x)/(1.-uGeo.x)); 
#ifdef LAKE
  // ---- wind in the meadow: gusts roll over the grass and lay it down
  float blow=0.; { float zr=p.y-uGeo.y; if(uStorm.z>.02&&zr>.03){ float Zs=1.722/zr, near=smoothstep(.03,.15,zr); vec2 g=vec2((p.x-.5)*Zs/uGeo.z,Zs); float w=uFlow;
    blow=smoothstep(.34,.80,vnoise(vec2(g.x*.34-w*.62,g.y*.20+w*.05))*.72+vnoise(vec2(g.x*1.1-w*1.5,g.y*.6))*.28)*near*uStorm.z;
    lu.x+=(blow*1.5+(vnoise(vec2(p.x*230.+w*2.2,p.y*110.))-.5)*(.5+1.6*blow)*uStorm.z)*.00052*near; } }
#endif
  if(lu.y>-.02){
    vec4 L=texture(tLand,lu); vec3 M=texture(tMask,lu).rgb; float haze=M.r,water=M.g,base=texture(tBase,lu).r*8.-8.;
    vec3 J=L.rgb; float lum=max(dot(J,LW),2e-4), ld=log2(lum);
    float mount=smoothstep(.10,.22,haze); float ref=mix(-3.75,-3.3,mount);
    float nl=mix(ld, mix(base,ref,.80)+(ld-base)*.80, uFlat);
    vec3 F=J*exp2(nl-ld); F=mix(F,dot(F,LW)*vec3(.80,.98,1.22),uNight*.62);           // colour fades in the dark
#ifdef CITY
    // the photo's evening leaves the glass and the shore by day
    { float mauve=smoothstep(.02,.12,(min(J.r,J.b)-J.g)/max(J.g,1e-3)); F=mix(F,dot(F,LW)*vec3(.92,1.,.98)*.82,mauve*(1.-uFlat)); float gold=smoothstep(.08,.30,(J.r-J.b)/max(J.r,1e-3))*smoothstep(.16,.42,dot(J,LW)); F=mix(F,dot(F,LW)*vec3(.92,1.,1.10)*.86,gold*(1.-uFlat)); }
#endif
    float z=max(p.y-uGeo.y,0.);                                                            // rows below the horizon
    F*=mix(vec3(1.),vec3(.74,.77,.80),uAir.z*(1.-water)*(1.-mount*.6));                    // wet ground is darker
    if(uAir.w>0.&&water<.9){
      vec2 n=winter(tSnow,lu); float w=uAir.w, fine=clamp(ld-log2(max(dot(textureLod(tLand,lu,2.).rgb,LW),2e-4)),-.8,.8);
#ifdef LAKE
      F*=mix(vec3(1.),vec3(1.60,1.22,.80),w*smoothstep(.02,.10,z)); fine*=smoothstep(.02,.10,z);     // what still looks out of the snow is dry
#endif
#ifdef VALLEY
      F=mix(F,dot(F,LW)*vec3(.92,1.02,.96),.45*w)*mix(1.,.56,w); fine*=.5;
#endif
#ifdef VALLEY
      F=mix(F,n.y*SNOW,smoothstep(-.30,.22,w-n.x-.16*fine));
#else
      F=mix(F,n.y*SNOW,smoothstep(-.12,.12,w-n.x-.16*fine)*(1.-water));
#endif
    }
#ifdef LAKE
    F*=1.+(blow-.22*uStorm.z*smoothstep(.03,.15,z))*.34*(1.-water)*smoothstep(.0,.25,(J.g-J.b)/max(J.g,1e-3));
#endif
    vec3 amb=mix(uLand,uMount,mount); vec3 dir=uDirect*mix(1.,.95,mount);
    vec3 lit=F*(amb+dir);
    if(uStorm.x>0.) lit+=F*vec3(.62,.70,.95)*uStorm.x*(.22+.50*exp(-pow((p.x-uStorm.y)/.34,2.)));
    // air between us and the mountains takes the colour of the sky at the horizon
    vec3 lowSky=sky(p,2.2,az), highSky=sky(p,16.,az); vec3 hz=mix(lowSky,highSky,uHaze.y); hz=mix(vec3(dot(hz,LW)),hz,uHaze.z);
    lit=lit*(1.-haze*.34)+hz*haze*uHaze.x;
#ifdef CITY
    // ---- windows, one by one
    vec3 E=texture(tLights,lu).rgb;
    float on=1.;   // light on the border of two windows burns only while both do
    for(int i=0;i<5;i++){ vec2 nb=vec2(i==1?1.:i==2?-1.:0.,i==3?1.:i==4?-1.:0.)/vec2(textureSize(tSwitch,0)); float s5=texture(tSwitch,lu+nb).r, l5=fract(s5*7.13+.37); on=min(on,smoothstep(s5,s5+.012,uLights.x)*(s5<.045?1.:1.-smoothstep(l5,l5+.012,uLights.y))); }
    lit+=E*on*uLights.z*(1.-haze*.4);
    // ---- the river: the sky, the towers upside down, and long trails of light
    float deep=(p.y-uGeo.y)/(1.-uGeo.y);
    if(water>.004){
      float t=uFlow, k=clamp(deep*2.4,0.,1.), far=1./(deep+.045);
      vec2 q=vec2((p.x-.5)*2300.*mix(.32,.13,k),far*46.);
      float n1=vnoise(vec2(q.x*.55+t*.16,q.y*1.0-t*.75))-.5, n2=vnoise(vec2(q.x*1.7-t*.27,q.y*2.7+t*1.25))-.5, n3=vnoise(vec2(q.x*.12,q.y*.35-t*.10))-.5;
      float wave=n1*.9+n2*.6+n3*.5; wave*=1.+uStorm.z*.9; wave+=(vnoise(vec2(q.x*2.6,q.y*5.2-t*2.6))-.5)*(uStorm.z*.9+uAir.y*.8);
      float back=uGeo.y-(p.y-uGeo.y)*1.02-.004; float dy=wave*(.012+.030*k), dx=n2*(.0010+.0022*k);
      vec2 m=vec2(p.x+dx,(back-abs(dy)*1.3-uGeo.x)/(1.-uGeo.x));
      vec4 T=textureLod(tLand,m,1.6+k*1.5); float mh=textureLod(tMask,m,0.).r; vec3 low=mix(sky(p,3.+12.*k+wave*9.,az)+town*.8,dirt*.92,min(.95,grime*1.3));
      vec3 up=mix(low,T.rgb*(amb+dir)*.92*(1.-mh*.34)+low*mh*uHaze.x,T.a);
      vec3 trail=vec3(0.); for(int i=0;i<7;i++){ float f=float(i)/6.; trail+=textureLod(tLights,vec2(m.x,m.y-f*(.050+.10*k)-abs(n1)*.03),2.6).rgb*(1.-f*.72); }
      up=mix(up,low,max(.30*(1.-uNight),.34*uAir.y+.30*uStorm.z));                                                            // daylight on the water
      float grazing=mix(.86,.46,sqrt(k)); vec3 body=vec3(.030,.050,.058)*(amb+dir*.6);
      vec3 wc=mix(body,up,grazing)*(1.+wave*.30);
      wc+=trail*uLights.x*uLights.z*(.36-.10*uLights.y)*(.55+1.5*smoothstep(-.35,.75,wave));
      float gx=p.x-uSun.x, gm=p.x-uMoon.x, sp=smoothstep(.10,.72,wave+.25*hash(floor(px*.5)+floor(t*6.))), gw=.010+k*.030;
      wc+=uSunTint*uGlitter*exp(-gx*gx/(gw*gw))*(.05+sp*1.6)*.6+uMoonTint*uMoonGlitter*exp(-gm*gm/(gw*gw*.7))*(.05+sp*1.2)*.7;
      if(uStorm.x>0.) wc+=vec3(.50,.55,.74)*uStorm.x*(.05+.30*exp(-pow((p.x-uStorm.y)/.20,2.)))*(.7+.8*wave);
      lit=mix(lit,wc,water);
    }
#endif
#ifdef LAKE
    // ---- lake
    float t=uFlow, rip=texture(tRipple,lu).r*2.-1.; vec2 wq=vec2((p.x-.5)*s/uRes.x*90.,(p.y-uGeo.y)*900.);
    float w1=vnoise(vec2(wq.x*1.1+t*.22,wq.y*1.7-t*.55))+vnoise(vec2(wq.x*2.7-t*.31,wq.y*3.9-t*.9))*.6-.8;
    float wave=rip*1.4+w1*.35, chop=uStorm.z;
    if(chop>0.){ float gust=smoothstep(.35,.75,vnoise(vec2(p.x*5.-t*.10,z*26.+t*.05))); wave+=chop*((vnoise(vec2(wq.x*.8+t*.9,wq.y*1.15-t*2.1))-.5)*1.9+(gust-.4)*.55); }
    float depth=clamp((p.y-uGeo.y-.035)/.10,0.,1.);
    vec3 rf=mix(sky(p,5.,az),sky(p,20.,az),clamp(.42+wave*.30+depth*.35,0.,1.)); rf*=mix(.92,.72,depth)*(1.+rip*.22); rf*=mix(1.,.84+.17*wave,uDeck.x);                 // under a grey sky the waves show by their own dark sides
    // the mountains' dark reflection near the far shore
    float refl=smoothstep(.052,.0,p.y-uGeo.y-.035)*.0; rf*=1.-refl;
    vec3 wday=J*(amb+dir); vec3 wc=mix(rf,wday,.30*(1.-uFlat));
    float gx=(p.x-uSun.x), gm=(p.x-uMoon.x); float sp=smoothstep(.30,1.05,w1+rip*.8+.35*hash(floor(px*.5)+floor(t*6.))); 
    float gw=.012+depth*.05; wc+=uSunTint*uGlitter*exp(-gx*gx/(gw*gw))*(.10+sp*2.4);
    wc+=uMoonTint*uMoonGlitter*exp(-gm*gm/(gw*gw*.7))*(.05+sp*1.3);
    if(uAir.y>0.){                                                                        // rings where the drops fall; farther out only their glitter
      float Z=1.722/(z+.0014); vec2 g=vec2((p.x-.5)*Z/uGeo.z,Z)*1.5; float ring=0.;
      for(int i=0;i<3;i++){ vec2 h2=g*(1.+float(i)*.31)+float(i)*17.3, k2=floor(h2); float r1=hash(k2+float(i)*5.1), beat=uTime*(.85+r1*.5)+r1*9., age=fract(beat), r2=hash(k2+floor(beat)*3.7);
        vec2 at=vec2(hash(k2+r2*7.),hash(k2+r2*13.+2.))*.5+.25; float d=length(fract(h2)-at), R=age*.34; ring+=step(r2,uAir.y*.95)*sin((d-R)*62.)*exp(-pow((d-R)*13.,2.))*(1.-age)*smoothstep(.0,.08,age); }
      float seen=smoothstep(60.,14.,Z), grain=(hash(floor(vec2(px.x*.55,px.y*1.1))+floor(uTime*15.))-.5);
      wc*=1.+ring*.55*seen+grain*.16*uAir.y*(1.-seen*.7); wc=mix(wc,vec3(dot(wc,LW)),.18*uAir.y); }
    if(uStorm.x>0.) wc+=vec3(.50,.55,.74)*uStorm.x*(.06+.36*exp(-pow((p.x-uStorm.y)/.22,2.)))*(.75+.5*wave);
    wc*=1.-chop*.16;
    lit=mix(lit,wc,water);
#endif
#ifdef LAKE
    // ---- morning mist over the water and the far plain
    float my=(p.y-uGeo.y); float n=fbm(vec2(p.x*5.5+t*.0045,my*42.-t*.003))+.55*fbm(vec2(p.x*17.-t*.007,my*110.));
    float band=smoothstep(-.016,.016,my+.010*(n-.7))*smoothstep(.088,.018,my+.030*(n-.7)); float mi=uMist*band*smoothstep(.42,1.05,n);
    vec3 mc=mix(lowSky,highSky,.35); mc=mix(vec3(dot(mc,LW)),mc,.62); lit=mix(lit,mc*.94,clamp(mi*.72,0.,.72));
#endif
#ifdef VALLEY
    // ---- the fortress: torches that flicker all night, windows that light up and go dark one by one
    vec2 fu=(p-uFort.xy)/uFort.zw, fe=smoothstep(vec2(0.),vec2(.10),fu)*smoothstep(vec2(1.),vec2(.90),fu); float inside=fe.x*fe.y, t=uFlow;
    vec3 ts=texture(tSwitch,fu).rgb; float sw=ts.r, late=fract(sw*7.13+.37), torch=step(sw,.045);
    float lamp=smoothstep(sw,sw+.012,uLights.x)*mix(1.-smoothstep(late,late+.012,uLights.y),1.,torch);
    float flick=.86+.30*(vnoise(vec2(t*4.7,fu.x*11.))-.5)+.24*(vnoise(vec2(t*11.3,fu.x*17.+5.))-.5);
    lit+=mix(vec3(1.573,.898,.319)*ts.g*ts.g*(flick+.10)*smoothstep(.02,.032,uLights.x),texture(tLights,fu).rgb*mix(1.,flick+.10,torch),lamp)*uLights.z*step(.0005,inside); // a dark window still has the torchlight on its wall
    // ---- smoke from its chimneys, leaning with the wind that moves the clouds
    vec2 q=vec2(p.x*3687.,p.y*2400.); vec3 air=mix(lowSky,highSky,.45); float smoke=0.;
    for(int i=0;i<2;i++){
      vec2 b=i==0?vec2(1701.,1069.):vec2(1819.,1050.); float v=b.y-q.y, f=float(i)*2.3;
      if(v>-2.&&v<260.){
        float bend=v*.30+v*v*.0052+(sin(v*.052-t*.42+f)*.55+sin(v*.019-t*.17+f*2.)*.9)*(v*.075), grow=2.2+max(v,0.)*.26, u=q.x-b.x+bend, k=u/grow;
        float puffs=fbm(vec2(u*.055+f*4.,v*.043-t*.23)), tear=smoothstep(.22+min(v,200.)*.0011,.78,puffs);
        smoke+=exp(-k*k*1.1)*smoothstep(-2.,3.,v)*exp(-v/74.)*(.42+1.25*tear); }
    }
    vec3 smokeC=mix(vec3(dot(air,LW)),air,.12)*min(.80,(dot(uMount,LW)*.70+.02)/max(dot(air,LW),1e-3))+uDirect*.05+vec3(.022,.010,.003)*uLights.x*uLights.z*smoothstep(1150.,1000.,q.y)*.5; smoke=clamp(smoke*.60,0.,.46)*exp(-uAir.x*uAir.x*3.2);
    // ---- mist lies in the valley before the morning is warm: a flat, torn sheet seen from above, thin near us
    float mi=0.;
    if(uMist>.002){
    float deep=q.y-1322., z=980./(max(deep,-120.)+280.), side=abs(q.x-1800.);
    vec2 on=vec2((q.x-1800.)*z*.0042,z*3.4); float n1=fbm(on*vec2(1.,1.15)+vec2(t*.0060,t*.0022)), n2=fbm(on*vec2(2.7,2.5)-vec2(t*.0095,-t*.0040)+7.);
    float shore=smoothstep(deep*2.5+330.,deep*2.5-190.,side+(n1-.47)*820.), reach=smoothstep(-34.,40.,deep+(n2-.47)*70.)*smoothstep(400.,70.,deep+(n1-.47)*190.);
    mi=shore*reach*clamp(.30+1.55*(n1*.62+n2*.42-.27),0.,1.);
    // and a thinner bank in front of the rock the fortress stands on
    float bank=exp(-pow((q.y-1292.-26.*(n1-.5)-9.*sin(q.x*.011+1.))/(15.+20.*n2),2.))*smoothstep(1500.,1640.,q.x+60.*(n2-.5))*smoothstep(2150.,1900.,q.x)*smoothstep(.36,.66,fbm(vec2(q.x*.0068-t*.010,q.y*.016+3.)));
    mi=max(mi,bank*.62);
    // low cloud on the slopes at both sides, behind whoever stands on the near hill
    float s1=fbm(vec2(q.x*.0034-t*.0055,q.y*.0078+11.)), s2=fbm(vec2(q.x*.0105-t*.011,q.y*.021-3.)), d=abs(q.x-1843.), lie=1300.-(d-380.)*.30, thick=48.+74.*s1; float slope=exp(-pow((q.y-lie-110.*(s1-.5)-46.*(s2-.5))/(thick*(q.y>lie?1.6:1.)),2.))*smoothstep(150.,430.,d+130.*(s1-.5))*smoothstep(1330.,740.,d+260.*(s1-.5))*smoothstep(.24,.62,s1*.62+s2*.42);
    mi=max(mi,slope*.90);
    vec3 mc=mix(lowSky,highSky,.80); mc=mix(vec3(dot(mc,LW)),mc,.58); mc=mix(mc,vec3(dot(mc,LW))*uMount/max(dot(uMount,LW),1e-3),.35); mc*=min(.92,(dot(uMount,LW)*1.05+.034)/max(dot(mc,LW),1e-3)); mc+=uDirect*.12;
    lit=mix(lit,mc,clamp(mi*uMist*.92,0.,.88));
    }
#endif
    // ---- what lies between: fog, or the rain itself, takes the far things first
    if(uAir.x>0.){
#ifdef LAKE
      float Z=mix(1.722/(z+.0036),3200.,mount), thick=.0080+.0150*uAir.x*uAir.x;
#endif
#ifdef CITY
      float up3=max(uGeo.y-p.y,0.)*6., Z=water>.5?620.*.010/(z+.010):(900.+4600.*max(haze-.15,0.))*(.62+1.7*up3*up3*uAir.x), thick=.0021;
#endif
#ifdef VALLEY
      vec2 fu2=clamp(lu,.002,.998)*.5; float Z=40.*exp2(texture(tSnow,vec2(.5+fu2.x,.66667+fu2.y*.66667)).r*7.5)*(1.+.7*(fbm(vec2(p.x*9.+uFlow*.004,p.y*16.))-.47)*uAir.x), thick=mix(.0032,.00125,uAir.x*uAir.x);
#endif
      lit=mix(fogC,lit,exp(-uAir.x*uAir.x*thick*Z));
    }
#ifdef CITY
    if(grime>0.){ float Z=water>.5?.55*.010/(z+.010):.9+4.6*max(haze-.15,0.); lit=mix(dirt,lit,exp(-grime*Z*1.05*mix(.45,1.,layer))); }
#endif
    c=mix(skyc,lit,L.a);
#ifdef VALLEY
    c=mix(c,smokeC,smoke*(1.-clamp(mi*uMist,0.,1.)));
    // the glow around the fires
    c+=(textureLod(tLights,fu,2.6).rgb*.20+textureLod(tLights,fu,4.4).rgb*.34)*inside*smoothstep(0.,.35,uLights.x)*uLights.z*(1.-.45*uLights.y)*(.62+.38*flick);
#endif
    // light spilling around the ridge when the sun is right behind it
    c+=uSunTint*uDisc*(.05*exp(-sd*9.)+.16*exp(-sd*34.))*L.a;
#ifdef CITY
    if(water<.5) c+=(textureLod(tLights,lu,3.2).rgb*.16+textureLod(tLights,lu,5.2).rgb*.34)*uLights.x*uLights.z*(1.-.55*uLights.y);   // the glow around so many lamps
#endif
  }
#ifdef CITY
  // ---- red warning lights on the highest roofs: the spire's burns, the others blink
  if(uNight>.05){ vec3 T[4]=vec3[4](vec3(.5013,.3524,0.),vec3(.3134,.6061,1.),vec3(.6043,.5947,2.),vec3(.6512,.6175,3.));
    for(int i=0;i<4;i++){ vec2 d=(p-T[i].xy)*vec2(1.,1./asp)*1864.; float r=dot(d,d), b=i==0?1.:smoothstep(.1,.6,sin(uTime*2.2+T[i].z*.9)+.6); c+=vec3(1.,.09,.05)*uNight*b*(exp(-r/3.2)*1.2+exp(-r/70.)*.10); } }
#endif
#ifdef VALLEY
  // ---- the near hill: grass that leans when the wind passes, and a flat rock
  vec2 hu=(p-uHill.xy)/uHill.zw; if(uWind.y<0.) hu.x=1.-hu.x;
  float on=step(0.,hu.x)*step(-.01,hu.y); hu.x=min(hu.x,2.-hu.x);
  { vec3 soft=textureLod(tHill,hu,3.).rgb; float grass=smoothstep(.38,.62,(soft.r-soft.b)/max(soft.r,1e-3)), w=uFlow;
    float gust=vnoise(vec2(hu.x*5.-w*.62*uWind.y,hu.y*3.6+w*.10)); gust=smoothstep(.35,.95,gust);
    float sway=(gust*1.5+(vnoise(vec2(hu.x*64.+w*1.9,hu.y*48.))-.5)*(.6+gust*1.5))*.00062*grass*uWind.x;
    vec4 G=texture(tHill,hu+vec2(sway,0.)); float a=G.a*on;
    if(a>.002){
      vec3 J=G.rgb; float ld=log2(max(dot(J,LW),2e-4)), hb=log2(max(dot(textureLod(tHill,hu,5.5).rgb,LW),2e-3));
      vec3 F=J*exp2(mix(ld,mix(hb,-3.55,.8)+(ld-hb)*.86,uFlat)-ld)*(1.+.16*(gust-.35)*grass*uWind.x); F=mix(F,dot(F,LW)*vec3(.80,.98,1.22),uNight*.62);
      F*=mix(vec3(1.),vec3(.76,.78,.80),uAir.z);
      if(uAir.w>0.){ vec2 n=winter(tHillSnow,hu+vec2(sway,0.)); F=mix(F*mix(vec3(1.),vec3(1.22,1.06,.86),uAir.w),n.y*SNOW,smoothstep(-.12,.12,uAir.w-n.x-.14*clamp(ld-log2(max(dot(soft,LW),2e-4)),-.8,.8))); }
      vec3 g=F*(uLand+uDirect+vec3(.62,.70,.95)*uStorm.x*.20); g+=uSunTint*uDisc*(.05*exp(-sd*9.)+.10*exp(-sd*30.));
      c=mix(c,g,a);
    } }
#endif
  float g=dot(c,LW); c=max(mix(vec3(g),c,uSat),0.);
  c=mix(c,.62+.38*(1.-exp(-(c-.62)/.38)),step(.62,c));          // soft shoulder, so the sun and snow never clip hard
  o=vec4(dec(enc(c)+(hash(gl_FragCoord.xy+fract(uTime)*91.)-.5)/255.),1.);
}`;

// ---- stars: real positions from a star catalogue
export const STAR_VERT = `#version 300 es
precision highp float; layout(location=0) in vec3 a;   // ra, dec, packed magnitude/colour (0..1)
uniform vec2 uRes; uniform vec4 uCover,uGeo; uniform vec4 uObs; uniform float uTime,uPx; out float vA; out vec3 vC; out vec2 vP;
float h1(float n){ return fract(sin(n)*43758.5453); }
void main(){
  float ra=a.x*6.2831853, dec=radians(a.y*180.-90.), H=uObs.x-ra, lat=uObs.y;
  float sa=sin(dec)*sin(lat)+cos(dec)*cos(lat)*cos(H); float alt=asin(sa);
  float azS=atan(sin(H),cos(H)*sin(lat)-tan(dec)*cos(lat));      // from south, west positive
  float pk=a.z*65535.; float mag=floor(pk/256.)/255.*8.-2., bv=mod(pk,256.)/255.*2.4-.4;
  float x=uGeo.z*tan(azS)+.5, y=uGeo.y-uGeo.z*uCover.w*tan(alt)/cos(azS); vP=vec2(x,y);
  vec2 px=vec2((x-uCover.y)*uCover.x+uRes.x*.5,(y-uGeo.y)*uCover.x/uCover.w+uCover.z);
  bool vis=abs(azS)<1.2&&alt>.0; gl_Position=vis?vec4(px.x/uRes.x*2.-1.,1.-px.y/uRes.y*2.,0.,1.):vec4(3.);
  float f=pow(10.,-.4*(mag-1.0)); float tw=1.-.35*uObs.w*(.5+.5*sin(uTime*(2.+3.*h1(a.x*91.))+a.x*900.))*smoothstep(.7,.05,alt);
  float ext=exp(-.10/max(sin(alt)+.02,.02)); gl_PointSize=uPx*clamp(2.2+2.7*pow(f,.38),2.4,8.); vA=uObs.z*clamp(pow(f,.27)*2.1,.12,2.8)*tw*ext;
  vC=mix(vec3(.70,.80,1.),vec3(1.,.80,.58),clamp(bv/1.6,0.,1.)); }`;
export const STAR_FRAG = `#version 300 es
precision highp float; in float vA; in vec3 vC; in vec2 vP; out vec4 o; uniform sampler2D tLand,tCloud; uniform vec4 uGeo; uniform vec3 uClouds; uniform float uCloudX; uniform vec2 uCloudAmt; uniform vec4 uMoonS;
void main(){ vec2 q=gl_PointCoord*2.-1.; float d=dot(q,q); float a=(exp(-d*4.6)+.10*exp(-d*1.6))*step(d,1.)*vA; float ly=(vP.y-uGeo.x)/(1.-uGeo.x); if(ly>0.) a*=1.-texture(tLand,vec2(vP.x,ly)).a;
  float cy=(vP.y-uClouds.x)/uClouds.y; a*=1.-min(texture(tCloud,vec2(vP.x/.88+uCloudX,cy)).r*uCloudAmt.x*1.2,1.); if(uCloudAmt.y>0.) a*=1.-min(texture(tCloud,vec2(.31-vP.x/.66+uCloudX*1.6,cy*.90+.07)).r*uCloudAmt.y*1.2,1.); vec2 m=(vP-uMoonS.xy)*vec2(1.,1./uClouds.z); if(uMoonS.z>0.) a*=smoothstep(uMoonS.z,uMoonS.z*1.25,length(m)); vec3 k=vC*a; o=vec4(k*k*1.15+k*.05,0.); }`;
