// Runs before the page is drawn, so it opens in the right light, language and direction, on a small copy of the last picture.
(() => {
  const root = document.documentElement;
  try {
    const saved = JSON.parse(localStorage.getItem("sky:look") ?? "{}");
    if (saved.theme) root.dataset.theme = saved.theme;
    root.dataset.scene = saved.scene ?? "lake";
    if (saved.lang) { root.lang = saved.lang; root.dir = saved.lang === "fa" ? "rtl" : "ltr"; }
    const poster = localStorage.getItem("sky:poster");
    if (poster) root.style.setProperty("--poster", `url("${poster}")`);
  } catch { /* first run, or storage is off */ }
  if (location.search && location.search !== "?page") root.classList.add("floating");
  if (location.search === "?widget") root.classList.add("framed");
})();
