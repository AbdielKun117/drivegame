import * as THREE from "three";
import { Capacitor } from "@capacitor/core";
import { getRunSpeed, chooseHazard, nextSpawnDelay, difficultyInterval, createRoadHazard, updateRoadHazard, collidesWithHazard, collidesWithMovingHazard, disposeRoadHazard, hazardCause } from "./road-hazards.js";
import { GameAudio, RADIO_STATIONS } from "./audio.js";
import { createWeather, updateWeather, createRainVisuals, updateRainVisuals, getAtmosphere } from "./weather.js";
import { planOvertake, createOvertaker, updateOvertaker, createTrafficVehicle, updateLaneChange, updateRepairAvoidance, createHeadlightBeams } from "./traffic-events.js";
import { chooseRepairZone, createRepairZone, updateRepairZone, disposeRepairZone } from "./repair-zones.js";
import { createBus, createPatrol } from "./vehicle-models.js";
import { createSignal, updateSignal, drivingSpeed, isAccelerating, choosePursuitLane, createPursuit, updatePursuit, endPursuit, createIntersection, createCrossTraffic, updateCrossTraffic, collidesWithCrossTraffic } from "./intersection-events.js";
import { setupPlayers } from "./player-ui.js";
import { createSpeedEffects, resetSpeedEffects, updateSpeedEffects, updateSpeedLines } from "./speed-effects.js";
import { createCurvedRoad, createUnderpassGround, updateCurvedRoad, renderOnCurve, renderOnElevation, verticalFovForAspect } from "./road-curve.js";
import { createCityBlock, createLandmark, chooseLandmark, disposeLandmark } from "./city-scenery.js";
import { createCampanaBackdrop, updateCampanaBackdrop } from "./campana.js";
import { bridgeElevation, underpassElevation, sideRoadShift, shouldCreateBridgeIncident, updateBridgeIncident, updateBridgeTraffic } from "./bridges.js";
import { createSkyVisuals, updateSkyVisuals } from "./sky.js";
import { createMenuCity, flightProgress, populateMenuTraffic, transferMenuTraffic, updateMenuCity } from "./menu-city.js";

const canvas = document.getElementById("game");
const scoreElement = document.getElementById("score");
const bestElement = document.getElementById("best");
const overlay = document.getElementById("overlay");
const kicker = document.getElementById("overlay-kicker");
const title = document.getElementById("overlay-title");
const message = document.getElementById("overlay-text");
const startButton = document.getElementById("start");
const mainMenu = document.getElementById("main-menu");
const playButton = document.getElementById("play");
const gameInterface = document.getElementById("game-interface");
const speedLines = document.querySelector(".speed-lines");
const pauseButton = document.getElementById("pause");
const pauseOverlay = document.getElementById("pause-overlay");
const resumeButton = document.getElementById("resume");
const menuBest = document.getElementById("menu-best");
const controlHint = document.getElementById("control-hint");
const settingsStatus = document.getElementById("settings-status");
const colorInput = document.getElementById("setting-color");
const radioInput = document.getElementById("setting-radio");
const radioButton = document.getElementById("radio-next");
const pursuitStatus = document.getElementById("pursuit-status");
const motionStatus = document.getElementById("motion-status");
const difficultyInputs = document.querySelectorAll('input[name="difficulty"]');
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const nativeAndroid = Capacitor.getPlatform() === "android";
document.documentElement.classList.toggle("native-android", nativeAndroid);
const players = setupPlayers();
const settingInputs = {
  buttons: document.getElementById("setting-buttons"),
  intro: document.getElementById("setting-intro"),
  music: document.getElementById("setting-music"),
  effects: document.getElementById("setting-effects")
};
const LANES = [-3, 0, 3];
const PLAYER_Z = 3;
const ROAD_SURFACE_Y = 0.04;
const BEST_KEY = "hermosillo-drive-best";
const SETTINGS_KEY = "bachenora-settings";
let settings = { buttons: true, intro: true, music: true, effects: true };
let carColor = "#ed7848";
let station = RADIO_STATIONS[0].id;
let difficulty = "normal";
try {
  const savedText = localStorage.getItem(SETTINGS_KEY);
  if (savedText !== null) {
    const saved = JSON.parse(savedText);
    if (!saved || typeof saved !== "object" || Array.isArray(saved)) throw new Error("Configuración guardada no válida.");
    const restored = { ...settings };
    for (const key of Object.keys(settings)) {
      if (key === "intro" && saved[key] === undefined) continue;
      if (typeof saved[key] !== "boolean") throw new Error(`Configuración no válida: ${key}`);
      restored[key] = saved[key];
    }
    if (saved.carColor !== undefined) {
      if (typeof saved.carColor !== "string" || !/^#[0-9a-f]{6}$/i.test(saved.carColor)) throw new Error("Color guardado no válido.");
      carColor = saved.carColor;
    }
    if (saved.station !== undefined) {
      if (!RADIO_STATIONS.some(candidate => candidate.id === saved.station)) throw new Error("Estación guardada no válida.");
      station = saved.station;
    }
    if (saved.difficulty !== undefined) {
      if (!["normal", "hard"].includes(saved.difficulty)) throw new Error("Dificultad guardada no válida.");
      difficulty = saved.difficulty;
    }
    settings = restored;
  }
} catch (error) {
  console.warn("No se pudo leer la configuración.", error);
  settingsStatus.textContent = "No se pudo recuperar la configuración guardada.";
  settingsStatus.hidden = false;
}
const audio = new GameAudio(error => {
  console.error("No se pudo reproducir el audio.", error);
  settingsStatus.textContent = "No se pudo cargar o reproducir un sonido. Comprueba la conexión y los permisos de audio.";
  settingsStatus.hidden = false;
});
for (const candidate of RADIO_STATIONS) radioInput.add(new Option(candidate.label, candidate.id));

function applySettings() {
  document.body.classList.toggle("direction-buttons-hidden", !settings.buttons);
  audio.setSettings(settings);
  audio.setStation(station);
  motionStatus.hidden = settings.intro;
  radioInput.value = station;
  radioButton.textContent = `Radio · ${RADIO_STATIONS.find(candidate => candidate.id === station).label}`;
  for (const [key, input] of Object.entries(settingInputs)) input.checked = settings[key];
  for (const input of difficultyInputs) input.checked = input.value === difficulty;
}
applySettings();
colorInput.value = carColor;
function saveSettings() {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({ ...settings, carColor, station, difficulty }));
  } catch (error) {
    console.warn("No se pudo guardar la configuración.", error);
    settingsStatus.textContent = "Los cambios funcionan, pero no se pudieron guardar en este navegador.";
    settingsStatus.hidden = false;
  }
}
for (const input of difficultyInputs) {
  input.addEventListener("change", () => {
    if (!input.checked) return;
    difficulty = input.value;
    saveSettings();
  });
}
for (const [key, input] of Object.entries(settingInputs)) {
  input.addEventListener("change", () => {
    settings[key] = input.checked;
    applySettings();
    saveSettings();
  });
}
radioInput.addEventListener("change", () => {
  station = radioInput.value;
  applySettings();
  saveSettings();
});
radioButton.addEventListener("click", () => {
  const index = RADIO_STATIONS.findIndex(candidate => candidate.id === station);
  station = RADIO_STATIONS[(index + 1) % RADIO_STATIONS.length].id;
  applySettings();
  saveSettings();
  radioButton.blur();
});

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: !nativeAndroid });
} catch (error) {
  console.error("No se pudo iniciar WebGL.", error);
  kicker.textContent = "NO SE PUDO INICIAR";
  title.textContent = "3D no disponible";
  message.textContent = "Este navegador no pudo iniciar WebGL. Prueba otro navegador o activa la aceleración gráfica.";
  startButton.disabled = true;
  playButton.disabled = true;
  mainMenu.hidden = true;
  overlay.hidden = false;
  throw error;
}
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, nativeAndroid ? 1 : 1.5));
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.background = new THREE.Color("#9dc5e9");
const drivingFogNear = 65;
const drivingFogFar = 165;
scene.fog = new THREE.Fog(getAtmosphere(0, 0).fog, drivingFogNear, drivingFogFar);
const camera = new THREE.PerspectiveCamera(52, 1, 0.1, 500);
camera.position.set(0, 7.5, 15);
camera.lookAt(0, 3, -12);
const ambientLight = new THREE.HemisphereLight("#f4f8ff", "#9d9b8c", 2.2);
scene.add(ambientLight);
const sunlight = new THREE.DirectionalLight("#fff0d3", 2.5);
sunlight.position.set(-15, 30, 20);
scene.add(sunlight);
const rainVisuals = createRainVisuals(scene);
const campana = createCampanaBackdrop(scene);
const skyVisuals = createSkyVisuals(scene);

