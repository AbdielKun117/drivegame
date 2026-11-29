import * as THREE from "three";
import { createBus } from "./vehicle-models.js";
import { addCrossStreetSurroundings } from "./intersection-events.js";

const ELEVATED_HEIGHT = 6;
const FLAT_HALF_LENGTH = 24;
const RAMP_LENGTH = 36;
const SIDE_LANE_WIDTH = 3.2;
const SIDE_ROAD_END = 112;

export function sideRoadShift(z) {
  return -42 * THREE.MathUtils.smoothstep(Math.abs(z), 48, SIDE_ROAD_END);
}

export function shouldCreateBridgeIncident(name, random = Math.random) {
  return name === "2010" && random() < 0.45;
}

function addBridgeTraffic(group, helpers, sideRoad = false, oncoming = true, elevated = false, lanes = 1) {
  const colors = ["#8ba8ae", "#d5b292", "#9397b1", "#e6e2d9"];
  const vehicles = sideRoad && (!elevated || oncoming) ? Array.from({ length: lanes * 3 }, (_, i) => ({
    object: i === 1 ? createBus(helpers, () => 0.9) : helpers.createCar(colors[i % colors.length]),
    kind: i === 1 ? "bus" : "car",
    lane: Math.floor(i / 3),
    offset: (i % 3) * SIDE_ROAD_END * 2 / 3
  })) : sideRoad ? [
    { object: helpers.createCar("#8ba8ae"), kind: "car", lane: 0, offset: 0 },
    { object: createBus(helpers, () => 0.9), kind: "bus", lane: 0, offset: 75 },
    { object: helpers.createCar("#d5b292"), kind: "car", lane: 0, offset: 37.5 },
    { object: helpers.createCar("#9397b1"), kind: "car", lane: 0, offset: 112.5 }
  ] : [
    { object: helpers.createCar("#8ba8ae"), kind: "car", offset: 0 },
    { object: createBus(helpers, () => 0.9), kind: "bus", offset: 16.5 },
    { object: helpers.createCar("#d5b292"), kind: "car", offset: 33 },
    { object: helpers.createCar("#b98176"), kind: "car", offset: 49.5 },
    { object: helpers.createCar("#e6e2d9"), kind: "car", offset: 66 },
    { object: helpers.createCar("#9397b1"), kind: "car", offset: 82.5 }
  ];
  for (const vehicle of vehicles) {
    const carrier = new THREE.Group();
    vehicle.object.rotation.y = sideRoad ? (oncoming ? Math.PI : 0) : -Math.PI / 2;
    carrier.add(vehicle.object);
    group.add(carrier);
    vehicle.carrier = carrier;
  }
  group.userData.bridgeTraffic = { vehicles, sideRoad, oncoming, elevated, lanes, elapsed: 0 };
  updateBridgeTraffic(group, 0);
}

export function updateBridgeTraffic(group, dt) {
  const traffic = group.userData.bridgeTraffic;
  if (!traffic) return;
  traffic.elapsed += dt;
  for (const { carrier, offset, lane } of traffic.vehicles) {
    if (traffic.street) {
      carrier.position.set(THREE.MathUtils.euclideanModulo(traffic.elapsed * 9 + offset, 90) - 45, 0.13, -2);
    } else if (traffic.sideRoad) {
      const direction = traffic.oncoming ? 1 : -1;
      const z = THREE.MathUtils.euclideanModulo(traffic.elapsed * 9 * direction + offset, SIDE_ROAD_END * 2) - SIDE_ROAD_END;
      const elevation = traffic.elevated ? bridgeElevation : () => 0;
      const slope = (elevation(z + 0.1, 0) - elevation(z - 0.1, 0)) / 0.2;
      const shift = sideRoadShift(z);
      const bend = (sideRoadShift(z + 0.1) - sideRoadShift(z - 0.1)) / 0.2;
      const x = -5.7 - group.userData.sideRoad.width / traffic.lanes * (lane + 0.5) + shift;
      carrier.position.set(x, elevation(z, 0) + 0.05, z);
      carrier.rotation.x = -Math.atan(slope);
      carrier.rotation.y = Math.atan(bend);
    } else {
      const x = ((traffic.elapsed * 9 + offset) % 99) - 49.5;
      const slope = Math.abs(x) > 17.5 ? -Math.sign(x) * 8.7 / 32 : 0;
      const height = 8.7 * (1 - Math.max(0, Math.abs(x) - 17.5) / 32);
      carrier.position.set(x, height + 0.1, group.userData.bridgeIncident ? -2.9 : 2.5);
      carrier.rotation.z = Math.atan(slope);
    }
  }
}

export function bridgeElevation(z, center) {
  if (center === null) return 0;
  const distance = Math.abs(z - center);
  return ELEVATED_HEIGHT * (1 - THREE.MathUtils.smoothstep(distance, FLAT_HALF_LENGTH, FLAT_HALF_LENGTH + RAMP_LENGTH));
}

