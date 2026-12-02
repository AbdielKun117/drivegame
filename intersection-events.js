import * as THREE from "three";
import { collidesWithHazard, contactInterval } from "./road-hazards.js";
import { createSmoke, updateSmoke } from "./vehicle-effects.js";

const lensGeometry = new THREE.CircleGeometry(0.24, 16);
const lampMaterials = {
  green: new THREE.MeshBasicMaterial({ color: "#45ff79" }),
  yellow: new THREE.MeshBasicMaterial({ color: "#ffd23c" }),
  red: new THREE.MeshBasicMaterial({ color: "#ff3548" }),
  off: new THREE.MeshBasicMaterial({ color: "#242c29" })
};
const batteryPixels = new Uint8Array(64 * 40 * 4);
for (let y = 8; y <= 31; y++) {
  for (let x = 8; x <= 58; x++) {
    let color;
    if (x >= 53) {
      if (y < 15 || y > 24) continue;
      color = [255, 255, 255, 255];
    } else if (x < 12 || x > 48 || y < 12 || y > 27) {
      color = [255, 255, 255, 255];
    } else if (x < 19) {
      color = [245, 57, 55, 255];
    } else {
      color = [35, 40, 43, 230];
    }
    batteryPixels.set(color, (y * 64 + x) * 4);
  }
}
const batteryTexture = new THREE.DataTexture(batteryPixels, 64, 40, THREE.RGBAFormat);
batteryTexture.magFilter = THREE.NearestFilter;
batteryTexture.minFilter = THREE.NearestFilter;
batteryTexture.needsUpdate = true;
const batteryMaterial = new THREE.SpriteMaterial({ map: batteryTexture, transparent: true, depthTest: false });

export function addCrossStreetSurroundings(object, { box }, halfRoadWidth = 5) {
  const colors = ["#d0c3b9", "#c5d5d4", "#e7d8c3", "#9eb2bc"];
  for (const zSide of [-1, 1]) {
    for (const xSide of [-1, 1]) {
      box(object, "#d4d1c5", xSide * 27.85, 0.1, zSide * (halfRoadWidth + 0.6), 44.3, 0.2, 1.2);
      for (let row = 0; row < 3; row++) {
        const x = xSide * (14 + row * 13);
        const z = zSide * (halfRoadWidth + 6.5);
        const height = 4.5 + (row % 2) * 1.3;
        box(object, colors[(row + (xSide + 1) / 2) % colors.length], x, height / 2, z, 11, height, 10);
        box(object, "#ecece7", x, height + 0.1, z, 11.2, 0.2, 10.2);
        for (const dx of [-3, 0, 3]) {
          box(object, "#718f9a", x + dx, height * 0.6, z - zSide * 5.03, 1.4, 1.2, 0.06);
        }
      }
    }
  }
}

export function createIntersection(helpers) {
  const object = new THREE.Group();
  helpers.box(object, "#596169", 0, 0.045, 0, 100, 0.02, 10);
  addCrossStreetSurroundings(object, helpers);
  for (const z of [-5, 5]) {
    for (let x = -4; x <= 4; x += 2) {
      helpers.box(object, "#edece4", x, 0.065, z, 0.9, 0.02, 0.8);
    }
  }
  return object;
}

export function createCrossTraffic(object, kind, direction, signalZ, playerZ, maxApproachSpeed) {
  if (!["car", "bus"].includes(kind) || ![-1, 1].includes(direction) ||
      !Number.isFinite(signalZ) || !Number.isFinite(playerZ) || !Number.isFinite(maxApproachSpeed) || maxApproachSpeed <= 0) {
    throw new Error("Vehículo o dirección de cruce no válido.");
  }
  const size = object.userData.vehicleSize ?? { width: 1.85, depth: 3.3 };
  const firstContactDistance = playerZ - signalZ - (size.width / 2 + 1.4) * 0.8;
  if (firstContactDistance <= 0) throw new Error("La intersección está demasiado cerca para iniciar el cruce.");
  const targetX = kind === "bus" ? 4.4 : 2.4;
  const speed = (11.5 + targetX) * maxApproachSpeed / firstContactDistance;
  object.position.x = -direction * 11.5;
  object.rotation.y = -direction * Math.PI / 2;
  return { object, kind, direction, speed, width: size.depth, depth: size.width };
}

export function updateCrossTraffic(crossing, dt) {
  crossing.object.position.x += crossing.direction * crossing.speed * dt;
  crossing.object.visible = Math.abs(crossing.object.position.x) < 16;
}

export function collidesWithCrossTraffic(crossing, oldX, oldZ, z, oldPlayerX, playerX, playerZ, oldPlayerZ = playerZ) {
  const halfWidth = (crossing.width / 2 + 0.7) * 0.8;
  const halfDepth = (crossing.depth / 2 + 1.4) * 0.8;
  const x = contactInterval(oldX - oldPlayerX, crossing.object.position.x - playerX, halfWidth);
  const depth = contactInterval(oldZ - oldPlayerZ, z - playerZ, halfDepth);
  return Boolean(x && depth && Math.max(x[0], depth[0]) <= Math.min(x[1], depth[1]));
}

