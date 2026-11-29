import * as THREE from "three";

export function createSpeedEffects(scene) {
  const geometry = new THREE.PlaneGeometry(1, 1);
  const trails = [];
  for (let i = 0; i < 16; i++) {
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
  return { trails, cursor: 0, spawnTimer: 0, cameraTarget: new THREE.Vector3() };
}

export function resetSpeedEffects(effects) {
  effects.spawnTimer = 0;
  for (const trail of effects.trails) {
    trail.mesh.visible = false;
    trail.age = 0;
  }
}

export function updateSpeedEffects(effects, dt, accelerating, player, chasing, camera) {
  const active = accelerating;
  effects.cameraTarget.set(0, (chasing ? 9 : 7.5) + (active ? 0.45 : 0),
    (chasing ? 22 : 15) + (active ? 2.5 : 0));
  camera.position.lerp(effects.cameraTarget, 1 - Math.exp(-dt * 3));
  camera.lookAt(0, 0.5, -12);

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
    trail.mesh.material.opacity = 0.42 * Math.sin(Math.PI * progress);
    trail.mesh.scale.set(0.055, 0.7 + progress * 1.4, 1);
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
    effects.spawnTimer += 0.07;
  }
}
