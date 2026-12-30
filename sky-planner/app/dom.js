// Small helpers for building the page.
export const $ = (id) => document.getElementById(id);
const NS = "http://www.w3.org/2000/svg";

export function h(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(props)) {
    if (value === undefined || value === null || value === false) continue;
    if (name.startsWith("on")) node.addEventListener(name.slice(2), value);
    else if (name === "class") node.className = value;
    else if (name === "tip") label(node, value);
    else if (name in node && typeof value !== "string") node[name] = value;
    else node.setAttribute(name, value === true ? "" : value);
  }
  node.append(...children.filter((child) => child !== null && child !== undefined && child !== false));
  return node;
}
export function s(tag, props = {}, ...children) {
  const node = document.createElementNS(NS, tag);
  for (const [name, value] of Object.entries(props)) if (value !== undefined && value !== null) node.setAttribute(name, value);
  node.append(...children);
  return node;
}
export const icon = (name) => s("svg", { "aria-hidden": "true" }, s("use", { href: `#i-${name}` }));
export const weatherIcon = (name, text) => s("svg", text ? { role: "img", "aria-label": text } : { "aria-hidden": "true" }, s("use", { href: `#${name}` }));
export const swapIcon = (button, name) => button.querySelector("use").setAttribute("href", `#i-${name}`);

// Names a control for screen readers and shows the same words when you point at it.
export function label(node, text) {
  node.setAttribute("aria-label", text);
  node.dataset.tip = text;
}

// Rebuilding a list would lose the keyboard position, so put focus back on the same control.
export function rebuild(container, nodes) {
  const active = document.activeElement;
  const row = container.contains(active) ? active.closest("[data-id]")?.dataset.id : null;
  const name = active?.className;
  container.replaceChildren(...nodes);
  if (!row) return;
  const same = [...container.querySelectorAll(`[data-id="${row}"] :is(button, input, a)`)];
  (same.find((node) => node.className === name) ?? same[0])?.focus({ preventScroll: true });
}
