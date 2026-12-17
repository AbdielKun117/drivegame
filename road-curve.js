import * as THREE from "three";

const PLAYER_Z = 3;
const ROAD_START = -145;
const ROAD_END = 45;
const STEP = 2;
const INTERSECTION_HALF_DEPTH = 5;

export function verticalFovForAspect(aspect) {
  const minimumHorizontal = THREE.MathUtils.degToRad(40);
  return Math.max(52, THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(minimumHorizontal / 2) / aspect)));
}

function path(distance) {
  return 18 * Math.sin(distance / 160) + 5 * Math.sin(distance / 110);
}

function pathSlope(distance) {
  return 18 / 160 * Math.cos(distance / 160) + 5 / 110 * Math.cos(distance / 110);
}

export function roadFrame(distance, z) {
  const ahead = PLAYER_Z - z;
  const slope = pathSlope(distance) - pathSlope(distance + ahead);
  return {
    x: path(distance + ahead) - path(distance) - pathSlope(distance) * ahead,
    angle: Math.atan(slope)
  };
}

export function roadPosition(distance, x, z) {
  const frame = roadFrame(distance, z);
  return {
    x: frame.x + x * Math.cos(frame.angle),
    z: z - x * Math.sin(frame.angle),
    angle: frame.angle
  };
}

function strip(scene, color, left, right, y) {
  const count = (ROAD_END - ROAD_START) / STEP;
  const vertices = new Float32Array((count + 1) * 2 * 3);
  const indices = [];
  for (let i = 0; i < count; i++) {
    const n = i * 2;
    indices.push(n, n + 2, n + 1, n + 1, n + 2, n + 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(vertices, 3));
  geometry.setIndex(indices);
  const mesh = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide }));
  mesh.frustumCulled = false;
  scene.add(mesh);
  return { geometry, mesh, vertices, left, right, y, segmentCount: count, gapStart: null, gapEnd: null };
}

export function createUnderpassGround(scene) {
  return [
    strip(scene, "#c6c2b1", -200, -5.7, -0.025),
    strip(scene, "#c6c2b1", 5.7, 200, -0.025)
  ];
}

export function createCurvedRoad(scene) {
  const leftShoulder = strip(scene, "#c8c9c4", -5.7, -4.7, 0.13);
  const rightShoulder = strip(scene, "#c8c9c4", 4.7, 5.7, 0.13);
  leftShoulder.intersectionGap = true;
  rightShoulder.intersectionGap = true;
  return [
    strip(scene, "#596169", -4.7, 4.7, 0.04),
    leftShoulder,
    rightShoulder,
    strip(scene, "#f2efe1", -4.58, -4.48, 0.15),
    strip(scene, "#f2efe1", 4.48, 4.58, 0.15)
  ];
}

function updateIntersectionGap(strip, intersectionZ) {
  const gapStart = Number.isFinite(intersectionZ)
    ? Math.max(0, Math.min(strip.segmentCount, Math.floor((intersectionZ - INTERSECTION_HALF_DEPTH - ROAD_START) / STEP)))
    : null;
  const gapEnd = Number.isFinite(intersectionZ)
    ? Math.max(gapStart, Math.min(strip.segmentCount, Math.ceil((intersectionZ + INTERSECTION_HALF_DEPTH - ROAD_START) / STEP)))
    : null;
  if (strip.gapStart === gapStart && strip.gapEnd === gapEnd) return;

  const indices = [];
  for (let i = 0; i < strip.segmentCount; i++) {
    if (gapStart !== null && i >= gapStart && i < gapEnd) continue;
    const n = i * 2;
    indices.push(n, n + 2, n + 1, n + 1, n + 2, n + 3);
  }
  strip.geometry.setIndex(indices);
  strip.gapStart = gapStart;
  strip.gapEnd = gapEnd;
}

export function updateCurvedRoad(strips, distance, elevation = () => 0, intersectionZ = null) {
  for (const strip of strips) {
    if (strip.intersectionGap) updateIntersectionGap(strip, intersectionZ);
    let index = 0;
    for (let z = ROAD_START; z <= ROAD_END; z += STEP) {
      for (const x of [strip.left, strip.right]) {
        const point = roadPosition(distance, x, z);
        strip.vertices[index++] = point.x;
        strip.vertices[index++] = strip.y + elevation(z);
        strip.vertices[index++] = point.z;
      }
    }
    strip.geometry.attributes.position.needsUpdate = true;
    strip.geometry.computeVertexNormals();
  }
}

export function renderOnElevation(render, elevation, roadObjects, playerObjects) {
  const saved = [];
  for (const object of new Set(roadObjects)) {
    if (!object || !object.parent) continue;
    const parts = object.userData.curveSections ? object.children : [object];
    for (const part of parts) {
      const z = part.position.z + (part === object ? 0 : object.position.z);
      const slope = (elevation(z + 0.1) - elevation(z - 0.1)) / 0.2;
      saved.push([part, part.position.y, part.rotation.x]);
      part.position.y += elevation(z);
      part.rotation.x -= Math.atan(slope);
    }
  }
  for (const object of new Set(playerObjects)) {
    if (!object) continue;
    saved.push([object, object.position.y, object.rotation.x]);
    object.position.y += elevation(PLAYER_Z);
  }
  try {
    render();
  } finally {
    for (const [object, y, rotation] of saved) {
      object.position.y = y;
      object.rotation.x = rotation;
    }
  }
}

// Keep simulation coordinates unchanged for collision detection and traffic planning.
export function renderOnCurve(renderer, scene, camera, distance, objects) {
  const saved = [];
  for (const object of new Set(objects)) {
    if (!object || !object.parent) continue;
    const parts = object.userData.curveSections ? object.children : [object];
    for (const part of parts) {
      const parentX = part === object ? 0 : object.position.x;
      const parentZ = part === object ? 0 : object.position.z;
      const { x, z, angle } = roadPosition(distance, parentX + part.position.x, parentZ + part.position.z);
      saved.push([part, part.position.x, part.position.z, part.rotation.y]);
      part.position.x = x - parentX;
      part.position.z = z - parentZ;
      part.rotation.y += angle;
    }
  }
  renderer.render(scene, camera);
  for (const [object, x, z, rotation] of saved) {
    object.position.x = x;
    object.position.z = z;
    object.rotation.y = rotation;
  }
}
