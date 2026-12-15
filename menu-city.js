import * as THREE from "three";
import { createLandmark } from "./city-scenery.js";
import { roadPosition } from "./road-curve.js";
import { createTrafficVehicle } from "./traffic-events.js";

export function createMenuCity(scene, helpers) {
  const city = new THREE.Group();
  const buildings = [];
  const roofs = [];
  const plots = [];
  const palette = ["#e8e4da", "#d4c8b7", "#efe9dc", "#bcbcb1", "#d7d2c7", "#d2bbb0"];
  let seed = 8917;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };

  for (let x = -186; x <= 186; x += 18) {
    for (let z = -188; z <= 118; z += 18) {
      if (Math.abs(x) < 52 || (Math.abs(x - 58) < 32 && Math.abs(z + 35) < 55) ||
          Math.hypot(x + 24, (z + 136) * 1.4) < 40) continue;
      plots.push({ x, z });
      for (const dx of [-4, 4]) {
        for (const dz of [-4, 4]) {
          if (random() < 0.1) continue;
          const height = 2.4 + random() * 6 + (random() < 0.07 ? 6 : 0);
          buildings.push({ x: x + dx, z: z + dz, height, color: palette[Math.floor(random() * palette.length)] });
          roofs.push({ x: x + dx, z: z + dz, height });
        }
      }
    }
  }

  const dummy = new THREE.Object3D();
  const geometry = new THREE.BoxGeometry(1, 1, 1);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(460, 360), helpers.material("#aaa99e"));
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(0, -0.02, -35);
  city.add(ground);
  const plotMeshes = new THREE.InstancedMesh(geometry, helpers.material("#d8d2c3"), plots.length);
  plots.forEach(({ x, z }, i) => {
    dummy.position.set(x, 0.02, z);
    dummy.scale.set(15.5, 0.12, 15.5);
    dummy.updateMatrix();
    plotMeshes.setMatrixAt(i, dummy.matrix);
  });
  city.add(plotMeshes);

  const blocks = new THREE.InstancedMesh(geometry, new THREE.MeshLambertMaterial({ color: "#ffffff" }), buildings.length);
  buildings.forEach(({ x, z, height, color }, i) => {
    dummy.position.set(x, height / 2 + 0.1, z);
    dummy.scale.set(6.6, height, 6.6);
    dummy.updateMatrix();
    blocks.setMatrixAt(i, dummy.matrix);
    blocks.setColorAt(i, new THREE.Color(color));
  });
  city.add(blocks);

  const roofMeshes = new THREE.InstancedMesh(geometry, helpers.material("#f1eee5"), roofs.length);
  roofs.forEach(({ x, z, height }, i) => {
    dummy.position.set(x, height + 0.18, z);
    dummy.scale.set(6.8, 0.16, 6.8);
    dummy.updateMatrix();
    roofMeshes.setMatrixAt(i, dummy.matrix);
  });
  city.add(roofMeshes);

  const trees = plots.filter((_, index) => index % 4 === 0);
  const foliage = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), helpers.material("#6a8c67"), trees.length);
  trees.forEach(({ x, z }, i) => {
    dummy.position.set(x + 6.5, 2, z - 6.5);
    dummy.scale.set(1.7, 2, 1.7);
    dummy.updateMatrix();
    foliage.setMatrixAt(i, dummy.matrix);
  });
  city.add(foliage);

  const mountainVertices = [];
  const mountainHeight = x => 16 + 8 * Math.sin(x * 0.045) + 4 * Math.sin(x * 0.11);
  for (let x = -220; x < 220; x += 16) {
    mountainVertices.push(x, -1, -158, x + 16, -1, -158, x, mountainHeight(x), -158,
      x, mountainHeight(x), -158, x + 16, -1, -158, x + 16, mountainHeight(x + 16), -158);
  }
  const mountains = new THREE.BufferGeometry();
  mountains.setAttribute("position", new THREE.Float32BufferAttribute(mountainVertices, 3));
  mountains.computeVertexNormals();
  const mountainBackdrop = new THREE.Mesh(mountains, new THREE.MeshLambertMaterial({ color: "#928d80", side: THREE.DoubleSide }));
  mountainBackdrop.scale.setScalar(2.1);
  scene.add(mountainBackdrop);

  const center = createLandmark("gobierno", helpers);
  center.position.set(58, 0, -35);
  city.add(center);
  city.userData.traffic = [];
  populateMenuTraffic(city, helpers);
  const pedestrians = [];
  const pedestrianGroup = new THREE.Group();
  const clothes = ["#b25f50", "#3d6c7d", "#927856", "#d5b97f", "#727288", "#66836e"];
  for (let i = 0; i < 10; i++) {
    const object = new THREE.Group();
    const legs = [];
    helpers.box(object, clothes[i % clothes.length], 0, 1.12, 0, 0.48, 0.64, 0.27);
    helpers.box(object, "#bd967a", 0, 1.66, 0, 0.3, 0.35, 0.3);
    helpers.box(object, "#4e403b", 0, 1.86, 0, 0.32, 0.12, 0.32);
    for (const side of [-1, 1]) {
      helpers.box(object, "#bd967a", side * 0.3, 1.05, 0, 0.14, 0.55, 0.14);
      const leg = new THREE.Group();
      leg.position.set(side * 0.13, 0.8, 0);
      helpers.box(leg, "#4f5961", 0, -0.34, 0, 0.17, 0.65, 0.2);
      object.add(leg);
      legs.push(leg);
    }
    pedestrianGroup.add(object);
    pedestrians.push({ object, legs, side: i % 2 ? 1 : -1, offset: i * 15, speed: 1.8 + (i % 3) * 0.2 });
  }
  city.userData.pedestrians = pedestrians;
  city.userData.pedestrianGroup = pedestrianGroup;
  updateMenuCity(city, 0);
  scene.add(city);
  scene.add(pedestrianGroup);
  return city;
}

