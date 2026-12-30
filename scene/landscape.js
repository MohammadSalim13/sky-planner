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
uniform sampler2D tHill;                           // the near hill
uniform vec4 uFort,uHill;                          // where the fortress and the hill are: left, top, width, height
uniform vec2 uWind;                                // strength on the hill, and which side the hill is on
#endif
${COMMON}
vec3 skyAt(float elev,float daz,float alt){           // degrees
  float y=pow(clamp((elev+2.)/47.,0.,1.),1./1.7), x=pow(clamp(daz/180.,0.,1.),1./1.8);
  return texture(tSky,vec3((x*23.+.5)/24.,(y*39.+.5)/40.,(alt*31.+.5)/32.)).rgb;
}
vec3 sky(vec2 p,float elev,float az){
  float sa=degrees(atan((uSun.x-.5)/uGeo.z)), ma=degrees(atan((uMoon.x-.5)/uGeo.z));
  vec3 c=skyAt(elev,abs(az-sa),uSun.z)*uSunK;
  c+=skyAt(elev,abs(az-ma),uMoon.z)*uMoon.w;
  float h=clamp(elev/28.,0.,1.);
  c*=mix(vec3(.93,1.035,.99),mix(vec3(1.04,.97,.95),vec3(.70,.98,1.30),pow(h,.6)),uTwi);   // the blue hour
  c+=mix(uNightLo,uNightHi,pow(h,.55));
  return c;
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
  vec3 c=sky(p,max(high,-.5),az);
#ifdef VALLEY
  c=mix(c,vec3(dot(c,LW))*vec3(1.14,1.,.78),exp(-max(high,0.)/6.)*.45*uFlat*(1.-uNight));   // mountain air: gold at the horizon, never lemon
#endif
#ifdef CITY
  float dust=exp(-up_/6.)*.42*(1.-uNight); c=mix(c,vec3(dot(c,LW))*vec3(1.10,1.,.90),dust);
  vec3 town=vec3(.090,.050,.024)*uLights.w;                                             // its lamps in the air: warm at the roofs, clean navy above
  c*=mix(vec3(1.),vec3(.80,.62,.46),uNight*exp(-up_/14.)); c+=town*exp(-up_/6.5);
#endif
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
  // ---- the sun itself
  if(uDisc>0.){ float r=.0062; float d=exp(-pow(sd/(r*.64),2.)); c+=mix(uSunTint,vec3(1.,.93,.80),.45)*uDisc*d*34.+uSunTint*uDisc*(.55*exp(-sd*42.)+.10*exp(-sd*11.)+.9*exp(-sd*150.))*(1.-ca*.55); }
  vec3 skyc=c;
  // ---- land
  vec2 lu=vec2(p.x,(p.y-uGeo.x)/(1.-uGeo.x)); 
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
    vec3 amb=mix(uLand,uMount,mount); vec3 dir=uDirect*mix(1.,.95,mount);
    vec3 lit=F*(amb+dir);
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
      float t=uTime, k=clamp(deep*2.4,0.,1.), far=1./(deep+.045);
      vec2 q=vec2((p.x-.5)*2300.*mix(.32,.13,k),far*46.);
      float n1=vnoise(vec2(q.x*.55+t*.16,q.y*1.0-t*.75))-.5, n2=vnoise(vec2(q.x*1.7-t*.27,q.y*2.7+t*1.25))-.5, n3=vnoise(vec2(q.x*.12,q.y*.35-t*.10))-.5;
      float wave=n1*.9+n2*.6+n3*.5;
      float back=uGeo.y-(p.y-uGeo.y)*1.02-.004; float dy=wave*(.012+.030*k), dx=n2*(.0010+.0022*k);
      vec2 m=vec2(p.x+dx,(back-abs(dy)*1.3-uGeo.x)/(1.-uGeo.x));
      vec4 T=textureLod(tLand,m,1.6+k*1.5); float mh=textureLod(tMask,m,0.).r; vec3 low=sky(p,3.+12.*k+wave*9.,az)+town*.8;
      vec3 up=mix(low,T.rgb*(amb+dir)*.92*(1.-mh*.34)+low*mh*uHaze.x,T.a);
      vec3 trail=vec3(0.); for(int i=0;i<7;i++){ float f=float(i)/6.; trail+=textureLod(tLights,vec2(m.x,m.y-f*(.050+.10*k)-abs(n1)*.03),2.6).rgb*(1.-f*.72); }
      up=mix(up,low,.30*(1.-uNight));                                                            // daylight on the water
      float grazing=mix(.86,.46,sqrt(k)); vec3 body=vec3(.030,.050,.058)*(amb+dir*.6);
      vec3 wc=mix(body,up,grazing)*(1.+wave*.30);
      wc+=trail*uLights.x*uLights.z*(.36-.10*uLights.y)*(.55+1.5*smoothstep(-.35,.75,wave));
      float gx=p.x-uSun.x, gm=p.x-uMoon.x, sp=smoothstep(.10,.72,wave+.25*hash(floor(px*.5)+floor(t*6.))), gw=.010+k*.030;
      wc+=uSunTint*uGlitter*exp(-gx*gx/(gw*gw))*(.05+sp*1.6)*.6+uMoonTint*uMoonGlitter*exp(-gm*gm/(gw*gw*.7))*(.05+sp*1.2)*.7;
      lit=mix(lit,wc,water);
    }
