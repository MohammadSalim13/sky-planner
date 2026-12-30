// Springs. A value is pulled to its target the way a real object is, so a movement can be caught and turned at any moment.
const moving = new Set();
let wake = () => {};
export const onWake = (run) => { wake = run; };
export const calm = { on: false }; // set when the person wants less motion

export class Spring {
  // response: roughly how long it takes, in seconds. damping: 1 stops dead, lower swings past and back.
  constructor(value = 0, response = 0.35, damping = 0.82) {
    this.value = value; this.target = value; this.speed = 0;
    this.response = response; this.damping = damping; this.wait = 0;
  }
  to(target, { response, damping, delay = 0, speed } = {}) {
    if (response) this.response = response;
    if (damping) this.damping = damping;
    if (speed !== undefined) this.speed = speed;
    this.target = target;
    this.wait = calm.on ? 0 : delay;
    if (calm.on) { this.value = target; this.speed = 0; }
    if (this.value !== target || this.speed) moving.add(this);
    wake();
    return this;
  }
  set(value) { this.value = value; this.target = value; this.speed = 0; moving.delete(this); wake(); return this; }
  step(seconds) {
    if (this.wait > 0) { this.wait -= seconds; return; }
    const pull = (2 * Math.PI) / this.response;
    const z = this.damping;
    const from = this.value - this.target;
    if (z >= 1) {
      const e = Math.exp(-pull * seconds);
      const k = this.speed + pull * from;
      this.value = this.target + (from + k * seconds) * e;
      this.speed = (this.speed - pull * k * seconds) * e;
    } else {
      const w = pull * Math.sqrt(1 - z * z);
      const e = Math.exp(-z * pull * seconds);
      const c = Math.cos(w * seconds);
      const s = Math.sin(w * seconds);
      const b = (this.speed + z * pull * from) / w;
      this.value = this.target + e * (from * c + b * s);
      this.speed = e * (this.speed * c - (z * pull * b + w * from + 0) * s) ;
    }
    const near = Math.max(1, Math.abs(this.target)) * 0.0004;
    if (Math.abs(this.value - this.target) < near && Math.abs(this.speed) < near * 12) { this.value = this.target; this.speed = 0; moving.delete(this); }
  }
}
export const stepSprings = (seconds) => { for (const spring of [...moving]) spring.step(seconds); return moving.size; };
export const anyMoving = () => moving.size > 0;

// The same springs as CSS easing, for things the browser animates by itself.
export function springEasing(response, damping, length) {
  const spring = new Spring(0, response, damping);
  spring.target = 1;
  const steps = 40;
  const points = ["0"];
  for (let i = 1; i <= steps; i++) { spring.step(length / steps); points.push(spring.value.toFixed(4)); }
  points[steps] = "1";
  return `linear(${points.join(",")})`;
}
