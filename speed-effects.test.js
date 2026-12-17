import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { createSpeedEffects, resetSpeedEffects, updateSpeedEffects, updateSpeedLines } from "./speed-effects.js";
import { createCampanaBackdrop, updateCampanaBackdrop } from "./campana.js";

const drivingTarget = new THREE.Vector3(0, 3, -12);
const drivingPosition = new THREE.Vector3(0, 7.5, 15);

test("the first driving frame preserves the camera orientation from the intro", () => {
  const effects = createSpeedEffects(new THREE.Scene());
  const camera = new THREE.PerspectiveCamera(52, 16 / 9);
  camera.position.copy(drivingPosition);
  camera.lookAt(drivingTarget);
  const introOrientation = camera.quaternion.clone();
  updateSpeedEffects(effects, 0.05, false, new THREE.Object3D(), false, camera, drivingPosition, drivingTarget);
  assert.ok(camera.quaternion.angleTo(introOrientation) < 1e-7);
  assert.ok(camera.position.distanceTo(drivingPosition) < 1e-7);
  camera.updateMatrixWorld();
  assert.ok(new THREE.Vector3(0, 0, 3).project(camera).y > -0.9);
});

test("the lightweight profile reduces mobile draw calls and trail frequency", () => {
  const effects = createSpeedEffects(new THREE.Scene(), { lightweight: true });
  assert.equal(effects.trails.length, 8);
  assert.equal(effects.airStreaks.length, 4);
  assert.equal(effects.spawnInterval, 0.13);
  assert.equal(effects.trailOpacity, 0.48);
});

test("screen streaks follow the projected forward direction and leave space around the hill", () => {
  const camera = new THREE.PerspectiveCamera(60, 16 / 9);
  camera.position.copy(drivingPosition);
  camera.lookAt(drivingTarget);
  const hill = createCampanaBackdrop(new THREE.Scene());
  updateCampanaBackdrop(hill, 0, 0, camera.aspect);
  const paths = Array.from({ length: 16 }, () => ({
    attributes: {},
    setAttribute(name, value) { this.attributes[name] = value; }
  }));
  const ellipse = {
    attributes: {},
    setAttribute(name, value) { this.attributes[name] = Number(value); }
  };
  updateSpeedLines({
    querySelectorAll: () => paths,
    querySelector: () => ellipse
  }, camera, hill.group);
  const focus = camera.position.clone().add(new THREE.Vector3(0, 0, -300)).project(camera);
  const center = new THREE.Vector2((focus.x + 1) * 500, (1 - focus.y) * 500);
  for (const path of paths) {
    const [x1, y1, x2, y2] = path.attributes.d.match(/-?\d+(?:\.\d+)?/g).map(Number);
    const start = new THREE.Vector2(x1, y1).sub(center);
    const end = new THREE.Vector2(x2, y2).sub(center);
    assert.ok(Math.abs(start.cross(end)) < 1e-6);
    assert.ok(end.length() > start.length());
  }
  assert.ok(ellipse.attributes.rx > 0 && ellipse.attributes.ry > 0);
});

test("acceleration leaves a fading trail behind the previous lane and pulls the camera back", () => {
  const scene = new THREE.Scene();
  const player = new THREE.Object3D();
  player.position.set(0, 0, 3);
  const camera = new THREE.PerspectiveCamera();
  camera.position.copy(drivingPosition);
  const effects = createSpeedEffects(scene);
  for (let i = 0; i < 10; i++) updateSpeedEffects(effects, 0.05, true, player, false, camera, drivingPosition, drivingTarget);
  assert.ok(camera.position.z > 17 && camera.position.z < 18.5);
  assert.ok(camera.fov > 58 && camera.fov < 60);
  assert.equal(effects.airflow.visible, true);
  assert.ok(effects.airStreaks.some(({ line }) => line.material.opacity > 0.3));
  const trail = effects.trails.find(item => item.mesh.visible && item.age > 0);
  assert.ok(trail);
  assert.ok(trail.mesh.position.z > player.position.z + 1.5);
  assert.ok(trail.mesh.material.opacity > 0);
  const oldX = trail.mesh.position.x;
  player.position.x = 3;
  updateSpeedEffects(effects, 0.05, false, player, false, camera, drivingPosition, drivingTarget);
  assert.ok(Math.abs(trail.mesh.position.x - oldX) < 0.02);
  for (let i = 0; i < 20; i++) updateSpeedEffects(effects, 0.05, false, player, false, camera, drivingPosition, drivingTarget);
  assert.ok(effects.trails.every(item => !item.mesh.visible));
  assert.ok(camera.position.z < 15.5);
  assert.ok(camera.fov < 52.1);
});

test("the pursuit camera remains farther back and resetting removes the trail", () => {
  const effects = createSpeedEffects(new THREE.Scene());
  const player = new THREE.Object3D();
  const camera = new THREE.PerspectiveCamera();
  camera.position.set(0, 9, 22);
  for (let i = 0; i < 20; i++) updateSpeedEffects(effects, 0.05, true, player, true, camera, drivingPosition, drivingTarget);
  assert.ok(camera.position.z > 24 && camera.position.z < 25.5);
  resetSpeedEffects(effects);
  assert.ok(effects.trails.every(item => !item.mesh.visible));
  assert.equal(effects.spawnTimer, 0);
  assert.equal(effects.airflow.visible, false);
});
