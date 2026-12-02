import * as THREE from "three";

export function createCampanaBackdrop(scene) {
  const group = new THREE.Group();
  group.position.set(-25, 0, -120);
  group.scale.y = 0.7;
  const positions = [];
  const colors = [];
  const palette = ["#9d9688", "#b2a898", "#827f74", "#a49b85", "#737d66"].map(color => new THREE.Color(color));
  const rings = [[30, 0], [25, 4], [19, 9], [12, 15], [6, 21], [4, 25], [0, 25]];
  const segments = 20;
  function point(ring, index) {
    const [radius, height] = rings[ring];
    const angle = index * Math.PI * 2 / segments;
    const rough = 1 + 0.12 * Math.sin(index * 2.7 + ring * 1.9);
    return [Math.cos(angle) * radius * rough, height + (ring && radius ? Math.sin(index * 3.1 + ring) * 0.9 : 0),
      Math.sin(angle) * radius * 0.55 * rough];
  }
  for (let ring = 0; ring < rings.length - 1; ring++) {
    for (let i = 0; i < segments; i++) {
      const shade = palette[(i * 3 + ring) % palette.length];
      for (const vertex of [point(ring, i), point(ring + 1, i), point(ring, i + 1),
        point(ring + 1, i), point(ring + 1, i + 1), point(ring, i + 1)]) {
        positions.push(...vertex);
        colors.push(shade.r, shade.g, shade.b, THREE.MathUtils.smoothstep(vertex[1], 0, 9));
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 4));
  geometry.computeVertexNormals();
  const hillMaterial = new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, alphaTest: 0.05, fog: false });
  group.add(new THREE.Mesh(geometry, hillMaterial));
  const structure = new THREE.MeshLambertMaterial({ color: "#e4e0d4", transparent: true, fog: false });
  const red = new THREE.MeshLambertMaterial({ color: "#ae554e", transparent: true, fog: false });
  const box = new THREE.BoxGeometry(1, 1, 1);
  function part(mat, x, y, z, width, height, depth) {
    const mesh = new THREE.Mesh(box, mat);
    mesh.position.set(x, y, z);
    mesh.scale.set(width, height, depth);
    group.add(mesh);
  }
  part(structure, 0, 25.12, 0, 3.2, 0.24, 2.4);
  for (const [x, height] of [[-1.6, 9], [0, 12], [1.6, 7]]) {
    part(structure, x, 25.24 + height / 2, 0, 0.18, height, 0.18);
    for (let y = 26; y < 25.24 + height; y += 1.5) {
      part(red, x, y, 0, 0.55, 0.16, 0.22);
    }
  }
  const bends = [2.28, 1.05, 2.2, 1.05, Math.PI / 2];
  const roadPoints = [];
  for (let ring = 1; ring < 5; ring++) {
    for (let step = 0; step < 16; step++) {
      const v = step / 16;
      const angle = THREE.MathUtils.lerp(bends[ring - 1], bends[ring], v);
      const segment = angle * segments / (2 * Math.PI);
      const i = Math.floor(segment);
      const u = segment - i;
      const a = new THREE.Vector3(...point(ring, i));
      const b = new THREE.Vector3(...point(ring + 1, i));
      const c = new THREE.Vector3(...point(ring, i + 1));
      const d = new THREE.Vector3(...point(ring + 1, i + 1));
      const vertices = u + v <= 1 ? [a, b, c] : [b, d, c];
      const weights = u + v <= 1 ? [1 - u - v, v, u] : [1 - u, u + v - 1, 1 - v];
      const position = new THREE.Vector3();
      vertices.forEach((vertex, index) => position.addScaledVector(vertex, weights[index]));
      const normal = new THREE.Vector3().crossVectors(
        vertices[1].clone().sub(vertices[0]), vertices[2].clone().sub(vertices[0])
      ).normalize();
      if (normal.x * position.x + normal.z * position.z < 0) normal.negate();
      roadPoints.push(position.addScaledVector(normal, 0.06));
    }
  }
  const road = new THREE.Line(new THREE.BufferGeometry().setFromPoints(roadPoints),
    new THREE.LineBasicMaterial({ color: "#d5c7aa", transparent: true, depthWrite: false, fog: false }));
  road.renderOrder = 1;
  group.add(road);
  const lightMaterial = new THREE.MeshBasicMaterial({ color: "#ffe6a4", transparent: true, depthWrite: false, fog: false });
  const lightGeometry = new THREE.SphereGeometry(0.38, 6, 4);
  for (const index of [0, 12, 24, 36, 48, 60]) {
    const light = new THREE.Mesh(lightGeometry, lightMaterial);
    light.position.copy(roadPoints[index]);
    group.add(light);
  }
  scene.add(group);
  return { group, materials: [hillMaterial, structure, red, road.material], lightMaterial };
}

export function updateCampanaBackdrop(backdrop, distance, night, continuousStart = false) {
  const phase = THREE.MathUtils.euclideanModulo(distance, 1900);
  const progress = Math.min(phase / 900, 1);
  const visibility = phase < 900 ? THREE.MathUtils.smoothstep(phase, 0, 100) : 0;
  backdrop.group.position.set(-25 + 145 * progress, 0, -120 + 150 * progress);
  backdrop.group.rotation.y = 0.85 * THREE.MathUtils.smoothstep(progress, 0, 0.8);
  backdrop.group.visible = visibility > 0;
  for (const material of backdrop.materials) material.opacity = visibility;
  backdrop.lightMaterial.opacity = visibility * night;
  if (continuousStart && distance < 250) {
    const blend = THREE.MathUtils.smoothstep(distance, 0, 250);
    backdrop.group.position.x = THREE.MathUtils.lerp(-24, backdrop.group.position.x, blend);
    backdrop.group.position.z = THREE.MathUtils.lerp(-136, backdrop.group.position.z, blend);
    backdrop.group.rotation.y *= blend;
    backdrop.group.scale.set(
      THREE.MathUtils.lerp(1.55, 1, blend),
      THREE.MathUtils.lerp(1.85, 0.7, blend),
      THREE.MathUtils.lerp(1.4, 1, blend)
    );
    backdrop.group.visible = true;
    for (const material of backdrop.materials) material.opacity = THREE.MathUtils.lerp(1, visibility, blend);
    backdrop.lightMaterial.opacity = THREE.MathUtils.lerp(1, visibility, blend) * night;
  } else {
    backdrop.group.scale.set(1, 0.7, 1);
  }
}