const materials = new Map();
const boxGeometry = new THREE.BoxGeometry(1, 1, 1);
const wheelGeometry = new THREE.CylinderGeometry(0.35, 0.35, 0.24, 10);
const diskGeometry = new THREE.CircleGeometry(1, 12);

function material(color) {
  if (!materials.has(color)) materials.set(color, new THREE.MeshLambertMaterial({ color }));
  return materials.get(color);
}

function box(parent, color, x, y, z, width, height, depth) {
  const mesh = new THREE.Mesh(boxGeometry, material(color));
  mesh.position.set(x, y, z);
  mesh.scale.set(width, height, depth);
  parent.add(mesh);
  return mesh;
}

function disk(parent, color, x, y, z, width, depth) {
  const mesh = new THREE.Mesh(diskGeometry, material(color));
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(x, y, z);
  mesh.scale.set(width, depth, 1);
  parent.add(mesh);
  return mesh;
}

function createCar(color) {
  const car = new THREE.Group();
  disk(car, "#55564f", 0, ROAD_SURFACE_Y + 0.005, 0, 1.05, 2);
  car.userData.paint = [
    box(car, color, 0, 0.62, 0, 1.85, 0.65, 3.3),
    box(car, color, 0, 1.14, 0.15, 1.55, 0.55, 1.8)
  ];
  box(car, "#a9d8d3", 0, 1.18, 1.07, 1.35, 0.38, 0.04);
  box(car, "#a9d8d3", 0, 1.18, -0.77, 1.35, 0.38, 0.04);
  for (const side of [-1, 1]) {
    box(car, "#b8dcda", side * 0.79, 1.17, 0.1, 0.04, 0.35, 1.35);
    box(car, "#e65c42", side * 0.61, 0.64, 1.66, 0.4, 0.18, 0.05);
    box(car, "#fff0bc", side * 0.61, 0.64, -1.66, 0.4, 0.18, 0.05);
    for (const z of [-1, 1]) {
      const wheel = new THREE.Mesh(wheelGeometry, material("#323b3a"));
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(side * 0.95, 0.36, z);
      car.add(wheel);
    }
  }
  return car;
}

function createSpeechBubble(text) {
  const image = document.createElement("canvas");
  image.width = 512;
  image.height = 128;
  const context = image.getContext("2d");
  if (!context) throw new Error("No se pudo dibujar el diálogo del evento.");
  context.fillStyle = "#fffaf2";
  context.beginPath();
  context.roundRect(2, 2, 508, 110, 24);
  context.fill();
  context.beginPath();
  context.moveTo(232, 110);
  context.lineTo(256, 128);
  context.lineTo(280, 110);
  context.fill();
  context.fillStyle = "#382d29";
  context.font = "bold 42px system-ui";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillText(text, 256, 57);
  const texture = new THREE.CanvasTexture(image);
  texture.colorSpace = THREE.SRGBColorSpace;
  const speech = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, depthWrite: false }));
  speech.scale.set(4.6, 1.15, 1);
  return speech;
}

const ground = box(scene, "#c6c2b1", 0, -0.2, -60, 400, 0.35, 300);
const curvedRoad = createCurvedRoad(scene);
const underpassGround = createUnderpassGround(scene);
for (const strip of underpassGround) strip.mesh.visible = false;
const sceneryHelpers = { box, material };

const movingScenery = [];
for (let i = 0; i < 10; i++) {
  const block = createCityBlock(i, sceneryHelpers);
  block.position.z = 15 - i * 15;
  scene.add(block);
  movingScenery.push({ object: block, length: 150, cityBlock: true });
}
for (let i = 0; i < 20; i++) {
  const lines = new THREE.Group();
  for (const x of [-1.5, 1.5]) box(lines, "#f5e8c9", x, 0.06, 0, 0.12, 0.03, 3.5);
  lines.position.z = 15 - i * 7.5;
  scene.add(lines);
  movingScenery.push({ object: lines, length: 150 });
}
const vehicleHelpers = { box, disk, material, createCar };
const menuHelpers = { ...vehicleHelpers, createBus: () => createBus(vehicleHelpers) };
const menuCity = createMenuCity(scene, menuHelpers);
const player = createCar(carColor);
player.visible = false;
const playerHeadlights = createHeadlightBeams(player);
playerHeadlights.visible = false;
player.position.z = PLAYER_Z;
scene.add(player);
const speedEffects = createSpeedEffects(scene, { lightweight: nativeAndroid });
audio.setListener(player);
colorInput.addEventListener("input", () => {
  carColor = colorInput.value;
  for (const mesh of player.userData.paint) mesh.material = material(carColor);
  saveSettings();
});

