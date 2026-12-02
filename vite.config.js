import { defineConfig } from "vite";

export default defineConfig(({ mode }) => ({
  plugins: [{
    name: "adsense-web-only",
    transformIndexHtml() {
      if (mode === "android") return [];
      return [{
        tag: "script",
        attrs: {
          async: true,
          src: "https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-6116552089573013",
          crossorigin: "anonymous",
        },
        injectTo: "head",
      }];
    },
  }],
}));