export function populateMenuTraffic(city, helpers) {
  if (city.userData.traffic.length) return;
  for (const [lane, offset, speed, kind, color] of [
    [-3, 15, 10, "car", "#799c9c"], [-3, 71, 10, "bus", null],
    [3, 40, 8, "car", "#b98478"], [3, 105, 8, "bus", null]
  ]) {
    const object = kind === "bus" ? helpers.createBus() : helpers.createCar(color);
    city.add(object);
    city.userData.traffic.push({ object, lane, offset, speed, kind, z: 0 });
  }
}

export function transferMenuTraffic(city, scene) {
  const vehicles = city.userData.traffic.splice(0);
  return vehicles.map(({ object, lane, z, speed, kind }) => {
    object.position.set(lane, 0, z);
    object.rotation.y = 0;
    scene.add(object);
    return { ...createTrafficVehicle(object, kind), maneuver: null, openingTraffic: true, openingSpeed: speed };
  });
}

export function updateMenuCity(city, time, distance = 0) {
  if (city.visible) {
    for (const traffic of city.userData.traffic) {
      const { object, lane, offset, speed } = traffic;
      const z = 26 - THREE.MathUtils.euclideanModulo(time * speed + offset, 150);
      traffic.z = z;
      const road = roadPosition(0, lane, z);
      object.position.set(road.x, 0, road.z);
      object.rotation.y = road.angle;
    }
  }
  for (const { object, legs, side, offset, speed } of city.userData.pedestrians) {
    const z = 26 - THREE.MathUtils.euclideanModulo(time * speed + offset - distance, 150);
    const road = roadPosition(distance, side * 6.3, z);
    object.position.set(road.x, 0, road.z);
    object.rotation.y = road.angle;
    const stride = Math.sin(time * 6 + offset) * 0.5;
    legs[0].rotation.x = stride;
    legs[1].rotation.x = -stride;
  }
}

export function flightProgress(elapsed, duration) {
  const t = duration <= 0 ? 1 : THREE.MathUtils.clamp(elapsed / duration, 0, 1);
  return t * t * (3 - 2 * t);
}
