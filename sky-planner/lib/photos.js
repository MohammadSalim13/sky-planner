// Photo albums: pictures from this computer, or a shared Google Photos album link.
import { state, set, newId } from "./store.js";

const MAX_SIDE = 1080; // plenty for the photo widget on a sharp screen
const REFRESH_AFTER = 12 * 3600 * 1000;
export const photoKey = (id) => `photo:${id}`;

async function shrink(file) {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = new OffscreenCanvas(Math.round(bitmap.width * scale), Math.round(bitmap.height * scale));
  const context = canvas.getContext("2d");
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await canvas.convertToBlob({ type: "image/jpeg", quality: 0.85 });
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

export async function addFromComputer(files, onProgress, fallbackName) {
  const images = [...files].filter((file) => file.type.startsWith("image/") || /\.hei[cf]$/i.test(file.name));
  const items = [];
  let failed = 0;
  for (const [index, file] of images.entries()) {
    onProgress(index + 1, images.length);
    try {
      const id = newId();
      await chrome.storage.local.set({ [photoKey(id)]: await shrink(file) });
      items.push(id);
    } catch {
      failed += 1;
    }
  }
  if (items.length) {
    const folder = files[0]?.webkitRelativePath?.split("/")[0];
    const album = { id: newId(), type: "local", name: folder || fallbackName, shown: true, items };
    await set("albums", [...state.albums, album]);
  }
  return { added: items.length, failed, found: images.length };
}

// Google closed album access to apps in 2025, so this reads the page that a
// shared album link opens, the same page anyone with the link can see.
async function readGoogleAlbum(link) {
  const url = new URL(link);
  // To browsers, the short link answers with a page that moves on by script, so no album arrives. This makes it redirect.
  if (url.hostname === "photos.app.goo.gl") url.searchParams.set("_imcp", "1");
  const response = await fetch(url, { credentials: "omit" });
  if (!response.ok) throw new Error("unreachable");
  const html = await response.text();
  const urls = new Set();
  for (const [, url, w, h] of html.matchAll(/"(https:\/\/lh3\.googleusercontent\.com\/(?:pw\/)?[\w-]{40,})",(\d+),(\d+)/g)) {
    if (Number(w) >= 200 && Number(h) >= 200) urls.add(url);
  }
  const title = new DOMParser().parseFromString(html, "text/html").querySelector('meta[property="og:title"]')?.content;
  return { items: [...urls], name: title?.split(" · ")[0].trim() || "Google Photos album" };
}

export function isGoogleLink(text) {
  try {
    const url = new URL(text.trim());
    if (url.protocol !== "https:") return false;
    return url.hostname === "photos.app.goo.gl" || (url.hostname === "photos.google.com" && url.pathname.startsWith("/share/"));
  } catch {
    return false;
  }
}

export async function addFromGoogle(text) {
  const link = text.trim();
  const { items, name } = await readGoogleAlbum(link);
  if (!items.length) throw new Error("empty");
  const others = state.albums.filter((album) => album.link !== link);
  await set("albums", [...others, { id: newId(), type: "google", name, link, shown: true, items, checked: Date.now() }]);
  return items.length;
}

// Picks up photos added to shared albums since last time. Keeps the old list if Google can't be reached.
export async function refreshGoogleAlbums(force = false) {
  for (const { id, link, checked } of state.albums.filter((album) => album.type === "google")) {
    if (!force && Date.now() - checked < REFRESH_AFTER) continue;
    try {
      const { items } = await readGoogleAlbum(link);
      if (!items.length) continue;
      await set("albums", state.albums.map((album) => (album.id === id ? { ...album, items, checked: Date.now() } : album)));
    } catch {
      // Offline or blocked: the saved list still works.
    }
  }
}

// An album leaves the list at once. Its stored copies are only erased when that can no longer be taken back.
export async function dropAlbum(id) {
  const album = state.albums.find((entry) => entry.id === id);
  await set("albums", state.albums.filter((entry) => entry.id !== id));
  if (album?.type === "local") {
    const { photoTrash = [] } = await chrome.storage.local.get("photoTrash");
    await chrome.storage.local.set({ photoTrash: [...photoTrash, ...album.items] });
  }
  return album;
}
// only: just these photos, if they are still in it. Something else may have been thrown away since, and still be taken back.
export async function emptyTrash(only) {
  const { photoTrash = [], albums = [] } = await chrome.storage.local.get(["photoTrash", "albums"]);
  if (!photoTrash.length) return;
  const kept = new Set(albums.flatMap((album) => album.items));
  const later = only ? photoTrash.filter((id) => !only.includes(id)) : [];
  await chrome.storage.local.set({ photoTrash: later });
  await chrome.storage.local.remove(photoTrash.filter((id) => !kept.has(id) && !later.includes(id)).map(photoKey));
}

export const shownPhotos = () =>
  state.albums.filter((album) => album.shown).flatMap((album) => album.items.map((item) => ({ type: album.type, item })));

export async function photoSource({ type, item }) {
  if (type === "google") return `${item}=w1280-h1120`;
  return (await chrome.storage.local.get(photoKey(item)))[photoKey(item)];
}
