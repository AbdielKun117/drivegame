import * as THREE from "three";

const DAY_CYCLE = 120;
const cloudGeometry = new THREE.SphereGeometry(1, 8, 6);
const stormCloudDay = new THREE.Color("#a4b4bb");
const stormCloudNight = new THREE.Color("#6d7885");
const atmosphereKeys = [
  { time: 0, sky: "#9dc5e9", fog: "#d8d0bb", rain: "#6c7e8c", sun: 2.5, ambient: 2.2, night: 0 },
  { time: 22, sky: "#9dc5e9", fog: "#d8d0bb", rain: "#6c7e8c", sun: 2.5, ambient: 2.2, night: 0 },
  { time: 40, sky: "#e6a07c", fog: "#e6a07c", rain: "#817681", sun: 1.65, ambient: 1.7, night: 0.25 },
  { time: 55, sky: "#243653", fog: "#243653", rain: "#303f50", sun: 0.42, ambient: 0.95, night: 1 },
  { time: 78, sky: "#243653", fog: "#243653", rain: "#303f50", sun: 0.42, ambient: 0.95, night: 1 },
  { time: 98, sky: "#dca080", fog: "#dca080", rain: "#807783", sun: 1.55, ambient: 1.6, night: 0.2 },
  { time: 120, sky: "#9dc5e9", fog: "#d8d0bb", rain: "#6c7e8c", sun: 2.5, ambient: 2.2, night: 0 }
].map(key => ({ ...key, sky: new THREE.Color(key.sky), fog: new THREE.Color(key.fog), rain: new THREE.Color(key.rain) }));

export function getAtmosphere(runTime, rain) {
  const time = ((runTime % DAY_CYCLE) + DAY_CYCLE) % DAY_CYCLE;
  const index = atmosphereKeys.findIndex(key => key.time > time);
  const a = atmosphereKeys[index - 1];
  const b = atmosphereKeys[index];
  const t = THREE.MathUtils.smoothstep(time, a.time, b.time);
  const night = THREE.MathUtils.lerp(a.night, b.night, t);
  const sky = a.sky.clone().lerp(b.sky, t);
  const rainySky = a.rain.clone().lerp(b.rain, t);
  sky.lerp(rainySky, THREE.MathUtils.clamp(rain, 0, 1));
  const fog = a.fog.clone().lerp(b.fog, t);
  const rainyFog = rainySky.clone().lerp(new THREE.Color("#b1b1a6"), (1 - night) * 0.6);
  fog.lerp(rainyFog, THREE.MathUtils.clamp(rain, 0, 1));
  return {
    sky, fog, night,
    sun: THREE.MathUtils.lerp(a.sun, b.sun, t) * (1 - 0.64 * rain),
    ambient: THREE.MathUtils.lerp(a.ambient, b.ambient, t) * (1 - 0.27 * rain)
  };
}

export function createWeather(random = Math.random) {
  return { raining: false, remaining: 0, nextRoll: 10 + random() * 8, intensity: 0 };
}

export function updateWeather(weather, dt, runTime, random = Math.random, canStart = true) {
  let transition = null;
  if (weather.raining) {
    weather.remaining -= dt;
    if (weather.remaining <= 0) {
      weather.raining = false;
      weather.nextRoll = 15 + random() * 15;
      transition = "ended";
    }
  } else {
    weather.nextRoll -= dt;
    if (weather.nextRoll <= 0 && canStart) {
      if (random() < 0.55) {
        weather.raining = true;
        weather.remaining = Math.min(32, 10 + runTime * 0.12);
        transition = "started";
      } else {
        weather.nextRoll = 5 + random() * 8;
      }
    }
  }
  const target = weather.raining ? 1 : 0;
  weather.intensity = THREE.MathUtils.clamp(weather.intensity + Math.sign(target - weather.intensity) * dt / 2, 0, 1);
  return transition;
}

export function createCloud(material) {
  const cloud = new THREE.Group();
  for (const [dx, dy, size] of [[-8, -0.5, 0.6], [-4, 0.2, 1], [0, 1.3, 1.35], [4, 0.4, 1.1], [8, -0.4, 0.65]]) {
    const puff = new THREE.Mesh(cloudGeometry, material);
    puff.position.set(dx, dy, 0);
    puff.scale.set(6 * size, 2.5 * size, 2.5);
    cloud.add(puff);
  }
  return cloud;
}

export function createRainVisuals(scene) {
  const positions = new Float32Array(280 * 6);
  for (let i = 0; i < positions.length; i += 6) {
    positions[i] = (Math.random() - 0.5) * 35;
    positions[i + 1] = Math.random() * 24;
    positions[i + 2] = 15 - Math.random() * 110;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  const rain = new THREE.LineSegments(geometry, new THREE.LineBasicMaterial({
    color: "#c9e4ed", transparent: true, opacity: 0, depthWrite: false
  }));
  rain.frustumCulled = false;
  rain.visible = false;
  scene.add(rain);
  const clouds = new THREE.Group();
  const cloudMaterial = new THREE.MeshBasicMaterial({
    color: stormCloudDay, transparent: true, opacity: 0, depthWrite: false, fog: false
  });
  for (const [x, y, z] of [[-265, 26, -145], [-225, 24, -135], [-185, 27, -145], [-145, 24, -130],
    [-100, 26, -140], [-65, 24, -130], [-28, 27, -145], [10, 23, -130], [48, 27, -145],
    [85, 24, -135], [125, 26, -140], [165, 24, -130], [205, 27, -145], [245, 24, -135], [285, 26, -145]]) {
    const cloud = createCloud(cloudMaterial);
    cloud.position.set(x, y, z);
    cloud.scale.set(1.05, 1.1, 1);
    clouds.add(cloud);
  }
  clouds.visible = false;
  scene.add(clouds);
  return { rain, clouds, positions, cloudMaterial };
}

export function updateRainVisuals(visuals, intensity, dt, speed, night = 0) {
  visuals.rain.visible = intensity > 0;
  visuals.clouds.visible = intensity > 0;
  visuals.rain.material.opacity = intensity * 0.65;
  visuals.cloudMaterial.opacity = intensity * 0.85;
  visuals.cloudMaterial.color.copy(stormCloudDay).lerp(stormCloudNight, THREE.MathUtils.clamp(night, 0, 1));
  const positions = visuals.positions;
  for (let i = 0; i < positions.length; i += 6) {
    positions[i + 1] -= dt * 28;
    positions[i + 2] += dt * speed;
    if (positions[i + 1] < 0) positions[i + 1] += 24;
    if (positions[i + 2] > 16) positions[i + 2] -= 110;
    positions[i + 3] = positions[i] - 0.12;
    positions[i + 4] = positions[i + 1] + 0.8;
    positions[i + 5] = positions[i + 2];
  }
  visuals.rain.geometry.attributes.position.needsUpdate = true;
}
