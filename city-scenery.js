import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { createOverpass, createElevatedBridge, createSideRoad, createUnderpass } from "./bridges.js";
import { EXTRA_LANDMARKS, createExtraLandmark } from "./extra-landmarks.js";

const treeGeometry = new THREE.IcosahedronGeometry(1, 1);
const domeRibGeometry = new THREE.TorusGeometry(1, 0.035, 4, 16, Math.PI);
const columnGeometry = new THREE.CylinderGeometry(1, 1, 1, 8);
const domeGeometry = new THREE.SphereGeometry(1, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2);
const diskGeometry = new THREE.CircleGeometry(1, 16);
const roofGeometry = new THREE.ConeGeometry(1, 1, 8);

export function mergeFrontage(frontage) {
  const byMaterial = new Map();
  frontage.updateMatrixWorld(true);
  frontage.traverse(object => {
    if (!object.isMesh) return;
    const geometries = byMaterial.get(object.material) || [];
    geometries.push(object.geometry.clone().applyMatrix4(object.matrixWorld));
    byMaterial.set(object.material, geometries);
  });
  frontage.clear();
  for (const [material, geometries] of byMaterial) {
    const geometry = mergeGeometries(geometries);
    for (const part of geometries) part.dispose();
    if (!geometry) throw new Error("No se pudo combinar la geometría del escenario.");
    frontage.add(new THREE.Mesh(geometry, material));
  }
}

function tree(parent, x, z, box, material, palm = false) {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  box(group, palm ? "#806a51" : "#776b5b", 0, 2, 0, 0.25, 4, 0.25);
  if (palm) {
    for (let i = 0; i < 7; i++) {
      const leaf = box(group, "#54875a", 0, 4.15, 0, 0.23, 0.15, 2.5);
      leaf.rotation.y = i * Math.PI * 2 / 7;
      leaf.position.x = Math.sin(leaf.rotation.y) * 0.75;
      leaf.position.z = Math.cos(leaf.rotation.y) * 0.75;
      leaf.rotation.x = 0.18;
    }
  } else {
    for (const [dx, dy, dz, size] of [[0, 4, 0, 1.65], [-0.8, 3.8, 0, 1.15], [0.8, 4.2, 0.3, 1.2]]) {
      const crown = new THREE.Mesh(treeGeometry, material(dy > 4 ? "#608d57" : "#497b53"));
      crown.position.set(dx, dy, dz);
      crown.scale.set(size, size * 0.75, size);
      group.add(crown);
    }
  }
  parent.add(group);
}

