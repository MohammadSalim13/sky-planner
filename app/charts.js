// Small drawings of numbers. Only today, or the next thing, is in the bright colour; the rest stays quiet.
import { s } from "./dom.js";

const at = (cx, cy, r, turn) => [cx + r * Math.cos(turn), cy + r * Math.sin(turn)].map((v) => v.toFixed(2)).join(" ");

// A half circle that fills from left to right, with fine marks around it. `share` from 0 to 1.
export function gauge(share) {
  const [cx, cy, r] = [70, 64, 50];
  const marks = Array.from({ length: 31 }, (_, i) => { const turn = Math.PI + (Math.PI * i) / 30; return `M${at(cx, cy, 58.5, turn)}L${at(cx, cy, i % 5 ? 61.5 : 63.5, turn)}`; }).join("");
  const way = `M${at(cx, cy, r, Math.PI)}A${r} ${r} 0 0 1 ${at(cx, cy, r, 2 * Math.PI)}`;
  return s("svg", { class: "gauge", viewBox: "0 0 140 70", "aria-hidden": "true" },
    s("path", { class: "marks", d: marks }), s("path", { class: "track", d: way }),
    s("path", { class: `value${share > 0 ? "" : " none"}`, d: way, pathLength: 100, "stroke-dasharray": `${(Math.min(1, share) * 100).toFixed(1)} 200` }));
}

// Seven days as pins of different heights. `days`: [{ n, name, tip, now }], oldest first. `w`: the room there is, in pixels.
export function stalks(days, most, rtl, w = 150) {
  const [top, foot] = [5, 36];
  const step = w / days.length;
  const x = (i) => (rtl ? w - step * (i + 0.5) : step * (i + 0.5));
  return s("svg", { class: "stalks", viewBox: `0 0 ${w} 54`, "aria-hidden": "true" },
    s("path", { class: "limit", d: `M0 ${top}H${w}` }),
    ...days.flatMap((day, i) => {
      const y = foot - (Math.min(day.n, most) / Math.max(1, most)) * (foot - top);
      return [s("g", { class: `stalk${day.now ? " now" : ""}${day.n ? "" : " none"}`, "data-tip": day.tip },
        s("rect", { class: "hit", x: x(i) - step / 2, y: 0, width: step, height: 54 }),
        s("path", { d: `M${x(i).toFixed(1)} ${foot + 1}V${y.toFixed(1)}` }), s("circle", { cx: x(i).toFixed(1), cy: y.toFixed(1), r: day.n ? 3.6 : 2 }),
        s("text", { x: x(i).toFixed(1), y: 51, "text-anchor": "middle" }, day.name))];
    }));
}

// The next weeks as a row of days, with the ones worth waiting for marked. `days`: [{ kind, tip }], today first.
export function daysAhead(days, rtl, w = 150) {
  const y = 22;
  const step = w / days.length;
  const x = (i) => (rtl ? w - step * (i + 0.5) : step * (i + 0.5)).toFixed(1);
  return s("svg", { class: "ahead", viewBox: `0 0 ${w} 40`, "aria-hidden": "true" }, ...days.map((day, i) => {
    const mark = day.kind === "event" ? s("path", { class: "event", d: `M${x(i)} ${y + 8}V${y - 9}` }) : day.kind === "holiday" ? s("path", { class: "holiday", d: `M${x(i)} ${y + 8}V${y - 1}` }) : s("path", { class: i ? "day" : "day today", d: `M${x(i)} ${y + 8}V${y + (i ? 4 : -2)}` });
    return s("g", { "data-tip": day.tip }, s("rect", { class: "hit", x: Number(x(i)) - step / 2, y: 0, width: step, height: 40 }), mark, day.kind === "event" ? s("circle", { class: "event", cx: x(i), cy: y - 11, r: 3.6 }) : "");
  }));
}
