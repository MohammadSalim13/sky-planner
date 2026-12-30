// A stroke of lightning: a thin white channel in a blue glow. Its pieces never add up where they meet, so it is one line.
const VERT = `#version 300 es
precision highp float; uniform vec4 uL; uniform vec2 uRes; uniform vec3 uK; out vec2 p;
void main(){ vec2 a=uL.xy, b=uL.zw, d=normalize(b-a+1e-3)*uK.y; float s=float(gl_VertexID&1)*2.-1.; p=mix(a-d,b+d,float(gl_VertexID>>1))+vec2(-d.y,d.x)*s; gl_Position=vec4(p.x/uRes.x*2.-1.,1.-p.y/uRes.y*2.,0.,1.); }`;
const FRAG = `#version 300 es
precision highp float; in vec2 p; out vec4 o; uniform vec4 uL; uniform vec3 uK;   // width of the channel, width of the glow, strength
void main(){ vec2 a=uL.xy, b=uL.zw; float d=length(p-mix(a,b,clamp(dot(p-a,b-a)/max(dot(b-a,b-a),1e-3),0.,1.)));
  o=vec4((vec3(.95,.96,1.)*smoothstep(uK.x,uK.x*.35,d)+vec3(.46,.54,.92)*exp(-d*d/(uK.y*uK.y*.16))*.62)*uK.z,1.); }`;

// lines: pieces in the order they are drawn, { from, to, width, a }, in pixels of the picture.
export function drawBolt(stage, lines, strength) {
  const { gl, picture } = stage;
  const { p, u } = (stage.boltProgram ??= stage.program(VERT, FRAG));
  gl.bindFramebuffer(gl.FRAMEBUFFER, picture.buffer);
  gl.viewport(0, 0, picture.width, picture.height);
  gl.disable(gl.SCISSOR_TEST);
  gl.enable(gl.BLEND);
  gl.blendEquation(gl.MAX);
  gl.useProgram(p);
  gl.bindVertexArray(stage.empty);
  gl.uniform2f(u.uRes, picture.width, picture.height);
  for (const { from, to, width, a } of lines) {
    gl.uniform4f(u.uL, ...from, ...to);
    gl.uniform3f(u.uK, width * stage.scale, (3 + 6 * width) * stage.scale, Math.min(1, a * strength));
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  gl.blendEquation(gl.FUNC_ADD);
  gl.disable(gl.BLEND);
}
