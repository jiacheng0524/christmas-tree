// Logical space has 1000 units on the short side. The light field also illuminates the city.
const PI = Math.PI,
  TAU = 2 * PI;
const { sin, cos, exp, abs, sqrt, max, min, pow, floor } = Math;
const clamp = (x) => min(1, max(0, x));
const mix = (a, b, t) => a + (b - a) * t;
function smooth(a, b, x) {
  x = clamp((x - a) / (b - a));
  return x * x * (3 - 2 * x);
}
function randomSource(seed) {
  return () => {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    return (seed >>> 0) / 4294967296;
  };
}
const color = (x) => [(x >>> 16) / 255, ((x >> 8) & 255) / 255, (x & 255) / 255];
const lerpColor = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
const gold = color(0xff9858),
  silk = color(0xffd398),
  ice = color(0xb7cbff),
  white = color(0xfff4ee),
  rose = color(0xff397d),
  pink = color(0xff75a6),
  violet = color(0xbd7cff),
  blue = color(0x6778ff),
  mint = color(0x71ffd2);
// Launch sites sit behind the coastal lights. The sea is never an emitter.
function ridgeAt(v, x) {
  return 0.51 - (0.0124 + 0.003 * sin(37 * x)) / v.skyScale;
}
const vertex = `#version 300 es
layout(location=0) in vec4 path;
layout(location=1) in vec4 rgbSize;
layout(location=2) in vec2 spec;
uniform vec2 view;
out vec2 point;
flat out vec4 tint;
flat out vec3 meta;

void main() {
  vec2 st = vec2(gl_VertexID&1,gl_VertexID>>1);
  vec2 delta = path.zw-path.xy;
  float len = length(delta);
  vec2 dir = len < 0.00001 ? vec2(1.,0.) : delta/len;
  float r = rgbSize.w;
  float border = spec.x==0. ? 2.35 : 1.;
  point = vec2(mix(-border,len/r+border,st.x),(2.*st.y-1.)*border);
  vec2 p = path.xy + r * mat2(dir,vec2(-dir.y,dir.x))*point;
  gl_Position = vec4((p/view*2.-1.)*vec2(1.,-1.),0.,1.);
  tint = vec4(rgbSize.rgb,1.);
  meta = vec3(len/r,spec);
}`;

