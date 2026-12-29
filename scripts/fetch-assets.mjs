import { mkdir, readFile, writeFile, readdir, copyFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const publicRoot = path.join(root, "public");
const assetsRoot = path.join(publicRoot, "assets");
const modelsRoot = path.join(assetsRoot, "models");
const packsRoot = path.join(assetsRoot, "packs");
await Promise.all([mkdir(modelsRoot, { recursive: true }), mkdir(packsRoot, { recursive: true })]);

const sources = [
  {
    id: "semi",
    url: "https://tevy.dev/models/semi-truck/v1/lod2.glb",
    target: path.join(modelsRoot, "semi-truck-lod2.glb"),
    license: "CC0-1.0",
    attribution: "Tevy — Semi Truck and Trailer, LOD2 (11,042 triangles)"
  },
  {
    id: "police",
    url: "https://www.getcarve.app/assets/car-police-car.glb",
    target: path.join(modelsRoot, "police-car.glb"),
    license: "CC0-1.0",
    attribution: "Kenney Police Car, distributed through Carve"
  },
  {
    id: "trailer",
    url: "https://grab3d.com/dl/truck-trailer/truck-trailer.glb",
    target: path.join(modelsRoot, "truck-trailer.glb"),
    license: "CC0-1.0",
    attribution: "Grab3D — Lightweight Truck Trailer"
  }
];

async function fetchFile(url, target) {
  const response = await fetch(url, {
    redirect: "follow",
    signal: AbortSignal.timeout(45000),
    headers: { "User-Agent": "Novera-Haulage-Asset-Builder/1.0" }
  });
  if (!response.ok) throw new Error("HTTP " + response.status + " for " + url);
  const data = Buffer.from(await response.arrayBuffer());
  if (data.length < 1024) throw new Error("Downloaded file is unexpectedly small: " + data.length);
  await mkdir(path.dirname(target), { recursive: true });
  await writeFile(target, data);
  return { bytes: data.length, finalUrl: response.url };
}

const results = [];
for (const source of sources) {
  try {
    const result = await fetchFile(source.url, source.target);
    results.push({ ...source, status: "downloaded", bytes: result.bytes, finalUrl: result.finalUrl });
    console.log("Downloaded", source.id, result.bytes, "bytes");
  } catch (error) {
    results.push({ ...source, status: "optional-fallback", error: String(error) });
    console.warn("Optional asset unavailable:", source.id, String(error));
  }
}

const packs = [
  {
    id: "kenney-car-kit",
    url: "https://kenney.nl/media/pages/assets/car-kit/1a312ec241-1775131960/kenney_car-kit.zip",
    zip: path.join(packsRoot, "kenney-car-kit.zip"),
    directory: path.join(packsRoot, "kenney-car-kit"),
    license: "CC0-1.0"
  },
  {
    id: "kenney-interface-sounds",
    url: "https://kenney.nl/media/pages/assets/interface-sounds/fa43c1dd4d-1677589452/kenney_interface-sounds.zip",
    zip: path.join(packsRoot, "kenney-interface-sounds.zip"),
    directory: path.join(packsRoot, "kenney-interface-sounds"),
    license: "CC0-1.0"
  }
];

for (const pack of packs) {
  try {
    const result = await fetchFile(pack.url, pack.zip);
    await mkdir(pack.directory, { recursive: true });
    execFileSync("unzip", ["-o", "-q", pack.zip, "-d", pack.directory]);
    results.push({ id: pack.id, url: pack.url, status: "downloaded", bytes: result.bytes, license: pack.license });
    console.log("Downloaded and unpacked", pack.id, result.bytes, "bytes");
  } catch (error) {
    results.push({ id: pack.id, url: pack.url, status: "optional-fallback", license: pack.license, error: String(error) });
    console.warn("Optional pack unavailable:", pack.id, String(error));
  }
}

async function walk(dir, output = []) {
  if (!existsSync(dir)) return output;
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) await walk(full, output);
    else output.push(full);
  }
  return output;
}

const carFiles = await walk(path.join(packsRoot, "kenney-car-kit"));
const modelCandidates = carFiles.filter(file => /\.(glb|gltf)$/i.test(file));
const pick = patterns => modelCandidates.find(file => patterns.some(pattern => pattern.test(path.basename(file)))) || null;
const npcCar = pick([/sedan/i, /car.*sport/i, /police/i, /taxi/i]);
const utilityCar = pick([/pickup/i, /van/i, /ambulance/i, /truck/i]);
const optionalModels = {};
for (const [key, file] of Object.entries({ npcCar, utilityCar })) {
  if (!file) continue;
  const destination = path.join(modelsRoot, key + path.extname(file).toLowerCase());
  try {
    await copyFile(file, destination);
    optionalModels[key] = "/assets/models/" + path.basename(destination);
  } catch {}
}

const manifest = {
  generatedAt: new Date().toISOString(),
  assets: results.map(item => ({
    id: item.id,
    status: item.status,
    url: item.url,
    license: item.license,
    attribution: item.attribution || undefined,
    bytes: item.bytes,
    error: item.error || undefined
  })),
  models: {
    semi: existsSync(path.join(modelsRoot, "semi-truck-lod2.glb")) ? "/assets/models/semi-truck-lod2.glb" : null,
    police: existsSync(path.join(modelsRoot, "police-car.glb")) ? "/assets/models/police-car.glb" : null,
    trailer: existsSync(path.join(modelsRoot, "truck-trailer.glb")) ? "/assets/models/truck-trailer.glb" : null,
    ...optionalModels
  }
};
await writeFile(path.join(assetsRoot, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n");
console.log("Asset manifest written. Bundled model paths:", manifest.models);
