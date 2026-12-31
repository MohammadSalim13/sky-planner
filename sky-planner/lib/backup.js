// A backup is one JSON file with everything in it. The photos come last, one to a line, so the file is written and
// read piece by piece: a few thousand photos together are more than fits in one string.
import { state, snapshot, restore } from "./store.js";
import { photoKey, photoSource } from "./photos.js";

const PHOTOS = '  "photos": {';
const localPhotos = () => state.albums.filter((album) => album.type === "local").flatMap((album) => album.items);

export async function saveBackup(onProgress) {
  const parts = [JSON.stringify(snapshot(), null, 2).slice(0, -2), `,\n${PHOTOS}`]; // the slice opens the last bracket again
  const ids = localPhotos();
  let comma = "";
  for (const [index, id] of ids.entries()) {
    onProgress(index + 1, ids.length);
    const source = await photoSource({ type: "local", item: id });
    if (!source) continue;
    parts.push(new Blob([`${comma}\n    ${JSON.stringify(id)}: ${JSON.stringify(source)}`]));
    comma = ",";
  }
  return new Blob([...parts, "\n  }\n}\n"], { type: "application/json" });
}

async function eachLine(file, run) {
  const reader = file.stream().pipeThrough(new TextDecoderStream()).getReader();
  let line = [];
  for (let { done, value } = await reader.read(); !done; { done, value } = await reader.read()) {
    const [end, ...more] = value.split("\n");
    line.push(end);
    for (const start of more) { await run(line.join("").trimEnd()); line = [start]; }
  }
  await run(line.join("").trimEnd());
}

// What is in a file, before anything is replaced: { data, photos }. photos is how many it holds, or null for a
// backup from before 3.4.1, which has no place for them. Throws if the file is something else, or was cut off.
export async function readBackup(file) {
  const head = [];
  let photos = null, whole = true;
  await eachLine(file, (line) => {
    if (photos === null && line === PHOTOS) { photos = 0; whole = false; } else if (photos === null) head.push(line);
    else if (line === "  }") whole = true;
    else if (!whole) photos += 1;
  });
  const data = JSON.parse(photos === null ? head.join("\n") : `${head.join("\n").replace(/,$/, "")}}`);
  if (data?.app !== "sky-planner" || !whole) throw new Error("not a planner backup");
  return { data, photos };
}

// The photos go in first. If one of them can't be stored, everything here stays as it was.
export async function loadBackup(file, { data, photos }, onProgress) {
  const had = new Set(localPhotos());
  const added = [];
  let inside = false;
  try {
    if (photos) await eachLine(file, async (line) => {
      if (!inside || line === "  }") { inside = line === PHOTOS; return; }
      const [[id, source]] = Object.entries(JSON.parse(`{${line.replace(/,$/, "")}}`));
      if (!/^data:image\//.test(source)) return; // only pictures, never an address
      onProgress(added.length + 1, photos);
      added.push(id);
      await chrome.storage.local.set({ [photoKey(id)]: source });
    });
    await restore(data, photos !== null);
  } catch (error) {
    await chrome.storage.local.remove(added.filter((id) => !had.has(id)).map(photoKey));
    throw error;
  }
}
