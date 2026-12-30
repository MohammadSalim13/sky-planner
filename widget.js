// The floating frame: dragging, resizing, minimising and closing.
// What's shown inside it is planner.html.
(() => {
  // Running a second time on the same page closes the widget.
  if (globalThis.__floatingWidget) {
    globalThis.__floatingWidget.close();
    return;
  }

  const HEADER = 34;
  const MIN_W = 320;
  const MIN_H = 320;
  const MARGIN = 8;

  const host = document.createElement("div");
  host.style.cssText = "all:initial;position:fixed;z-index:2147483647;top:0;left:0";
  const root = host.attachShadow({ mode: "closed" });

  const sheet = new CSSStyleSheet();
  sheet.replaceSync(`
    .frame {
      position: fixed; overflow: hidden; box-sizing: border-box; border-radius: 30px; background: #1a2132;
      box-shadow: 0 0 0 1px rgb(255 255 255 / .28), 0 2px 8px rgb(6 14 28 / .22), 0 24px 60px -12px rgb(6 14 28 / .55);
      font: 600 13px/1 system-ui, sans-serif; color: #fff;
    }
    .bar { position: absolute; z-index: 1; inset: 0 0 auto; height: ${HEADER}px; display: flex; align-items: center; padding: 0 8px 0 16px; gap: 5px; cursor: grab; touch-action: none; user-select: none; }
    .busy .bar { cursor: grabbing; }
    .label { flex: 1; font-variant-numeric: tabular-nums; text-shadow: 0 1px 3px rgb(6 14 28 / .5); }
    .grip { position: absolute; left: 50%; top: 9px; width: 44px; height: 5px; margin-left: -22px; border-radius: 3px; background: #fff; box-shadow: 0 0 0 .5px rgb(6 14 28 / .25), 0 1px 3px rgb(6 14 28 / .35); opacity: .85; transition: width .2s, margin .2s; }
    .bar:hover .grip { width: 56px; margin-left: -28px; }
    .small .grip, .frame:not(.small) .time { display: none; }
    .small { border-radius: 21px; background: rgb(26 33 50 / .82); backdrop-filter: blur(24px) saturate(1.6); }
    button {
      all: unset; box-sizing: border-box; width: 24px; height: 24px; border-radius: 12px; display: grid; place-items: center; cursor: pointer;
      background: rgb(14 22 36 / .42); backdrop-filter: blur(12px) saturate(1.5); box-shadow: inset 0 0 0 1px rgb(255 255 255 / .25); transition: background .15s, scale .3s cubic-bezier(.3,1.6,.5,1);
    }
    button:hover { background: rgb(14 22 36 / .72); }
    button:active { scale: .86; }
    button:focus-visible { outline: 2px solid #9cc6ff; outline-offset: 2px; }
    svg { width: 12px; height: 12px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; }
    iframe { position: absolute; inset: 0; width: 100%; height: 100%; border: 0; display: block; }
    .busy iframe { pointer-events: none; }
    .small iframe, .small .corner { display: none; }
    .corner { position: absolute; z-index: 1; right: 0; bottom: 0; width: 20px; height: 20px; cursor: nwse-resize; touch-action: none; }
  `);
  root.adoptedStyleSheets = [sheet];

  const el = (tag, className) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    return node;
  };
  const iconButton = (label, path) => {
    const button = el("button");
    button.type = "button";
    button.title = label;
    button.setAttribute("aria-label", label);
    const NS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(NS, "svg");
    svg.setAttribute("viewBox", "0 0 16 16");
    const shape = document.createElementNS(NS, "path");
    shape.setAttribute("d", path);
    svg.append(shape);
    button.append(svg);
    return button;
  };

  const frame = el("div", "frame");
  const bar = el("div", "bar");
  const label = el("div", "label");
  const time = el("span", "time");
  label.append(el("div", "grip"), time);
  const minimise = iconButton("Minimise", "M3 8h10");
  const closeButton = iconButton("Close", "M4 4l8 8M12 4l-8 8");
  bar.append(label, minimise, closeButton);
  const iframe = el("iframe");
  iframe.title = "Sky Planner";
  iframe.allow = "geolocation";
  iframe.src = chrome.runtime.getURL("planner.html?widget");
  const corner = el("div", "corner");
  frame.append(bar, iframe, corner);
  root.append(frame);

  // ---- Position and size ----
  let box = { x: innerWidth - 384 - 24, y: 24, w: 384, h: 640, small: false };
  const clamp = (value, low, high) => Math.max(low, Math.min(value, Math.max(low, high)));

  function render() {
    const w = box.small ? 156 : clamp(box.w, MIN_W, innerWidth - MARGIN * 2);
    const h = box.small ? 42 : clamp(box.h, MIN_H, innerHeight - MARGIN * 2);
    const x = clamp(box.x, MARGIN, innerWidth - w - MARGIN);
    const y = clamp(box.y, MARGIN, innerHeight - h - MARGIN);
    Object.assign(frame.style, { left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px` });
    frame.classList.toggle("small", box.small);
    const text = box.small ? "Expand" : "Minimise";
    minimise.title = text;
    minimise.setAttribute("aria-label", text);
    minimise.querySelector("path").setAttribute("d", box.small ? "M3 8h10M8 3v10" : "M3 8h10");
    return { x, y, w, h };
  }

  function save() {
    // Fails harmlessly if the extension was reloaded while this page was open.
    try { chrome.storage.local.set({ box }).catch(() => {}); } catch {}
  }

  function track(handle, onMove) {
    handle.addEventListener("pointerdown", (event) => {
      if (event.button !== 0 || event.target.closest("button")) return;
      event.preventDefault();
      const start = { px: event.clientX, py: event.clientY, ...render() };
      handle.setPointerCapture(event.pointerId);
      frame.classList.add("busy");
      const move = (e) => {
        onMove(start, e.clientX - start.px, e.clientY - start.py);
        render();
      };
      const stop = () => {
        handle.removeEventListener("pointermove", move);
        handle.removeEventListener("lostpointercapture", stop);
        frame.classList.remove("busy");
        save();
      };
      handle.addEventListener("pointermove", move);
      handle.addEventListener("lostpointercapture", stop);
    });
  }

  track(bar, (start, dx, dy) => {
    box.x = clamp(start.x + dx, MARGIN, innerWidth - start.w - MARGIN);
    box.y = clamp(start.y + dy, MARGIN, innerHeight - start.h - MARGIN);
  });
  track(corner, (start, dx, dy) => {
    box.x = start.x;
    box.y = start.y;
    box.w = clamp(start.w + dx, MIN_W, innerWidth - start.x - MARGIN);
    box.h = clamp(start.h + dy, MIN_H, innerHeight - start.y - MARGIN);
  });

  function toggleSmall() {
    // Keep the right edge still, so the button stays under the cursor.
    const before = render();
    box.small = !box.small;
    const after = render();
    box.x = before.x + before.w - after.w;
    box.y = before.y;
    render();
    save();
  }
  minimise.addEventListener("click", toggleSmall);

  // ---- Clock shown while minimised ----
  const tick = () => {
    time.textContent = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  };
  tick();
  const timer = setInterval(tick, 1000);

  function close() {
    clearInterval(timer);
    removeEventListener("resize", render);
    host.remove();
    delete globalThis.__floatingWidget;
  }
  closeButton.addEventListener("click", close);
  addEventListener("resize", render);
  globalThis.__floatingWidget = { close };

  chrome.storage.local.get("box").then((saved) => {
    if (!globalThis.__floatingWidget) return;
    box = { ...box, ...saved.box };
    render();
    document.documentElement.append(host);
  });
})();
