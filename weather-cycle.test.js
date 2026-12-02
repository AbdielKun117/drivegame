import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { createRainVisuals, getAtmosphere, updateRainVisuals } from "./weather.js";
import { createCampanaBackdrop, updateCampanaBackdrop } from "./campana.js";
import { createSkyVisuals, getSkyState, updateSkyVisuals } from "./sky.js";
import { verticalFovForAspect } from "./road-curve.js";

test("day changes smoothly through sunset, night and dawn with independent rain", () => {
  const day = getAtmosphere(0, 0);
  const sunset = getAtmosphere(40, 0);
  const night = getAtmosphere(60, 0);
  const dawn = getAtmosphere(98, 0);
  const rainyNight = getAtmosphere(60, 1);
  assert.equal(day.night, 0);
  assert.ok(sunset.night > 0 && sunset.night < 1);
  assert.equal(night.night, 1);
  assert.ok(dawn.night < night.night);
  assert.ok(night.sun < day.sun && night.ambient < day.ambient);
  assert.notDeepEqual(rainyNight.sky.toArray(), night.sky.toArray());
  assert.equal(rainyNight.night, 1);
  assert.ok(rainyNight.ambient > 0 && rainyNight.ambient < night.ambient);
  assert.deepEqual(getAtmosphere(120, 0).sky.toArray(), day.sky.toArray());
  const almostDay = getAtmosphere(119.99, 0).sky;
  assert.ok(Math.hypot(almostDay.r - day.sky.r, almostDay.g - day.sky.g, almostDay.b - day.sky.b) < 0.001);
});

test("rain clouds remain distant and change smoothly with rain and night", () => {
  const visuals = createRainVisuals(new THREE.Scene());
  assert.equal(visuals.clouds.visible, false);
  assert.ok(visuals.clouds.children.every(cloud => cloud.position.z <= -120));
  assert.ok(visuals.clouds.children.every(cloud => cloud.children.length > 1));
  updateRainVisuals(visuals, 0.5, 0, 23, 0);
  assert.equal(visuals.clouds.visible, true);
  assert.equal(visuals.rain.visible, true);
  assert.equal(visuals.cloudMaterial.opacity, 0.425);
  const day = visuals.cloudMaterial.color.clone();
  updateRainVisuals(visuals, 1, 0, 23, 1);
  assert.ok(visuals.cloudMaterial.color.r < day.r);
  const camera = new THREE.PerspectiveCamera(65, 16 / 9, 0.1, 200);
  camera.position.set(0, 7.5, 15);
  camera.lookAt(0, 3, -12);
  camera.updateMatrixWorld();
  for (const cloud of visuals.clouds.children) {
    const bounds = new THREE.Box3().setFromObject(cloud);
    const left = new THREE.Vector3(bounds.min.x, cloud.position.y, cloud.position.z).project(camera);
    const right = new THREE.Vector3(bounds.max.x, cloud.position.y, cloud.position.z).project(camera);
    assert.ok(right.x - left.x < 0.4, "a storm cloud must not dominate the bridge view");
  }
  updateRainVisuals(visuals, 0, 0, 23, 0);
  assert.equal(visuals.clouds.visible, false);
  assert.equal(visuals.rain.visible, false);
});

test("Cerro de la Campana moves right and behind with distance, then returns with night lights", () => {
  const scene = new THREE.Scene();
  const hill = createCampanaBackdrop(scene);
  updateCampanaBackdrop(hill, 100, 0);
  assert.equal(hill.group.visible, true);
  assert.equal(hill.lightMaterial.opacity, 0);
  const start = hill.group.position.clone();
  const startRotation = hill.group.rotation.y;
  updateCampanaBackdrop(hill, 450, 1);
  assert.ok(hill.group.position.x > start.x);
  assert.ok(hill.group.position.z > start.z);
  assert.ok(hill.group.position.length() > 60);
  assert.ok(hill.group.rotation.y > startRotation);
  assert.ok(hill.lightMaterial.opacity > 0.9);
  updateCampanaBackdrop(hill, 900, 1);
  assert.equal(hill.group.visible, false);
  updateCampanaBackdrop(hill, 2000, 1);
  assert.equal(hill.group.visible, true);
  assert.equal(hill.group.rotation.y, startRotation);
  assert.ok(hill.lightMaterial.opacity > 0.9);
  const hillMesh = hill.group.children.find(child => child.isMesh && child.geometry.attributes.color);
  const colors = hillMesh.geometry.attributes.color;
  assert.equal(colors.itemSize, 4);
  assert.equal(colors.getW(0), 0);
  assert.ok(Array.from(colors.array).some((value, i) => i % 4 === 3 && value === 1));
});

