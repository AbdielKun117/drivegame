import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { createSpeedEffects, resetSpeedEffects, updateSpeedEffects } from "./speed-effects.js";

test("acceleration leaves a fading trail behind the previous lane and pulls the camera back", () => {
  const scene = new THREE.Scene();
  const player = new THREE.Object3D();
  player.position.set(0, 0, 3);
  const camera = new THREE.PerspectiveCamera();
  camera.position.set(0, 7.5, 15);
  const effects = createSpeedEffects(scene);
  for (let i = 0; i < 10; i++) updateSpeedEffects(effects, 0.05, true, player, false, camera);
  assert.ok(camera.position.z > 16.9 && camera.position.z < 17.5);
  const trail = effects.trails.find(item => item.mesh.visible && item.age > 0);
  assert.ok(trail);
  assert.ok(trail.mesh.position.z > player.position.z + 1.5);
  assert.ok(trail.mesh.material.opacity > 0);
  const oldX = trail.mesh.position.x;
  player.position.x = 3;
  updateSpeedEffects(effects, 0.05, false, player, false, camera);
  assert.ok(Math.abs(trail.mesh.position.x - oldX) < 0.02);
  for (let i = 0; i < 20; i++) updateSpeedEffects(effects, 0.05, false, player, false, camera);
  assert.ok(effects.trails.every(item => !item.mesh.visible));
  assert.ok(camera.position.z < 15.2);
});

test("the pursuit camera remains farther back and resetting removes the trail", () => {
  const effects = createSpeedEffects(new THREE.Scene());
  const player = new THREE.Object3D();
  const camera = new THREE.PerspectiveCamera();
  camera.position.set(0, 9, 22);
  for (let i = 0; i < 20; i++) updateSpeedEffects(effects, 0.05, true, player, true, camera);
  assert.ok(camera.position.z > 24 && camera.position.z < 24.5);
  resetSpeedEffects(effects);
  assert.ok(effects.trails.every(item => !item.mesh.visible));
  assert.equal(effects.spawnTimer, 0);
});