#endif
#ifdef LAKE
    // ---- lake
    float t=uTime, rip=texture(tRipple,lu).r*2.-1.; vec2 wq=vec2((p.x-.5)*s/uRes.x*90.,(p.y-uGeo.y)*900.);
    float w1=vnoise(vec2(wq.x*1.1+t*.22,wq.y*1.7-t*.55))+vnoise(vec2(wq.x*2.7-t*.31,wq.y*3.9-t*.9))*.6-.8;
    float wave=rip*1.4+w1*.35;
    float depth=clamp((p.y-uGeo.y-.035)/.10,0.,1.);
    vec3 rf=mix(sky(p,5.,az),sky(p,20.,az),clamp(.42+wave*.30+depth*.35,0.,1.)); rf*=mix(.92,.72,depth)*(1.+rip*.22);
    // the mountains' dark reflection near the far shore
    float refl=smoothstep(.052,.0,p.y-uGeo.y-.035)*.0; rf*=1.-refl;
    vec3 wday=J*(amb+dir); vec3 wc=mix(rf,wday,.30*(1.-uFlat));
    float gx=(p.x-uSun.x), gm=(p.x-uMoon.x); float sp=smoothstep(.30,1.05,w1+rip*.8+.35*hash(floor(px*.5)+floor(t*6.))); 
    float gw=.012+depth*.05; wc+=uSunTint*uGlitter*exp(-gx*gx/(gw*gw))*(.10+sp*2.4);
    wc+=uMoonTint*uMoonGlitter*exp(-gm*gm/(gw*gw*.7))*(.05+sp*1.3);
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
    vec2 fu=(p-uFort.xy)/uFort.zw, fe=smoothstep(vec2(0.),vec2(.10),fu)*smoothstep(vec2(1.),vec2(.90),fu); float inside=fe.x*fe.y, t=uTime;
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
    vec3 smokeC=mix(vec3(dot(air,LW)),air,.12)*min(.80,(dot(uMount,LW)*.70+.02)/max(dot(air,LW),1e-3))+uDirect*.05+vec3(.022,.010,.003)*uLights.x*uLights.z*smoothstep(1150.,1000.,q.y)*.5; smoke=clamp(smoke*.60,0.,.46);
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
  { vec3 soft=textureLod(tHill,hu,3.).rgb; float grass=smoothstep(.38,.62,(soft.r-soft.b)/max(soft.r,1e-3)), w=uTime;
    float gust=vnoise(vec2(hu.x*5.-w*.62*uWind.y,hu.y*3.6+w*.10)); gust=smoothstep(.35,.95,gust);
    float sway=(gust*1.5+(vnoise(vec2(hu.x*64.+w*1.9,hu.y*48.))-.5)*(.6+gust*1.5))*.00062*grass*uWind.x;
    vec4 G=texture(tHill,hu+vec2(sway,0.)); float a=G.a*on;
    if(a>.002){
      vec3 J=G.rgb; float ld=log2(max(dot(J,LW),2e-4)), hb=log2(max(dot(textureLod(tHill,hu,5.5).rgb,LW),2e-3));
      vec3 F=J*exp2(mix(ld,mix(hb,-3.55,.8)+(ld-hb)*.86,uFlat)-ld)*(1.+.16*(gust-.35)*grass*uWind.x); F=mix(F,dot(F,LW)*vec3(.80,.98,1.22),uNight*.62);
      vec3 g=F*(uLand+uDirect); g+=uSunTint*uDisc*(.05*exp(-sd*9.)+.10*exp(-sd*30.));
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
precision highp float; in float vA; in vec3 vC; in vec2 vP; out vec4 o; uniform sampler2D tLand,tCloud; uniform vec4 uGeo; uniform vec3 uClouds; uniform float uCloudX,uCloudAmt; uniform vec4 uMoonS;
void main(){ vec2 q=gl_PointCoord*2.-1.; float d=dot(q,q); float a=(exp(-d*4.6)+.10*exp(-d*1.6))*step(d,1.)*vA; float ly=(vP.y-uGeo.x)/(1.-uGeo.x); if(ly>0.) a*=1.-texture(tLand,vec2(vP.x,ly)).a;
  a*=1.-min(texture(tCloud,vec2(vP.x/.88+uCloudX,(vP.y-uClouds.x)/uClouds.y)).r*uCloudAmt*1.2,1.); vec2 m=(vP-uMoonS.xy)*vec2(1.,1./uClouds.z); if(uMoonS.z>0.) a*=smoothstep(uMoonS.z,uMoonS.z*1.25,length(m)); vec3 k=vC*a; o=vec4(k*k*1.15+k*.05,0.); }`;