test("the menu hill remains visible and joins the driving backdrop smoothly", () => {
  const hill = createCampanaBackdrop(new THREE.Scene());
  updateCampanaBackdrop(hill, 0, 0, true);
  assert.equal(hill.group.visible, true);
  assert.deepEqual(hill.group.position.toArray(), [-24, 0, -136]);
  assert.deepEqual(hill.group.scale.toArray(), [1.55, 1.85, 1.4]);
  assert.ok(hill.materials.every(material => material.opacity === 1));
  updateCampanaBackdrop(hill, 249.99, 1, true);
  const position = hill.group.position.clone();
  const scale = hill.group.scale.clone();
  updateCampanaBackdrop(hill, 250, 1, true);
  assert.ok(position.distanceTo(hill.group.position) < 0.01);
  assert.ok(scale.distanceTo(hill.group.scale) < 0.01);
  assert.equal(hill.group.visible, true);
});

test("the Campana road and its lights stay attached to the hill surface", () => {
  const hill = createCampanaBackdrop(new THREE.Scene());
  const surface = hill.group.children.find(child => child.isMesh && child.geometry.attributes.color);
  const road = hill.group.children.find(child => child.isLine);
  const surfacePositions = surface.geometry.attributes.position;
  const roadPositions = road.geometry.attributes.position;
  const triangle = new THREE.Triangle();
  const point = new THREE.Vector3();
  const start = new THREE.Vector3();
  const end = new THREE.Vector3();
  const closest = new THREE.Vector3();
  for (let i = 0; i < roadPositions.count - 1; i++) {
    start.fromBufferAttribute(roadPositions, i);
    end.fromBufferAttribute(roadPositions, i + 1);
    for (const t of [0, 0.25, 0.5, 0.75, 1]) {
      point.copy(start).lerp(end, t);
      let distance = Infinity;
      for (let j = 0; j < surfacePositions.count; j += 3) {
        triangle.a.fromBufferAttribute(surfacePositions, j);
        triangle.b.fromBufferAttribute(surfacePositions, j + 1);
        triangle.c.fromBufferAttribute(surfacePositions, j + 2);
        if (triangle.getArea() < 1e-8) continue;
        triangle.closestPointToPoint(point, closest);
        distance = Math.min(distance, point.distanceTo(closest));
      }
      assert.ok(distance < (t === 0 || t === 1 ? 0.061 : 0.18), `road segment ${i} is ${distance} from the hill`);
    }
  }
  assert.equal(surface.material.depthWrite, true);
  const lights = hill.group.children.filter(child => child.material === hill.lightMaterial);
  for (const light of lights) {
    assert.ok(Array.from({ length: roadPositions.count }, (_, i) =>
      point.fromBufferAttribute(roadPositions, i).distanceTo(light.position)).some(distance => distance < 0.001));
  }
});

test("the sun sets below the horizon and rises again while moon and stars follow night and rain", () => {
  const day = getSkyState(10, 0, getAtmosphere(10, 0).night);
  const sunset = getSkyState(40, 0, getAtmosphere(40, 0).night);
  const later = getSkyState(48, 0, getAtmosphere(48, 0).night);
  const night = getSkyState(65, 0, 1);
  const dawn = getSkyState(100, 0, getAtmosphere(100, 0).night);
  const rainyNight = getSkyState(65, 1, 1);
  assert.ok(day.sunHeight > sunset.sunHeight && sunset.sunHeight > later.sunHeight);
  assert.ok(later.sunHeight > night.sunHeight && night.sunHeight < -5.5);
  assert.ok(dawn.sunHeight > night.sunHeight);
  assert.equal(day.starOpacity, 0);
  assert.equal(night.starOpacity, 1);
  assert.equal(night.moonOpacity, 1);
  assert.equal(rainyNight.moonOpacity, 0);
  assert.equal(rainyNight.starOpacity, 0);
  assert.ok(day.cloudOpacity > rainyNight.cloudOpacity);
  assert.equal(getSkyState(120, 0, 0).sunHeight, getSkyState(0, 0, 0).sunHeight);

  const sky = createSkyVisuals(new THREE.Scene());
  updateSkyVisuals(sky, 10, 0, 0);
  assert.equal(sky.mountains.visible, true);
  const dayMountain = sky.mountainMaterial.color.clone();
  assert.equal(sky.sun.visible, true);
  assert.equal(sky.stars.visible, false);
  updateSkyVisuals(sky, 65, 0, 1);
  assert.equal(sky.mountains.visible, true);
  assert.notDeepEqual(sky.mountainMaterial.color.toArray(), dayMountain.toArray());
  assert.equal(sky.sun.visible, false);
  assert.equal(sky.moon.visible, true);
  assert.equal(sky.stars.visible, true);
  const aspect = 390 / 844;
  const camera = new THREE.PerspectiveCamera(verticalFovForAspect(aspect), aspect, 0.1, 200);
  camera.position.set(0, 7.5, 15);
  camera.lookAt(0, 0.5, -12);
  camera.updateMatrixWorld();
  const moonOnScreen = sky.moon.position.clone().project(camera);
  assert.ok(Math.abs(moonOnScreen.x) < 1 && Math.abs(moonOnScreen.y) < 1);
  updateSkyVisuals(sky, 65, 1, 1);
  assert.equal(sky.moon.visible, false);
  assert.equal(sky.stars.visible, false);
});