const noiseFunctions = `
uniform sampler2D field;
float noise(vec2 p) {return texture(field,p/256.).r;}
float clouds(vec2 p) {
  mat2 m = mat2(1.72,1.27,-1.27,1.72);
  return .53*noise(p)+.26*noise(m*p)+.136*noise(m*m*p)+.074*noise(m*m*m*p);
}`;
const fragment = `#version 300 es
precision highp float;
in vec2 point;
flat in vec4 tint;
flat in vec3 meta;
out vec4 frag;
${noiseFunctions}
void main() {
  float len=meta.x, kind=meta.y, seed=meta.z;
  vec2 p=point;
  float a;
  if (kind==0.) {
    float along=clamp(p.x,0.,len);
    float q=(len>.01) ? along/len : 1.;
    p.x-=along;
    float d2=dot(p,p);
    a=(exp(-1.9*d2)+.085*exp(-.55*d2))*mix(1.,q,seed);
  } else {
    float r=length(p);
    if(r>=1.) discard;
    if (kind==1.) {
      a=exp(-5.*r*r)*(1.-r*r);
    } else if (kind==2.) {
      float n=clouds(p*4.5+vec2(seed,seed*27.));
      a=smoothstep(.0,.9,1.-r+(n-.55)*.87)*(.14+n*n*2.3)*(1.-smoothstep(.65,1.,r));
    } else {
      p=abs(p);
      a=(exp(-r*12.)+.57*exp(-min(p.x,p.y)*140.-r*3.)
        +.19*exp(-abs(p.x-p.y)*100.-r*6.))*(1.-r);
    }
  }
  frag=vec4(tint.rgb*(a*.38),1.);
}`;
const screenVert = `#version 300 es
out vec2 uv;
void main(){
  vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
  uv=vec2(p.x,1.-p.y);
  gl_Position=vec4(p*2.-1.,0.,1.);
}`;
// The layered silk in 银河漫游 uses source-over for the pigmented smoke
// and screen for sparkles. Preserve that ordering, then inject the resulting
// radiance before building the bloom mipmaps.
const silkFragment = `#version 300 es
precision highp float;
in vec2 uv;
uniform sampler2D veil;
uniform float veilPower;
out vec4 frag;
void main(){
  vec3 light=texture(veil,uv).rgb;
  frag=vec4(veilPower*light*(.115+.257*light),0.);
}`;
const screenFrag = `#version 300 es
precision highp float;
in vec2 uv;
out vec4 frag;
uniform sampler2D town,lights,indirect,vapor;
uniform bool haveVapor;
uniform bool fuseSmoke;
uniform bool fireworksOnly;
uniform vec2 view;
uniform float shore, portrait, ambient, grade, lodBias;
${noiseFunctions}
// Roll off overlapping stars before the lens halo is added. Preserve hue.
vec3 compress(vec3 c) {
  float peak=max(max(c.r,c.g),c.b);
  return c/(1.+.49*peak);
}
vec3 glow(vec2 p,float lod) {
  return textureLod(lights,vec2(p.x,1.-p.y),max(0.,lod+lodBias)).rgb*(1./.38);
}
vec3 fireworks(vec2 p, float fill) {
  vec3 center=textureLod(lights,vec2(p.x,1.-p.y),0.).rgb*(1./.38);
  // A dense shell needs less bloom than a single isolated spark. Sample
  // neighbouring light at three radii so gaps between filaments stay dark.
  vec3 nearField=glow(p,1.95), midField=glow(p,3.8), farField=glow(p,5.6);
  vec3 local=max(midField,nearField*.75);
  float density=max(local.r,max(local.g,local.b));
  vec3 halo=.36*nearField+.265*midField+.32*farField;
  // A light-filled cloud already contributes the wide halo. Keep the
  // brighter tip of each star while suppressing doubled-up veiling glare.
  float crowd=fill*smoothstep(.035,.52,density);
  return compress(center*1.24/(1.+(.39+.19*fill)*density))+halo/(1.+(1.65+2.15*crowd)*density);
}
// The camera and the ignition front use the same world coordinates.
// The shore stays level even during the upward tracking shot.
uniform vec3 camera;
uniform float seconds;
// Cross the cut between the last canopy and the first fuse without
// blacking out the harbour or teleporting its moving wave pattern.
uniform float sparksVisible, harbourFloor, tideBlend;
// Large breaks illuminate objects well outside their projected outline.
// Keep incident light apart from the fine-grained lens bloom above.
uniform int sourceCount;
uniform vec3 sourcePose[8], sourceRGB[8];

// A nearby shell subtends a larger angle in a vertical shot. Its colour
// warms the cloud facing it and the diffuse skylight remains blue.
void scatterSky(vec2 p, out vec3 scatter, out vec3 diffuse){
  scatter=vec3(0.);
  diffuse=vec3(0.);
  for(int i=0;i<sourceCount;i++){
    vec3 pose=sourcePose[i];
    vec2 d=(p-pose.xy)*vec2(mix(1.,.62,portrait),mix(.82,1.18,portrait))/pose.z;
    float rr=dot(d,d);
    vec3 flux=sourceRGB[i];
    scatter+=flux/(1.+2.26*rr);
    diffuse+=flux/(1.+.39*rr);
  }
}
vec3 distantLights(vec2 p) {
  vec3 a=texture(town,p).rgb;
  // Subpixel changes in radiance are anchored to specific groups of windows.
  float id=noise(floor(p*vec2(1220.,610.))+.5);
  float flicker=.045*mix(sin(seconds*(1.21+id)+id*247.),sin((seconds-32.)*(1.21+id)+id*247.),tideBlend);
  return a*(1.+flicker*smoothstep(.18,.75,a.r));
}
// Broken layers above the hills. Sample in world space, so the clouds
// follow the skyline in the pull-back and drift slowly across the bay.
vec3 offshore(vec2 p, vec3 plate, vec3 energy, float gap, float awaken, out float body, out float fill){
  fill=0.;
  float aspect=view.x/view.y;
  vec2 pos=vec2((p.x-.5)*aspect,gap);
  float windTime=seconds-32.*tideBlend;
  vec2 air=(pos+vec2(-.0017,.00023)*windTime);
  vec2 q=air*vec2(6.4,15.6)+vec2(11.13,56.36);
  q.y+=.76*sin(air.x*4.9+1.81)+.34*sin(air.x*7.8);
  vec2 turn=vec2(clouds(.54*q+6.),clouds(.68*q.yx+34.))-.5;
  vec2 field=q+1.31*turn;
  float banks=clouds(field);
  float wisps=clouds(field*3.78+2.81*banks);
  float fine=clouds(15.5*field+vec2(.046*windTime,2.*wisps));
  float depth=.54*banks+.28*wisps+.18*fine;
  body=smoothstep(.37,.63,depth);
  float edge=smoothstep(.33,.52,depth)*(1.-smoothstep(.52,.64,depth));
  // The plate keeps a deep blue gap between the clouds and the dark
  // ridge. At high elevations the texture extends beyond the camera gate.
  float openSky=mix(smoothstep(.21,.302,plate.b),1.,smoothstep(.094,.19,gap));
  float above=openSky*smoothstep(.03,.074,gap);
  float altitude=gap+.05*turn.x;
  float band=exp(-4.3*abs(altitude-.185));
  float falloff=exp(-3.82*abs(pos.x+.39));
  float blueHour=.33+.67*smoothstep(4.5,10.8,seconds)*(1.-smoothstep(17.4,21.6,seconds));
  vec3 sheen=mix(vec3(.08,.149,.342),vec3(.22,.166,.323),falloff);
  vec3 skylight=sheen*band*(.29+.55*(1.-body));
  vec3 rim=vec3(.238,.082,.118)*edge*falloff*band;
  // Spill is tied to the actual bearing of the emitting shells.
  vec3 spill=energy*band*(.014+.081*body+.085*edge*wisps);
  vec3 back=above*(awaken*blueHour*(skylight+rim)+spill);
  if(sourceCount==0) return back;
  // The hills occlude the sky. Resolve their silhouette from the colour
  // of the 8K plate before adding any haze or post-exposure.
  float high=gap*mix(1.,1.79,portrait);
  float clearSky=mix(smoothstep(.201,.261,plate.b),1.,smoothstep(.20,.305,high))
                  *smoothstep(.028,.063,gap);
  vec3 direct, wash;
  scatterSky(p,direct,wash);
  float lit=dot(wash,vec3(.28,.56,.16));
  fill=smoothstep(.16,.68,lit);
  float gaps=smoothstep(.23,.8,1.-body+.28*(wisps-.5));
  float folds=.39+.47*edge+.16*fine-.34*body;
  float backlight=exp(-4.6*abs(altitude-.255))*(.42+.74*gaps);
  vec3 deep=vec3(.067,.118,.322)*(.31+.84*backlight)*(.21+.73*gaps+.09*wisps);
  vec3 dusk=vec3(.53,.119,.22)*backlight*falloff*(.11+.62*gaps+.43*edge);
  // Broad, wind-torn clouds are still readable inside the light. Keep
  // pockets of blue between the illuminated folds and cool upper sky.
  vec3 bounced=lit*(deep+dusk)+wash*(.016+.085*folds)*(.34+.84*band);
  // A thick bank picks up the colour of the flash, with blue shadows
  // in the gaps. As the stars cool, that warm rim leaves with them.
  float warm=max(0.,direct.r-direct.b)*smoothstep(.16,.52,lit);
  bounced+=warm*(.14+.86*folds)*vec3(.46,.071,-.17);
  vec3 scattered=direct*(.174+.286*folds+.075*wisps);
  // Less airborne moisture overhead than along the waterline.
  float moisture=1.-.872*smoothstep(.369,.762,gap);
  return back+clearSky*moisture*(bounced+scattered);
}
// Perspective intersection of the view ray with the water plane.
// The virtual horizon sits a little above the quay. Distance changes
// wave spacing in both axes and is independent of the camera crop.
vec3 bay(vec2 p, float depth, float screenShore, float awaken, vec3 energy, float t){
  float aspect=view.x/view.y;
  float d=clamp(depth/.245,0.,1.);
  float distanceToEye=.112/(depth+.078);
  float az=(p.x-.5)*aspect;
  vec2 sea=vec2(az*distanceToEye,distanceToEye);
  float cover=smoothstep(.0001,.009,depth);
  float pixel=distanceToEye/((depth+.078)*view.y*exp2(lodBias)*camera.x);
  // A pair of crossing swells, with a phase distortion shared by the
  // short wind ripples. The bands have separate speeds and directions.
  vec2 q=sea*vec2(17.,13.);
  vec2 swell=vec2(noise(q+vec2(.37,.54)*t),noise(q.yx+vec2(.26,-.39)*t+67.))-.5;
  vec2 wind=swell*.62+vec2(.17*sin(28.*sea.x+39.*sea.y+1.34*t),.16*sin(64.*sea.y-1.72*t));
  vec2 w=sea*vec2(61.,83.)+wind;
  float a=noise(w+vec2(-.78,.98)*t)-.5;
  float b=noise(vec2(w.x+.19*w.y,w.y-.12*w.x)*1.42+vec2(.85,.68)*t)-.5;
  vec2 u=w*vec2(2.36,2.98)+vec2(b,a)*1.06;
  float c=(noise(u+vec2(-1.21,1.46)*t)-.5)*(1.-smoothstep(.35,1.7,pixel*189.));
  float e=(noise(u*vec2(2.24,2.42)+vec2(1.87,1.86)*t+2.*a)-.5)*(1.-smoothstep(.34,1.54,pixel*505.));
  float ripple=.44*swell.y+.47*a+.34*b+.28*c+.155*e;
  float crossSlope=.32*swell.x+.37*b+.32*c+.22*e;
  float crest=smoothstep(-.05,.37,ripple+.08*c);
  float facet=smoothstep(.035,.34,a-.38*b+.46*c+.35*e+.21*swell.y);
  float glitter=.12+1.17*facet+1.26*crest*crest;
  vec3 seaSky=mix(vec3(.039,.079,.128),vec3(.012,.032,.062),sqrt(d));
  vec3 water=seaSky*(.55+.74*crest+.38*ripple+.15*c+.15*e);
  // Sample the actual lamps above each patch of water, so columns of
  // warm sodium and cool white break apart at different bearings.
  float bearing=(.5+(p.x-.5)*mix(1.,.566,portrait));
  float width=mix(1.,.566,portrait)/aspect;
  float bend=(.0048+.072*pow(d,1.11))*cover;
  float xl=bearing+width*bend*(crossSlope+.13*ripple+.24*e);
  float h=.0011+.00087*b+.005*(.2+.8*d)*abs(a);
  float footprint=clamp(log2(8192.*width/(view.y*exp2(lodBias)*camera.x)),0.,4.);
  vec3 bulbs=textureLod(town,vec2(xl,1.-h),footprint+.44).rgb;
  vec3 wharf=textureLod(town,vec2(xl+.31*bend*width*a,.9979),3.55).rgb;
  float towerHeight=clamp(depth*.76+(.004+d*.166)*ripple,.002,.139);
  vec3 towers=textureLod(town,vec2(xl,1.-towerHeight),footprint+.96).rgb;
  float fresnel=.115+.885*exp(-3.52*d);
  vec3 streak=(bulbs*bulbs*.87+wharf*wharf*wharf*1.12)*vec3(1.18,.94,.66);
  water+=(streak*(.119+.43*glitter)*fresnel+towers*towers*(.22+.51*facet)*exp(-4.9*d))*(.29+.71*cover);
  // Reflect the current sky radiance. Broad light survives in the troughs
  // while a narrow glint is visible only on facets aimed at the viewer.
  float angle=depth*(.93+1.44*d)+cover*(.062+.70*d)*ripple;
  vec2 ref=vec2(uv.x+(.005+.083*d)*crossSlope*camera.x/aspect,
                screenShore-max(.016,angle)*camera.x);
  float valid=smoothstep(-.022,.03,ref.y);
  ref=clamp(ref,vec2(.001),vec2(.999));
  vec3 sharp=glow(ref,1.64+1.69*d);
  vec3 broad=glow(ref,4.42)*1.13+glow(ref,6.32)*1.04;
  vec3 reflected=compress(sharp*1.34+broad)*valid*sparksVisible;
  if(haveVapor && seconds<21.98){
    vec4 smoke=texture(vapor,vec2(ref.x,1.-ref.y));
    reflected=reflected*(1.-.64*smoke.a)+.63*valid*smoke.rgb;
  }
  // A flash skims the whole wave front. Only the faces turned up
  // to the bright sky carry its broad colour into the foreground.
  float show=smoothstep(8.1,10.,seconds)*(1.-smoothstep(18.5,21.1,seconds));
  vec3 glowPath=energy*vec3(.053,.042,.038)*exp(-depth*4.5);
  vec3 glitterPath=(.035+.259*crest+.084*facet)*energy*(1.-.32*d);
  water+=show*glitterPath + vec3(.009,.016,.039)*(.46+.8*crest)*(.32+.68*show);
  // The source is a luminous hemisphere, not a point painted on the sea.
  // Integrate its footprint over the moving wave normals. The broad term
  // reaches the sides of the bay. The grazing path reaches the camera.
  vec3 surf=vec3(0.);
  if(sourceCount>0) {
    float slope=crossSlope+.2*ripple+.17*e;
    float broadFace=smoothstep(-.165,.29,.71*ripple+.46*facet-.12+.14*swell.x);
    float micro=smoothstep(-.07,.3,.37*ripple+.57*a+.30*c+.42*e+.15*b);
    // Long wind rows roll shoreward with a ragged, short-lived edge.
    // Give them a shared swell phase but break them up with capillaries.
    vec2 row=vec2(sea.x*4.8,sea.y*7.57+.374*t);
    float longWave=noise(row*vec2(.89,1.1));
    float comb=sin(6.28*(row.y+.56*row.x+1.24*longWave+.096*swell.y));
    float lag=crest*.38+.36*micro+.16*e+.14*c;
    float foam=smoothstep(.56,1.,comb)*smoothstep(.08,.69,lag)*smoothstep(.037,.16,d);
    float wave=.023+.39*broadFace+.19*crest+.41*micro+.16*facet+.28*foam;
    float bright=.047+.55*facet+.56*crest+.58*micro+.38*micro*crest+.117*foam;
    float viewSide=mix(1.,.64,portrait);
    float aim=(p.x-.5)*viewSide+(slope+.24*swell.x)*(.028+.171*d);
    for(int i=0;i<sourceCount;i++) {
      vec3 pose=sourcePose[i];
      float crossed=aim-(pose.x-.5)*viewSide;
      float dx=crossed/pose.z;
      float dx2=dx*dx;
      float offAxis=1./(1.+.242*dx2);
      float strip=exp(-dx2*(4.7-1.51*d));
      float catchLight=1.-.23*d+.08*(swell.y+a);
      vec3 sky=mix(sourceRGB[i],sourceRGB[i].bgr*.56+vec3(.19,.31,.59)*sourceRGB[i].b,.26);
      surf+=sky*(.375*wave*offAxis)*catchLight;
      surf+=sourceRGB[i]*strip*(.18+.354*bright)*catchLight;
      surf+=sky*(.38*offAxis+.076)*foam;
    }
    // The bright path and reflected stars share a highlight budget.
    // Rolling off the central crests leaves the darker wings unchanged.
    float sheen=max(surf.r,max(surf.g,surf.b));
    surf*=smoothstep(.0003,.005,depth)/(1.+.49*max(0.,sheen-.26));
  }
  float sheen=.17+1.18*facet+.39*crest+.15*e;
  return water*awaken+(reflected*.52+glowPath)*max(.03,sheen)*smoothstep(.001,.014,depth)+surf;
}
void main(){
  if(grade<.00001){frag=vec4(0.,0.,0.,fireworksOnly?0.:1.);return;}
  vec2 p=(uv-camera.yz)/camera.x;
  float depth=p.y-shore;
  float screenShore=shore*camera.x+camera.z;
  vec2 texUV=vec2(.5+(p.x-.5)*mix(1.,.566,portrait),1.+depth*mix(1.,1.79,portrait));
  vec3 energy=texture(indirect,vec2(uv.x,.5)).rgb*sparksVisible;
  // Transparent overlay: keep only the fireworks, their smoke and the
  // skylight they scatter. No coast plate, no city, no sea.
  if(fireworksOnly){
    float gap=max(0.,-depth);
    vec3 direct,wash;
    scatterSky(p,direct,wash);
    float lit=dot(wash,vec3(.28,.56,.16));
    float fill=smoothstep(.16,.68,lit);
    vec3 sparks=fireworks(uv,fill);
    float visible=smoothstep(.007,.016,gap);
    if(haveVapor && visible>0.){
      vec4 gas=texture(vapor,vec2(uv.x,1.-uv.y))*sparksVisible;
      float highlight=max(sparks.r,max(sparks.g,sparks.b));
      float clear=mix(.67,.18,smoothstep(.2,1.2,highlight));
      sparks=sparks*(1.-gas.a*clear)+gas.rgb*(1.-.54*(fill*highlight/(.46+highlight)));
    }
    vec3 col=visible*sparks*sparksVisible;
    // Skylight scattered by the shells: their colour bleeding into the air.
    col+=direct*.145+wash*.05;
    col+=compress(glow(uv,6.5))*.1*sparksVisible;
    float edge=dot((uv-.5)*vec2(1.25,1.),(uv-.5)*vec2(1.25,1.));
    col*=1.-.20*edge;
    float peak=max(col.r,max(col.g,col.b));
    float outPeak=min(peak,.68)+.31*(1.-exp(-max(peak-.68,0.)/.31));
    vec3 dr=col*outPeak/max(.0001,peak);
    vec3 soft=min(col,vec3(.68))+.31*(1.-exp(-max(col-.68,vec3(0.))/.31));
    col=mix(dr,soft,.61)*grade;
    frag=vec4(col,min(1.,max(col.r,max(col.g,col.b))));
    return;
  }
  // The first light on the water is the reflection of the burning fuse.
  float dawn=smoothstep(.55,1.54,seconds);
  float reveal=smoothstep(1.5,4.7,seconds);
  float hush=smoothstep(20.,22.,seconds)*(1.-smoothstep(24.94,25.24,seconds));
  float awaken=(.54*dawn+.40*reveal)*(1.-.44*hush);
  awaken=mix(awaken,.42,harbourFloor);
  vec3 col;
  if(depth>=0.){
    col=bay(p,depth,screenShore,awaken,energy,seconds);
    if(tideBlend>0.){
      col=mix(col,bay(p,depth,screenShore,awaken,energy,seconds-32.),tideBlend);
    }
  }else{
    float gap=-depth;
    vec2 skyUV=vec2(texUV.x,max(.003,texUV.y));
    vec3 plate=distantLights(skyUV);
    float body,fill;
    vec3 layer=offshore(p,plate,energy,gap,awaken,body,fill);
    float fog=exp(-abs(gap-.12-.05*(body-.5))*8.5);
    float density=max(plate.r,plate.g);
    float city=1.-smoothstep(.017,.099,gap);
    float night=awaken*(.338+.86*smoothstep(.162,.57,density)+city*.29);
    vec3 atmosphere=vec3(.004,.007,.015)+body*vec3(.015,.013,.028);
    vec3 bg=layer+night*plate*mix(vec3(1.),vec3(1.08,.91,.76),city)+atmosphere*awaken*(.5+.53*fog);
    vec3 tint=mix(energy,vec3(.75,.25,.69)*ambient*sparksVisible,.29*smoothstep(8.2,8.7,seconds));
    vec3 haze=sparksVisible*compress(glow(uv,6.5))*(.083+.37*body)+tint*fog*(.021+.136*body);
    float land=1.-smoothstep(.014,.058,gap);
    bg+=haze*(1.-.71*land)+plate*energy*land*.13;
    vec3 sparks=fireworks(uv,fill);
    float visible=smoothstep(.007,.016,gap)*(1.-.92*land*smoothstep(.12,.52,max(plate.r,plate.g)));
    if(haveVapor && visible>0.) {
      vec4 gas=texture(vapor,vec2(uv.x,1.-uv.y))*sparksVisible;
      float highlight=max(sparks.r,max(sparks.g,sparks.b));
      float clear=mix(.67,.18,smoothstep(.2,1.2,highlight));
      if(fuseSmoke){
        // Only the nearer part of the plume obscures the wire. Light
        // from hot grains still travels through the thinner edge.
        float opacity=mix(.47,.67,smoothstep(.59,.96,gas.a));
        clear=opacity*(1.-.42*smoothstep(.24,.94,highlight));
      }
      // Roll off the smoke contribution continuously. Using a hard
      // threshold here can draw a dark fringe around a bright star.
      float hot=fill*highlight/(.46+highlight);
      sparks=sparks*(1.-gas.a*clear)+gas.rgb*(1.-.54*hot);
      bg*=1.-.41*hot;
      float shade=fuseSmoke || seconds>22. ? .65 : .29;
      bg*=1.-shade*gas.a*visible;
    }
    col=bg+visible*sparks*sparksVisible;
  }
  float edge=dot((uv-.5)*vec2(1.25,1.),(uv-.5)*vec2(1.25,1.));
  col*=1.-.20*edge;
  float peak=max(col.r,max(col.g,col.b));
  float outPeak=min(peak,.68)+.31*(1.-exp(-max(peak-.68,0.)/.31));
  vec3 direct=col*outPeak/max(.0001,peak);
  vec3 soft=min(col,vec3(.68))+.31*(1.-exp(-max(col-.68,vec3(0.))/.31));
  col=mix(direct,soft,.61);
  float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5;
  frag=vec4((col+grain*.005)*grade,1.);
}
`;

