import { defineConfig } from "vite";
import type { Server } from "node:http";
import { rooms } from "./server/rooms";
export default defineConfig({
  build: {
    rollupOptions: { input: ["index.html", "adapter.html", "mock.html"] },
  },
  worker: { format: "es" },
  server: { watch: { ignored: ["**/.venv/**", "**/artifacts/**"] } },
  optimizeDeps: {
    include: [
      "three",
      "three/examples/jsm/environments/RoomEnvironment.js",
      "three/examples/jsm/utils/BufferGeometryUtils.js",
    ],
  },
  plugins: [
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
