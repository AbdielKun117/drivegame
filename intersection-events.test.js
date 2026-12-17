import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { createIntersection, createSignal, updateSignal, drivingSpeed, isAccelerating, choosePursuitLane, createPursuit, updatePursuit, endPursuit, createCrossTraffic, updateCrossTraffic, collidesWithCrossTraffic } from "./intersection-events.js";
import { collidesWithHazard, collidesWithMovingHazard, getRunSpeed } from "./road-hazards.js";

const helpers = { box() {} };

test("intersection streets extend into four furnished corners without blocking the road", () => {
  const geometry = new THREE.BoxGeometry(1, 1, 1);
  const material = new THREE.MeshBasicMaterial();
  const box = (parent, color, x, y, z, width, height, depth) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.scale.set(width, height, depth);
    parent.add(mesh);
    return mesh;
  };
  const intersection = createIntersection({ box });
  assert.equal(intersection.children[0].scale.x, 100);
  for (const x of [-16, 16]) {
    for (const z of [-13, 13]) {
      assert.ok(intersection.children.some(child =>
        child.position.x === x && child.position.z === z && child.scale.y > 4));
    }
  }
  for (const child of intersection.children.filter(mesh => mesh.scale.y > 4)) {
    const bounds = new THREE.Box3().setFromObject(child);
    assert.ok(bounds.max.x < -5.7 || bounds.min.x > 5.7);
    assert.ok(bounds.max.z < -6.2 || bounds.min.z > 6.2);
  }
  for (const sidewalk of intersection.children.filter(mesh => mesh.scale.x === 44.3 && mesh.scale.z === 1.2)) {
    const bounds = new THREE.Box3().setFromObject(sidewalk);
    assert.ok(bounds.max.x <= -5.7 || bounds.min.x >= 5.7);
    assert.ok(bounds.max.z <= -5 || bounds.min.z >= 5);
  }
});

test("signals approach in green, flash yellow, and boosting can beat a red crossing at every run speed", () => {
  for (const base of [23, 30, 42]) {
    const normal = createSignal(base, 3, helpers);
    assert.equal(normal.phase, "green");
    updateSignal(normal, normal.greenSeconds, base, 3);
    assert.equal(normal.phase, "yellow");
    const yellow = normal.lamps.find(entry => entry.phase === "yellow").lamp.material;
    updateSignal(normal, 0.25, base, 3);
    assert.notEqual(normal.lamps.find(entry => entry.phase === "yellow").lamp.material, yellow);
    let normalResult = null;
    while (!normal.passed) normalResult = updateSignal(normal, 0.01, base, 3);
    assert.equal(normalResult, "violation");
    assert.equal(updateSignal(normal, 1, base, 3), null);
    const boosted = createSignal(base, 3, helpers);
    let boostResult = null;
    while (!boosted.passed) boostResult = updateSignal(boosted, 0.01, drivingSpeed(base, true), 3);
    assert.equal(boostResult, "passed");
    assert.equal(boosted.object.visible, false);
  }
});

test("unboosted driving still crosses on red as the normal speed increases", () => {
  for (const startingTime of [0, 15, 40, 60]) {
    let runTime = startingTime;
    const signal = createSignal(getRunSpeed(runTime), 3, helpers);
    let result = null;
    while (!signal.passed) {
      const speed = getRunSpeed(runTime);
      runTime += 0.05;
      result = updateSignal(signal, 0.05, speed, 3);
    }
    assert.equal(result, "violation");
  }
});

test("holding boost preserves time-based speed progression and releasing uses the current base", () => {
  let previousSpeed = 0;
  for (let tick = 0; tick <= 1200; tick++) {
    const base = getRunSpeed(tick * 0.05);
    const boosted = drivingSpeed(base, true);
    assert.ok(boosted >= previousSpeed);
    assert.equal(drivingSpeed(base, false), base);
    previousSpeed = boosted;
  }
  assert.ok(drivingSpeed(getRunSpeed(10), true) > drivingSpeed(getRunSpeed(3), true));
  assert.equal(drivingSpeed(getRunSpeed(60), true), 63);
});