export function createCityBlock(index, { box, material }) {
  const group = new THREE.Group();
  const colors = ["#eee9df", "#c5d5d4", "#e7d8c3", "#9eb2bc", "#ded8cf", "#d0c3b9"];
  group.userData.sides = {};
  group.userData.background = {};
  for (const side of [-1, 1]) {
    const frontage = new THREE.Group();
    group.add(frontage);
    group.userData.sides[side] = frontage;
    const x = side * 10;
    const height = 3.6 + (index % 4) * 1.05;
    box(frontage, colors[(index * 2 + (side + 1) / 2) % colors.length], x, height / 2, 0, 6, height, 9);
    box(frontage, "#ecece7", x, height + 0.1, 0, 6.2, 0.2, 9.2);
    for (const z of [-3, 0, 3]) {
      box(frontage, "#718f9a", x - side * 3.02, height * 0.62, z, 0.05, 1.3, 1.5);
      box(frontage, "#f1f0e9", x - side * 3.05, height * 0.38, z, 0.08, 0.1, 1.7);
    }
    box(frontage, ["#a65146", "#d4a654", "#547c88", "#9d7567"][index % 4],
      side * 6.85, 3.5, 0, 0.18, 0.8, 5);
    box(frontage, "#65747b", side * 5.95, 2.8, -5.5, 0.12, 5.6, 0.12);
    box(frontage, "#65747b", side * 5.65, 5.5, -5.5, 0.7, 0.12, 0.15);
    if ((index * 2 + (side + 1) / 2) % 3 === 0) {
      tree(frontage, side * 6.3, 5.5, box, material, index % 4 === 0);
    }
    box(frontage, "#fff3ad", side * 5.3, 5.45, -5.5, 0.3, 0.18, 0.3);
    box(frontage, "#f5d580", side * 5.3, 0.16, -5.5, 0.7, 0.01, 2.8);
    box(frontage, colors[(index + 2) % colors.length], side * 18, 2.7, -1, 8, 5.4, 12);
    box(frontage, "#8da9b1", side * 13.95, 3.1, -1, 0.05, 1.8, 6);
    mergeFrontage(frontage);
    if (side === -1) {
      const infill = new THREE.Group();
      group.add(infill);
      group.userData.infill = infill;
      box(infill, colors[(index * 2) % colors.length], x, height / 2, 0, 6, height, 9);
      box(infill, "#ecece7", x, height + 0.1, 0, 6.2, 0.2, 9.2);
      for (const z of [-3, 0, 3]) {
        box(infill, "#718f9a", x + 3.02, height * 0.62, z, 0.05, 1.3, 1.5);
      }
      mergeFrontage(infill);
      infill.visible = false;
    }
    const background = new THREE.Group();
    group.add(background);
    group.userData.background[side] = background;
    for (let row = 0; row < 3; row++) {
      const height = 4.2 + ((index + row * 2 + (side + 1) / 2) % 4) * 1.05;
      const x = side * (28 + row * 12);
      box(background, colors[(index + row + 3) % colors.length], x, height / 2, 0, 11.6, height, 14.5);
      box(background, "#e5e3d9", x, height + 0.1, 0, 11.7, 0.2, 14.6);
    }
    mergeFrontage(background);
  }
  return group;
}

function palace(group, box, municipal) {
  const x = 17;
  box(group, municipal ? "#e9e9e3" : "#eee7d9", x, 4.1, 0, 13, 8.2, 24);
  for (let z = -10; z <= 10; z += 4) {
    box(group, "#73909a", 10.45, 5.8, z, 0.08, 1.2, 2.1);
    box(group, "#f6f1e7", 10.3, 2, z - 1.3, 0.5, 4, 0.5);
    box(group, "#8f9692", 10.3, 2, z, 0.08, 3.1, 1.9);
  }
  box(group, "#f9f4e8", x, 8.35, 0, 13.5, 0.4, 24.5);
  if (!municipal) {
    box(group, "#f6f1e7", 11.5, 10.5, 0, 3, 4.2, 4);
    box(group, "#d2c1aa", 11.3, 12.7, 0, 3.5, 0.25, 4.4);
    box(group, "#636e6c", 9.95, 10.8, 0, 0.08, 1.3, 1.3);
  }
}

function arch(parent, material, x, y, z, width, height, color) {
  const radius = width / 2;
  const shape = new THREE.Shape();
  shape.moveTo(-radius, 0);
  shape.lineTo(radius, 0);
  shape.lineTo(radius, height - radius);
  shape.absarc(0, height - radius, radius, 0, Math.PI, false);
  shape.closePath();
  const mesh = new THREE.Mesh(new THREE.ShapeGeometry(shape, 8), material(color));
  mesh.rotation.y = -Math.PI / 2;
  mesh.position.set(x, y, z);
  parent.add(mesh);
}

function column(parent, material, x, y, z, radius, height, color) {
  const mesh = new THREE.Mesh(columnGeometry, material(color));
  mesh.position.set(x, y + height / 2, z);
  mesh.scale.set(radius, height, radius);
  parent.add(mesh);
}

function dome(parent, material, x, y, z, radius, height, color) {
  const mesh = new THREE.Mesh(domeGeometry, material(color));
  mesh.position.set(x, y, z);
  mesh.scale.set(radius, height, radius);
  parent.add(mesh);
}

function clock(parent, material, box, x, y, z, radius) {
  const face = new THREE.Mesh(diskGeometry, material("#f5f0df"));
  face.position.set(x, y, z);
  face.rotation.y = -Math.PI / 2;
  face.scale.setScalar(radius);
  parent.add(face);
  box(parent, "#4c5150", x - 0.02, y + radius * 0.17, z, 0.03, radius * 0.4, 0.07);
  box(parent, "#4c5150", x - 0.02, y, z + radius * 0.15, 0.03, 0.07, radius * 0.35);
}

