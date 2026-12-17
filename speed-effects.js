import * as THREE from "three";
import { verticalFovForAspect } from "./road-curve.js";

export function createSpeedEffects(scene, { lightweight = false } = {}) {
  const geometry = new THREE.PlaneGeometry(1, 1);
  const trails = [];
  for (let i = 0; i < (lightweight ? 8 : 16); i++) {
    const material = new THREE.MeshBasicMaterial({
      color: "#f6f5e8", transparent: true, opacity: 0,
      depthWrite: false, side: THREE.DoubleSide
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.rotation.x = -Math.PI / 2;
    mesh.visible = false;
    scene.add(mesh);
    trails.push({ mesh, age: 0, side: i % 2 ? 1 : -1 });
  }
  const airflow = new THREE.Group();
  const airStreaks = [];
  for (let i = 0; i < (lightweight ? 4 : 12); i++) {
    const side = i % 2 ? 1 : -1;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.6, 0.55, -2.2),
      new THREE.Vector3(side * 1.05, 1.25, -0.5),
      new THREE.Vector3(side * 1.15, 1.1, 1.1),
      new THREE.Vector3(side * 1.3, 0.65, 3.2)
    ]);
    const geometry = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
    const line = new THREE.Line(geometry, new THREE.LineBasicMaterial({
      color: "#eaf7ff", transparent: true, opacity: 0, depthWrite: false
    }));
    line.frustumCulled = false;
    airflow.add(line);
    airStreaks.push({ line, curve, offset: i / 12 });
  }
  scene.add(airflow);
  return {
    trails, airflow, airStreaks, boost: 0, time: 0, cursor: 0, spawnTimer: 0,
    spawnInterval: lightweight ? 0.13 : 0.07, trailOpacity: lightweight ? 0.48 : 0.6,
    cameraTarget: new THREE.Vector3()
  };
}

export function updateSpeedLines(svg, camera, hill) {
  camera.updateMatrixWorld();
  const focus = camera.position.clone().add(new THREE.Vector3(0, 0, -300)).project(camera);
  const x = (focus.x + 1) * 500;
  const y = (1 - focus.y) * 500;
  svg.querySelectorAll("path").forEach((path, i, paths) => {
    const angle = i * Math.PI * 2 / paths.length;
    const dx = Math.cos(angle) * 1100;
    const dy = Math.sin(angle) * 1100;
    path.setAttribute("d", `M${x + dx * 0.3} ${y + dy * 0.3} L${x + dx} ${y + dy}`);
  });
  const mask = svg.querySelector("ellipse");
  if (hill.visible) {
    const bounds = new THREE.Box3().setFromObject(hill);
    const center = bounds.getCenter(new THREE.Vector3()).project(camera);
    const left = new THREE.Vector3(bounds.min.x, bounds.min.y, bounds.max.z).project(camera);
    const right = new THREE.Vector3(bounds.max.x, bounds.max.y, bounds.max.z).project(camera);
    mask.setAttribute("cx", (center.x + 1) * 500);
    mask.setAttribute("cy", (1 - center.y) * 500);
    mask.setAttribute("rx", Math.abs(right.x - left.x) * 280 + 20);
    mask.setAttribute("ry", Math.abs(right.y - left.y) * 280 + 20);
  } else {
    mask.setAttribute("rx", 0);
    mask.setAttribute("ry", 0);
  }
}

export function resetSpeedEffects(effects) {
  effects.spawnTimer = 0;
  effects.boost = 0;
  effects.time = 0;
  effects.airflow.visible = false;
  for (const trail of effects.trails) {
    trail.mesh.visible = false;
    trail.age = 0;
  }
}

export function updateSpeedEffects(effects, dt, accelerating, player, chasing, camera, cameraPosition, cameraLookTarget) {
  const active = accelerating;
  effects.time += dt;
  effects.boost = THREE.MathUtils.lerp(effects.boost, active ? 1 : 0, 1 - Math.exp(-dt * 5));
  effects.cameraTarget.copy(cameraPosition);
  effects.cameraTarget.y += (chasing ? 1.5 : 0) + effects.boost * 0.25;
  effects.cameraTarget.z += (chasing ? 7 : 0) + effects.boost * 3.5;
  camera.position.lerp(effects.cameraTarget, 1 - Math.exp(-dt * 3));
  camera.lookAt(cameraLookTarget);
  camera.fov = verticalFovForAspect(camera.aspect) + effects.boost * 8;
  camera.updateProjectionMatrix();
  effects.airflow.position.copy(player.position);
  effects.airflow.visible = effects.boost > 0.01;
  for (const { line, curve, offset } of effects.airStreaks) {
    const phase = (effects.time * 2.5 + offset) % 1;
    const positions = line.geometry.attributes.position;
    const start = curve.getPoint(phase * 0.8);
    const end = curve.getPoint(Math.min(1, phase * 0.8 + 0.2));
    positions.setXYZ(0, start.x, start.y, start.z);
    positions.setXYZ(1, end.x, end.y, end.z);
    positions.needsUpdate = true;
    line.material.opacity = effects.boost * 0.65 * Math.sin(phase * Math.PI);
  }

  for (const trail of effects.trails) {
    if (!trail.mesh.visible) continue;
    trail.age += dt;
    const progress = trail.age / 0.65;
    if (progress >= 1) {
      trail.mesh.visible = false;
      continue;
    }
    trail.mesh.position.z += 11 * dt;
    trail.mesh.position.x += trail.side * 0.3 * dt;
    trail.mesh.material.opacity = effects.trailOpacity * Math.sin(Math.PI * progress);
    trail.mesh.scale.set(0.08, 1 + progress * 2.8, 1);
  }

  if (!active) {
    effects.spawnTimer = 0;
    return;
  }
  effects.spawnTimer -= dt;
  while (effects.spawnTimer <= 0) {
    const trail = effects.trails[effects.cursor];
    effects.cursor = (effects.cursor + 1) % effects.trails.length;
    trail.age = 0;
    trail.mesh.position.set(player.position.x + trail.side * 0.84, 0.23, player.position.z + 1.5);
    trail.mesh.scale.set(0.055, 0.7, 1);
    trail.mesh.material.opacity = 0;
    trail.mesh.visible = true;
    effects.spawnTimer += effects.spawnInterval;
  }
}
