import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { chooseRepairZone, createRepairZone, updateRepairZone, disposeRepairZone } from "./repair-zones.js";
import { collidesWithHazard } from "./road-hazards.js";
import { createTrafficVehicle, createOvertaker, updateRepairAvoidance, updateOvertaker, planOvertake } from "./traffic-events.js";
import { renderOnCurve, renderOnElevation } from "./road-curve.js";
import { bridgeElevation } from "./bridges.js";

const geometry = new THREE.BoxGeometry(1, 1, 1);
const materials = new Map();
const helpers = {
  material(color) {
    if (!materials.has(color)) materials.set(color, new THREE.MeshBasicMaterial({ color }));
    return materials.get(color);
  },
  box(parent, color, x, y, z, width, height, depth) {
    const mesh = new THREE.Mesh(geometry, helpers.material(color));
    mesh.position.set(x, y, z);
    mesh.scale.set(width, height, depth);
    parent.add(mesh);
    return mesh;
  },
  createSpeechBubble() { return new THREE.Sprite(new THREE.SpriteMaterial()); }
};

test("repair rolls select only outer lanes while preserving length and damage variants", () => {
  const variants = new Set();
  for (const laneRoll of [0, 0.499, 0.5, 0.999]) {
    for (const lengthRoll of [0, 0.999]) {
      for (const variantRoll of [0, 0.3, 0.6, 0.999]) {
        const rolls = [laneRoll, lengthRoll, variantRoll];
        const options = chooseRepairZone(() => rolls.shift());
        assert.equal(options.firstLane, laneRoll < 0.5 ? 0 : 2);
        assert.equal(options.length, lengthRoll === 0 ? 50 : 100);
        variants.add(options.variant);
      }
    }
  }
  assert.equal(variants.size, 4);
  assert.throws(() => createRepairZone({ firstLane: 1, length: 101, variant: "sinkhole" }, helpers), /no valido/);
});

test("repairs close the entire 50-100m lane while workers and signs leave both other lanes open", () => {
  for (const length of [50, 73, 100]) {
    for (const firstLane of [0, 1, 2]) {
      const zone = createRepairZone({ length, firstLane, variant: "sinkhole" }, helpers, () => 0.5);
      assert.ok(zone.workers.length >= 2);
      for (let z = -length / 2; z <= length / 2; z += 0.5) {
        for (const lane of [0, 1, 2]) {
          assert.equal(collidesWithHazard(zone, -3 + lane * 3, z), lane === firstLane);
          assert.equal(collidesWithHazard(zone, -3 + lane * 3, z, { width: 2.35, depth: 7.5 }), lane === firstLane);
        }
      }
      assert.equal(collidesWithHazard(zone, zone.object.position.x, length / 2 + 2), false);
      const bounds = new THREE.Box3().setFromObject(zone.object);
      assert.ok(bounds.min.x >= zone.object.position.x - 1.6);
      assert.ok(bounds.max.x <= zone.object.position.x + 1.6);
      const initialArm = zone.workers[0].rotation.x;
      updateRepairZone(zone, 0.3);
      assert.notEqual(zone.workers[0].rotation.x, initialArm);
      let disposed = 0;
      for (const meshGeometry of zone.geometries) meshGeometry.addEventListener("dispose", () => disposed++);
      disposeRepairZone(zone);
      assert.equal(disposed, zone.geometries.length);
    }
  }
});

test("cars and buses signal and avoid a repair lane without crossing the player", () => {
  for (const kind of ["car", "bus"]) {
    const zone = createRepairZone({ length: 80, firstLane: 1, variant: "flooded" }, helpers, () => 0.5);
    zone.object.position.z = -140;
    const object = new THREE.Group();
    if (kind === "bus") object.userData.vehicleSize = { width: 2.35, depth: 7.5 };
    const car = createTrafficVehicle(object, kind, () => 0.9);
    let indicated = false;
    for (let i = 0; i < 120; i++) {
      car.object.position.z += 63 / 60;
      zone.object.position.z += 63 / 60;
      updateRepairAvoidance(car, 1 / 60, -3, 3, [zone, car], 63);
      indicated ||= car.indicators.some(lamp => lamp.visible);
      assert.equal(Boolean(car.crashed), false);
      assert.ok(car.object.position.x >= 0);
    }
    assert.equal(indicated, true);
    assert.equal(car.targetLane, 2);
    assert.ok(car.object.position.x > 2.8);
    disposeRepairZone(zone);
  }
});

test("rear traffic avoids a long repair and crashes when a late closure leaves no escape", () => {
  const zone = createRepairZone({ length: 100, firstLane: 1, variant: "sewage" }, helpers, () => 0.5);
  zone.object.position.z = -120;
  const car = createOvertaker(new THREE.Group(), { lane: 1, escapeLane: 0 });
  car.object.position.z = -2;
  for (let i = 0; i < 100; i++) {
    zone.object.position.z += 63 / 60;
    updateOvertaker(car, 1 / 60, 3, [zone], 63, -3);
    assert.equal(car.crashed, false);
  }
  assert.equal(car.targetLane, 2);
  zone.object.position.z = 0;
  const trapped = createTrafficVehicle(new THREE.Group(), "car", () => 0.9);
  const blockers = [-3, 3].map(x => {
    const object = new THREE.Group();
    object.position.x = x;
    return { object, width: 2.8, depth: 10, active: true };
  });
  updateRepairAvoidance(trapped, 0.05, -3, 3, [zone, trapped, ...blockers], 63);
  assert.equal(trapped.crashed, true);
  assert.ok(trapped.effects.smoke);
  const plan = planOvertake([zone], 3, 23, () => 0);
  assert.notEqual(plan.lane, 1);
  assert.notEqual(plan.escapeLane, 1);
  disposeRepairZone(zone);
});

test("repair sections follow curves and bridge elevation without altering simulation bounds", () => {
  const zone = createRepairZone({ length: 100, firstLane: 0, variant: "potholes" }, helpers, () => 0.5);
  const scene = new THREE.Scene();
  scene.add(zone.object);
  const before = zone.object.children.map(section => ({
    position: section.position.clone(), rotation: section.rotation.clone()
  }));
  let checked = false;
  const renderer = { render() {
    checked = true;
    assert.ok(zone.object.children.some(section => section.position.y > 5));
    assert.ok(zone.object.children.some((section, index) => section.position.x !== before[index].position.x));
  } };
  renderOnElevation(() => renderOnCurve(renderer, scene, new THREE.PerspectiveCamera(), 600, [zone.object]),
    z => bridgeElevation(z, 0), [zone.object], []);
  assert.equal(checked, true);
  zone.object.children.forEach((section, index) => {
    assert.ok(section.position.equals(before[index].position));
    assert.ok(section.rotation.equals(before[index].rotation));
  });
  disposeRepairZone(zone);
});
