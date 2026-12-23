// Light the cloud after the emission buffer is complete. Each expanding
// ellipsoid has its own moving density field, so a later star can light
// smoke from an earlier volley without moving the smoke with the star.
const vaporVertex = `#version 300 es
layout(location=0) in vec4 shape;
layout(location=1) in vec4 pigment;
layout(location=2) in vec2 lightSeed;
uniform vec2 view;
out vec2 local, film;
flat out vec4 tint;
flat out vec2 light;
void main(){
  local=vec2(gl_VertexID & 1,gl_VertexID>>1)*2.-1.;
  vec2 xy=(shape.xy+local*shape.zw)/view;
  film=vec2(xy.x,1.-xy.y);
  gl_Position=vec4(film*2.-1.,0.,1.);
  tint=pigment;
  light=lightSeed;
}`;

const vaporFragment = `#version 300 es
precision highp float;
in vec2 local,film;
flat in vec4 tint;
flat in vec2 light;
uniform sampler2D lights;
uniform float clock,lodBias;
out vec4 frag;
${noiseFunctions}
// Fuse smoke. Ray samples through a drifting puff share an advected curl
// field. The local ignition point stays at the wire as the cloud rises.
float vaporNoise(vec3 p){
  float slice=floor(p.z);
  vec2 stride=vec2(71.,39.);
  vec2 uv=p.xy+stride*slice;
  float z=fract(p.z);
  return mix(noise(uv),noise(uv+stride),z*z*(3.-2.*z));
}
vec4 firePlume(vec2 p, float rr){
  float age=-tint.z-1.;
  vec2 anchor=tint.xy;
  vec2 offset=vec2(light.y,.713*light.y)+vec2(-.12,.18)*age;
  vec2 a=offset+p*2.15;
  vec2 spin=vec2(clouds(a),clouds(a.yx+36.25))-.5;
  vec2 warp=p+.54*spin;
  vec2 curl=3.25*warp+offset+vec2(0.,.31)*age;
  float lace=clouds(curl*3.52+spin*2.47);
  float rim=1.-smoothstep(.55,1.,rr);
  vec3 incident=textureLod(lights,film,max(0.,lodBias+4.7)).rgb;
  float hot=1.-exp(-dot(incident,vec3(5.6,3.1,1.6)));
  float depth=0., scattered=0.;
  // Integrate from the camera inwards. Dense folds absorb light from the
  // far side, leaving cooler pockets between the ember-lit edges.
  for(int i=0;i<6;i++){
    float z=(float(i)-2.5)*.31;
    vec3 w=vec3(curl+spin*1.14,light.y+z*2.66+age*.31);
    float n=.65*vaporNoise(w)+.35*vaporNoise(w*2.16+vec3(6.14,-2.15,0.));
    float radius=dot(warp,warp)+z*z;
    float volume=.54-radius+1.16*(n-.5)+.66*(lace-.5);
    float mass=smoothstep(-.05,.36,volume)*(.19+.48*n+.38*lace);
    vec2 delta=warp-anchor;
    float r2=dot(delta,delta)+z*z;
    float facing=1.-smoothstep(.27,.94,volume);
    float inner=1./(1.+3.1*r2);
    scattered+=mass*exp(-depth*.83)*(.25+.95*inner)*(.24+.77*facing+.57*lace);
    depth+=mass*.51;
  }
  float alpha=(1.-exp(-depth*tint.a))*rim;
  float irradiance=light.x*(.086+.48*scattered)+hot*(.31+.58*scattered);
  float glow=1.-exp(-irradiance);
  vec3 soot=vec3(.071,.087,.108)*(.58+.51*scattered+.48*lace);
  vec3 amber=mix(vec3(.85,.235,.046),vec3(1.,.65,.23),glow*glow);
  vec3 radiance=soot*(1.-.57*glow)+amber*glow;
  return vec4(radiance*alpha,alpha);
}
void main(){
  vec2 p=local;
  float rr=dot(p,p);
  if(rr>1.)discard;
  if(tint.z<0.){
    frag=firePlume(p,rr);
    return;
  }
  // The warp and the small curls move at different rates. Offset in
  // depth as well as xy; integrate extinction from the near side inward.
  vec2 origin=vec2(light.y,light.y*13.24);
  float age=clock-19.6;
  vec2 air=origin+p*1.78+vec2(-.19,.35)*age;
  vec2 curl=vec2(clouds(air),clouds(air.yx+71.5))-.5;
  vec2 q=p+curl*.54;
  vec2 drift=origin+3.2*q+vec2(-.15,.24)*age;
  float fine=clouds(drift*3.81+curl*1.15);
  float depth=0., scattered=0.;
  for (int i=0;i<5;i++){
    float z=float(i)*.4-.8;
    vec2 uv=drift+vec2(.58,-.26)*z;
    float n=clouds(uv+curl*1.15);
    float body=1.-dot(q,q)-z*z+(n-.54)*1.68+(fine-.5)*.62;
    float mass=smoothstep(.045,.82,body)*(.22+.64*n+.46*fine);
    float path=exp(-1.36*(dot(q,q)+z*z)-depth*.74);
    scattered+=mass*path;
    depth+=.52*mass;
  }
  float alpha=(1.-exp(-depth*tint.a))*(1.-smoothstep(.67,1.,rr));
  if(alpha<.002)discard;
  vec3 nearGlow=textureLod(lights,film,max(0.,lodBias+4.4)).rgb;
  vec3 farGlow=textureLod(lights,film,max(0.,lodBias+6.28)).rgb;
  // Use the surrounding stars as a second, much wider source. Warm
  // cores decay before the coloured sheath; scatter falls off in depth.
  vec3 incident=nearGlow*1.42+farGlow*2.75;
  float spill=1.-exp(-dot(incident,vec3(1.5,2.1,1.2)));
  float gain=(.09+.67*scattered+.59*fine);
  float lumen=.78*(1.-exp(-gain*(.026+.66*light.x+.47*spill)));
  vec3 albedo=pow(tint.rgb,vec3(1.44));
  vec3 hue=mix(albedo,vec3(1.,.84,.66),.29*smoothstep(.76,2.1,light.x)*exp(-rr*4.));
  vec3 radiance=(.045+ .94*hue)*lumen + .105*incident/(1.+incident)*gain;
  frag=vec4(radiance*alpha,alpha);
}`;