test("holding the accelerator boosts every run speed without a signal and releasing restores normal speed", () => {
  for (const base of [23, 30, 42]) {
    assert.equal(drivingSpeed(base, true), base * 1.5);
    assert.equal(drivingSpeed(base, false), base);
  }
});

test("crossings use the light at contact, not a later red in the same frame", () => {
  const safe = createSignal(23, 3, helpers);
  safe.elapsed = safe.redAt - 0.02;
  safe.object.position.z = 2.77;
  assert.equal(updateSignal(safe, 0.05, 23, 3), "passed");
  assert.equal(safe.phase, "red");
  const red = createSignal(23, 3, helpers);
  red.elapsed = red.redAt - 0.02;
  red.object.position.z = 2.31;
  assert.equal(updateSignal(red, 0.05, 23, 3), "violation");
  const boundary = createSignal(23, 3, helpers);
  boundary.elapsed = boundary.redAt;
  boundary.object.position.z = 2.9;
  assert.equal(updateSignal(boundary, 0.05, 23, 3), "violation");
});

test("a pursuit forces acceleration until the patrol loses power, then leaves with a visible delay", () => {
  const car = new THREE.Group();
  car.userData.beacons = [true, false].map(red => ({ userData: { red }, visible: false }));
  const pursuit = createPursuit(car, 0, 3);
  assert.equal(isAccelerating(false, pursuit), true);
  assert.equal(drivingSpeed(23, isAccelerating(false, pursuit)), 34.5);
  updatePursuit(pursuit, 0.05, 3, 3);
  const first = car.userData.beacons[0].visible;
  updatePursuit(pursuit, 0.1, 3, 3);
  assert.notEqual(car.userData.beacons[0].visible, first);
  assert.ok(car.position.x > 0 && car.position.x < 3);
  assert.ok(car.position.z >= 8);
  updatePursuit(pursuit, 9.8, 3, 3);
  assert.ok(pursuit.remaining > 0);
  assert.equal(updatePursuit(pursuit, 0.05, 3, 3), false);
  assert.equal(pursuit.remaining, 0);
  endPursuit(pursuit, "battery");
  assert.ok(pursuit.battery.isSprite);
  assert.equal(pursuit.battery.parent, car);
  assert.equal(pursuit.battery.visible, true);
  assert.equal(isAccelerating(false, pursuit), false);
  assert.equal(isAccelerating(true, pursuit), true);
  const stoppedZ = car.position.z;
  updatePursuit(pursuit, 0.4, -3, 3, 23);
  assert.equal(pursuit.battery.visible, false);
  assert.ok(car.position.z > stoppedZ && car.position.z < stoppedZ + 1);
  assert.ok(Math.abs(car.rotation.z) > 0);
  updatePursuit(pursuit, 0.1, -3, 3, 23);
  assert.equal(pursuit.battery.visible, true);
  assert.equal(updatePursuit(pursuit, 2, -3, 3, 23), true);
  assert.ok(car.userData.beacons.every(lamp => !lamp.visible));
});

test("a patrol enters in a clear lane and waits if every lane is blocked", () => {
  const hazard = x => {
    const object = new THREE.Group();
    object.position.set(x, 0, 8);
    return { object, active: true, width: 2.5, depth: 2.3 };
  };
  const behind = hazard(0);
  behind.object.position.z = 15;
  assert.equal(choosePursuitLane(0, 3, [behind]), 0);
  const center = hazard(0);
  const side = choosePursuitLane(0, 3, [center]);
  assert.ok(side === -3 || side === 3);
  const car = new THREE.Group();
  car.userData.beacons = [];
  const patrol = createPursuit(car, side, 3);
  assert.equal(collidesWithHazard(center, car.position.x, car.position.z), false);
  assert.equal(choosePursuitLane(0, 3, [center, hazard(-3), hazard(3)]), null);
  center.active = false;
  assert.equal(choosePursuitLane(0, 3, [center, hazard(-3), hazard(3)]), 0);
  assert.equal(patrol.state, "chasing");
});