let best = 0;
try {
  best = Number(localStorage.getItem(BEST_KEY)) || 0;
} catch (error) {
  console.warn("No se pudo leer el récord guardado.", error);
}
bestElement.textContent = `${best} m`;
menuBest.textContent = `${best} m`;

let playing = false;
let paused = false;
let starting = false;
let cameraFlight = null;
let pauseClosing = false;
let menuTime = 0;
let menuFrameTime = null;
const menuPosition = new THREE.Vector3(-6.1, 1.65, 17);
const menuTarget = new THREE.Vector3(-13, 11, -130);
const drivingPosition = new THREE.Vector3(0, 7.5, 15);
const drivingTarget = new THREE.Vector3(0, 3, -12);
let lane = 1;
let obstacles = [];
let distance = 0;
let spawnTimer = 0;
let lastTime = null;
const drivingPointers = new Map();
let controlHintTimer = null;
let runTime = 0;
let runDifficulty = "normal";
let weather = createWeather();
let memeSpawned = false;
let overtaker = null;
let overtakeTimer = 8;
let signal = null;
let intersection = null;
let crossTraffic = null;
let signalTimer = 4;
let pursuit = null;
let pendingPursuit = false;
let pursuitMessage = "";
let pursuitMessageTime = 0;
let keyAccelerating = false;
let onlineRun = null;
let repairZone = null;
let nextRepairDistance = 0;
let landmark = null;
let previousLandmark = null;
let nextLandmarkDistance = 0;
const longRoadLandmarks = ["puente-elevado", "sentido-contrario", "desnivel"];
const leftLandmarks = ["edificio-colosio", "edificio-solidaridad", "plaza-bicentenario",
  "parque-madero", "centro-ecologico", "carcamo", "la-sauceda"];

function resetLandmarks() {
  if (landmark) {
    audio.stopEmitter(landmark);
    scene.remove(landmark);
    disposeLandmark(landmark);
  }
  landmark = null;
  previousLandmark = null;
  nextLandmarkDistance = 0;
  for (const item of movingScenery) {
    if (item.cityBlock) for (const frontage of Object.values(item.object.userData.sides)) {
      frontage.visible = true;
      frontage.position.x = 0;
    }
    if (item.cityBlock) for (const background of Object.values(item.object.userData.background)) {
      background.visible = true;
      background.position.x = 0;
    }
    if (item.cityBlock) item.object.userData.infill.visible = false;
  }
}

function updateLandmarks(travel, dt) {
  if (landmark) {
    landmark.position.z += travel;
    if (landmark.position.z > (longRoadLandmarks.includes(previousLandmark) ? 170 : previousLandmark === "gobierno" ? 85 : 45)) {
      audio.stopEmitter(landmark);
      scene.remove(landmark);
      disposeLandmark(landmark);
      landmark = null;
      nextLandmarkDistance = distance + 130 + Math.random() * 100;
    }
  }
  if (!landmark && distance >= nextLandmarkDistance) {
    previousLandmark = chooseLandmark(previousLandmark, Math.random, signal || repairZone ? longRoadLandmarks : []);
    landmark = createLandmark(previousLandmark, vehicleHelpers, {
      bridgeIncident: shouldCreateBridgeIncident(previousLandmark),
      oncoming: Math.random() < 0.5
    });
    landmark.position.z = longRoadLandmarks.includes(previousLandmark) ? -235 :
      previousLandmark === "gobierno" ? -155 : -120;
    scene.add(landmark);
  }
  if (landmark) {
    updateBridgeTraffic(landmark, dt);
    updateBridgeIncident(landmark, landmark.position.z);
    const incident = landmark.userData.bridgeIncident;
    if (incident && !incident.soundPlayed && landmark.position.z >= -56) {
      incident.soundPlayed = true;
      audio.effect("crash", 0, landmark);
    }
  }
  for (const item of movingScenery) {
    if (!item.cityBlock) continue;
    const crossingNearby = (intersection && Math.abs(item.object.position.z - intersection.position.z) < 22) ||
      (landmark && previousLandmark === "desnivel" && Math.abs(item.object.position.z - landmark.position.z) < 24);
    const nearby = landmark && Math.abs(item.object.position.z - landmark.position.z) <=
      (previousLandmark === "gobierno" ? 55 : leftLandmarks.includes(previousLandmark) || previousLandmark === "metrocentro" ? 35 : 24);
    const bothSides = previousLandmark === "gobierno" || previousLandmark === "hidalgo" || previousLandmark === "rio-sonora";
    const sideRoadNearby = landmark && ["puente-elevado", "sentido-contrario"].includes(previousLandmark);
    const sideZ = sideRoadNearby ? item.object.position.z - landmark.position.z : 0;
    const sideRoadOffset = sideRoadNearby ?
      1 - THREE.MathUtils.smoothstep(Math.abs(sideZ), 112, 145) : 0;
    const leftOnly = leftLandmarks.includes(previousLandmark);
    const bridge = ["2010", "luis-encinas", "puente-elevado", "sentido-contrario", "desnivel"].includes(previousLandmark);
    const sideRoadWidth = sideRoadNearby ? landmark.userData.sideRoad.width : 0;
    const sideShift = sideRoadNearby ? -sideRoadShift(sideZ) : 0;
    const offset = -(sideRoadWidth + sideShift) * sideRoadOffset;
    item.object.userData.sides[-1].position.x = offset;
    item.object.userData.sides[-1].visible = !crossingNearby && (!nearby || (!bothSides && !leftOnly));
    item.object.userData.sides[1].visible = !crossingNearby && (!nearby || bridge || leftOnly);
    item.object.userData.infill.visible = sideRoadNearby && sideRoadOffset > 0 && sideShift > 15 && !crossingNearby;
    for (const side of [-1, 1]) {
      const background = item.object.userData.background[side];
      const landmarkSide = bothSides || (side === -1 ? leftOnly : !leftOnly);
      const landmarkOffset = nearby && !bridge && landmarkSide ? side * 12 : 0;
      background.position.x = (side === -1 ? offset : 0) + landmarkOffset;
      background.visible = !crossingNearby;
    }
  }
}

