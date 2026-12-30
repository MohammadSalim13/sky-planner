// The picture: one photograph, relit for this minute, drawn into a texture that the glass then bends.
import { VERT, FRAG, STAR_VERT, STAR_FRAG } from "./landscape.js";
import { setTable, lightFor, underWeather, skyColour } from "./light.js";
import { PLACES, place, usePlace, cover, sunPlace, moonPlace } from "./place.js";

const RAD = Math.PI / 180;
const MAX_WIDTH = 3072; // the photo has no more detail than this
const CLEAR = { cloud: null, deck: 0, heavy: 0, rain: 0, snow: 0, wet: 0, white: 0, fog: 0, wind: 0, storm: 0, smog: 0 }; // when the weather outside has no say
// The pictures only one place has: [name in the drawing program, file, options]
const OWN = {
  lake: [["tRipple", "ripple.webp"]],
  city: [["tLights", "lights.avif", { srgb: true, mip: true }], ["tSwitch", "switch.webp", { exact: true }]],
  valley: [["tLights", "lights.webp", { srgb: true, mip: true }], ["tSwitch", "switch.webp", { exact: true }], ["tHill", "hill.avif", { srgb: true, mip: true }]],
};
// What the weather needs to know of each place: how its ground looks in winter, and how far things are. Fetched the first time it is needed.
const WINTER = { lake: [["tSnow", "snow.avif"]], city: [["tSnow", "snow.avif"]], valley: [["tSnow", "snow.avif"], ["tHillSnow", "hillsnow.avif"]] };