function cathedral(group, box, material) {
  const z = -29;
  const wall = "#e7d8c0";
  const trim = "#f4ead8";
  const shadow = "#796e62";
  box(group, wall, 20, 5.2, z, 19, 10.4, 23);
  box(group, trim, 18, 10.5, z, 16, 0.45, 24);
  box(group, wall, 11.6, 8.3, z, 2.4, 6, 9.5);
  for (const offset of [-9, 9]) {
    const towerZ = z + offset;
    box(group, wall, 12.2, 8.4, towerZ, 4.4, 16.8, 4.5);
    for (const y of [5.1, 10.3, 15.9]) box(group, trim, 12.2, y, towerZ, 4.7, 0.35, 4.8);
    arch(group, material, 9.97, 11.1, towerZ, 2.1, 3.8, shadow);
    for (const dz of [-1.6, 1.6]) column(group, material, 9.85, 10.8, towerZ + dz, 0.23, 4.6, trim);
    box(group, trim, 12.2, 17.1, towerZ, 4.5, 0.45, 4.5);
    dome(group, material, 12.2, 17.35, towerZ, 2, 2.3, "#c8baa5");
    box(group, "#efe6d4", 12.2, 20.25, towerZ, 0.13, 1.5, 0.13);
    box(group, "#efe6d4", 12.2, 20.65, towerZ, 0.13, 0.13, 0.9);
  }
  for (const offset of [-5, 0, 5]) {
    const doorZ = z + offset;
    arch(group, material, 10.39, 0.7, doorZ, offset ? 2.7 : 3.6, offset ? 4.4 : 5.4, trim);
    arch(group, material, 10.35, 0.8, doorZ, offset ? 2.1 : 2.9, offset ? 3.9 : 4.8, "#6b5549");
    for (const dz of [-1.9, 1.9]) column(group, material, 10.1, 0.7, doorZ + dz, 0.17, 4.8, trim);
  }
  for (const dz of [-1.6, 1.6]) {
    arch(group, material, 10.36, 7.3, z + dz, 1.25, 2.8, "#718990");
  }
  box(group, trim, 10.2, 10.5, z, 1, 0.4, 9.5);
  clock(group, material, box, 10.15, 12.1, z, 0.75);
  box(group, trim, 10.8, 13.3, z, 1.5, 0.35, 7.5);
  box(group, wall, 20, 11.2, z, 6.4, 1.4, 6.4);
  dome(group, material, 20, 11.9, z, 3.2, 3.2, "#c7b9a6");
  box(group, trim, 20, 15.6, z, 0.18, 1.3, 0.18);
  box(group, trim, 20, 16, z, 0.18, 0.15, 0.9);
}

function governmentPalace(group, box, material) {
  const z = 29;
  const wall = "#eae8df";
  const trim = "#f8f5eb";
  box(group, wall, 19, 4.6, z, 16, 9.2, 29);
  for (const y of [0.6, 4.8, 9.3]) box(group, trim, 10.8, y, z, 0.65, 0.35, 29.5);
  for (let dz = -12; dz <= 12; dz += 3) {
    arch(group, material, 10.95, 0.8, z + dz, 1.9, 3.4, "#7d8988");
    arch(group, material, 10.94, 5.4, z + dz, 1.8, 2.8, "#84979a");
    column(group, material, 10.65, 0.8, z + dz - 1.25, 0.18, 8.3, trim);
    box(group, trim, 10.65, 5.15, z + dz, 0.6, 0.14, 2.4);
  }
  box(group, trim, 10.45, 5.8, z, 1, 11.4, 5.8);
  arch(group, material, 9.93, 0.8, z, 3, 4.2, "#675e55");
  arch(group, material, 9.91, 6.1, z, 2.5, 3.2, "#8da2a5");
  box(group, "#d4cbbd", 9.6, 5.8, z, 1, 0.25, 3.6);
  for (const dz of [-1.8, 1.8]) column(group, material, 9.75, 5.8, z + dz, 0.2, 3.9, trim);
  box(group, wall, 10.5, 12.1, z, 2.7, 2.5, 4.4);
  box(group, trim, 10.5, 13.4, z, 3, 0.35, 5);
  clock(group, material, box, 9.1, 12.1, z, 0.85);
  dome(group, material, 10.5, 13.6, z, 1.8, 1.2, "#c6b8a2");
}

