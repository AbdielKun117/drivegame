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
  camera.position.set(0, 7.5, 20);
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

test("daytime distance fades to warm dust instead of sky blue, with continuous weather transitions", () => {
  for (const time of [0, 10, 22, 120]) {
    const { sky, fog } = getAtmosphere(time, 0);
    assert.ok(sky.b > sky.r, "the upper daytime sky should remain blue");
    assert.ok(fog.r > fog.g && fog.g > fog.b, "the distant street should fade to warm dust");
  }
  const sunset = getAtmosphere(40, 0).fog;
  assert.ok(sunset.r > sunset.g && sunset.g > sunset.b);
  const distance = (a, b) => Math.hypot(a.r - b.r, a.g - b.g, a.b - b.b);
  for (const rain of [0, 0.5, 1]) {
    for (let time = 0; time <= 120; time += 0.25) {
      const current = getAtmosphere(time, rain).fog;
      const next = getAtmosphere(time + 0.01, rain).fog;
      assert.ok(distance(current, next) < 0.003, `a fog color jump at ${time}, rain ${rain}`);
    }
  }
  assert.ok(distance(getAtmosphere(10, 0).fog, getAtmosphere(10, 1).fog) > 0.1);
  assert.ok(distance(getAtmosphere(60, 0).fog, getAtmosphere(60, 0).sky) < 1e-6);
});

test("the sky and mountain bases meet the street haze without a blue band or a hard upper sky edge", () => {
  const visuals = createSkyVisuals(new THREE.Scene());
  const distance = (a, b) => Math.hypot(a.r - b.r, a.g - b.g, a.b - b.b);
  for (const time of [0, 22, 40, 55, 78, 98, 120]) {
    for (const rain of [0, 1]) {
      const atmosphere = getAtmosphere(time, rain);
      updateSkyVisuals(visuals, time, rain, atmosphere.night);
      const positions = visuals.gradient.geometry.attributes.position;
      const colors = visuals.gradient.geometry.attributes.color;
      for (let i = 0; i < positions.count; i++) {
        const height = positions.getY(i) + visuals.gradient.position.y;
        const color = new THREE.Color().fromBufferAttribute(colors, i);
        if (height <= 0) assert.ok(distance(color, atmosphere.fog) < 1e-6);
        if (height >= 240) assert.ok(distance(color, atmosphere.sky) < 1e-6);
      }
      const mountainPositions = visuals.mountains.geometry.attributes.position;
      const mountainColors = visuals.mountains.geometry.attributes.color;
      for (let i = 0; i < mountainPositions.count; i++) {
        const color = new THREE.Color().fromBufferAttribute(mountainColors, i);
        if (mountainPositions.getY(i) <= 0) {
          assert.ok(distance(color, atmosphere.fog) < 1e-6, "mountain bases should blend with the same haze as the street");
        } else {
          assert.ok(distance(color, atmosphere.fog) > 0.001, "mountain ridges should remain visible above the haze");
        }
      }
    }
  }
});

test("the gradient and mountain range extend past both edges of wide and zoomed-out views", () => {
  const visuals = createSkyVisuals(new THREE.Scene());
  const raycaster = new THREE.Raycaster();
  for (const aspect of [390 / 844, 1, 16 / 9, 2.4, 3.55]) {
    for (const mode of ["driving", "boost", "pursuit", "bridge", "menu"]) {
      const boost = mode === "boost" || mode === "pursuit" || mode === "bridge";
      const camera = new THREE.PerspectiveCamera(verticalFovForAspect(aspect) + (boost ? 8 : 0) +
        (mode === "bridge" ? 13 * Math.min(aspect, 1) : 0), aspect, 0.1, 500);
      if (mode === "menu") {
        camera.position.set(-6.1, 1.65, 17);
        camera.lookAt(-13, 11, -130);
      } else {
        camera.position.set(0, mode === "pursuit" ? 9.25 : 7.5, mode === "pursuit" ? 25.5 : 15);
        camera.lookAt(0, mode === "bridge" ? 5.5 : 3, -12);
      }
      camera.updateMatrixWorld();
      visuals.sky.updateMatrixWorld(true);
      for (const x of [-0.99, 0.99]) {
        for (const y of [-0.15, 0.4, 0.9]) {
          raycaster.setFromCamera(new THREE.Vector2(x, y), camera);
          const hit = raycaster.intersectObject(visuals.gradient)[0];
          assert.ok(hit, `gradient missing at ${aspect}, ${mode}, ${x}, ${y}`);
          assert.ok(hit.point.clone().project(camera).z < 1, `gradient beyond camera far plane at ${aspect}, ${mode}`);
        }
        const horizon = new THREE.Vector3(0, 0, -326.6).project(camera).y;
        raycaster.setFromCamera(new THREE.Vector2(x, horizon), camera);
        const hit = raycaster.intersectObject(visuals.mountains)[0];
        assert.ok(hit, `mountains missing at ${aspect}, ${mode}, ${x}`);
        assert.ok(hit.point.clone().project(camera).z < 1, `mountains beyond camera far plane at ${aspect}, ${mode}`);
      }
    }
  }
});

