import * as THREE from "three";
import { createRoadHazard, disposeRoadHazard } from "./road-hazards.js";
import { mergeFrontage } from "./city-scenery.js";

const VARIANTS = ["potholes", "sinkhole", "flooded", "sewage"];
const headGeometry = new THREE.IcosahedronGeometry(0.18, 1);
const coneGeometry = new THREE.CylinderGeometry(0.06, 0.23, 0.7, 8);

export function chooseRepairZone(random = Math.random) {
  return {
    firstLane: Math.floor(random() * 3),
    length: 50 + Math.floor(random() * 51),
    variant: VARIANTS[Math.floor(random() * VARIANTS.length)]
  };
}

function cone(parent, x, z, helpers) {
  helpers.box(parent, "#303636", x, 0.08, z, 0.55, 0.1, 0.55);
  const cone = new THREE.Mesh(coneGeometry, helpers.material("#ef702f"));
  cone.position.set(x, 0.48, z);
  parent.add(cone);
  helpers.box(parent, "#eee9d9", x, 0.52, z, 0.22, 0.12, 0.22);
}

function barrier(parent, z, lane, helpers) {
  helpers.box(parent, "#ef702f", 0, 0.63, z, 2.65, 0.85, 0.3);
  for (const x of [-1, 1]) {
    helpers.box(parent, "#ef702f", x, 0.12, z, 0.5, 0.18, 0.7);
    helpers.box(parent, "#ef702f", x, 1.16, z, 0.2, 0.25, 0.3);
  }
  const directions = lane === 1 ? [-1, 1] : [lane === 0 ? 1 : -1];
  for (const [index, direction] of directions.entries()) {
    const x = directions.length === 2 ? -0.65 + index * 1.3 : 0;
    for (const side of [-1, 1]) {
      const stripe = helpers.box(parent, "#fff4dc", x, 0.65 + side * 0.14, z + 0.17, 0.42, 0.1, 0.03);
      stripe.rotation.z = -direction * side * Math.PI / 4;
    }
  }
}

function worker(parent, z, helpers) {
  const person = new THREE.Group();
  person.position.set(0.45, 0, z);
  parent.add(person);
  for (const x of [-0.13, 0.13]) {
    helpers.box(person, "#344a5e", x, 0.32, 0, 0.16, 0.5, 0.19);
    helpers.box(person, "#303636", x, 0.1, 0.08, 0.2, 0.12, 0.32);
  }
  helpers.box(person, "#347091", 0, 0.86, 0, 0.5, 0.58, 0.3);
  helpers.box(person, "#ef9b30", 0, 0.83, 0.17, 0.47, 0.42, 0.04);
  for (const x of [-0.15, 0.15]) helpers.box(person, "#f6edbe", x, 0.86, 0.2, 0.045, 0.38, 0.025);
  const head = new THREE.Mesh(headGeometry, helpers.material("#c28d66"));
  head.position.y = 1.35;
  person.add(head);
  helpers.box(person, "#f1bd43", 0, 1.48, 0, 0.4, 0.12, 0.38);
  helpers.box(person, "#f1bd43", 0, 1.43, 0.07, 0.46, 0.05, 0.43);
  const arm = new THREE.Group();
  arm.position.set(-0.3, 1.05, 0);
  helpers.box(arm, "#347091", 0, -0.18, 0.08, 0.15, 0.4, 0.18);
  helpers.box(arm, "#c28d66", 0, -0.42, 0.1, 0.13, 0.14, 0.14);
  person.add(arm);
  const shovel = helpers.box(person, "#927451", -0.3, 0.64, 0.3, 0.055, 1.1, 0.055);
  shovel.rotation.x = -0.2;
  helpers.box(person, "#717b7b", -0.3, 0.15, 0.4, 0.28, 0.25, 0.08);
  return arm;
}

export function createRepairZone({ firstLane, length, variant }, helpers, random = Math.random) {
  if (!Number.isInteger(firstLane) || firstLane < 0 || firstLane > 2 ||
      !Number.isFinite(length) || length < 50 || length > 100 || !VARIANTS.includes(variant)) {
    throw new Error("Tramo de reparacion no valido.");
  }
  const object = new THREE.Group();
  object.position.x = -3 + firstLane * 3;
  object.userData.curveSections = true;
  const zone = {
    object, type: "repair-zone", firstLane, span: 1, width: 2.8, depth: length,
    active: true, elapsed: 0, effects: {}, variant, patches: [], workers: [], geometries: []
  };
  const count = Math.ceil(length / 5);
  const step = length / count;
  for (let i = 0; i < count; i++) {
    const section = new THREE.Group();
    const people = [];
    const wet = variant === "flooded" || variant === "sewage";
    helpers.box(section, wet ? (variant === "sewage" ? "#697a52" : "#537d87") : "#b9a484",
      0, 0.085, 0, 2.65, 0.05, step + 0.05);
    for (const side of [-1, 1]) {
      cone(section, side * 1.3, 0, helpers);
      helpers.box(section, "#e4c64a", side * 1.3, 0.65, 0, 0.04, 0.09, step + 0.05);
      if (i % 2 === 0) {
        for (const y of [0.15, 0.35, 0.55]) {
          helpers.box(section, "#df782e", side * 1.3, y, 0, 0.035, 0.04, step);
        }
        for (let z = -step / 2; z < step / 2; z += 0.5) {
          helpers.box(section, "#f3a04b", side * 1.31, 0.35, z, 0.04, 0.46, 0.04);
        }
      }
    }
    if (i % 3 === 1) {
      const patch = createRoadHazard(variant === "flooded" ? "puddle-hole" : "pothole", firstLane, helpers, random);
      patch.object.position.set(variant === "flooded" ? 0 : -0.3, 0.07, 0);
      if (variant === "sinkhole") patch.object.scale.z = 1.7;
      section.add(patch.object);
      zone.patches.push(patch);
    }
    if (i === count - 1) barrier(section, step / 2 - 0.2, firstLane, helpers);
    if (i === 0) barrier(section, -step / 2 + 0.2, firstLane, helpers);
    if (i % 5 === 2) {
      const arm = worker(section, -0.7, helpers);
      zone.workers.push(arm);
      people.push(arm.parent);
      section.remove(arm.parent);
      helpers.box(section, "#474d50", -0.6, 0.27, 0.5, 0.65, 0.35, 0.7);
      const handle = helpers.box(section, "#8a9191", -0.6, 0.75, 0.8, 0.05, 0.85, 0.05);
      handle.rotation.x = -0.4;
    }
    mergeFrontage(section);
    for (const mesh of section.children) zone.geometries.push(mesh.geometry);
    for (const person of people) section.add(person);
    if (i === count - 1) {
      const sign = helpers.createSpeechBubble("OBRAS MUNICIPALES");
      sign.position.set(0, 2, 0);
      sign.scale.set(2.7, 0.675, 1);
      section.add(sign);
      zone.effects.speech = sign;
    }
    section.position.z = -length / 2 + (i + 0.5) * step;
    object.add(section);
  }
  return zone;
}

export function updateRepairZone(zone, dt) {
  zone.elapsed += dt;
  zone.workers.forEach((arm, index) => {
    arm.rotation.x = -0.25 + Math.sin(zone.elapsed * 3 + index) * 0.2;
  });
}

export function disposeRepairZone(zone) {
  for (const patch of zone.patches) disposeRoadHazard(patch);
  disposeRoadHazard(zone);
}
