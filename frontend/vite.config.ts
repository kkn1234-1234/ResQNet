import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import fs from "node:fs";
import { createHash } from "node:crypto";
const proxy = {
  "/api": "http://127.0.0.1:8043",
  "/events": { target: "ws://127.0.0.1:8043", ws: true },
};
export default defineConfig({
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes("node_modules")) {
            if (/recharts|d3-|victory-vendor|redux/.test(id)) return "charts";
            if (id.includes("leaflet")) return "maps";
            if (id.includes("jsqr")) return "qr";
            if (id.includes("react") && !id.includes("lucide")) return "react";
          }
        },
      },
    },
  },
  plugins: [
    react(),
    {
      name: "precache",
      apply: "build",
      closeBundle() {
        const entries = [
          "/",
          "/mark.svg",
          "/district.svg",
          "/region.svg",
          "/app.webmanifest",
          ...fs.readdirSync("dist/assets").map((f) => "/assets/" + f),
        ];
        const hash = createHash("sha256")
          .update(
            entries
              .map((f) =>
                fs
                  .readFileSync("dist" + (f === "/" ? "/index.html" : f))
                  .toString("base64"),
              )
              .join(""),
          )
          .digest("hex")
          .slice(0, 12);
        fs.writeFileSync(
          "dist/sw.js",
          "const CACHE='resq-" +
            hash +
            "',FILES=" +
            JSON.stringify(entries) +
            ";" +
            fs.readFileSync("worker.js", "utf8"),
        );
      },
    },
  ],
  server: { host: "127.0.0.1", port: 5174, strictPort: true, proxy },
  preview: { host: "127.0.0.1", port: 5174, strictPort: true, proxy },
});
