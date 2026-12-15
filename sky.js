import * as THREE from "three";
import { createCloud, getAtmosphere } from "./weather.js";

const CYCLE = 120;
const smooth = THREE.MathUtils.smoothstep;
const twilightCloud = new THREE.Color("#e8a5a9");
const nightCloud = new THREE.Color("#8793aa");
const sunsetHorizon = new THREE.Color("#f7a16e");
const sunsetUpper = new THREE.Color("#8d749f");
const mountainDay = new THREE.Color("#89918d");
const mountainSunset = new THREE.Color("#987779");
const mountainNight = new THREE.Color("#39465b");
const mountainRain = new THREE.Color("#68767d");

export function getSkyState(runTime, rain, night) {
  const time = ((runTime % CYCLE) + CYCLE) % CYCLE;
  const setting = smooth(time, 22, 54);
  const rising = smooth(time, 88, 120);
  const sunHeight = time < 88 ? 25 - 31 * setting : -6 + 31 * rising;
  const clear = 1 - THREE.MathUtils.clamp(rain, 0, 1);
  const twilight = smooth(time, 22, 40) * (1 - smooth(time, 48, 60)) +
    smooth(time, 80, 98) * (1 - smooth(time, 106, 120));
  return {
    sunHeight,
    sunOpacity: clear,
    moonOpacity: night * clear,
    starOpacity: night * clear,
    cloudOpacity: (1 - 0.85 * night) * (0.18 + 0.7 * clear),
    twilight: Math.min(1, twilight)
  };
}

export function createSkyVisuals(scene) {
  const sky = new THREE.Group();
  scene.add(sky);
  const gradientGeometry = new THREE.PlaneGeometry(1000, 320, 1, 4);
  gradientGeometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(gradientGeometry.attributes.position.count * 3), 3));
  const gradient = new THREE.Mesh(gradientGeometry, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, depthWrite: false }));
  gradient.position.set(0, 100, -350);
  sky.add(gradient);

  const peaks = [];
  for (let x = -180; x <= 180; x += 8) {
    const height = 6.5 + 2.7 * Math.sin(x * 0.045) + 1.8 * Math.sin(x * 0.13) + 0.8 * Math.cos(x * 0.29);
    peaks.push([x, height]);
  }
  const mountainVertices = [];
  for (let i = 0; i < peaks.length - 1; i++) {
    const [x, y] = peaks[i];
    const [nextX, nextY] = peaks[i + 1];
    mountainVertices.push(x, -10, -142, nextX, -10, -142, x, y, -142,
      x, y, -142, nextX, -10, -142, nextX, nextY, -142);
  }
  const mountainGeometry = new THREE.BufferGeometry();
  mountainGeometry.setAttribute("position", new THREE.Float32BufferAttribute(mountainVertices, 3));
  const mountainMaterial = new THREE.MeshBasicMaterial({ color: mountainDay, side: THREE.DoubleSide, fog: false });
  const mountains = new THREE.Mesh(mountainGeometry, mountainMaterial);
  mountains.scale.setScalar(2.3);
  sky.add(mountains);
  const sunMaterial = new THREE.MeshBasicMaterial({ color: "#ffe2a1", transparent: true, depthWrite: false, fog: false });
  const sun = new THREE.Mesh(new THREE.CircleGeometry(5.5, 32), sunMaterial);
  sun.position.set(0, 25, -150);
  sky.add(sun);

  const moonMaterial = new THREE.MeshBasicMaterial({ color: "#f6f2dd", transparent: true, depthWrite: false, fog: false });
  const moon = new THREE.Mesh(new THREE.CircleGeometry(3.2, 24), moonMaterial);
  moon.position.set(45, 15, -148);
  sky.add(moon);

  const starPositions = [];
  let seed = 127;
  const randomStar = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let i = 0; i < 1600; i++) {
    const height = randomStar();
    const angle = randomStar() * Math.PI * 2;
    const radius = 310 * Math.sqrt(1 - height * height);
    starPositions.push(Math.cos(angle) * radius, height * 310, Math.sin(angle) * radius);
  }
  const starGeometry = new THREE.BufferGeometry();
  starGeometry.setAttribute("position", new THREE.Float32BufferAttribute(starPositions, 3));
  const starMaterial = new THREE.PointsMaterial({ color: "#fff8e4", size: 2.5, sizeAttenuation: false, transparent: true, depthWrite: false, fog: false });
  const stars = new THREE.Points(starGeometry, starMaterial);
  stars.frustumCulled = false;
  sky.add(stars);

  const clouds = new THREE.Group();
  const cloudMaterial = new THREE.MeshBasicMaterial({ color: "#f8f7ef", transparent: true, depthWrite: false, fog: false });
  for (const [x, y, z] of [[-72, 16, -115], [-42, 16, -130], [12, 19, -125], [62, 16, -130], [92, 20, -145]]) {
    const cloud = createCloud(cloudMaterial);
    cloud.position.set(x, y, z);
    clouds.add(cloud);
  }
  sky.add(clouds);
  return { sky, gradient, mountains, mountainMaterial, sun, moon, stars, clouds, sunMaterial, moonMaterial, starMaterial, cloudMaterial };
}

export function updateSkyVisuals(visuals, runTime, rain, night) {
  const state = getSkyState(runTime, rain, night);
  const base = getAtmosphere(runTime, rain).sky;
  const clearTwilight = state.twilight * (1 - THREE.MathUtils.clamp(rain, 0, 1));
  const bottom = base.clone().lerp(sunsetHorizon, clearTwilight * 0.65);
  const top = base.clone().lerp(sunsetUpper, clearTwilight * 0.65);
  const positions = visuals.gradient.geometry.attributes.position;
  const colors = visuals.gradient.geometry.attributes.color;
  for (let i = 0; i < colors.count; i++) {
    const blend = THREE.MathUtils.smoothstep(positions.getY(i), -160, 160);
    const color = bottom.clone().lerp(top, blend);
    colors.setXYZ(i, color.r, color.g, color.b);
  }
  colors.needsUpdate = true;
  visuals.mountainMaterial.color.copy(mountainDay).lerp(mountainSunset, state.twilight * 0.65)
    .lerp(mountainNight, night * 0.8).lerp(mountainRain, rain * 0.5);
  visuals.sun.position.y = state.sunHeight;
  visuals.sunMaterial.opacity = state.sunOpacity;
  visuals.sun.visible = state.sunHeight > -5.5 && state.sunOpacity > 0;
  visuals.moonMaterial.opacity = state.moonOpacity;
  visuals.moon.visible = state.moonOpacity > 0;
  visuals.starMaterial.opacity = state.starOpacity;
  visuals.stars.visible = state.starOpacity > 0;
  visuals.cloudMaterial.opacity = state.cloudOpacity;
  visuals.cloudMaterial.color.set("#f8f7ef").lerp(twilightCloud, state.twilight * 0.55)
    .lerp(nightCloud, night * 0.7);
  visuals.clouds.position.x = 3 * Math.sin(runTime / 30);
}