function plazaZaragoza(group, box, material) {
  const centerX = -19;
  box(group, "#d6d1c5", -21.5, 0.15, 0, 23, 0.3, 69);
  box(group, "#ece5d7", centerX, 0.38, 0, 9, 0.45, 9);
  box(group, "#d6d1c5", centerX, 0.68, 0, 7, 0.25, 7);
  for (let i = 0; i < 8; i++) {
    const angle = i * Math.PI / 4;
    const x = centerX + Math.cos(angle) * 2.9;
    const z = Math.sin(angle) * 2.9;
    column(group, material, x, 0.8, z, 0.13, 3.7, "#556e63");
    box(group, "#556e63", x, 1.6, z, 0.35, 0.12, 0.35);
  }
  box(group, "#556e63", centerX, 4.45, 0, 6.7, 0.18, 6.7);
  const roof = new THREE.Mesh(roofGeometry, material("#8eaaa0"));
  roof.position.set(centerX, 5.35, 0);
  roof.scale.set(4.5, 1.7, 4.5);
  group.add(roof);
  column(group, material, centerX, 6.2, 0, 0.1, 0.7, "#d6c6a9");
  for (const z of [-24, -12, 12, 24]) {
    tree(group, -27, z, box, material, false);
    tree(group, -13, z, box, material, false);
  }
  for (const z of [-15, 15]) {
    box(group, "#6d796c", -14.2, 0.65, z, 1.1, 0.16, 2.2);
    box(group, "#6d796c", -14.7, 1.05, z, 0.15, 0.9, 2.2);
    column(group, material, -11.5, 0, z - 4, 0.09, 4.3, "#586c61");
    box(group, "#efdfab", -11.5, 4.35, z - 4, 0.35, 0.4, 0.35);
  }
}

function historicCenter(group, box, material) {
  group.userData.ownedGeometries = [];
  group.userData.curveSections = true;
  for (const build of [cathedral, plazaZaragoza, governmentPalace]) {
    const section = new THREE.Group();
    group.add(section);
    build(section, box, material);
    if (build === cathedral) {
      const pivot = new THREE.Group();
      pivot.position.set(20, 0, -29);
      for (const child of [...section.children]) {
        child.position.x -= 20;
        child.position.z += 29;
        pivot.add(child);
      }
      pivot.rotation.y = 0.5;
      section.add(pivot);
    }
    const byMaterial = new Map();
    section.updateMatrixWorld(true);
    section.traverse(object => {
      if (!object.isMesh) return;
      const geometry = object.geometry.index ? object.geometry.toNonIndexed() : object.geometry.clone();
      geometry.applyMatrix4(object.matrixWorld);
      const parts = byMaterial.get(object.material) || [];
      parts.push(geometry);
      byMaterial.set(object.material, parts);
    });
    section.clear();
    const sectionZ = build === cathedral ? -29 : build === governmentPalace ? 29 : 0;
    for (const [meshMaterial, parts] of byMaterial) {
      const geometry = mergeGeometries(parts);
      for (const part of parts) part.dispose();
      if (!geometry) throw new Error("No se pudo combinar la geometría del centro histórico.");
      geometry.translate(0, 0, -sectionZ);
      group.userData.ownedGeometries.push(geometry);
      section.add(new THREE.Mesh(geometry, meshMaterial));
    }
    section.position.z = sectionZ;
  }
}

export function disposeLandmark(group) {
  for (const geometry of group.userData.ownedGeometries || []) geometry.dispose();
}

