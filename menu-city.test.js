import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { createMenuCity, flightProgress, populateMenuTraffic, transferMenuTraffic, updateMenuCity } from "./menu-city.js";
import { roadPosition } from "./road-curve.js";
import { collidesWithHazard } from "./road-hazards.js";
import { updateLaneChange } from "./traffic-events.js";

function makeCity() {
  const scene = new THREE.Scene();
  const geometry = new THREE.BoxGeometry();
  const materials = new Map();
  const material = color => {
    if (!materials.has(color)) materials.set(color, new THREE.MeshLambertMaterial({ color }));
    return materials.get(color);
  };
  const box = (parent, color, x, y, z, width, height, depth) => {
    const mesh = new THREE.Mesh(geometry, material(color));
    mesh.position.set(x, y, z);
    mesh.scale.set(width, height, depth);
    parent.add(mesh);
    return mesh;
  };
  const helpers = { box, material, createCar: () => new THREE.Group(), createBus: () => {
    const bus = new THREE.Group();
    bus.userData.vehicleSize = { width: 2.35, depth: 7.5 };
    return bus;
  } };
  const city = createMenuCity(scene, helpers);
  return { scene, city, helpers };
}

test("the menu city fills both sides and animates cars, buses and walking pedestrians", () => {
  const { scene, city } = makeCity();
  const buildings = city.children.find(child => child.isInstancedMesh && child.instanceColor);
  assert.ok(buildings.count > 500);
  const matrix = new THREE.Matrix4();
  const position = new THREE.Vector3();
  let left = 0;
  let right = 0;
  for (let i = 0; i < buildings.count; i++) {
    buildings.getMatrixAt(i, matrix);
    position.setFromMatrixPosition(matrix);
    assert.ok(Math.abs(position.x) > 40);
    if (position.x < 0) left++;
    else right++;
  }
  assert.ok(left > 100 && right > 100);
  assert.ok(city.children.some(child => child.userData.ownedGeometries?.length));
  const car = city.userData.traffic[0].object;
  const bus = city.userData.traffic.find(vehicle => vehicle.kind === "bus").object;
  const pedestrian = city.userData.pedestrians[0];
  const oldCar = car.position.clone();
  const oldBus = bus.position.clone();
  const oldPerson = pedestrian.object.position.clone();
  const oldStride = pedestrian.legs[0].rotation.x;
  updateMenuCity(city, 1);
  assert.notDeepEqual(car.position.toArray(), oldCar.toArray());
  assert.notDeepEqual(bus.position.toArray(), oldBus.toArray());
  assert.notDeepEqual(pedestrian.object.position.toArray(), oldPerson.toArray());
  assert.notEqual(pedestrian.legs[0].rotation.x, oldStride);
  assert.equal(pedestrian.legs[0].rotation.x, -pedestrian.legs[1].rotation.x);
  const beforeStart = pedestrian.object.position.clone();
  city.visible = false;
  assert.equal(pedestrian.object.parent, city.userData.pedestrianGroup);
  assert.equal(city.userData.pedestrianGroup.parent, scene);
  updateMenuCity(city, 1, 0);
  assert.deepEqual(pedestrian.object.position.toArray(), beforeStart.toArray());
  updateMenuCity(city, 2, 20);
  assert.notDeepEqual(pedestrian.object.position.toArray(), beforeStart.toArray());
  const pausedPosition = pedestrian.object.position.clone();
  const pausedStride = pedestrian.legs[0].rotation.x;
  updateMenuCity(city, 2, 20);
  assert.deepEqual(pedestrian.object.position.toArray(), pausedPosition.toArray());
  assert.equal(pedestrian.legs[0].rotation.x, pausedStride);
});

test("menu traffic becomes collidable game traffic without changing its rendered position and can be restored", () => {
  const { scene, city, helpers } = makeCity();
  updateMenuCity(city, 2);
  const old = city.userData.traffic.map(({ object }) => ({
    position: object.position.clone(), rotation: object.rotation.y
  }));
  const traffic = transferMenuTraffic(city, scene);
  assert.equal(traffic.length, 4);
  assert.equal(city.userData.traffic.length, 0);
  assert.deepEqual(traffic.map(vehicle => vehicle.type), ["car", "bus", "car", "bus"]);
  for (const [index, vehicle] of traffic.entries()) {
    const point = roadPosition(0, vehicle.object.position.x, vehicle.object.position.z);
    assert.ok(Math.abs(point.x - old[index].position.x) < 1e-10);
    assert.ok(Math.abs(point.z - old[index].position.z) < 1e-10);
    assert.ok(Math.abs(point.angle - old[index].rotation) < 1e-10);
    assert.equal(vehicle.object.parent, scene);
    assert.equal(collidesWithHazard(vehicle, vehicle.object.position.x, vehicle.object.position.z), true);
    assert.ok(vehicle.openingSpeed > 0);
  }
  assert.equal(city.visible, true);
  populateMenuTraffic(city, helpers);
  updateMenuCity(city, 2);
  assert.equal(city.userData.traffic.length, 4);
  assert.ok(city.userData.traffic.every(vehicle => vehicle.object.parent === city));
});

test("opening traffic keeps its lanes and separation for different menu start times", t => {
  t.mock.method(Math, "random", () => 0);
  const { scene, city, helpers } = makeCity();
  for (let time = 0; time < 75; time += 0.5) {
    populateMenuTraffic(city, helpers);
    updateMenuCity(city, time);
    const traffic = transferMenuTraffic(city, scene);
    const lanes = traffic.map(vehicle => vehicle.object.position.x);
    for (let step = 0; step < 300; step++) {
      for (const [index, vehicle] of traffic.entries()) {
        vehicle.object.position.z += (23 - vehicle.openingSpeed) / 30;
        updateLaneChange(vehicle, 1 / 30, 0, 3, traffic);
        assert.equal(vehicle.object.position.x, lanes[index]);
        assert.equal(collidesWithHazard(vehicle, 0, 3), false);
      }
      for (let i = 0; i < traffic.length; i++) {
        for (let j = i + 1; j < traffic.length; j++) {
          const a = traffic[i], b = traffic[j];
          if (a.object.position.x === b.object.position.x) {
            assert.ok(Math.abs(a.object.position.z - b.object.position.z) > (a.depth + b.depth) / 2);
          }
        }
      }
    }
    for (const vehicle of traffic) scene.remove(vehicle.object);
  }
});

test("camera flight progresses smoothly and clamps elapsed time", () => {
  assert.equal(flightProgress(-1, 1000), 0);
  assert.equal(flightProgress(1000, 1000), 1);
  assert.equal(flightProgress(2000, 1000), 1);
  assert.ok(flightProgress(250, 1000) > 0 && flightProgress(250, 1000) < 0.25);
  assert.ok(flightProgress(750, 1000) > 0.75 && flightProgress(750, 1000) < 1);
  assert.equal(flightProgress(0, 0), 1);
});