function saveOnlineRun(outcome) {
  const handle = onlineRun;
  onlineRun = null;
  void players.endRun(handle, distance, runTime, outcome);
}

function releaseDrivingInput() {
  keyAccelerating = false;
  gameInterface.classList.remove("accelerating");
  gameInterface.style.setProperty("--boost", 0);
  const pointers = [...drivingPointers.keys()];
  drivingPointers.clear();
  for (const id of pointers) {
    if (canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id);
  }
}

function removePursuit() {
  if (!pursuit) return;
  audio.stopEmitter(pursuit.object);
  scene.remove(pursuit.object);
  pursuit = null;
}

function stopPursuit(reason) {
  if (!pursuit || pursuit.state !== "chasing") return;
  endPursuit(pursuit, reason);
  gameInterface.classList.toggle("accelerating", isAccelerating(keyAccelerating || drivingPointers.size > 0, pursuit));
  pursuitMessageTime = reason === "crash" ? 2.5 : 0;
  if (reason === "crash") {
    pursuitMessage = "¡LA PATRULLA CHOCÓ!";
    audio.effect("crash", 0, pursuit.object);
  }
}

function updatePursuitStatus(dt) {
  if (pursuit?.state === "chasing") {
    pursuitStatus.hidden = false;
    pursuitStatus.textContent = `PERSECUCIÓN · ${Math.ceil(pursuit.remaining)} s`;
  } else {
    pursuitStatus.hidden = pursuitMessageTime <= 0;
    if (pursuitMessageTime > 0) {
      pursuitStatus.textContent = pursuitMessage;
      pursuitMessageTime = Math.max(0, pursuitMessageTime - dt);
    }
  }
}

function updateDrivingEvents(dt, speed, previousPlayerX, previousPursuit) {
  if (pursuit) {
    if (updatePursuit(pursuit, dt, player.position.x, PLAYER_Z, speed)) removePursuit();
  }
  if (!signal && !pursuit && !pendingPursuit && !(weather.raining && !memeSpawned) &&
      !repairZone && !(landmark && longRoadLandmarks.includes(previousLandmark))) {
    signalTimer -= dt;
    if (signalTimer <= 0 && !overtaker) {
      signal = createSignal(getRunSpeed(runTime, runDifficulty), PLAYER_Z, vehicleHelpers);
      signal.hasCrossTraffic = Math.random() < 0.6;
      signal.crossTrafficStarted = false;
      scene.add(signal.object);
      intersection = createIntersection(vehicleHelpers);
      intersection.position.z = signal.object.position.z;
      scene.add(intersection);
    }
  }
  if (signal) {
    const previousZ = signal.object.position.z;
    if (updateSignal(signal, dt, speed, PLAYER_Z) === "violation") {
      pendingPursuit = true;
    }
    intersection.position.z = signal.object.position.z;
    if (signal.hasCrossTraffic && !signal.crossTrafficStarted && signal.object.position.z >= -80) {
      const kind = Math.random() < 0.35 ? "bus" : "car";
      const vehicle = kind === "bus" ? createBus(vehicleHelpers) : createCar("#8ba8ae");
      const maxApproachSpeed = drivingSpeed(getRunSpeed(runTime + 120 / getRunSpeed(runTime, runDifficulty), runDifficulty), true);
      crossTraffic = createCrossTraffic(vehicle, kind, Math.random() < 0.5 ? -1 : 1,
        signal.object.position.z, PLAYER_Z, maxApproachSpeed);
      intersection.add(crossTraffic.object);
      signal.crossTrafficStarted = true;
    }
    if (crossTraffic) {
      const previousX = crossTraffic.object.position.x;
      updateCrossTraffic(crossTraffic, dt);
      if (collidesWithCrossTraffic(crossTraffic, previousX, previousZ, signal.object.position.z,
        previousPlayerX, player.position.x, PLAYER_Z)) {
        finish("crossing");
        return;
      }
      if (previousPursuit && pursuit?.state === "chasing" &&
          collidesWithCrossTraffic(crossTraffic, previousX, previousZ, signal.object.position.z,
            previousPursuit.x, pursuit.object.position.x, pursuit.object.position.z, previousPursuit.z)) {
        stopPursuit("crash");
      }
    }
    if (signal.object.position.z > 30) {
      scene.remove(signal.object);
      scene.remove(intersection);
      signal = null;
      intersection = null;
      crossTraffic = null;
      signalTimer = difficultyInterval(16 + Math.random() * 8, runDifficulty);
    }
  }
}

function updateSky(dt, speed) {
  const atmosphere = getAtmosphere(runTime, weather.intensity);
  scene.background.copy(atmosphere.sky);
  scene.fog.color.copy(atmosphere.fog);
  sunlight.intensity = atmosphere.sun;
  ambientLight.intensity = atmosphere.ambient;
  playerHeadlights.visible = atmosphere.night > 0.3;
  const lamp = material("#fff3ad");
  lamp.emissive.set("#d6a64d");
  lamp.emissiveIntensity = atmosphere.night * 1.4;
  const windows = material("#718f9a");
  windows.emissive.set("#a27340");
  windows.emissiveIntensity = atmosphere.night * 0.7;
  const streetGlow = material("#f5d580");
  streetGlow.transparent = true;
  streetGlow.depthWrite = false;
  streetGlow.opacity = atmosphere.night * 0.3;
  updateCampanaBackdrop(campana, distance, atmosphere.night, camera.aspect);
  updateSkyVisuals(skyVisuals, runTime, weather.intensity, atmosphere.night);
  updateRainVisuals(rainVisuals, weather.intensity, dt, speed, atmosphere.night);
}

function hideControlHint() {
  clearTimeout(controlHintTimer);
  controlHintTimer = null;
  controlHint.hidden = true;
}

function resize() {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  if (!width || !height) return;
  renderer.setSize(width, height, false);
  camera.aspect = width / height;
  camera.fov = verticalFovForAspect(camera.aspect) + speedEffects.boost * 8;
  camera.updateProjectionMatrix();
  updateCampanaBackdrop(campana, distance, getAtmosphere(runTime, weather.intensity).night, camera.aspect);
}
new ResizeObserver(resize).observe(canvas);
resize();