export function underpassElevation(z, center) {
  if (center === null) return 0;
  return -9 * (1 - THREE.MathUtils.smoothstep(Math.abs(z - center), 24, 60));
}

export function createUnderpass(group, helpers) {
  const { box, createCar } = helpers;
  group.userData.curveSections = true;
  const colors = ["#d58579", "#e4ae72", "#bc8d9c", "#8ab6b3", "#d3b49a"];
  for (let z = -60; z <= 60; z += 4) {
    const floor = underpassElevation(z, 0);
    if (floor >= -0.02) continue;
    const section = new THREE.Group();
    section.position.z = z;
    group.add(section);
    for (const side of [-1, 1]) {
      const height = 1 - floor;
      box(section, "#c8c4ba", side * 6.05, (1 + floor) / 2, 0, 0.7, height, 4.1);
      if (height > 2) {
        box(section, colors[THREE.MathUtils.euclideanModulo(z / 4, colors.length)],
          side * 5.68, floor + height * 0.43, 0, 0.05, height * 0.65, 3.8);
      }
      box(section, "#e4e3de", side * 6.05, 1.1, 0, 0.3, 0.2, 4.1);
    }
    if (Math.abs(z) <= 12) {
      box(section, "#bbbcb8", 0, -0.4, 0, 12.8, 0.8, 4.1);
      box(section, "#e7dfc8", -4.7, -0.83, 0, 0.25, 0.08, 2.4);
      box(section, "#e7dfc8", 4.7, -0.83, 0, 0.25, 0.08, 2.4);
    }
  }
  const crossing = new THREE.Group();
  group.add(crossing);
  box(crossing, "#b8b9b5", 0, -0.35, 0, 90, 0.7, 14);
  box(crossing, "#565e62", 0, 0.02, 0, 90, 0.08, 13.5);
  addCrossStreetSurroundings(crossing, helpers, 7);
  for (let x = -42; x <= 42; x += 8) box(crossing, "#eee8d7", x, 0.08, 0, 4, 0.025, 0.12);
  const vehicles = [
    { object: createCar("#8ba8ae"), kind: "car", offset: 0 },
    { object: createBus(helpers, () => 0.9), kind: "bus", offset: 30 },
    { object: createCar("#d5b292"), kind: "car", offset: 60 }
  ];
  for (const vehicle of vehicles) {
    vehicle.carrier = new THREE.Group();
    vehicle.object.rotation.y = -Math.PI / 2;
    vehicle.carrier.add(vehicle.object);
    group.add(vehicle.carrier);
  }
  group.userData.bridgeTraffic = { vehicles, street: true, elapsed: 0 };
  updateBridgeTraffic(group, 0);
}

export function createOverpass(group, helpers, is2010, incident) {
  const { box } = helpers;
  const deckY = 8.7;
  box(group, "#b8b9b5", 0, deckY - 0.45, 0, 35, 0.9, 10);
  box(group, "#565e62", 0, deckY + 0.02, 0, 35, 0.08, 9.6);
  for (const z of [-4.7, 4.7]) {
    box(group, "#dfded6", 0, deckY + 0.18, z, 35, 0.35, 0.35);
    for (let x = -16; x <= 16; x += 4) {
      if (incident && z > 0 && x >= 0 && x <= 4) continue;
      box(group, "#c8cbc7", x, deckY + 0.7, z, 0.18, 1.1, 0.18);
      box(group, "#e5e5dd", x + 1.8, deckY + 1.1, z, 3.6, 0.12, 0.12);
    }
  }
  for (const x of [-7, 7]) {
    box(group, "#b5b7b3", x, 4.2, 0, 1.5, 8.4, 3);
    box(group, "#9fa4a2", x, 8, 0, 3, 0.6, 9);
  }
  for (const side of [-1, 1]) {
    const angle = -side * Math.atan2(deckY, 32);
    const length = Math.hypot(32, deckY);
    const ramp = box(group, "#b8b9b5", side * 33.5, deckY / 2 - 0.3, 0, length, 0.6, 10);
    ramp.rotation.z = angle;
    const asphalt = box(group, "#565e62", side * 33.5, deckY / 2 + 0.02, 0, length, 0.08, 9.5);
    asphalt.rotation.z = angle;
    for (const z of [-4.7, 4.7]) {
      const rail = box(group, "#dfded6", side * 33.5, deckY / 2 + 0.4, z, length, 0.35, 0.3);
      rail.rotation.z = angle;
    }
  }
  if (is2010) {
    box(group, "#a9aaa5", 0, 7.65, 0, 35, 0.3, 2);
    for (const z of [-2.4, 2.4]) box(group, "#e9e7da", 0, deckY + 0.075, z, 32, 0.025, 0.12);
  }
  if (incident) {
    const bus = createBus(helpers, () => 0.5);
    group.add(bus);
    const rail = box(group, "#dedfd8", 3.3, deckY + 0.22, 5.1, 3.4, 0.12, 0.15);
    rail.rotation.y = 0.32;
    rail.rotation.z = -0.18;
    const intactRail = box(group, "#e5e5dd", 2, deckY + 1.1, 4.7, 4, 0.12, 0.12);
    group.userData.bridgeIncident = { bus, deckY, rail, intactRail, soundPlayed: false };
    updateBridgeIncident(group, -120);
  }
  addBridgeTraffic(group, helpers, false);
}