test("a patrol can follow the player into a damaging obstacle and falls behind smoking", () => {
  const car = new THREE.Group();
  car.userData.beacons = [true, false].map(red => ({ userData: { red }, visible: false }));
  const pursuit = createPursuit(car, 0, 3);
  car.position.z = 8;
  const obstacle = { object: new THREE.Group(), type: "pothole", active: true, width: 2.5, depth: 2.3, effects: {} };
  obstacle.object.position.set(0, 0, 2);
  assert.equal(collidesWithHazard(obstacle, 3, 3), false);
  let hit = false;
  for (let i = 0; i < 3 && !hit; i++) {
    const oldCar = car.position.clone();
    const oldObstacle = obstacle.object.position.clone();
    updatePursuit(pursuit, 0.05, 3, 3, 63);
    obstacle.object.position.z += 63 * 0.05;
    hit = collidesWithMovingHazard(obstacle, oldObstacle, oldCar, car.position);
  }
  assert.equal(hit, true);
  endPursuit(pursuit, "crash");
  assert.equal(isAccelerating(false, pursuit), false);
  assert.ok(pursuit.smoke.children.length > 0);
  const before = car.position.z;
  updatePursuit(pursuit, 0.2, -3, 3, 23);
  assert.ok(car.position.z > before);
  assert.ok(pursuit.smoke.userData.elapsed > 0);
  assert.ok(car.userData.beacons.every(lamp => !lamp.visible));
  assert.equal(updatePursuit(pursuit, 2, 0, 3, 23), true);
});

test("patrol collision sweeps moving obstacles but ignores passable and inactive hazards", () => {
  const object = new THREE.Group();
  object.position.set(0, 0, 12);
  const hazard = { object, active: true, type: "car", width: 1.85, depth: 3.3, effects: {} };
  const previousHazard = new THREE.Vector3(0, 0, 0);
  const patrol = new THREE.Vector3(0, 0, 7);
  assert.equal(collidesWithMovingHazard(hazard, previousHazard, patrol, patrol), true);
  hazard.active = false;
  assert.equal(collidesWithMovingHazard(hazard, previousHazard, patrol, patrol), false);
  hazard.active = true;
  patrol.x = 3;
  assert.equal(collidesWithMovingHazard(hazard, previousHazard, patrol, patrol), false);
  hazard.effects.hole = new THREE.Group();
  hazard.effects.hole.scale.set(0.1, 1, 0.1);
  patrol.set(1.2, 0, 7);
  assert.equal(collidesWithMovingHazard(hazard, previousHazard, patrol, patrol), false);
});

test("crossing cars and buses remain avoidable even at the maximum possible approach speed", () => {
  for (const kind of ["car", "bus"]) {
    for (const direction of [-1, 1]) {
      for (const maximum of [35, 48, 63]) {
        const vehicle = new THREE.Group();
        if (kind === "bus") vehicle.userData.vehicleSize = { width: 2.35, depth: 7.5 };
        const crossing = createCrossTraffic(vehicle, kind, direction, -77, 3, maximum);
        let z = -77;
        let collidable = false;
        for (let time = 0; time < 5; time += 0.05) {
          const oldX = vehicle.position.x;
          const oldZ = z;
          updateCrossTraffic(crossing, 0.05);
          z += maximum * 0.05;
          const blocked = [-3, 0, 3].filter(x =>
            collidesWithCrossTraffic(crossing, oldX, oldZ, z, x, x, 3));
          assert.ok(blocked.length < 3, `${kind} blocks all lanes at ${maximum}`);
          if (blocked.length) {
            collidable = true;
            assert.ok(time > 1, `${kind} leaves too little time to react`);
          }
        }
        assert.ok(collidable, `${kind} should be an avoidable obstacle`);
      }
    }
  }
});

test("crossing collisions account for movement between frames", () => {
  const vehicle = new THREE.Group();
  const crossing = createCrossTraffic(vehicle, "car", 1, -77, 3, 63);
  vehicle.position.x = 0;
  assert.equal(collidesWithCrossTraffic(crossing, 0, 0, 6, 0, 0, 3), true);
  assert.equal(collidesWithCrossTraffic(crossing, 0, 0, 6, 3, 3, 3), false);
  assert.equal(collidesWithCrossTraffic(crossing, 0, 0, 7, 0, 0, 8, 12), true);
});