test("sun and moon are behind the mountain range and the setting sun is occluded", () => {
  const visuals = createSkyVisuals(new THREE.Scene());
  const camera = new THREE.PerspectiveCamera(52, 16 / 9, 0.1, 500);
  camera.position.set(0, 7.5, 15);
  camera.lookAt(0, 3, -12);
  camera.updateMatrixWorld();
  visuals.sky.updateMatrixWorld(true);
  const mountainZ = visuals.mountains.position.z - 142 * visuals.mountains.scale.z;
  assert.ok(visuals.sun.position.z < mountainZ);
  assert.ok(visuals.moon.position.z < mountainZ);
  assert.ok(visuals.sun.position.z > visuals.gradient.position.z);
  const raycaster = new THREE.Raycaster();
  const sunCovered = time => {
    updateSkyVisuals(visuals, time, 0, getAtmosphere(time, 0).night);
    const direction = visuals.sun.position.clone().sub(camera.position).normalize();
    raycaster.set(camera.position, direction);
    const mountain = raycaster.intersectObject(visuals.mountains)[0];
    return mountain && mountain.distance < camera.position.distanceTo(visuals.sun.position);
  };
  assert.ok(!sunCovered(10), "the daytime sun should remain visible");
  assert.ok(sunCovered(48), "the setting sun should pass behind the mountains");
});

test("stars blend over the sky before mountains and foreground are drawn", () => {
  const visuals = createSkyVisuals(new THREE.Scene());
  assert.ok(visuals.gradient.renderOrder < visuals.stars.renderOrder);
  assert.ok(visuals.stars.renderOrder < visuals.mountains.renderOrder);
  assert.equal(visuals.starMaterial.transparent, false);
  assert.equal(visuals.starMaterial.blending, THREE.CustomBlending);
  assert.equal(visuals.starMaterial.blendSrc, THREE.SrcAlphaFactor);
  assert.equal(visuals.starMaterial.blendDst, THREE.OneMinusSrcAlphaFactor);
  assert.equal(visuals.starMaterial.depthWrite, false);
  updateSkyVisuals(visuals, 40, 0, 0.25);
  assert.equal(visuals.starMaterial.opacity, 0.25);
});

test("day and rain clouds remain distributed across ultrawide views", () => {
  const clear = createSkyVisuals(new THREE.Scene()).clouds;
  const storm = createRainVisuals(new THREE.Scene()).clouds;
  const camera = new THREE.PerspectiveCamera(60, 3.55, 0.1, 500);
  camera.position.set(0, 9.25, 25.5);
  camera.lookAt(0, 3, -12);
  camera.updateMatrixWorld();
  for (const clouds of [clear, storm]) {
    const regions = Array(4).fill(0);
    for (const cloud of clouds.children) {
      const point = cloud.position.clone().project(camera);
      if (point.x >= -1 && point.x < 1 && point.y >= -1 && point.y <= 1) {
        regions[Math.floor((point.x + 1) * 2)]++;
      }
    }
    assert.ok(regions.every(count => count > 0), `cloudless screen region: ${regions}`);
  }
});

