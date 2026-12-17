import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { roadFrame, roadPosition, createCurvedRoad, createUnderpassGround, updateCurvedRoad, renderOnCurve, renderOnElevation, verticalFovForAspect } from "./road-curve.js";
import { chooseLandmark, createCityBlock, createLandmark, disposeLandmark, LANDMARKS } from "./city-scenery.js";
import { bridgeElevation, underpassElevation, sideRoadShift, shouldCreateBridgeIncident, updateBridgeIncident, updateBridgeTraffic } from "./bridges.js";

test("curves keep the player's lane frame fixed and bend the road ahead", () => {
  for (const distance of [0, 100, 450]) {
    assert.deepEqual(roadPosition(distance, 3, 3), { x: 3, z: 3, angle: 0 });
  }
  assert.ok(Math.abs(roadFrame(100, -80).x) > 1);
  const left = roadPosition(100, -3, -50);
  const right = roadPosition(100, 3, -50);
  assert.ok(Math.abs(Math.hypot(right.x - left.x, right.z - left.z) - 6) < 1e-10);
});

test("portrait view retains enough horizontal field of view for the outer lanes", () => {
  assert.equal(verticalFovForAspect(16 / 9), 52);
  const aspect = 390 / 844;
  const vertical = THREE.MathUtils.degToRad(verticalFovForAspect(aspect));
  const horizontal = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(vertical / 2) * aspect));
  assert.ok(Math.abs(horizontal - 40) < 1e-10);
});

test("road geometry and objects use the same curved frame without changing simulation positions", () => {
  const scene = new THREE.Scene();
  const strips = createCurvedRoad(scene);
  updateCurvedRoad(strips, 100);
  const index = ((-50 + 145) / 2);
  const sampleZ = -145 + Math.floor(index) * 2;
  const point = roadPosition(100, -4.7, sampleZ);
  const vertices = strips[0].vertices;
  const offset = Math.floor(index) * 6;
  assert.ok(Math.abs(vertices[offset] - point.x) < 0.0001);
  assert.ok(Math.abs(vertices[offset + 2] - point.z) < 0.0001);
  const object = new THREE.Group();
  object.position.set(3, 0, -50);
  object.rotation.y = 0.2;
  scene.add(object);
  let observed;
  const renderer = { render() { observed = { x: object.position.x, z: object.position.z, rotation: object.rotation.y }; } };
  renderOnCurve(renderer, scene, new THREE.PerspectiveCamera(), 100, [object, object]);
  const mapped = roadPosition(100, 3, -50);
  assert.equal(observed.x, mapped.x);
  assert.equal(observed.z, mapped.z);
  assert.equal(observed.rotation, 0.2 + mapped.angle);
  assert.equal(object.position.x, 3);
  assert.equal(object.position.z, -50);
  assert.equal(object.rotation.y, 0.2);
});

test("roadside sidewalks open at cross streets and return between intersections", () => {
  const road = createCurvedRoad(new THREE.Scene());
  const shoulders = road.filter(strip => strip.intersectionGap);
  assert.equal(shoulders.length, 2);
  const fullIndexCount = shoulders[0].geometry.index.count;
  updateCurvedRoad(road, 0, undefined, 0);
  assert.ok(shoulders.every(strip => strip.geometry.index.count < fullIndexCount));
  assert.equal(road[0].geometry.index.count, fullIndexCount);
  updateCurvedRoad(road, 0);
  assert.ok(shoulders.every(strip => strip.geometry.index.count === fullIndexCount));
});

test("a long landmark follows the road separately at each section and restores its coordinates", () => {
  const scene = new THREE.Scene();
  const landmark = new THREE.Group();
  landmark.position.z = -50;
  landmark.userData.curveSections = true;
  const sections = [-29, 0, 29].map(z => {
    const section = new THREE.Group();
    section.position.z = z;
    landmark.add(section);
    return section;
  });
  scene.add(landmark);
  const renderer = {
    render() {
      for (let i = 0; i < sections.length; i++) {
        const point = roadPosition(100, 0, -50 + [-29, 0, 29][i]);
        assert.equal(sections[i].position.x, point.x);
        assert.equal(sections[i].position.z - 50, point.z);
        assert.equal(sections[i].rotation.y, point.angle);
      }
    }
  };
  renderOnCurve(renderer, scene, new THREE.PerspectiveCamera(), 100, [landmark]);
  assert.deepEqual(sections.map(section => section.position.z), [-29, 0, 29]);
  assert.deepEqual(sections.map(section => section.position.x), [0, 0, 0]);
  assert.deepEqual(sections.map(section => section.rotation.y), [0, 0, 0]);
});

