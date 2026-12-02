import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { build } from "vite";

test("AdSense is included in the web build but not the Android build", async () => {
  const directory = await mkdtemp(join(tmpdir(), "bachenora-adsense-"));
  try {
    for (const mode of ["production", "android"]) {
      const outDir = join(directory, mode);
      await build({ mode, logLevel: "silent", build: { outDir } });
      const html = await readFile(join(outDir, "index.html"), "utf8");
      const privacy = await readFile(join(outDir, "privacidad.html"), "utf8");
      const head = html.match(/<head>([\s\S]*?)<\/head>/)?.[1];
      assert.ok(head);
      assert.match(html, /href="https:\/\/bachenora\.com\/privacidad\.html"/);
      assert.match(html, /href="https:\/\/bachenora\.com\/privacidad\.html#eliminar-datos"/);
      assert.match(privacy, /id="eliminar-datos"/);
      if (mode === "production") {
        assert.match(head, /<script async src="https:\/\/pagead2\.googlesyndication\.com\/pagead\/js\/adsbygoogle\.js\?client=ca-pub-6116552089573013" crossorigin="anonymous"><\/script>/);
      } else {
        assert.doesNotMatch(html, /googlesyndication\.com|ca-pub-6116552089573013/);
      }
    }
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