export class Stage {
  constructor(canvas) {
    this.canvas = canvas;
    this.gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: "high-performance" });
    if (!this.gl) throw new Error("no webgl2");
    const info = this.gl.getExtension("WEBGL_debug_renderer_info");
    this.renderer = info ? String(this.gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : "";
    this.software = /swiftshader|llvmpipe|basic render/i.test(this.renderer);
    this.lean = 0;
    this.width = 0;
    this.height = 0;
    this.rise = 0.27; // height of the sun's arc, in photo rows
  }

  program(vertex, fragment, linked) {
    const gl = this.gl;
    const program = linked ?? gl.createProgram();
    if (!linked) {
      for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
        const shader = gl.createShader(type);
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        gl.attachShader(program, shader);
      }
      gl.linkProgram(program);
    }
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      const logs = gl.getAttachedShaders(program).map((shader) => gl.getShaderInfoLog(shader)).join("\n");
      throw new Error(`shader: ${gl.getProgramInfoLog(program)} ${logs}`);
    }
    const u = {};
    for (let i = 0; i < gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS); i++) {
      const { name } = gl.getActiveUniform(program, i);
      u[name.replace("[0]", "")] = gl.getUniformLocation(program, name);
    }
    return { p: program, u };
  }

  // The same, without holding up the page while the graphics driver works on it.
  async programSoon(vertex, fragment) {
    const gl = this.gl;
    const parallel = gl.getExtension("KHR_parallel_shader_compile");
    if (!parallel || !this.view) return this.program(vertex, fragment);
    const program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    while (!gl.isContextLost() && !gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR)) await new Promise((later) => setTimeout(later, 24));
    return this.program(vertex, fragment, program);
  }

  async image(file, { srgb = false, wrap = false, mip = false, exact = false } = {}) {
    const gl = this.gl;
    const blob = await (await fetch(new URL(file, import.meta.url))).blob();
    const bitmap = await createImageBitmap(blob, { premultiplyAlpha: "none", colorSpaceConversion: "none" });
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, srgb ? gl.SRGB8_ALPHA8 : gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, bitmap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap ? gl.REPEAT : gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, exact ? gl.NEAREST : mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, exact ? gl.NEAREST : gl.LINEAR);
    if (mip) gl.generateMipmap(gl.TEXTURE_2D);
    bitmap.close();
    return texture;
  }

  get geo() { return place; }

  // Everything that is the same in every place.
  async load(name) {
    const gl = this.gl;
    const get = (file) => fetch(new URL(file, import.meta.url));
    const [table, sky, stars, cloud, moon] = await Promise.all([
      get("sky.json").then((r) => r.json()),
      get("sky.bin").then((r) => r.arrayBuffer()), get("stars.bin").then((r) => r.arrayBuffer()),
      this.image("cloud.webp", { wrap: true }), this.image("moon.webp", { srgb: true, mip: true }),
      this.go(name),
    ]);
    setTable(table, sky);
    this.shared = [["tCloud", cloud], ["tMoon", moon]];
    this.sky = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_3D, this.sky);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGB16F, table.na, table.ne, table.alt.length, 0, gl.RGB, gl.HALF_FLOAT, new Uint16Array(sky));
    for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) gl.texParameteri(gl.TEXTURE_3D, side, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

    this.starProgram = this.program(STAR_VERT, STAR_FRAG);
    this.empty = gl.createVertexArray();
    this.starVao = gl.createVertexArray();
    gl.bindVertexArray(this.starVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, stars, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.UNSIGNED_SHORT, true, 6, 0);
    this.starCount = stars.byteLength / 6;
    this.picture = this.target(1, 1);
  }

  winter(view) {
    if (view.winter) return;
    view.winter = "asked";
    Promise.all(WINTER[view.name].map(async ([uniform, file]) => [uniform, await this.image(PLACES[view.name].folder + file)])).then((textures) => { view.winter = textures; this.changed?.(); }, () => { view.winter = null; });
  }

  // Everything one place needs. It can be asked for early, when someone only points at the place's small picture,
  // and the last place stays in memory, so going back is immediate. Older ones are let go.
  prepare(name) {
    this.ready ??= new Map();
    if (!this.ready.has(name)) {
      const { folder } = PLACES[name];
      const wanted = [["tLand", "land.avif", { srgb: true, mip: true }], ["tMask", "mask.webp"], ["tBase", "base.webp"], ...(OWN[name] ?? [])];
      const main = this.programSoon(VERT, FRAG(name));
      const view = Promise.all([main, ...wanted.map(async ([uniform, file, options]) => [uniform, await this.image(folder + file, options)])]).then(([main, ...textures]) => ({ name, main, textures }));
      this.ready.set(name, view);
      view.catch(() => this.ready.delete(name));
    }
    // A minute and a half later, only the place on the screen is kept.
    clearTimeout(this.tidying);
    this.tidying = setTimeout(() => { for (const other of [...this.ready.keys()]) if (other !== this.view?.name) this.release(other); }, 90000);
    return this.ready.get(name);
  }
  release(name) {
    const old = this.ready.get(name);
    this.ready.delete(name);
    old?.then((view) => {
      if (this.view === view) { this.ready.set(name, old); return; } // someone went there in the meantime
      this.gl.deleteProgram(view.main.p);
      for (const [, texture] of [...view.textures, ...(Array.isArray(view.winter) ? view.winter : [])]) this.gl.deleteTexture(texture);
    }, () => {});
  }
  // Moves to a place once its pictures are here; the old view stays until then.
  // still(): false when someone has already chosen another place. leaving(): called just before the old view goes.
  async go(name, still = () => true, leaving = () => {}) {
    const view = await this.prepare(name);
    if (!still()) return false;
    const last = this.view?.name;
    if (this.view) leaving();
    this.view = view;
    usePlace(name);
    for (const other of [...this.ready.keys()]) if (other !== name && other !== last) this.release(other);
    return true;
  }

  // Remembers the picture as it is, and lays it thinner and thinner over the next ones.
  keep() {
    const { gl, picture } = this;
    this.before ??= this.target(1, 1);
    this.fit(this.before, picture.width, picture.height);
    gl.disable(gl.SCISSOR_TEST);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, picture.buffer);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.before.buffer);
    gl.blitFramebuffer(0, 0, picture.width, picture.height, 0, 0, picture.width, picture.height, gl.COLOR_BUFFER_BIT, gl.NEAREST);
  }
  veil(strength) {
    const { gl, picture } = this;
    if (!this.before) return;
    this.veiling ??= this.program(VERT, "#version 300 es\nprecision highp float; in vec2 uv; out vec4 o; uniform sampler2D t; uniform float a; void main(){ o=vec4(texture(t,uv).rgb,a); }");
    gl.bindFramebuffer(gl.FRAMEBUFFER, picture.buffer);
    gl.viewport(0, 0, picture.width, picture.height);
    gl.disable(gl.SCISSOR_TEST);
    gl.useProgram(this.veiling.p);
    gl.bindVertexArray(this.empty);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.before.texture);
    gl.uniform1i(this.veiling.u.t, 0);
    gl.uniform1f(this.veiling.u.a, strength);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.disable(gl.BLEND);
  }
  forget() { if (this.before) this.fit(this.before, 1, 1); }

  // A texture that can be drawn into, holding colours the way the screen does.
  target(width, height) {
    const gl = this.gl;
    const made = { texture: gl.createTexture(), buffer: gl.createFramebuffer(), width: 0, height: 0 };
    this.fit(made, width, height);
    return made;
  }
  fit(target, width, height) {
    if (target.width === width && target.height === height) return;
    const gl = this.gl;
    Object.assign(target, { width, height });
    gl.bindTexture(gl.TEXTURE_2D, target.texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.SRGB8_ALPHA8, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    for (const [key, value] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, key, value);
    gl.bindFramebuffer(gl.FRAMEBUFFER, target.buffer);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, target.texture, 0);
  }

  // width and height in CSS pixels
  resize(width, height, density, quality = 1) {
    this.width = Math.max(1, Math.round(width * density));
    this.height = Math.max(1, Math.round(height * density));
    if (this.canvas.width !== this.width || this.canvas.height !== this.height) Object.assign(this.canvas, { width: this.width, height: this.height });
    const scale = Math.min(density, MAX_WIDTH / width) * quality;
    this.scale = scale;
    this.fit(this.picture, Math.max(1, Math.round(width * scale)), Math.max(1, Math.round(height * scale)));
  }

  cover(W, H) { return cover(W, H, this.lean); }
  // Photo position to pixels in the picture, and back to where the page would put it.
  spot(x, y) {
    const { width: W, height: H } = this.picture;
    const [s, fx, hy, aspect] = this.cover(W, H);
    return { x: (x - fx) * s + W / 2, y: hy + (y - this.geo.horizon) * (s / aspect) };
  }

  // Light for things standing in the picture: directions as seen from the camera (x right, y up, z towards us).
  surroundings(st, light) {
    const { f, horizon, aspect } = this.geo;
    const unit = (v) => { const n = Math.hypot(...v) || 1; return v.map((x) => x / n); };
    const day = Math.min(1, Math.max(0, (st.sunAlt - 12) / 14));
    const from = ([x, y]) => unit([(x - 0.5) / f, (horizon - y) / (f * aspect), -1]);
    const front = unit([-0.5, 1.1, 0.45]);
    const open = skyColour(5, 22, st.sunAlt).map((v, i) => v * light.sunK + light.nightLo[i] + light.moonUp * [0.030, 0.038, 0.055][i]);
    const near = open.map((v, i) => v + (light.deckC[i] - v) * light.shut); // under closed clouds the light comes from them
    return {
      sunDir: unit(from(sunPlace(st.sunAlt, st.sunPart, this.rise)).map((v, i) => v * (1 - day) + front[i] * day)),
      moonDir: from(moonPlace(st.moonAlt, st.moonAcross)),
      sunC: light.sun.map((v) => v * 1.4), moonC: [0.16, 0.20, 0.28].map((v) => v * light.moonUp),
      rim: near.map((v) => v * (1 - day * 0.7)), haze: near,
    };
  }

  // Draws the landscape. `band` limits the work to the rows that move (water and mist): [top, bottom] in photo rows.
  draw(st, time, band) {
    const { gl, geo, picture, view: { main: { p, u } } } = this;
    const { width: W, height: H } = picture;
    const look = !st.look ? CLEAR : this.view.name === "city" ? st.look : { ...st.look, smog: 0 }; // only a city has dirty air
    const light = (this.light = underWeather(lightFor(st.sunAlt, st.moonAlt, st.moonLit, st.evening), look, st.sunAlt, this.view.name === "city" ? 0.35 + 0.65 * st.lamps.on * (1 - 0.6 * st.lamps.bed) : 0));
    const cover = this.cover(W, H);
    gl.bindFramebuffer(gl.FRAMEBUFFER, picture.buffer);
    gl.viewport(0, 0, W, H);
    gl.disable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);
    if (band) {
      const top = Math.floor(this.spot(0.5, band[0]).y);
      const bottom = Math.ceil(this.spot(0.5, band[1]).y);
      gl.enable(gl.SCISSOR_TEST);
      gl.scissor(0, Math.max(0, H - bottom), W, Math.max(1, bottom - top));
    } else gl.disable(gl.SCISSOR_TEST);

    gl.useProgram(p);
    gl.bindVertexArray(this.empty);
    // The land is always unit 0 and the clouds unit 1; the stars use both as well.
    const [land, ...rest] = this.view.textures;
    [land, ...this.shared, ...rest].forEach(([name, texture], i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, texture); if (u[name]) gl.uniform1i(u[name], i); });
    gl.activeTexture(gl.TEXTURE8);
    gl.bindTexture(gl.TEXTURE_3D, this.sky);
    gl.uniform1i(u.tSky, 8);
    // Until these pictures are here the ground stays as it is.
    if (look.white > 0 || (look.fog > 0 && this.view.name === "valley")) this.winter(this.view);
    const known = Array.isArray(this.view.winter);
    const white = known ? look.white : 0;
    const fog = known || this.view.name !== "valley" ? look.fog : 0;
    for (const [i, name] of ["tSnow", "tHillSnow"].entries()) {
      if (!u[name]) continue;
      gl.uniform1i(u[name], 9 + i);
      if (known) { gl.activeTexture(gl.TEXTURE9 + i); gl.bindTexture(gl.TEXTURE_2D, this.view.winter[i][1]); }
    }
    const sun = (this.sunAt = sunPlace(st.sunAlt, st.sunPart, this.rise));
    const moon = (this.moonAt = moonPlace(st.moonAlt, st.moonAcross));
    const low = Math.max(0, 1 - Math.max(0, st.moonAlt) / 14); // a low moon is yellower
    const cloud = look.cloud === null ? st.cloudAmt : Math.min(1, look.cloud * 1.15);
    const more = look.cloud === null ? 0 : Math.max(0, look.cloud * 2.3 - 1.4);
    const blown = st.blown ?? [0, 0];
    const cloudX = st.cloudX + (geo.drift ?? 0) + blown[0] * 0.33;
    gl.uniform2f(u.uRes, W, H);
    gl.uniform4f(u.uCover, ...cover);
    gl.uniform1f(u.uTime, time);
    gl.uniform4f(u.uDeck, look.deck, look.heavy, blown[0] % 512, blown[1] % 512);
    gl.uniform3fv(u.uDeckC, light.deckC);
    gl.uniform4f(u.uAir, fog, look.rain, look.wet, white);
    gl.uniform4f(u.uStorm, st.flash?.[0] ?? 0, st.flash?.[1] ?? 0.5, look.wind, this.view.name === "city" ? look.smog : 0);
    gl.uniform4f(u.uGeo, geo.y0, geo.horizon, geo.f, geo.glow);
    gl.uniform2f(u.uClouds, ...geo.clouds);
    gl.uniform3f(u.uSun, sun[0], sun[1], light.sunIndex);
    gl.uniform1f(u.uSunK, light.sunK);
    gl.uniform3fv(u.uSunTint, light.sunTint);
    gl.uniform1f(u.uDisc, light.disc * (1 - 0.42 * Math.min(1, Math.max(0, (st.sunAlt - 13) / 12))));
    gl.uniform4f(u.uMoon, moon[0], moon[1], light.moonIndex, light.moonK);
    gl.uniform4f(u.uMoonDisc, 0.0105, st.moonPhase * 2 * Math.PI, st.moonTilt, st.moonAlt > -1.5 ? light.moonOn : 0);
    gl.uniform3f(u.uMoonTint, 1, 0.95 - 0.16 * low, 0.87 - 0.42 * low);
    for (const [name, value] of [["uNightHi", light.nightHi], ["uNightLo", light.nightLo], ["uLand", light.amb], ["uMount", light.mount], ["uDirect", light.sun], ["uCloudLit", light.cloudLit], ["uCloudAmb", light.cloudAmb], ["uHaze", light.haze]]) gl.uniform3fv(u[name], value);
    for (const [name, value] of [["uFlat", light.flat], ["uCloudX", cloudX], ["uCloudAmt", cloud], ["uCloud2", more], ["uFlow", st.flow ?? time], ["uNight", light.night], ["uTwi", light.twilight], ["uMist", Math.max(geo.mist?.(st.sunAlt, st.evening) ?? light.mist, look.fog ** 2) * (1 - 0.8 * Math.max(look.rain, look.wind))], ["uGlitter", light.glitter], ["uMoonGlitter", light.moonGlitter], ["uSat", light.sat]]) gl.uniform1f(u[name], value);
    const dim = this.view.name === "city" ? 0.30 : 1; // a town hides most of the stars
    gl.uniform3f(u.uStars, st.sidereal, st.lat * RAD, light.stars * light.dark * (dim < 1 ? 0 : 1));
    if (u.uLights) gl.uniform4f(u.uLights, st.lamps.on, st.lamps.bed, 0.92, light.night * (0.55 + 0.45 * st.lamps.on * (1 - 0.6 * st.lamps.bed)));
    if (u.uHill) {
      const { left, top, wide, tall, side } = geo.hill(this.lean);
      gl.uniform4f(u.uFort, ...geo.fort);
      gl.uniform4f(u.uHill, left, top, wide, tall);
      gl.uniform2f(u.uWind, st.wind ?? 0, side);
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    if (light.stars > 0.01 && !band) {
      const s = this.starProgram;
      gl.useProgram(s.p);
      gl.bindVertexArray(this.starVao);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      gl.uniform1i(s.u.tLand, 0);
      gl.uniform1i(s.u.tCloud, 1);
      gl.uniform2f(s.u.uRes, W, H);
      gl.uniform4f(s.u.uCover, ...cover);
      gl.uniform4f(s.u.uGeo, geo.y0, geo.horizon, geo.f, geo.glow);
      gl.uniform3f(s.u.uClouds, ...geo.clouds, geo.aspect);
      gl.uniform4f(s.u.uObs, st.sidereal, st.lat * RAD, light.stars * dim, st.still ? 0 : 1);
      gl.uniform1f(s.u.uTime, time);
      gl.uniform1f(s.u.uPx, Math.max(1, this.scale * 0.92));
      gl.uniform1f(s.u.uCloudX, cloudX);
      gl.uniform2f(s.u.uCloudAmt, cloud, more);
      gl.uniform4f(s.u.uMoonS, moon[0], moon[1], st.moonAlt > -1.5 ? 0.0105 : 0, 0);
      gl.drawArrays(gl.POINTS, 0, this.starCount);
      gl.disable(gl.BLEND);
    }
    return light;
  }
  done() { this.gl.disable(this.gl.SCISSOR_TEST); }
}