export function createSignal(speed, playerZ, helpers) {
  const object = new THREE.Group();
  object.position.z = -120;
  helpers.box(object, "#525d60", 5.6, 3.3, 0, 0.2, 6.6, 0.2);
  helpers.box(object, "#525d60", 0.5, 6.5, 0, 10.4, 0.18, 0.18);
  helpers.box(object, "#fff6df", 0, 0.055, 0, 9, 0.025, 0.35);
  const lamps = [];
  for (const x of [-3, 0, 3]) {
    helpers.box(object, "#20282b", x, 5.9, 0.1, 0.72, 1.85, 0.38);
    for (const [index, phase] of ["red", "yellow", "green"].entries()) {
      const lamp = new THREE.Mesh(lensGeometry, lampMaterials.off);
      lamp.position.set(x, 6.45 - index * 0.55, 0.31);
      object.add(lamp);
      lamps.push({ lamp, phase });
    }
  }
  const greenSeconds = (playerZ - object.position.z - 48) / speed;
  const signal = {
    object, lamps, elapsed: 0, greenSeconds, redAt: greenSeconds + 48 / speed * 0.82,
    phase: "green", passed: false
  };
  paintSignal(signal);
  return signal;
}

function phaseAt(signal, elapsed) {
  if (elapsed >= signal.redAt) return "red";
  return elapsed >= signal.greenSeconds ? "yellow" : "green";
}

function paintSignal(signal) {
  const lit = signal.phase !== "yellow" || Math.floor(signal.elapsed * 4) % 2 === 0;
  for (const { lamp, phase } of signal.lamps) {
    lamp.material = phase === signal.phase && lit ? lampMaterials[phase] : lampMaterials.off;
  }
}

export function drivingSpeed(baseSpeed, held) {
  return baseSpeed * (held ? 1.5 : 1);
}

export function isAccelerating(held, pursuit) {
  return held || pursuit?.state === "chasing";
}

export function updateSignal(signal, dt, speed, playerZ) {
  const previousZ = signal.object.position.z;
  const previousTime = signal.elapsed;
  signal.elapsed += dt;
  signal.object.position.z += speed * dt;
  signal.phase = phaseAt(signal, signal.elapsed);
  paintSignal(signal);
  if (!signal.passed && previousZ < playerZ && signal.object.position.z >= playerZ) {
    const crossingTime = previousTime + (playerZ - previousZ) / speed;
    signal.passed = true;
    signal.object.visible = false;
    return phaseAt(signal, crossingTime) === "red" ? "violation" : "passed";
  }
  return null;
}

export function choosePursuitLane(playerX, playerZ, hazards) {
  const candidates = [playerX, ...[-3, 0, 3].sort((a, b) => Math.abs(a - playerX) - Math.abs(b - playerX))];
  return candidates.find(x => hazards.every(hazard => !collidesWithHazard(hazard, x, playerZ + 5))) ?? null;
}

export function createPursuit(object, playerX, playerZ) {
  object.position.set(playerX, 0, playerZ + 5);
  return { object, remaining: 10, elapsed: 0, state: "chasing", exitElapsed: 0, smoke: null, battery: null };
}

export function endPursuit(pursuit, reason) {
  if (pursuit.state !== "chasing") return;
  if (!["battery", "crash"].includes(reason)) throw new Error("Motivo de fin de persecución no válido.");
  pursuit.state = reason;
  pursuit.remaining = 0;
  pursuit.exitElapsed = 0;
  for (const lamp of pursuit.object.userData.beacons) lamp.visible = false;
  if (reason === "battery") {
    pursuit.battery = new THREE.Sprite(batteryMaterial);
    pursuit.battery.position.set(0, 3.8, 0);
    pursuit.battery.scale.set(2.8, 1.75, 1);
    pursuit.object.add(pursuit.battery);
  } else {
    pursuit.object.rotation.set(-0.12, 0, 0.1);
    pursuit.smoke = createSmoke(pursuit.object);
  }
}

export function updatePursuit(pursuit, dt, playerX, playerZ, speed = 23) {
  if (pursuit.state === "chasing") {
    pursuit.elapsed += dt;
    pursuit.remaining = Math.max(0, 10 - pursuit.elapsed);
    pursuit.object.position.x += (playerX - pursuit.object.position.x) * Math.min(1, dt * 3);
    pursuit.object.position.z += (playerZ + 5 - pursuit.object.position.z) * Math.min(1, dt * 3);
    const red = Math.floor(pursuit.elapsed * 10) % 2 === 0;
    for (const lamp of pursuit.object.userData.beacons) lamp.visible = lamp.userData.red === red;
    return false;
  }
  const oldElapsed = pursuit.exitElapsed;
  pursuit.exitElapsed += dt;
  if (pursuit.state === "battery") {
    const sputterTime = Math.max(0, Math.min(pursuit.exitElapsed, 0.8) - oldElapsed);
    pursuit.object.position.z += sputterTime * 2 + (dt - sputterTime) * speed;
    pursuit.object.rotation.z = Math.sin(pursuit.exitElapsed * 20) * 0.04 * Math.max(0, 1 - pursuit.exitElapsed / 0.8);
    pursuit.battery.visible = Math.floor(pursuit.exitElapsed * 4) % 2 === 0;
    for (const lamp of pursuit.object.userData.beacons) {
      lamp.visible = pursuit.exitElapsed < 0.65 && Math.floor(pursuit.exitElapsed * 12) % 2 === 0;
    }
  } else {
    pursuit.object.position.z += speed * dt;
    updateSmoke(pursuit.smoke, dt);
  }
  return pursuit.object.position.z > 40;
}
