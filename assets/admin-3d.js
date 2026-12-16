// Owner portal: turns an STL or STEP file into the .glb the site's 3D viewer uses.
// Runs in the browser, so nothing has to go through a server. The STEP reader (about 7 MB)
// only downloads the first time a STEP file is picked.
import * as THREE from "./vendor/three/three.module.min.js";
import { STLLoader } from "./vendor/three/STLLoader.js";
import { GLTFExporter } from "./vendor/three/GLTFExporter.js";
import { mergeGeometries, mergeVertices, toCreasedNormals } from "./vendor/three/BufferGeometryUtils.js";

const FINISH = {
  steel:    { color: [0.42, 0.44, 0.46], metalness: 0.85, roughness: 0.42 },
  aluminum: { color: [0.74, 0.75, 0.77], metalness: 0.9, roughness: 0.3 },
  black:    { color: [0.04, 0.04, 0.045], metalness: 0.25, roughness: 0.55 },
  print:    { color: [0.07, 0.07, 0.08], metalness: 0.0, roughness: 0.7 }
};

let occt = null;
function loadOcct() {
  if (occt) return occt;
  occt = new Promise((ok, bad) => {
    const s = document.createElement("script");
    s.src = "assets/vendor/occt/occt-import-js.js";
    s.onload = () => window.occtimportjs({ locateFile: (f) => "assets/vendor/occt/" + f }).then(ok, bad);
    s.onerror = () => bad(new Error("The STEP reader couldn't load."));
    document.head.appendChild(s);
  }).catch((e) => { occt = null; throw e; });
  return occt;
}

async function stepGeometry(buf) {
  const lib = await loadOcct();
  const res = lib.ReadStepFile(new Uint8Array(buf), null);
  if (!res || !res.success || !res.meshes || !res.meshes.length) throw new Error("That STEP file has no solid bodies to show.");
  const parts = res.meshes.map((m) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(m.attributes.position.array, 3));
    g.setIndex(Array.from(m.index.array));
    return g.toNonIndexed();
  });
  return { geo: parts.length > 1 ? mergeGeometries(parts) : parts[0], unit: "mm" };
}

function stlGeometry(buf) {
  const g = new STLLoader().parse(buf);
  g.deleteAttribute("normal");
  if (g.getAttribute("color")) g.deleteAttribute("color");
  return { geo: g.index ? g.toNonIndexed() : g, unit: null };
}

// file: File; opts: { units: "auto" | "mm" | "in", finish: "steel" | "aluminum" | "black" | "print" }
export async function convert(file, opts = {}) {
  const name = (file.name || "").toLowerCase();
  const buf = await file.arrayBuffer();
  let src;
  if (/\.(step|stp)$/.test(name)) src = await stepGeometry(buf);
  else if (/\.stl$/.test(name)) src = stlGeometry(buf);
  else throw new Error("Use an STL or STEP file.");
  let geo = src.geo;
  if (!geo.getAttribute("position") || geo.getAttribute("position").count < 3) throw new Error("That file is empty.");

  // Units: STEP is always millimeters. STL has none, so "auto" guesses inches for small numbers.
  geo.computeBoundingBox();
  const raw = new THREE.Vector3(); geo.boundingBox.getSize(raw);
  let unit = src.unit || (opts.units === "in" ? "in" : opts.units === "mm" ? "mm" : (Math.max(raw.x, raw.y, raw.z) < 60 ? "in" : "mm"));
  const toM = unit === "in" ? 0.0254 : 0.001;
  geo.scale(toM, toM, toM);

  // CAD is Z-up, the viewer is Y-up. Stand flat plates up so they face the camera.
  geo.rotateX(-Math.PI / 2);
  geo.computeBoundingBox();
  let e = new THREE.Vector3(); geo.boundingBox.getSize(e);
  if (e.y < 0.25 * Math.min(e.x, e.z)) { geo.rotateX(Math.PI / 2); geo.computeBoundingBox(); geo.boundingBox.getSize(e); }
  const c = new THREE.Vector3(); geo.boundingBox.getCenter(c);
  geo.translate(-c.x, -geo.boundingBox.min.y, -c.z);

  // Smooth curved faces, keep sharp edges sharp
  geo = toCreasedNormals(geo, THREE.MathUtils.degToRad(25));
  const tris = geo.getAttribute("position").count / 3;
  geo = mergeVertices(geo); // share corners so the file stays small

  const f = FINISH[opts.finish] || FINISH.steel;
  const mat = new THREE.MeshStandardMaterial({ metalness: f.metalness, roughness: f.roughness });
  mat.color.setRGB(f.color[0], f.color[1], f.color[2], THREE.LinearSRGBColorSpace);
  mat.name = opts.finish || "steel";
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = (file.name || "part").replace(/\.[^.]+$/, "");

  const out = await new GLTFExporter().parseAsync(mesh, { binary: true });
  const blob = new Blob([out], { type: "model/gltf-binary" });
  const mm = [e.x, e.y, e.z].map((v) => v * 1000);
  return { blob, unit, mm, inches: mm.map((v) => v / 25.4), triangles: tris };
}