function auditorium(group, box) {
  box(group, "#eeeae0", 18, 4.8, 0, 15, 9.6, 25);
  box(group, "#faf7ed", 10.4, 5.5, 0, 0.5, 10, 15);
  for (let z = -5; z <= 5; z += 2.5) {
    box(group, "#948d7e", 10.1, 5, z, 0.08, 7, 1.2);
    box(group, "#e0d9c9", 10, 8.7, z, 0.15, 0.35, 1.5);
  }
  box(group, "#d5d0c4", 12, 0.5, 0, 5, 1, 18);
}

function culturalCenter(group, box, material) {
  box(group, "#b46e5c", 18, 3.8, 0, 15, 7.6, 22);
  box(group, "#e0c3a9", 10.4, 4.4, 0, 0.5, 8.8, 12);
  for (let z = -5; z <= 5; z += 2) {
    box(group, "#eee4d4", 10, 4, z, 0.2, 7, 0.18);
  }
  box(group, "#eee4d4", 10, 7.7, 0, 0.2, 0.2, 11);
  for (let i = 0; i < 6; i++) {
    const rib = new THREE.Mesh(domeRibGeometry, material("#eee4d4"));
    rib.position.set(17, 7.6, 0);
    rib.scale.setScalar(4.4);
    rib.rotation.y = i * Math.PI / 6;
    group.add(rib);
  }
}

export const LANDMARKS = [
  "sentido-contrario", "gobierno", "municipal", "zubeldia",
  "cultura", "luis-encinas", "2010", "hidalgo", "rio-sonora", "puente-elevado",
  "desnivel", ...EXTRA_LANDMARKS
];

const LANDMARK_WEIGHTS = { "2010": 18, "sentido-contrario": 15, "desnivel": 6 };

export function createLandmark(name, helpers, { bridgeIncident = false, oncoming = false, lanes } = {}) {
  const group = new THREE.Group();
  const { box, material } = helpers;
  if (name === "gobierno") historicCenter(group, box, material);
  if (name === "municipal") palace(group, box, true);
  if (name === "zubeldia") auditorium(group, box);
  if (name === "cultura") culturalCenter(group, box, material);
  if (name === "luis-encinas" || name === "2010") createOverpass(group, helpers, name === "2010", name === "2010" && bridgeIncident);
  if (name === "puente-elevado") createElevatedBridge(group, helpers, oncoming, lanes);
  if (name === "sentido-contrario") createSideRoad(group, helpers, { lanes });
  if (name === "desnivel") createUnderpass(group, helpers);
  if (EXTRA_LANDMARKS.includes(name)) createExtraLandmark(name, group, helpers, tree);
  if (name === "hidalgo") {
    for (const side of [-1, 1]) {
      box(group, "#d5d0c4", side * 13, 0.15, 0, 10, 0.3, 35);
      for (let z = -16; z <= 16; z += 8) tree(group, side * 8, z, box, material);
      for (const z of [-8, 8]) {
        box(group, "#847765", side * 11, 0.7, z, 1.1, 0.18, 2.4);
        box(group, "#847765", side * 11.45, 1, z, 0.16, 0.8, 2.4);
      }
    }
  }
  if (name === "rio-sonora") {
    for (const side of [-1, 1]) {
      box(group, "#b9b8ac", side * 8, 0.6, 0, 0.3, 1.2, 35);
      for (let z = -15; z <= 15; z += 5) box(group, "#d7d2c6", side * 8, 0.8, z, 0.5, 1.6, 0.5);
      for (let z = -12; z <= 12; z += 12) tree(group, side * 11, z, box, material, true);
    }
  }
  return group;
}

export function chooseLandmark(previous, random = Math.random, excluded = []) {
  const choices = LANDMARKS.filter(name => name !== previous && !excluded.includes(name));
  let choice = random() * choices.reduce((sum, name) => sum + (LANDMARK_WEIGHTS[name] || 1), 0);
  for (const name of choices) {
    choice -= LANDMARK_WEIGHTS[name] || 1;
    if (choice < 0) return name;
  }
  throw new Error("No se pudo seleccionar un lugar del recorrido.");
}