function move(direction) {
  if (playing && !paused) lane = Math.max(0, Math.min(LANES.length - 1, lane + direction));
}

function flyCamera(position, target, fogNear, fogFar, duration, onComplete = () => {}, animate = !reducedMotion.matches) {
  const direction = camera.getWorldDirection(new THREE.Vector3());
  cameraFlight = {
    start: performance.now(),
    duration: animate ? duration : 0,
    from: camera.position.clone(),
    fromTarget: camera.position.clone().addScaledVector(direction, 80),
    position,
    target,
    fogNear: scene.fog.near,
    fogFar: scene.fog.far,
    endFogNear: fogNear,
    endFogFar: fogFar,
    onComplete
  };
}

function updateCameraFlight(time) {
  if (!cameraFlight) return;
  const flight = cameraFlight;
  const progress = flightProgress(time - flight.start, flight.duration);
  const cameraProgress = flight.intro ? THREE.MathUtils.smoothstep(progress, 0.3, 1) : progress;
  if (flight.intro) player.position.z = THREE.MathUtils.lerp(20, PLAYER_Z, progress);
  camera.position.lerpVectors(flight.from, flight.position, cameraProgress);
  camera.lookAt(new THREE.Vector3().lerpVectors(flight.fromTarget, flight.target, cameraProgress));
  scene.fog.near = THREE.MathUtils.lerp(flight.fogNear, flight.endFogNear, progress);
  scene.fog.far = THREE.MathUtils.lerp(flight.fogFar, flight.endFogFar, progress);
  if (progress === 1) {
    cameraFlight = null;
    flight.onComplete();
  }
}

function clearObstacles() {
  for (const obstacle of obstacles) {
    audio.stopEmitter(obstacle.object);
    scene.remove(obstacle.object);
    if (obstacle.type === "repair-zone") disposeRepairZone(obstacle);
    else disposeRoadHazard(obstacle);
  }
  obstacles = [];
  repairZone = null;
  if (overtaker) {
    audio.stopEmitter(overtaker.object);
    scene.remove(overtaker.object);
  }
  overtaker = null;
  if (signal) scene.remove(signal.object);
  signal = null;
  if (intersection) scene.remove(intersection);
  intersection = null;
  crossTraffic = null;
  removePursuit();
  pendingPursuit = false;
  pursuitMessageTime = 0;
  releaseDrivingInput();
  resetSpeedEffects(speedEffects);
  camera.fov = verticalFovForAspect(camera.aspect);
  camera.updateProjectionMatrix();
  pursuitStatus.hidden = true;
  camera.position.copy(drivingPosition);
  camera.lookAt(drivingTarget);
}

function start() {
  if (starting) return;
  starting = true;
  const fromMenu = !mainMenu.hidden;
  const previousPosition = camera.position.clone();
  const previousRotation = camera.quaternion.clone();
  clearObstacles();
  camera.position.copy(previousPosition);
  camera.quaternion.copy(previousRotation);
  resetLandmarks();
  nextLandmarkDistance = 250;
  menuCity.visible = true;
  menuCity.position.z = 0;
  populateMenuTraffic(menuCity, menuHelpers);
  updateMenuCity(menuCity, menuTime, 0);
  hideControlHint();
  lane = 1;
  player.position.x = LANES[lane];
  player.position.z = fromMenu ? 20 : PLAYER_Z;
  player.visible = true;
  player.rotation.z = 0;
  distance = 0;
  runTime = 0;
  runDifficulty = difficulty;
  nextRepairDistance = difficultyInterval(180 + Math.random() * 180, runDifficulty);
  weather = createWeather();
  memeSpawned = false;
  overtakeTimer = difficultyInterval(6 + Math.random() * 5, runDifficulty);
  signalTimer = difficultyInterval(4 + Math.random() * 3, runDifficulty);
  updateSky(0, 0);
  spawnTimer = difficultyInterval(0.8, runDifficulty);
  lastTime = null;
  scoreElement.textContent = "0 m";
  if (!overlay.hidden) {
    overlay.inert = true;
    overlay.classList.add("is-closing");
    setTimeout(() => {
      overlay.hidden = true;
      overlay.inert = false;
      overlay.classList.remove("is-closing");
    }, reducedMotion.matches ? 0 : 200);
  }
  pauseOverlay.hidden = true;
  if (fromMenu) {
    mainMenu.inert = true;
    mainMenu.classList.add("is-leaving");
  }
  gameInterface.hidden = true;
  gameInterface.inert = true;
  playing = false;
  paused = false;
  void audio.start();
  playButton.blur();
  startButton.blur();
  flyCamera(drivingPosition, drivingTarget, drivingFogNear, drivingFogFar, fromMenu ? 1000 : 450, () => {
    mainMenu.hidden = true;
    mainMenu.inert = false;
    mainMenu.classList.remove("is-leaving");
    obstacles.push(...transferMenuTraffic(menuCity, scene));
    player.position.z = PLAYER_Z;
    gameInterface.hidden = false;
    gameInterface.inert = false;
    controlHint.hidden = false;
    controlHintTimer = setTimeout(hideControlHint, 3000);
    playing = true;
    starting = false;
    lastTime = null;
    onlineRun = players.beginRun();
    void audio.setVisible(!document.hidden);
  }, fromMenu ? settings.intro : !reducedMotion.matches);
  cameraFlight.intro = fromMenu;
}

function showMenu() {
  if (playing) saveOnlineRun("menu");
  const previousPosition = camera.position.clone();
  const previousRotation = camera.quaternion.clone();
  playing = false;
  paused = false;
  audio.stop();
  hideControlHint();
  lastTime = null;
  clearObstacles();
  camera.position.copy(previousPosition);
  camera.quaternion.copy(previousRotation);
  resetLandmarks();
  weather = createWeather();
  distance = 0;
  runTime = 0;
  updateSky(0, 0);
  player.position.x = 0;
  player.position.z = PLAYER_Z;
  player.visible = false;
  player.rotation.z = 0;
  overlay.hidden = true;
  pauseOverlay.hidden = true;
  pauseOverlay.classList.remove("is-closing");
  pauseOverlay.inert = false;
  pauseClosing = false;
  gameInterface.hidden = true;
  menuCity.visible = true;
  menuCity.position.z = 0;
  populateMenuTraffic(menuCity, menuHelpers);
  updateMenuCity(menuCity, menuTime, 0);
  mainMenu.hidden = false;
  mainMenu.inert = false;
  mainMenu.classList.remove("is-leaving");
  flyCamera(menuPosition, menuTarget, 100, 400, 1200);
  playButton.focus();
}