export function updateBridgeIncident(group, z) {
  const incident = group.userData.bridgeIncident;
  if (!incident) return;
  const progress = THREE.MathUtils.smoothstep(z, -105, -45);
  const turn = THREE.MathUtils.smoothstep(progress, 0.45, 1);
  incident.bus.position.set(12 - progress * 9, incident.deckY + 0.12, 1.6 + turn * 2.3);
  incident.bus.rotation.y = Math.PI / 2 + turn * Math.PI / 2;
  incident.bus.rotation.x = -turn * 0.16;
  incident.rail.visible = progress >= 0.8;
  incident.intactRail.visible = progress < 0.8;
}

export function createSideRoad(group, helpers, { elevated = false, oncoming = true, lanes = Math.random() < 0.5 ? 2 : 3 } = {}) {
  const { box } = helpers;
  group.userData.curveSections = true;
  const laneCount = elevated && !oncoming ? 1 : lanes;
  if ((oncoming || !elevated) && ![2, 3].includes(laneCount)) throw new Error("La vía contraria debe tener dos o tres carriles.");
  const width = elevated && !oncoming ? 3.8 : laneCount * SIDE_LANE_WIDTH;
  const end = SIDE_ROAD_END;
  group.userData.sideRoad = { lanes: laneCount, width, elevated };
  for (let z = -end; z <= end; z += 4) {
    const height = elevated ? bridgeElevation(z, 0) : 0;
    const nearHeight = elevated ? bridgeElevation(z + 2, 0) : 0;
    const farHeight = elevated ? bridgeElevation(z - 2, 0) : 0;
    const segmentHeight = (nearHeight + farHeight) / 2;
    const angle = -Math.atan((nearHeight - farHeight) / 4);
    const section = new THREE.Group();
    section.position.z = z;
    group.add(section);
    const shift = sideRoadShift(z);
    const bend = (sideRoadShift(z + 0.1) - sideRoadShift(z - 0.1)) / 0.2;
    const yaw = Math.atan(bend);
    const segmentLength = 4.15 * Math.sqrt(1 + bend * bend);
    const center = -5.7 - width / 2 + shift;
    const sideRoad = box(section, "#596169", center, segmentHeight + 0.04, 0, width, 0.08, segmentLength);
    sideRoad.rotation.x = angle;
    sideRoad.rotation.y = yaw;
    const divider = box(section, oncoming ? "#dfc475" : "#dfded6", -5.7 + shift, segmentHeight + 0.1, 0, 0.18, 0.12, segmentLength);
    divider.rotation.x = angle;
    divider.rotation.y = yaw;
    if (z % 12 === 0) {
      for (let lane = 1; lane < laneCount; lane++) {
        const marking = box(section, "#eae8db", -5.7 - lane * SIDE_LANE_WIDTH + shift, segmentHeight + 0.1, 0, 0.12, 0.025, 3.2);
        marking.rotation.x = angle;
        marking.rotation.y = yaw;
      }
    }
    if (height <= 0) continue;
    for (const side of [-1, 1]) {
      const base = box(section, "#b9bbb7", side * 5.45, segmentHeight - 0.22, 0, 0.65, 0.45, 4.1);
      base.rotation.x = angle;
      box(section, "#d5d6d1", side * 5.45, height + 0.42, 0, 0.18, 0.85, 0.18);
      const rail = box(section, "#e5e5df", side * 5.45, segmentHeight + 0.85, 0, 0.16, 0.12, 4.1);
      rail.rotation.x = angle;
      if (z % 12 === 0 && height > 1) {
        box(section, "#b1b2ac", side * 5.85, height / 2, 0, 0.65, height, 0.8);
      }
    }
    for (const edge of [-5.7 - width + shift, ...(shift < -0.5 ? [-5.7 + shift] : [])]) {
      const rail = box(section, "#e5e5df", edge, segmentHeight + 0.85, 0, 0.16, 0.12, segmentLength);
      rail.rotation.x = angle;
      rail.rotation.y = yaw;
      box(section, "#d5d6d1", edge, height + 0.42, 0, 0.18, 0.85, 0.18);
      if (z % 12 === 0 && height > 1) box(section, "#b1b2ac", edge, height / 2, 0, 0.65, height, 0.8);
    }
  }
  addBridgeTraffic(group, helpers, true, oncoming, elevated, laneCount);
}

export function createElevatedBridge(group, helpers, oncoming = false, lanes) {
  createSideRoad(group, helpers, { elevated: true, oncoming, lanes });
}