test("landmark selection covers every landmark and avoids immediate repetition", () => {
  for (const name of ["gobierno", "hidalgo", "capilla-carmen", "plaza-bicentenario",
    "musas", "museo-regional", "culturas-populares", "la-ruina", "parque-madero",
    "centro-ecologico", "carcamo", "la-sauceda",
    "estadio-sonora", "galerias", "metrocentro", "edificio-colosio", "edificio-solidaridad", "desnivel"]) {
    assert.ok(LANDMARKS.includes(name), `${name} must be available in the route`);
  }
  const selected = Array.from({ length: 1500 }, (_, i) => chooseLandmark(null, () => (i + 0.5) / 1500));
  assert.deepEqual(new Set(selected), new Set(LANDMARKS));
  assert.ok(selected.filter(name => name === "2010").length / selected.length > 0.25);
  assert.ok(selected.filter(name => name === "sentido-contrario").length / selected.length > 0.2);
  assert.ok(selected.filter(name => name === "desnivel").length / selected.length > 0.08);
  for (const previous of LANDMARKS) {
    for (let i = 0; i < 150; i++) {
      assert.notEqual(chooseLandmark(previous, () => (i + 0.5) / 150), previous);
    }
  }
  for (let i = 0; i < 150; i++) {
    assert.notEqual(chooseLandmark(null, () => (i + 0.5) / 150, ["puente-elevado"]), "puente-elevado");
  }
});

test("the underpass lowers the road smoothly while terrain leaves its corridor open", () => {
  const elevation = z => underpassElevation(z, -30);
  assert.equal(underpassElevation(0, null), 0);
  assert.equal(elevation(-30), -9);
  assert.ok(elevation(30) === 0);
  assert.ok(elevation(0) < 0 && elevation(0) > -9);
  const scene = new THREE.Scene();
  const road = createCurvedRoad(scene);
  const ground = createUnderpassGround(scene);
  updateCurvedRoad(road, 100, elevation);
  updateCurvedRoad(ground, 100);
  assert.equal(ground[0].right, -5.7);
  assert.equal(ground[1].left, 5.7);
  const vehicle = new THREE.Group();
  const camera = new THREE.PerspectiveCamera();
  scene.add(vehicle);
  camera.position.y = 7.5;
  renderOnElevation(() => {
    assert.equal(vehicle.position.y, elevation(0));
    assert.equal(camera.position.y, 7.5 + elevation(3));
  }, elevation, [vehicle], [camera]);
  assert.equal(vehicle.position.y, 0);
  assert.equal(camera.position.y, 7.5);
});

test("elevated bridge raises the road, vehicles and camera smoothly without changing simulation coordinates", () => {
  const elevation = z => bridgeElevation(z, -30);
  assert.equal(bridgeElevation(0, null), 0);
  assert.equal(elevation(-30), 6);
  assert.equal(elevation(30), 0);
  assert.ok(elevation(0) > 0 && elevation(0) < 6);
  const scene = new THREE.Scene();
  const strips = createCurvedRoad(scene);
  updateCurvedRoad(strips, 0, elevation);
  const z = -31;
  const vertexOffset = ((z + 145) / 2) * 6;
  assert.ok(Math.abs(strips[0].vertices[vertexOffset + 1] - (0.04 + elevation(z))) < 1e-5);
  const vehicle = new THREE.Group();
  vehicle.position.set(0, 0, 0);
  scene.add(vehicle);
  const camera = new THREE.PerspectiveCamera();
  camera.position.y = 7.5;
  renderOnElevation(() => {
    assert.equal(vehicle.position.y, elevation(0));
    assert.equal(camera.position.y, 7.5 + elevation(3));
    assert.notEqual(vehicle.rotation.x, 0);
  }, elevation, [vehicle, vehicle], [camera]);
  assert.equal(vehicle.position.y, 0);
  assert.equal(vehicle.rotation.x, 0);
  assert.equal(camera.position.y, 7.5);
});