// Billows are premultiplied and cover each other. Overlapping plumes
// cannot sum up to a white wall as an additive spark pass would.
function vaporPass(gl, program, texture, vao, buffer) {
  const shader = program(vaporVertex, vaporFragment);
  const target = texture(5, false);
  const fb = gl.createFramebuffer();
  const set = (name) => gl.getUniformLocation(shader, name);
  gl.useProgram(shader);
  gl.uniform1i(set('field'), 0);
  gl.uniform1i(set('lights'), 2);
  const time = set('clock');
  let width, height;
  let data = new Float32Array(10240),
    n = 0;
  function resize(v) {
    const scale = min(v.scale, 2.304);
    width = Math.round(v.W * scale);
    height = Math.round(v.H * scale);
    gl.activeTexture(gl.TEXTURE5);
    gl.bindTexture(gl.TEXTURE_2D, target);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, target, 0);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE)
      throw Error('无法创建彩烟图层');
    gl.useProgram(shader);
    gl.uniform2f(set('view'), v.W, v.H);
    gl.uniform1f(set('lodBias'), Math.log2(v.scale));
  }
  function mist(x, y, rx, ry, c, alpha, flash, seed) {
    if (alpha < 0.008 || rx <= 0 || ry <= 0) return;
    if (n + 10 > data.length) {
      const next = new Float32Array(data.length * 2);
      next.set(data);
      data = next;
    }
    data.set([x, y, rx, ry, c[0], c[1], c[2], alpha, flash, seed], n);
    n += 10;
  }
  // A negative third component carries the age of unpigmented smoke.
  // Normalized offsets keep the light attached through the camera pull.
  function plume(x, y, rx, ry, sx, sy, age, opacity, heat, seed) {
    mist(x, y, rx, ry, [(sx - x) / rx, (sy - y) / ry, -1 - age], opacity, heat, seed);
  }
  function render(t) {
    if (!n) return false;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.viewport(0, 0, width, height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(shader);
    gl.uniform1f(time, t);
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, data.subarray(0, n), gl.STREAM_DRAW);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n / 10);
    n = 0;
    gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    return true;
  }
  return { resize, mist, plume, render };
}