function pause() {
  if (!playing || paused) return;
  paused = true;
  lastTime = null;
  releaseDrivingInput();
  hideControlHint();
  gameInterface.inert = true;
  pauseOverlay.inert = false;
  pauseOverlay.hidden = false;
  void audio.setVisible(false);
  resumeButton.focus();
}

function closePause(endRun) {
  if (!playing || !paused || pauseClosing) return;
  pauseClosing = true;
  pauseOverlay.inert = true;
  pauseOverlay.classList.add("is-closing");
  setTimeout(() => {
    pauseOverlay.hidden = true;
    pauseOverlay.classList.remove("is-closing");
    pauseOverlay.inert = false;
    pauseClosing = false;
    if (endRun) {
      showMenu();
    } else {
      paused = false;
      lastTime = null;
      gameInterface.inert = false;
      void audio.setVisible(!document.hidden);
      pauseButton.focus();
    }
  }, reducedMotion.matches ? 0 : 200);
}

function finish(obstacleType) {
  saveOnlineRun("crash");
  playing = false;
  releaseDrivingInput();
  resetSpeedEffects(speedEffects);
  pursuitStatus.hidden = true;
  audio.stop();
  audio.effect("crash");
  hideControlHint();
  const score = Math.floor(distance);
  if (score > best) {
    best = score;
    bestElement.textContent = `${best} m`;
    menuBest.textContent = `${best} m`;
    try {
      localStorage.setItem(BEST_KEY, String(best));
    } catch (error) {
      console.warn("No se pudo guardar el récord.", error);
    }
  }
  kicker.textContent = "FIN DEL RECORRIDO";
  title.textContent = "¡Chocaste!";
  const cause = hazardCause(obstacleType);
  message.textContent = `${cause} Recorriste ${score} metros. ¡Inténtalo de nuevo!`;
  startButton.firstChild.textContent = "Volver a jugar ";
  overlay.hidden = false;
  gameInterface.inert = true;
  startButton.focus();
}