test("Cerro de la Campana moves slowly in the distant background and returns with night lights", () => {
  const scene = new THREE.Scene();
  const hill = createCampanaBackdrop(scene);
  updateCampanaBackdrop(hill, 0, 0);
  assert.equal(hill.group.visible, true);
  assert.equal(hill.lightMaterial.opacity, 0);
  const start = hill.group.position.clone();
  const startRotation = hill.group.rotation.y;
  const scale = hill.group.scale.clone();
  updateCampanaBackdrop(hill, 250, 1);
  assert.ok(hill.group.position.x > start.x);
  assert.ok(hill.group.position.x - start.x < 15);
  assert.equal(hill.group.position.z, start.z);
  assert.ok(hill.group.rotation.y > startRotation);
  assert.ok(hill.group.rotation.y < 0.1);
  assert.deepEqual(hill.group.scale.toArray(), scale.toArray());
  assert.ok(hill.lightMaterial.opacity > 0.9);
  updateCampanaBackdrop(hill, 2000, 1);
  assert.equal(hill.group.visible, false);
  updateCampanaBackdrop(hill, 4450, 1);
  assert.equal(hill.group.visible, true);
  assert.ok(hill.lightMaterial.opacity > 0.9);
  const hillMesh = hill.group.children.find(child => child.isMesh && child.geometry.attributes.color);
  assert.equal(hillMesh.geometry.attributes.color.itemSize, 3);
  assert.equal(hillMesh.material.depthWrite, true);
});

test("the hill keeps its proportions and fits the driving view on desktop and phone", () => {
  const hill = createCampanaBackdrop(new THREE.Scene());
  for (const aspect of [16 / 9, 390 / 844]) {
    updateCampanaBackdrop(hill, 0, 0, aspect);
    assert.equal(hill.group.visible, true);
    assert.ok(hill.materials.every(material => material.opacity === 1));
    assert.deepEqual(hill.group.scale.toArray(), [1.8, 1.8, 1.8]);
    const camera = new THREE.PerspectiveCamera(verticalFovForAspect(aspect), aspect, 0.1, 500);
    camera.position.set(0, 7.5, 15);
    camera.lookAt(0, 3, -12);
    camera.updateMatrixWorld();
    const bounds = new THREE.Box3().setFromObject(hill.group);
    for (const x of [bounds.min.x, bounds.max.x]) {
      for (const y of [bounds.min.y, bounds.max.y]) {
        const point = new THREE.Vector3(x, y, bounds.max.z).project(camera);
        assert.ok(Math.abs(point.x) < 1 && Math.abs(point.y) < 1);
      }
    }
    assert.ok(bounds.max.z < -190, "the hill must remain beyond the city");
  }
});

test("the hill's foot stays at ground level throughout its movement and return", () => {
  const hill = createCampanaBackdrop(new THREE.Scene());
  const surface = hill.group.children.find(child => child.isMesh && child.geometry.attributes.color);
  for (const distance of [null, 0, 250, 900, 1799, 4450]) {
    if (distance !== null) updateCampanaBackdrop(hill, distance, 0);
    const bounds = new THREE.Box3().setFromObject(surface);
    assert.ok(Math.abs(bounds.min.y) < 1e-6, `the hill is detached from the ground at ${distance}`);
  }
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
  const dayMountain = sky.mountains.geometry.attributes.color.array.slice();
  assert.equal(sky.sun.visible, true);
  assert.equal(sky.stars.visible, false);
  updateSkyVisuals(sky, 65, 0, 1);
  assert.equal(sky.mountains.visible, true);
  assert.notDeepEqual(sky.mountains.geometry.attributes.color.array, dayMountain);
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

test("stars cover the upper and side sky in normal and boosted desktop and phone views", () => {
  const sky = createSkyVisuals(new THREE.Scene());
  const positions = sky.stars.geometry.attributes.position;
  for (const aspect of [16 / 9, 2.4, 3.55, 390 / 844]) {
    for (const boost of [0, 1]) {
      const camera = new THREE.PerspectiveCamera(verticalFovForAspect(aspect) + boost * 8, aspect, 0.1, 500);
      camera.position.set(0, 7.5 + boost * 0.25, 15 + boost * 3.5);
      camera.lookAt(0, 3, -12);
      camera.updateMatrixWorld();
      const regions = Array(6).fill(0);
      for (let i = 0; i < positions.count; i++) {
        const point = new THREE.Vector3().fromBufferAttribute(positions, i).applyMatrix4(camera.matrixWorldInverse);
        if (point.z >= 0) continue;
        point.applyMatrix4(camera.projectionMatrix);
        if (Math.abs(point.x) >= 1 || point.y <= 0.25 || point.y >= 1) continue;
        const column = point.x < -1 / 3 ? 0 : point.x < 1 / 3 ? 1 : 2;
        regions[column + (point.y > 0.625 ? 3 : 0)]++;
      }
      assert.ok(regions.every(count => count >= 3), `missing stars at aspect ${aspect}, boost ${boost}: ${regions}`);
    }
  }
});