test("the optional 2010 bus incident advances into a stuck pose above the roadway", () => {
  assert.equal(shouldCreateBridgeIncident("2010", () => 0.449), true);
  assert.equal(shouldCreateBridgeIncident("2010", () => 0.45), false);
  assert.equal(shouldCreateBridgeIncident("luis-encinas", () => 0), false);
  const geometry = new THREE.BoxGeometry(1, 1, 1);
  const material = color => new THREE.MeshBasicMaterial({ color });
  const box = (parent, color, x, y, z, width, height, depth) => {
    const mesh = new THREE.Mesh(geometry, material(color));
    mesh.position.set(x, y, z);
    mesh.scale.set(width, height, depth);
    parent.add(mesh);
    return mesh;
  };
  const disk = (parent, color, x, y, z, width, depth) => box(parent, color, x, y, z, width, 0.01, depth);
  const createCar = color => {
    const car = new THREE.Group();
    box(car, color, 0, 0.6, 0, 1.85, 1.2, 3.3);
    return car;
  };
  const landmark = createLandmark("2010", { box, disk, material, createCar }, { bridgeIncident: true });
  const incident = landmark.userData.bridgeIncident;
  assert.equal(incident.bus.position.x, 12);
  assert.equal(incident.rail.visible, false);
  updateBridgeIncident(landmark, -38);
  assert.equal(incident.bus.position.x, 3);
  assert.equal(incident.bus.rotation.y, Math.PI);
  assert.ok(incident.bus.rotation.x < 0);
  assert.equal(incident.rail.visible, true);
  assert.equal(incident.intactRail.visible, false);
  const bounds = new THREE.Box3().setFromObject(incident.bus);
  assert.ok(bounds.min.y > 6.6);
  for (let step = 0; step < 110; step++) {
    updateBridgeTraffic(landmark, 0.1);
    for (const z of [-105, -90, -75, -60, -45]) {
      updateBridgeIncident(landmark, z);
      const incidentBounds = new THREE.Box3().setFromObject(incident.bus);
      for (const vehicle of landmark.userData.bridgeTraffic.vehicles) {
        const trafficBounds = new THREE.Box3().setFromObject(vehicle.carrier);
        assert.equal(incidentBounds.intersectsBox(trafficBounds), false, `${vehicle.kind} at ${z}: ${JSON.stringify({ incidentBounds, trafficBounds })}`);
      }
    }
  }
});