function makeRenderer(canvas, panorama) {
  const gl = canvas.getContext('webgl2', {
    alpha: true,
    premultipliedAlpha: true,
    antialias: false,
    depth: false,
    powerPreference: 'high-performance',
  });
  if (!gl) throw Error('此动画需要支持 WebGL 2 的浏览器。也可以打开同目录的 MP4 预览。');
  function program(v, f) {
    const prog = gl.createProgram();
    for (const [type, src] of [
      [gl.VERTEX_SHADER, v],
      [gl.FRAGMENT_SHADER, f],
    ]) {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(sh));
      gl.attachShader(prog, sh);
      gl.deleteShader(sh);
    }
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(prog));
    return prog;
  }
  const silkProgram = program(screenVert, silkFragment),
    sparks = program(vertex, fragment),
    finish = program(screenVert, screenFrag);
  function uniform(prog, name) {
    return gl.getUniformLocation(prog, name);
  }
  const buffer = gl.createBuffer(),
    vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  for (let i = 0; i < 3; i++) {
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i, i === 2 ? 2 : 4, gl.FLOAT, false, 40, i * 16);
    gl.vertexAttribDivisor(i, 1);
  }
  const tex = gl.TEXTURE_2D;
  function texture(unit, mipmap = true, wrap = gl.CLAMP_TO_EDGE) {
    const t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(tex, t);
    gl.texParameteri(tex, gl.TEXTURE_MIN_FILTER, mipmap ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    gl.texParameteri(tex, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(tex, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(tex, gl.TEXTURE_WRAP_T, wrap);
    return t;
  }
  const vapor = vaporPass(gl, program, texture, vao, buffer);
  const cloudTexture = texture(4, false);
  gl.useProgram(silkProgram);
  gl.uniform1i(uniform(silkProgram, 'veil'), 4);
  const veilPower = uniform(silkProgram, 'veilPower');
  let veils, veilStrength;
  function silk(layer, strength = 1) {
    veils = layer;
    veilStrength = strength;
  }
  const rand = randomSource(2027);
  texture(0, false, gl.REPEAT);
  gl.texImage2D(
    tex,
    0,
    gl.R8,
    256,
    256,
    0,
    gl.RED,
    gl.UNSIGNED_BYTE,
    Uint8Array.from({ length: 65536 }, () => rand() * 256)
  );
  // The overlay never draws the coast plate. Keep a dark 1px stand-in so the
  // shared shader still links; fireworksOnly skips every town sample anyway.
  texture(1);
  gl.texImage2D(tex, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));
  gl.generateMipmap(tex);
  const target = texture(2),
    fb = gl.createFramebuffer();
  const hdr = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));

  // Only broad, aerial sources light the bay. An exploding group shares
  // the same source rather than adding the luminance of every spark again.
  const sourcePose = new Float32Array(8 * 3);
  const sourceRGB = new Float32Array(8 * 3);
  const sourceLocations = ['sourceCount', 'sourcePose[0]', 'sourceRGB[0]'].map((key) => uniform(finish, key));
  const weights = new Float32Array(sourcePose.length / 3);
  let sourceCount = 0;
  function radiate(x, y, radius, tint, power) {
    if (power <= 0.0001) return;
    if (sourceCount < weights.length) {
      const i = sourceCount++;
      sourcePose.set([x, y, radius], 3 * i);
      for (let k = 0; k < 3; k++) sourceRGB[3 * i + k] = tint[k] * power;
      weights[i] = power;
      return;
    }
    // More than eight breaks can illuminate the smoke at once. Pool each
    // later flash into its closest neighbour, following the brighter of
    // the two as the earlier one cools. The same source also lights water.
    let near = 0, best = Infinity;
    for (let i = 0; i < sourceCount; i++) {
      const d = ((x - sourcePose[3 * i]) * view.W / view.H) ** 2 + (y - sourcePose[3 * i + 1]) ** 2;
      if (d < best) { near = i; best = d; }
    }
    const j = 3 * near;
    const blend = power / (weights[near] + power);
    sourcePose[j] = mix(sourcePose[j], x, blend);
    sourcePose[j + 1] = mix(sourcePose[j + 1], y, blend);
    sourcePose[j + 2] = mix(sourcePose[j + 2], radius, blend);
    // Let a shared pocket of mist take the hue of both flashes. Cap only
    // the overlap, so even a very late full-strength burst stays bright.
    const total = weights[near] + power;
    const rollover = (total - 0.36 * min(power, weights[near])) / total;
    for (let k = 0; k < 3; k++) sourceRGB[j + k] = (sourceRGB[j + k] + tint[k] * power) * rollover;
    weights[near] = total * rollover;
  }
  const N = 192,
    columns = new Float32Array(3 * N),
    rgb = new Uint8Array(4 * N);
  texture(3, false);
  gl.texImage2D(tex, 0, gl.RGBA8, N, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, rgb);
  function lamp(center, width, c, amount) {
    const start = max(0, floor((center - 2.7 * width) * N));
    const end = min(N, (center + 2.7 * width) * N);
    for (let i = start; i < end; i++) {
      const d = ((i + 0.5) / N - center) / width;
      const k = exp(-0.84 * d * d) * amount;
      columns[3 * i] += c[0] * k;
      columns[3 * i + 1] += c[1] * k;
      columns[3 * i + 2] += c[2] * k;
    }
  }
  gl.useProgram(finish);
  for (const [i, k] of ['field', 'town', 'lights', 'indirect'].entries()) gl.uniform1i(uniform(finish, k), i);
  gl.uniform1i(uniform(finish, 'vapor'), 5);
  let view;
  function resize(width, height) {
    canvas.width = width;
    canvas.height = height;
    const scale = min(width, height) / 1000,
      W = width / scale,
      H = height / scale;
    const portrait = H > W ? 1 : 0;
    const shore = portrait ? 0.794 : 0.753;
    view = {
      W,
      H,
      scale,
      portrait,
      shore,
      skyScale: portrait ? 1.46 : 1.335,
      base: shore * H,
      span: min(W, 1350),
    };
    gl.viewport(0, 0, width, height);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(tex, target);
    gl.texImage2D(
      tex,
      0,
      hdr ? gl.RGBA16F : gl.RGBA,
      width,
      height,
      0,
      gl.RGBA,
      hdr ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE,
      null
    );
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, tex, target, 0);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE)
      throw Error('无法创建渲染画面');
    for (const prog of [sparks, finish]) {
      gl.useProgram(prog);
      gl.uniform2f(uniform(prog, 'view'), W, H);
    }
    gl.uniform1f(uniform(finish, 'lodBias'), Math.log2(scale));
    gl.uniform1f(uniform(finish, 'portrait'), portrait);
    vapor.resize(view);
    return view;
  }
  let n = 0,
    data = new Float32Array(1000000);
  function emit(x, y, u, v, r, c, intensity, kind, extra) {
    if (intensity < 0.005 || r <= 0) return;
    if (n >= data.length) {
      const next = new Float32Array(data.length * 2);
      next.set(data);
      data = next;
    }
    data[n++] = x;
    data[n++] = y;
    data[n++] = u;
    data[n++] = v;
    data[n++] = c[0] * intensity;
    data[n++] = c[1] * intensity;
    data[n++] = c[2] * intensity;
    data[n++] = r;
    data[n++] = kind;
    data[n++] = extra;
  }
  function draw(t, travel, grade = 1) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.useProgram(sparks);
    gl.bindVertexArray(vao);
    gl.bufferData(gl.ARRAY_BUFFER, data.subarray(0, n), gl.STREAM_DRAW);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n / 10);
    n = 0;
    if (veils) {
      gl.useProgram(silkProgram);
      gl.uniform1f(veilPower, veilStrength);
      gl.bindVertexArray(null);
      gl.activeTexture(gl.TEXTURE4);
      gl.bindTexture(tex, cloudTexture);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texImage2D(tex, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, veils);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      veils = null;
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.disable(gl.BLEND);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(tex, target);
    gl.generateMipmap(tex);
    const hazy = vapor.render(t);
    gl.useProgram(finish);
    gl.uniform1i(uniform(finish, 'haveVapor'), hazy ? 1 : 0);
    gl.uniform1i(uniform(finish, 'fireworksOnly'), 1);
    const fuseSmoke = hazy && t < ladderTiming.end ? 1 : 0;
    gl.uniform1i(uniform(finish, 'fuseSmoke'), fuseSmoke);
    gl.bindVertexArray(null);
    const cam = view.camera;
    gl.uniform3f(uniform(finish, 'camera'), cam?.mag || 1, (cam?.dx || 0) / view.W, (cam?.dy || 0) / view.H);
    gl.uniform1f(uniform(finish, 'seconds'), view.time ?? t);
    gl.uniform1f(uniform(finish, 'grade'), grade);
    gl.uniform1f(uniform(finish, 'sparksVisible'), view.bridge ?? 1);
    gl.uniform1f(uniform(finish, 'harbourFloor'), view.daylight ?? 0);
    gl.uniform1f(uniform(finish, 'tideBlend'), view.tideBlend ?? 0);
    gl.uniform1i(sourceLocations[0], sourceCount);
    if (sourceCount) {
      gl.uniform3fv(sourceLocations[1], sourcePose, 0, 3 * sourceCount);
      gl.uniform3fv(sourceLocations[2], sourceRGB, 0, 3 * sourceCount);
      sourceCount = 0;
    }

    gl.activeTexture(gl.TEXTURE3);
    let amount = 0;
    for (let i = 0; i < columns.length; i++) {
      const value = 1 - Math.exp(-columns[i] * 1.24);
      rgb[i + floor(i / 3)] = Math.round(255 * value);
      amount += value;
    }
    gl.texSubImage2D(tex, 0, 0, 0, N, 1, gl.RGBA, gl.UNSIGNED_BYTE, rgb);
    gl.uniform1f(uniform(finish, 'ambient'), 1 - exp(-amount / (0.36 * N)));
    gl.uniform1f(uniform(finish, 'shore'), view.base / view.H);
    columns.fill(0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  return {
    silk,
    mist: vapor.mist,
    plume: vapor.plume,
    lamp,
    radiate,
    resize,
    draw,
    clearScreen() {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.disable(gl.BLEND);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
    },
    dot: (x, y, r, c, a) => emit(x, y, x, y, r, c, a, 0, 0),
    line: (x, y, u, v, r, c, a, k = 0.65) => emit(x, y, u, v, r, c, a, 0, k),
    glow: (x, y, r, c, a) => emit(x, y, x, y, r, c, a, 1, 0),
    smoke: (x, y, r, c, a, seed) => emit(x, y, x, y, r, c, a, 2, seed),
    star: (x, y, r, c, a) => emit(x, y, x, y, r, c, a, 3, 0),
  };
}
