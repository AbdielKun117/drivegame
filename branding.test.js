import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { inflateSync } from "node:zlib";

test("the app manifest and menu reference valid icons in the requested sizes", async () => {
  const manifest = JSON.parse(await readFile(new URL("./public/manifest.webmanifest", import.meta.url), "utf8"));
  const html = await readFile(new URL("./index.html", import.meta.url), "utf8");
  assert.equal(manifest.name, "Bachenora");
  assert.equal(manifest.display, "standalone");
  assert.match(html, /rel="manifest" href="manifest\.webmanifest"/);
  assert.match(html, /class="menu-logo" src="icons\/icon-512\.png" alt="Bachenora"/);
  assert.match(html, /rel="apple-touch-icon" sizes="180x180" href="icons\/icon-180\.png"/);
  assert.deepEqual(manifest.icons.map(icon => icon.sizes), ["192x192", "512x512"]);
  for (const [file, size] of [["icon-180.png", 180], ["icon-192.png", 192], ["icon-512.png", 512]]) {
    const image = await readFile(new URL(`./public/icons/${file}`, import.meta.url));
    assert.equal(image.subarray(0, 8).toString("hex"), "89504e470d0a1a0a");
    assert.equal(image.readUInt32BE(16), size);
    assert.equal(image.readUInt32BE(20), size);
    assert.equal(image[25], 6);
    const data = [];
    for (let offset = 8; offset < image.length;) {
      const length = image.readUInt32BE(offset);
      const type = image.toString("ascii", offset + 4, offset + 8);
      if (type === "IDAT") data.push(image.subarray(offset + 8, offset + 8 + length));
      offset += length + 12;
    }
    assert.equal(inflateSync(Buffer.concat(data))[4], 0);
  }
  for (const icon of manifest.icons) {
    assert.equal(icon.src, `icons/icon-${icon.sizes.split("x")[0]}.png`);
    assert.equal(icon.type, "image/png");
  }
});

test("shared links provide a game description and an absolute logo URL", async () => {
  const html = await readFile(new URL("./index.html", import.meta.url), "utf8");
  const description = "¡Pon a prueba tu habilidad de conducción!";
  for (const tag of ["name=\"description\"", "property=\"og:description\"", "name=\"twitter:description\""]) {
    assert.ok(html.includes(`<meta ${tag} content="${description}">`));
  }
  assert.match(html, /<meta property="og:title" content="Bachenora">/);
  assert.match(html, /<meta property="og:url" content="https:\/\/bachenora\.com\/">/);
  for (const tag of ["property=\"og:image\"", "name=\"twitter:image\""]) {
    assert.ok(html.includes(`<meta ${tag} content="https://bachenora.com/icons/icon-512.png">`));
  }
});
