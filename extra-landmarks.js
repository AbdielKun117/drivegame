export const EXTRA_LANDMARKS = [
  "metrocentro", "edificio-colosio", "edificio-solidaridad",
  "capilla-carmen", "plaza-bicentenario", "musas", "museo-regional",
  "culturas-populares", "la-ruina", "parque-madero", "centro-ecologico",
  "carcamo", "la-sauceda", "estadio-sonora", "galerias"
];

export function createExtraLandmark(name, group, { box, material }, tree) {
  function building(x, z, width, depth, height, wall, glass = "#78949d") {
    box(group, wall, x, height / 2, z, width, height, depth);
    box(group, "#eee9df", x, height + 0.12, z, width + 0.2, 0.24, depth + 0.2);
    const face = x < 0 ? x + width / 2 + 0.04 : x - width / 2 - 0.04;
    for (let y = 2.2; y < height - 0.5; y += 2.5) {
      box(group, glass, face, y, z, 0.08, 1.15, depth - 1.4);
    }
    return face;
  }
  function palms(side, zs) {
    for (const z of zs) tree(group, side * 9, z, box, material, true);
  }
  function park(side, color = "#7b9b73") {
    box(group, "#d5d0c2", side * 19, 0.12, 0, 25, 0.24, 38);
    box(group, color, side * 20, 0.25, 0, 20, 0.12, 32);
    for (const z of [-12, 0, 12]) tree(group, side * 18, z, box, material);
  }
  if (name === "metrocentro") {
    const face = building(19, -10, 15, 17, 26, "#b3a292", "#46677d");
    box(group, "#46677d", face - 0.02, 16, -10, 0.08, 20, 15.5);
    for (let y = 7; y <= 25; y += 2.5) box(group, "#76909a", face - 0.08, y, -10, 0.1, 0.12, 15.5);
    for (const z of [-18.5, -1.5]) box(group, "#a18a77", 11.2, 13, z, 0.8, 26, 0.8);
    box(group, "#a18a77", 11.2, 26, -10, 0.8, 0.8, 18);
    for (let z = -17; z <= -3; z += 1.5) box(group, "#c8bcaa", face - 0.1, 14, z, 0.16, 22, 0.12);
    building(20, 13, 14, 14, 15, "#9d8b7e", "#4d6e81");
    box(group, "#ddd4c6", 18, 3.1, 0, 17, 6.2, 34);
    for (let z = -16; z <= 16; z += 2) box(group, "#8d847b", 9.4, 4, z, 0.2, 4, 0.18);
  } else if (name === "edificio-colosio") {
    building(-19, -10, 14, 18, 12, "#e8e2d4", "#586c70");
    building(-18, 12, 14, 17, 16, "#d5c6b3", "#536a71");
    box(group, "#e6e2d8", -18, 7.5, 1, 2, 1, 8);
    for (const z of [-16, -4, 8, 18]) tree(group, -10, z, box, material, true);
  } else if (name === "edificio-solidaridad") {
    building(-19, -11, 16, 17, 10, "#d1b19d", "#506773");
    building(-20, 12, 17, 20, 15, "#d0ad98", "#526773");
    box(group, "#b98871", -24, 9.5, 18, 5, 19, 5);
    palms(-1, [-16, -6, 5, 16]);
  } else if (name === "capilla-carmen") {
    building(18, 0, 14, 23, 8, "#e3d4bd", "#827369");
    box(group, "#e8dccb", 10.7, 7, -7, 3.2, 14, 4);
    box(group, "#b9997a", 10.7, 14.2, -7, 3.6, 0.4, 4.4);
    box(group, "#e8dccb", 10.7, 15.4, -7, 0.18, 2, 0.18);
    box(group, "#e8dccb", 10.7, 15.9, -7, 0.18, 0.15, 1);
    box(group, "#705748", 10.9, 2, 1, 0.12, 4, 3);
  } else if (name === "plaza-bicentenario") {
    park(-1, "#b5b69a");
    box(group, "#e5e0d4", -18, 0.5, 0, 10, 1, 10);
    for (const z of [-5, 5]) box(group, "#d8d6ca", -18, 5.5, z, 0.8, 11, 0.8);
    box(group, "#ece5d7", -18, 11, 0, 0.9, 0.5, 11);
  } else if (name === "musas") {
    building(20, -3, 18, 29, 11, "#d6c5b7", "#66838d");
    box(group, "#c8816e", 10.8, 6, 1, 0.5, 12, 13);
    for (const z of [-7, -3, 1, 5, 9]) box(group, "#eee4d9", 10.45, 5, z, 0.15, 9, 0.22);
  } else if (name === "museo-regional") {
    building(20, 0, 18, 30, 9, "#cbbba4", "#675e55");
    for (const z of [-11, -6, -1, 4, 9]) {
      box(group, "#eadfcd", 10.8, 4, z, 0.5, 7.5, 0.45);
      box(group, "#66584d", 10.7, 2.2, z + 2.4, 0.08, 3.6, 2.2);
    }
    box(group, "#ded0bb", 13, 7, -13, 5, 14, 5);
  } else if (name === "culturas-populares") {
    building(17, 0, 12, 26, 6, "#d9c4aa", "#675b50");
    box(group, "#b57961", 10.8, 5.5, 0, 0.3, 0.4, 26);
    for (const z of [-9, -3, 3, 9]) box(group, "#8d634f", 10.7, 2.3, z, 0.12, 4, 1.8);
  } else if (name === "la-ruina") {
    building(20, 0, 19, 32, 8, "#b97761", "#566970");
    for (const z of [-12, -6, 0, 6, 12]) box(group, "#e0b39b", 10.3, 4, z, 0.3, 8, 0.35);
    box(group, "#a96f5b", 25, 10, -12, 3, 20, 3);
    box(group, "#d1b49c", 25, 20, -12, 3.5, 0.5, 3.5);
  } else if (name === "parque-madero") {
    park(-1);
    box(group, "#d9d3c5", -19, 0.4, 0, 7, 0.5, 7);
    for (const z of [-3, 3]) box(group, "#e5dfd0", -19, 2.5, z, 0.25, 4, 0.25);
    box(group, "#bd9e82", -19, 4.5, 0, 6, 0.3, 7);
  } else if (name === "centro-ecologico") {
    park(-1, "#b4ad86");
    for (const z of [-14, -5, 5, 14]) {
      box(group, "#78936b", -15, 2, z, 0.7, 4, 0.7);
      box(group, "#78936b", -15.6, 2.6, z, 1.4, 0.6, 0.6);
    }
    box(group, "#b7a58d", -9, 1.2, 0, 0.25, 2.4, 34);
  } else if (name === "carcamo") {
    park(-1, "#91a47f");
    box(group, "#e4d7c0", -18, 0.35, 0, 8, 0.2, 14);
    for (const z of [-5, 5]) box(group, "#8d9f9b", -18, 2, z, 0.25, 4, 0.25);
    box(group, "#d9e0db", -18, 4, 0, 6, 0.25, 12);
  } else if (name === "la-sauceda") {
    park(-1, "#91a883");
    box(group, "#84aeb1", -21, 0.34, 0, 12, 0.04, 19);
    palms(-1, [-12, 0, 12]);
  } else if (name === "estadio-sonora") {
    box(group, "#d6d5ca", 24, 2, 0, 24, 4, 38);
    for (let level = 0; level < 4; level++) {
      box(group, level % 2 ? "#db8b5d" : "#d5d7d1", 15 + level * 2, 4 + level * 1.2, 0, 2, 1.2, 36);
    }
    for (const z of [-16, 16]) {
      box(group, "#a6acaa", 11, 8, z, 0.4, 16, 0.4);
      box(group, "#eee8d4", 11, 16, z, 1.2, 0.6, 3);
    }
  } else if (name === "galerias") {
    building(21, 0, 20, 36, 8, "#dedcd2", "#77929c");
    box(group, "#b5c3c4", 10.7, 5, 0, 0.35, 6, 18);
    box(group, "#e8e4d9", 10.4, 8.5, 0, 1.5, 0.45, 20);
    palms(1, [-14, 0, 14]);
  }
}
