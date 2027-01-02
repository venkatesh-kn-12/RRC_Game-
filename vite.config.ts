import { defineConfig } from "vite";
import type { Server } from "node:http";
import { loadEnv } from "vite";
import { webOrigin } from "./shared/hosting";
import { rooms } from "./server/rooms";
export default defineConfig({
  build: {
    rollupOptions: { input: ["index.html", "adapter.html", "mock.html"] },
  },
  worker: { format: "es" },
  server: { watch: { ignored: ["**/.venv/**", "**/artifacts/**"] } },
  optimizeDeps: {
    include: [
      // The inference worker is lazy. Discovering it mid-test reloads Vite's client.
      "onnxruntime-web/wasm",
      "three",
      "jolt-physics",
      "three/examples/jsm/loaders/GLTFLoader.js",
      "three/examples/jsm/loaders/KTX2Loader.js",
      "three/examples/jsm/libs/meshopt_decoder.module.js",
      "three/examples/jsm/environments/RoomEnvironment.js",
      "three/examples/jsm/loaders/HDRLoader.js",
      "three/examples/jsm/postprocessing/Pass.js",
      "three/examples/jsm/utils/BufferGeometryUtils.js",
    ],
  },
  plugins: [
    {
      name: "check-room-host",
      apply: "build",
      config(_, { mode }) {
        const host = loadEnv(
          mode,
          process.cwd(),
          "VITE_",
        ).VITE_ROOM_SERVER?.trim();
        if (host) webOrigin(host);
        if (process.env.VERCEL === "1" && !host?.startsWith("https://"))
          throw Error(
            "Set VITE_ROOM_SERVER to your HTTPS room service before building on Vercel.",
          );
      },
    },
    {
      name: "apex-rooms",
      configureServer(server) {
        if (server.httpServer) rooms(server.httpServer as Server);
      },
      configurePreviewServer(server) {
        if (server.httpServer) rooms(server.httpServer as Server);
      },
    },
  ],
});