test("landmark structures leave the driving lanes and traffic signals clear", () => {
  const geometry = new THREE.BoxGeometry(1, 1, 1);
  const materials = new Map();
  const material = color => {
    if (!materials.has(color)) materials.set(color, new THREE.MeshBasicMaterial({ color }));
    return materials.get(color);
  };
  const box = (parent, color, x, y, z, width, height, depth) => {
    const mesh = new THREE.Mesh(geometry, material(color));
    mesh.position.set(x, y, z);
    mesh.scale.set(width, height, depth);
    parent.add(mesh);
    return mesh;
  };
  const disk = (parent, color, x, y, z, width, depth) => box(parent, color, x, y, z, width, 0.01, depth);
  const createCar = color => {
    const car = new THREE.Group();
    box(car, color, 0, 0.6, 0, 1.85, 1.2, 3.3);
    return car;
  };
  const helpers = { box, disk, material, createCar };
  const underpass = createLandmark("desnivel", helpers);
  underpass.updateMatrixWorld(true);
  for (const x of [-3, 0, 3]) {
    const ray = new THREE.Raycaster(new THREE.Vector3(x, -7, 13), new THREE.Vector3(0, 0, -1), 0, 26);
    assert.equal(ray.intersectObject(underpass, true).length, 0, "the tunnel must leave the driving lanes open");
  }
  const crossingTraffic = underpass.userData.bridgeTraffic;
  assert.ok(crossingTraffic.vehicles.some(vehicle => vehicle.kind === "car"));
  assert.ok(crossingTraffic.vehicles.some(vehicle => vehicle.kind === "bus"));
  const beforeCrossing = crossingTraffic.vehicles[0].carrier.position.x;
  updateBridgeTraffic(underpass, 1);
  assert.notEqual(crossingTraffic.vehicles[0].carrier.position.x, beforeCrossing);
  for (const [name, bridgeIncident] of [["luis-encinas", false], ["2010", false], ["2010", true]]) {
    const overpass = createLandmark(name, helpers, { bridgeIncident });
    const traffic = overpass.userData.bridgeTraffic;
    assert.ok(traffic.vehicles.some(vehicle => vehicle.kind === "bus"));
    for (let step = 0; step < 220; step++) {
      updateBridgeTraffic(overpass, 0.05);
      assert.ok(traffic.vehicles.some(vehicle =>
        vehicle.kind === "car" && Math.abs(vehicle.carrier.position.x) <= 17.5),
      `${name} must always have a car on the bridge deck`);
    }
  }
  for (const [name, oncoming] of [["puente-elevado", false], ["puente-elevado", true], ["sentido-contrario", true]]) {
    const section = createLandmark(name, helpers, { oncoming });
    const traffic = section.userData.bridgeTraffic;
    assert.equal(traffic.oncoming, oncoming);
    assert.equal(traffic.vehicles[1].object.rotation.y, oncoming ? Math.PI : 0);
    const start = traffic.vehicles[1].carrier.position.z;
    updateBridgeTraffic(section, 1);
    assert.equal(traffic.vehicles[1].carrier.position.z - start, oncoming ? 9 : -9);
    assert.ok(section.children.some(child => child.position.z === -92 && child.children.length));
    assert.ok(section.children.some(child => child.position.z === 92 && child.children.length));
  }
  for (const [name, lanes] of [
    ["sentido-contrario", 2], ["sentido-contrario", 3],
    ["puente-elevado", 2], ["puente-elevado", 3]
  ]) {
    const section = createLandmark(name, helpers, { lanes, oncoming: true });
    const traffic = section.userData.bridgeTraffic;
    assert.equal(section.userData.sideRoad.lanes, lanes);
    assert.equal(traffic.vehicles.length, lanes * 3);
    assert.deepEqual(new Set(traffic.vehicles.map(vehicle => vehicle.lane)), new Set(Array.from({ length: lanes }, (_, i) => i)));
    assert.ok(sideRoadShift(0) === 0);
    assert.ok(sideRoadShift(-112) < -40 && sideRoadShift(112) < -40);
    assert.ok(sideRoadShift(-80) < 0 && sideRoadShift(80) < 0);
    for (const vehicle of traffic.vehicles) {
      const { x, z } = vehicle.carrier.position;
      assert.ok(Math.abs(x - (sideRoadShift(z) - 5.7 - 3.2 * (vehicle.lane + 0.5))) < 1e-8);
      assert.ok(vehicle.object.rotation.y === Math.PI);
      assert.ok(Math.abs(vehicle.carrier.position.y - (name === "puente-elevado" ? bridgeElevation(z, 0) : 0) - 0.05) < 1e-8);
    }
    assert.ok(section.children.some(child => child.position.z === -112 && child.children.length));
    assert.ok(section.children.some(child => child.position.z === 112 && child.children.length));
    for (const z of [-112, -80, 0, 80, 112]) {
      const road = section.children.find(child => child.position.z === z && child.children.length).children[0];
      assert.ok(Math.abs(road.position.x - (sideRoadShift(z) - 5.7 - lanes * 3.2 / 2)) < 1e-8);
    }
    updateBridgeTraffic(section, 1);
    for (const vehicle of traffic.vehicles) {
      const { x, z } = vehicle.carrier.position;
      assert.ok(Math.abs(x - (sideRoadShift(z) - 5.7 - 3.2 * (vehicle.lane + 0.5))) < 1e-8);
      const bend = (sideRoadShift(z + 0.1) - sideRoadShift(z - 0.1)) / 0.2;
      assert.ok(Math.abs(vehicle.carrier.rotation.y - Math.atan(bend)) < 1e-8);
    }
  }
  const oneWayBridge = createLandmark("puente-elevado", helpers, { oncoming: false });
  assert.equal(oneWayBridge.userData.sideRoad.lanes, 1);
  for (const vehicle of oneWayBridge.userData.bridgeTraffic.vehicles) {
    const { x, z } = vehicle.carrier.position;
    assert.ok(Math.abs(x - (sideRoadShift(z) - 5.7 - oneWayBridge.userData.sideRoad.width / 2)) < 1e-8);
  }
  for (const name of LANDMARKS) {
    const landmark = createLandmark(name, helpers);
    assert.ok(landmark.children.length > 0, `${name} must have a model`);
    if (["2010", "luis-encinas", "puente-elevado"].includes(name)) {
      const traffic = landmark.userData.bridgeTraffic;
      assert.deepEqual(traffic.vehicles.slice(0, 2).map(vehicle => vehicle.kind), ["car", "bus"]);
      const before = traffic.vehicles.map(vehicle => vehicle.carrier.position.clone());
      updateBridgeTraffic(landmark, 1);
      assert.ok(traffic.vehicles.every((vehicle, i) => !vehicle.carrier.position.equals(before[i])));
    }
    landmark.updateMatrixWorld(true);
    landmark.traverse(object => {
      if (!object.isMesh) return;
      const bounds = new THREE.Box3().setFromObject(object);
      assert.ok(name === "desnivel" || bounds.max.x <= -4.7 || bounds.min.x >= 4.7 || bounds.min.y > 6.6,
        `${name} intersects the road or the traffic signal`);
    });
  }
  const block = createCityBlock(0, { box, material });
  assert.equal(block.userData.infill.visible, false);
  const infill = new THREE.Box3().setFromObject(block.userData.infill);
  assert.ok(infill.min.x > -15 && infill.max.x < -5.7);
  for (const side of [-1, 1]) {
    const frontage = block.userData.sides[side];
    assert.ok(frontage.children.length < 15);
    assert.ok(new THREE.Box3().setFromObject(frontage).getSize(new THREE.Vector3()).length() > 0);
    const background = new THREE.Box3().setFromObject(block.userData.background[side]);
    assert.ok(side === -1 ? background.min.x < -50 : background.max.x > 50);
  }

  const center = createLandmark("gobierno", { box, material });
  const [cathedral, plaza, palace] = center.children.map(section => new THREE.Box3().setFromObject(section));
  assert.ok(cathedral.min.x > 4.7 && palace.min.x > 4.7 && plaza.max.x < -4.7);
  assert.ok(cathedral.max.z < palace.min.z);
  const scene = new THREE.Scene();
  scene.add(center);
  const point = new THREE.Vector3();
  for (const distance of [0, 100, 560, 1000]) {
    for (const z of [-90, -30, 30]) {
      center.position.z = z;
      renderOnCurve({ render() {
        center.updateMatrixWorld(true);
        center.children.forEach((section, index) => section.traverse(mesh => {
          if (!mesh.isMesh) return;
          const positions = mesh.geometry.attributes.position;
          for (let i = 0; i < positions.count; i++) {
            point.fromBufferAttribute(positions, i).applyMatrix4(mesh.matrixWorld);
            if (point.y > 6.6 || point.z < -120 || point.z > 18) continue;
            const offset = point.x - roadFrame(distance, point.z).x;
            assert.ok(index === 1 ? offset < -4.7 : offset > 4.7, "the curved scene must leave the road clear");
          }
        }));
      } }, scene, new THREE.PerspectiveCamera(), distance, [center]);
    }
  }
  let disposed = 0;
  for (const owned of center.userData.ownedGeometries) owned.addEventListener("dispose", () => disposed++);
  disposeLandmark(center);
  assert.equal(disposed, center.userData.ownedGeometries.length);
});