function update(dt) {
  runTime += dt;
  const baseSpeed = getRunSpeed(runTime, runDifficulty);
  const accelerating = isAccelerating(keyAccelerating || drivingPointers.size > 0, pursuit);
  gameInterface.classList.toggle("accelerating", accelerating);
  const speed = drivingSpeed(baseSpeed, accelerating);
  const crossingActive = signal && signal.hasCrossTraffic && signal.object.position.z < PLAYER_Z + 15;
  const weatherTransition = updateWeather(weather, dt, runTime, Math.random, !crossingActive);
  if (weatherTransition === "started") memeSpawned = false;
  updateSky(dt, speed);
  distance += speed * dt;
  scoreElement.textContent = `${Math.floor(distance)} m`;
  const deltaX = LANES[lane] - player.position.x;
  const previousPlayerX = player.position.x;
  const previousPursuit = pursuit?.state === "chasing" ? pursuit.object.position.clone() : null;
  player.position.x += deltaX * Math.min(1, dt * 10);
  player.rotation.z = -deltaX * 0.045;
  updateDrivingEvents(dt, speed, previousPlayerX, previousPursuit);
  if (!playing) return;
  updateSpeedEffects(speedEffects, dt, accelerating, player, Boolean(pursuit), camera, drivingPosition, drivingTarget);
  if (!nativeAndroid) gameInterface.style.setProperty("--boost", speedEffects.boost);
  for (const item of movingScenery) {
    item.object.position.z += speed * dt;
    if (item.object.position.z > 22) item.object.position.z -= item.length;
  }
  updateLandmarks(speed * dt, dt);

  if (!repairZone && distance >= nextRepairDistance && !signal && !overtaker && !pursuit && !pendingPursuit &&
      !(landmark && longRoadLandmarks.includes(previousLandmark)) && !(weather.raining && !memeSpawned)) {
    repairZone = createRepairZone(chooseRepairZone(), { box, disk, material, createCar, createSpeechBubble });
    repairZone.object.position.z = -155 - repairZone.depth / 2;
    scene.add(repairZone.object);
    obstacles.push(repairZone);
  }
  spawnTimer -= dt;
  const crossingZone = signal && signal.hasCrossTraffic && signal.object.position.z < PLAYER_Z + 15;
  if (spawnTimer <= 0 && !crossingZone && !obstacles.some(obstacle => obstacle.openingTraffic)) {
    const reservedLane = overtaker && overtaker.object.position.z > PLAYER_Z - 4 ? overtaker.escapeLane : null;
    const freeLanes = repairZone ? [0, 1, 2].filter(candidate => candidate !== repairZone.firstLane && candidate !== reservedLane) : [];
    const { type, firstLane } = repairZone ?
      { type: Math.random() < 0.35 ? "bus" : "car", firstLane: freeLanes[Math.floor(Math.random() * freeLanes.length)] } :
      chooseHazard(Math.random, weather.raining, reservedLane, !memeSpawned);
    const colors = ["#7da9a2", "#dbbd8c", "#b98176", "#9397b1"];
    let obstacle;
    if (type === "car" || type === "bus") {
      const object = type === "bus" ? createBus(vehicleHelpers) : createCar(colors[Math.floor(Math.random() * colors.length)]);
      object.position.x = LANES[firstLane];
      obstacle = createTrafficVehicle(object, type);
    } else {
      obstacle = createRoadHazard(type, firstLane, { box, disk, material, createCar, createSpeechBubble });
    }
    if (type === "meme-car") memeSpawned = true;
    obstacle.object.position.z = -90;
    scene.add(obstacle.object);
    obstacles.push(obstacle);
    spawnTimer = nextSpawnDelay(speed, runDifficulty);
  }
  for (const obstacle of obstacles) {
    const previousObstacle = previousPursuit && pursuit?.state === "chasing" ? obstacle.object.position.clone() : null;
    const closingSpeed = speed - (obstacle.openingSpeed ?? 0);
    obstacle.object.position.z += closingSpeed * dt;
    const wasActive = obstacle.active;
    const wasForming = obstacle.eventTime !== null;
    if (obstacle.type === "repair-zone") updateRepairZone(obstacle, dt);
    else updateRoadHazard(obstacle, dt, closingSpeed, PLAYER_Z);
    const reservedLane = overtaker && overtaker.object.position.z > PLAYER_Z - 4 ? overtaker.escapeLane : null;
    const avoiding = updateRepairAvoidance(obstacle, dt, player.position.x, PLAYER_Z, obstacles, closingSpeed);
    if (obstacle.crashed && obstacle.type !== "wreck") {
      obstacle.type = "wreck";
      obstacle.openingSpeed = 0;
      audio.effect("crash", 0, obstacle.object);
    }
    if (!avoiding) updateLaneChange(obstacle, dt, player.position.x, PLAYER_Z, obstacles, reservedLane, closingSpeed);
    if (obstacle.dynamic && !wasForming && obstacle.eventTime !== null && obstacle.effects.hinge) audio.effect("rattle", 0, obstacle.object);
    if (obstacle.dynamic && !wasActive && obstacle.active) {
      audio.effect(obstacle.effects.hole ? "collapse" : obstacle.type === "sewage" ? "overflow" : "open", 0, obstacle.object);
    }
    const nearby = Math.abs(obstacle.object.position.z - PLAYER_Z) < 16;
    if (nearby && !obstacle.soundPlayed && ["pothole", "wide-pothole"].includes(obstacle.type)) {
      audio.effect("pothole", 0, obstacle.object);
      obstacle.soundPlayed = true;
    }
    if (obstacle.type === "puddle" && !obstacle.soundPlayed &&
        Math.abs(obstacle.object.position.x - player.position.x) < 1.5 && Math.abs(obstacle.object.position.z - PLAYER_Z) < 2) {
      audio.effect("splash", 0, obstacle.object);
      obstacle.soundPlayed = true;
    }
    if (obstacle.type === "meme-car" && weather.raining && !obstacle.soundPlayed &&
        obstacle.object.position.z < PLAYER_Z && PLAYER_Z - obstacle.object.position.z < 38) {
      obstacle.effects.shoutDuration = audio.playVoice(0, Math.random, obstacle.object);
      obstacle.soundPlayed = true;
      obstacle.effects.shoutTime = 0;
    }
    if (collidesWithHazard(obstacle, player.position.x, PLAYER_Z)) {
      finish(obstacle.type);
      break;
    }
    if (previousPursuit && pursuit?.state === "chasing" &&
        collidesWithMovingHazard(obstacle, previousObstacle, previousPursuit, pursuit.object.position)) {
      stopPursuit("crash");
    }
  }
  obstacles = obstacles.filter(obstacle => {
    // Rear traffic still needs to react to hazards the player has passed.
    if (obstacle.object.position.z <= 50 + (obstacle.type === "repair-zone" ? obstacle.depth / 2 : 0)) return true;
    audio.stopEmitter(obstacle.object);
    scene.remove(obstacle.object);
    if (obstacle.type === "repair-zone") {
      disposeRepairZone(obstacle);
      repairZone = null;
      nextRepairDistance = distance + difficultyInterval(250 + Math.random() * 300, runDifficulty);
    } else disposeRoadHazard(obstacle);
    return false;
  });
  if (!playing) return;
  overtakeTimer -= dt;
  if (!overtaker && overtakeTimer <= 0 && !crossingZone && !repairZone && !pendingPursuit) {
    const plan = planOvertake(obstacles, PLAYER_Z, speed);
    if (plan) {
      overtaker = createOvertaker(Math.random() < 0.35 ? createBus(vehicleHelpers) : createCar("#658eb0"), plan);
      scene.add(overtaker.object);
      audio.effect("horn", 0, overtaker.object);
      if (Math.random() < 0.35) audio.playOvertakeVoice(1.6, Math.random, overtaker.object);
      overtakeTimer = difficultyInterval(8 + Math.random() * 8, runDifficulty);
    } else {
      overtakeTimer = 0.5;
    }
  }
  if (overtaker) {
    const previousOvertaker = previousPursuit && pursuit?.state === "chasing" ? overtaker.object.position.clone() : null;
    const passed = updateOvertaker(overtaker, dt, PLAYER_Z, obstacles, speed, player.position.x, 18 - (speed - baseSpeed));
    if (previousPursuit && pursuit?.state === "chasing" &&
        collidesWithMovingHazard(overtaker, previousOvertaker, previousPursuit, pursuit.object.position)) {
      stopPursuit("crash");
    }
    if (overtaker.crashed) {
      overtaker.type = "wreck";
      overtaker.elapsed = 0;
      obstacles.push(overtaker);
      if (collidesWithHazard(overtaker, player.position.x, PLAYER_Z)) finish("wreck");
      else audio.effect("crash", 0, overtaker.object);
      overtaker = null;
    } else if (collidesWithHazard(overtaker, player.position.x, PLAYER_Z)) {
      finish("overtaker");
    } else if (overtaker.maneuver?.completed) {
      overtaker.type = overtaker.vehicleKind;
      overtaker.lights.visible = false;
      obstacles.push(overtaker);
      overtaker = null;
    } else if (passed) {
      audio.stopEmitter(overtaker.object);
      scene.remove(overtaker.object);
      overtaker = null;
    }
  }
  if (!playing) return;
  if (pendingPursuit) {
    const hazards = [...obstacles];
    if (overtaker) hazards.push(overtaker);
    if (crossTraffic?.object.visible && signal) {
      hazards.push({
        object: { position: { x: crossTraffic.object.position.x, z: signal.object.position.z } },
        width: crossTraffic.width, depth: crossTraffic.depth, active: true
      });
    }
    const startX = choosePursuitLane(player.position.x, PLAYER_Z, hazards);
    if (startX !== null) {
      pursuit = createPursuit(createPatrol(vehicleHelpers), startX, PLAYER_Z);
      scene.add(pursuit.object);
      pendingPursuit = false;
    }
  }
  if (pursuit?.state === "chasing" && pursuit.remaining === 0) stopPursuit("battery");
  updatePursuitStatus(dt);
  audio.tick(dt, weather.raining, pursuit?.state === "chasing" ? pursuit.object : null);
}

