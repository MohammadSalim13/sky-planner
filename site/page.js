// The introduction page. Where html.live is set, the real planner is its stage: this file says which scene is being read and
// how far, and stage.js moves the sun to match. Everywhere else the page is words and pictures, and only the small helpers run.
const root = document.documentElement;
const $ = (id) => document.getElementById(id);
const clamp = (part) => Math.min(1, Math.max(0, part));
const live = () => root.classList.contains("live");

// ================= The planner on stage =================
const scenes = [...document.querySelectorAll("[data-scene]")];
const first = scenes[0];
const last = scenes.at(-1);
const trying = $("try");
const sheet = $("sheet");
const PATIENCE = 25000; // if the planner hasn't drawn anything by then, the pictures take its place

let planner = null; // its frame
let tour = null; // its controls, once it is ready
let shown = null; // the scene whose words are on screen
let asked = 0;

// The scene that crosses the middle of the window, and how much of it has gone by.
const begins = (scene) => (scene === first ? innerHeight / 2 : scene.offsetTop);
const ends = (scene) => scene.offsetTop + scene.offsetHeight;
function place() {
  const { top, bottom } = sheet.getBoundingClientRect();
  if (top <= 0) return bottom < innerHeight * 2.5 ? [last, clamp(1 - bottom / innerHeight)] : [trying, 1];
  const middle = scrollY + innerHeight / 2;
  const scene = scenes.findLast((one) => one !== last && one.offsetTop <= middle) ?? first;
  return [scene, clamp((middle - begins(scene)) / (ends(scene) - begins(scene)))];
}

function read() {
  asked = 0;
  if (!live()) return;
  const [scene, part] = place();
  if (scene !== shown) {
    shown?.classList.remove("on");
    scene.classList.add("on");
    shown = scene;
    root.classList.toggle("trying", scene === trying && Boolean(tour));
    if (planner) for (const [name, value] of [["tabindex", "-1"], ["aria-hidden", "true"]]) { if (scene === trying) planner.removeAttribute(name); else planner.setAttribute(name, value); }
  }
  if (!tour) return;
  const { top, bottom } = sheet.getBoundingClientRect();
  const covered = top < -innerHeight && bottom >= innerHeight * 2.5;
  tour.rest(covered);
  if (!covered) tour.go(scene.dataset.scene, part);
}
const ask = () => { asked ||= requestAnimationFrame(read); };

// What the planner tells the page.
window.skyPage = {
  ready(controls) {
    tour = controls;
    planner.classList.add("ready");
    $("city").textContent = tour.place();
    const [scene, part] = place();
    root.classList.toggle("trying", scene === trying);
    return [scene.dataset.scene, part];
  },
  unable: () => leave(),
  hushed: (on) => root.classList.toggle("hushed", on),
  // Someone holds the sun: the page goes where the sun is taken.
  dragged(spot) {
    const scene = spot && scenes.find((one) => one.dataset.scene === spot.scene);
    if (scene) scrollTo({ top: begins(scene) + spot.part * (ends(scene) - begins(scene)) - innerHeight / 2, behavior: "instant" });
  },
};

// Changing between the two pages keeps the reader at the scene they were in.
function stay(change) {
  const scene = scrollY > innerHeight / 2 && sheet.getBoundingClientRect().top > 0 ? place()[0] : null;
  change();
  scene?.scrollIntoView({ behavior: "instant" });
}
function enter() {
  root.classList.add("live");
  planner = Object.assign(document.createElement("iframe"), { className: "planner", title: "Sky Planner, with a made-up day in it", src: "try/#stage" });
  planner.setAttribute("tabindex", "-1");
  planner.setAttribute("aria-hidden", "true");
  trying.append(planner);
  shown = null;
  read();
  const waiting = planner;
  setTimeout(() => { if (planner === waiting && !tour) leave(); }, PATIENCE);
}
function leave() {
  stay(() => {
    planner?.remove();
    planner = tour = null;
    root.classList.remove("live", "trying", "hushed");
  });
}
if (live()) enter();
wide.addEventListener("change", () => { if (!wide.matches) { if (planner) leave(); } else if (!planner && able) stay(enter); });
addEventListener("scroll", ask, { passive: true });
addEventListener("resize", ask);
// Tab can reach words that are out of sight: the page goes to them.
addEventListener("focusin", ({ target }) => {
  const scene = target !== planner && target.closest?.("[data-scene]");
  if (live() && scene && scene !== shown) scene.scrollIntoView({ behavior: "instant" });
});
for (const button of document.querySelectorAll("[data-call]")) button.addEventListener("click", () => tour?.summon(button.dataset.call));

// ================= Copying Chrome's address, and sending this page to a computer =================
const forget = new Map();
function say(id, text) {
  $(id).textContent = text;
  clearTimeout(forget.get(id));
  forget.set(id, setTimeout(() => { $(id).textContent = ""; }, 6000));
}
$("copy").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText($("address").textContent);
    say("copied", "Copied. Now paste it in the address bar.");
  } catch {
    getSelection().selectAllChildren($("address"));
    say("copied", "Your browser didn’t allow it. The address is selected, so copy it yourself.");
  }
});
const home = new URL("./#install", document.baseURI).href;
if (!navigator.share) $("send").textContent = "Copy the link";
$("send").addEventListener("click", async () => {
  try {
    if (navigator.share) return await navigator.share({ title: document.title, url: home });
    await navigator.clipboard.writeText(home);
    say("sent", "Copied. Paste it in a message to yourself.");
  } catch (error) { if (error.name !== "AbortError") say("sent", "Your browser didn’t allow it. Copy the address of this page instead."); }
});

// ================= The small planner, opened here as the extension opens it over any website =================
let box = {};
window.chrome ??= {};
chrome.runtime = { getURL: () => new URL("try/?widget", document.baseURI).href };
chrome.storage = { local: { get: async () => ({ box }), set: async (saved) => { ({ box } = saved); } } };
const float = $("float");
const words = float.textContent;
// Run once it opens the window, run again it closes it: the toolbar icon does the same.
const toggle = () => document.head.append(Object.assign(document.createElement("script"), { src: "sky-planner/widget.js", onload() { this.remove(); } }));
new MutationObserver(() => {
  const open = Boolean(globalThis.__floatingWidget);
  float.textContent = open ? "Close it" : words;
  float.setAttribute("aria-expanded", open);
}).observe(root, { childList: true });
float.addEventListener("click", toggle);
addEventListener("keydown", (event) => {
  if (event.code !== "KeyW" || !event.altKey || event.metaKey || event.ctrlKey || !live()) return;
  event.preventDefault();
  toggle();
});

if (/mac/i.test(navigator.userAgentData?.platform ?? navigator.platform)) for (const key of document.querySelectorAll(".alt")) key.textContent = "Option";