function frame(time) {
  const inMenu = !mainMenu.hidden;
  if (inMenu && !document.hidden && menuFrameTime !== null) {
    menuTime += Math.min((time - menuFrameTime) / 1000, 0.05);
  }
  menuFrameTime = time;
  menuCity.position.z = inMenu ? 0 : distance;
  menuCity.visible = inMenu || distance < 240;
  updateMenuCity(menuCity, menuTime + (inMenu ? 0 : runTime), inMenu ? 0 : distance);
  updateCameraFlight(time);
  if (playing && !paused && lastTime !== null) update(Math.min((time - lastTime) / 1000, 0.05));
  lastTime = playing && !paused ? time : null;
  const incidentZ = landmark?.userData.bridgeIncident ? landmark.position.z : -Infinity;
  const incidentView = THREE.MathUtils.smoothstep(incidentZ, -120, -95) *
    (1 - THREE.MathUtils.smoothstep(incidentZ, -30, -10));
  const cameraRotation = camera.quaternion.clone();
  const cameraFov = camera.fov;
  if (incidentView > 0) {
    camera.fov = cameraFov + 13 * incidentView * Math.min(camera.aspect, 1);
    camera.updateProjectionMatrix();
    camera.lookAt(0, drivingTarget.y + 2.5 * incidentView, -12);
  }
  const bridgeCenter = landmark && previousLandmark === "puente-elevado" ? landmark.position.z : null;
  const underpassCenter = landmark && previousLandmark === "desnivel" ? landmark.position.z : null;
  const elevation = z => bridgeElevation(z, bridgeCenter) + underpassElevation(z, underpassCenter);
  ground.visible = underpassCenter === null;
  for (const strip of underpassGround) strip.mesh.visible = underpassCenter !== null;
  if (underpassCenter !== null) updateCurvedRoad(underpassGround, distance);
  updateCurvedRoad(curvedRoad, distance, elevation, intersection?.position.z ?? null);
  const curvedObjects = [
    ...movingScenery.map(item => item.object),
    ...obstacles.map(obstacle => obstacle.object),
    ...speedEffects.trails.map(trail => trail.mesh),
    speedEffects.airflow,
    landmark, overtaker?.object, signal?.object, intersection, pursuit?.object
  ];
  const roadObjects = [
    ...movingScenery.filter(item => !item.cityBlock).map(item => item.object),
    ...obstacles.map(obstacle => obstacle.object),
    ...menuCity.userData.pedestrians.map(person => person.object),
    ...speedEffects.trails.map(trail => trail.mesh),
    speedEffects.airflow,
    overtaker?.object, signal?.object, intersection, pursuit?.object, player
  ];
  const rainVisible = rainVisuals.rain.visible;
  const cloudsVisible = rainVisuals.clouds.visible;
  if (underpassCenter !== null && Math.abs(camera.position.z - underpassCenter) < 14 &&
      underpassElevation(PLAYER_Z, underpassCenter) < -8) {
    rainVisuals.rain.visible = false;
    rainVisuals.clouds.visible = false;
  }
  try {
    renderOnElevation(() => {
      if (!nativeAndroid && speedEffects.boost > 0.01) updateSpeedLines(speedLines, camera, campana.group);
      renderOnCurve(renderer, scene, camera, distance, curvedObjects);
    }, elevation,
      roadObjects, [camera, rainVisuals.rain, rainVisuals.clouds]);
  } finally {
    rainVisuals.rain.visible = rainVisible;
    rainVisuals.clouds.visible = cloudsVisible;
  }
  if (incidentView > 0) {
    camera.quaternion.copy(cameraRotation);
    camera.fov = cameraFov;
    camera.updateProjectionMatrix();
  }
  requestAnimationFrame(frame);
}

startButton.addEventListener("click", start);
playButton.addEventListener("click", start);
pauseButton.addEventListener("click", pause);
resumeButton.addEventListener("click", () => closePause(false));
document.getElementById("end-run").addEventListener("click", () => closePause(true));
document.getElementById("result-menu").addEventListener("click", () => {
  if (overlay.inert) return;
  overlay.inert = true;
  overlay.classList.add("is-closing");
  setTimeout(() => {
    overlay.inert = false;
    overlay.classList.remove("is-closing");
    showMenu();
  }, reducedMotion.matches ? 0 : 200);
});
document.getElementById("left").addEventListener("click", () => move(-1));
document.getElementById("right").addEventListener("click", () => move(1));
document.addEventListener("keydown", event => {
  if (playing && !paused && event.code === "Space" && event.target !== radioButton && event.target !== pauseButton) {
    event.preventDefault();
    keyAccelerating = true;
  }
  if (playing && !paused && (event.key === "ArrowLeft" || event.key === "ArrowRight")) {
    event.preventDefault();
    if (!event.repeat) move(event.key === "ArrowLeft" ? -1 : 1);
  }
});
document.addEventListener("keyup", event => {
  if (event.code === "Space") {
    if (playing && !paused && event.target !== radioButton && event.target !== pauseButton) event.preventDefault();
    keyAccelerating = false;
  }
});
window.addEventListener("blur", releaseDrivingInput);
canvas.addEventListener("pointerdown", event => {
  if (!playing || paused || event.button !== 0) return;
  event.preventDefault();
  drivingPointers.set(event.pointerId, event.clientX);
  canvas.setPointerCapture(event.pointerId);
});
function moveDrivingPointer(event) {
  const previousX = drivingPointers.get(event.pointerId);
  if (previousX === undefined) return;
  const delta = event.clientX - previousX;
  if (Math.abs(delta) > 25) {
    move(delta < 0 ? -1 : 1);
    drivingPointers.set(event.pointerId, event.clientX);
  }
}
canvas.addEventListener("pointermove", moveDrivingPointer);
canvas.addEventListener("pointerup", event => {
  moveDrivingPointer(event);
  drivingPointers.delete(event.pointerId);
});
for (const event of ["pointercancel", "lostpointercapture"]) {
  canvas.addEventListener(event, event => { drivingPointers.delete(event.pointerId); });
}
document.addEventListener("visibilitychange", () => {
  lastTime = null;
  releaseDrivingInput();
  void audio.setVisible(!document.hidden && !paused);
});
updateSky(0, 0);
camera.position.copy(menuPosition).add(new THREE.Vector3(0.3, 0.2, 0.7));
camera.lookAt(menuTarget);
scene.fog.near = 100;
scene.fog.far = 400;
flyCamera(menuPosition, menuTarget, 100, 400, 1100);
requestAnimationFrame(frame);
