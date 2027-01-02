import { createServer } from "node:http";
import { networkInterfaces } from "node:os";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { rooms } from "./rooms";
import { assetType, acceptsGzip } from "./assets";
import { webOrigin } from "../shared/hosting";
const root = fileURLToPath(new URL("../dist/", import.meta.url));
const port = Number(process.env.PORT || 4173);
const lan = process.argv.includes("--lan");
const host = lan ? "0.0.0.0" : process.env.HOST || "127.0.0.1";
const origins = (process.env.ROOM_ORIGINS || "")
  .split(",")
  .filter((s) => s.trim())
  .map(webOrigin);
if (process.env.RENDER_EXTERNAL_URL)
  origins.push(webOrigin(process.env.RENDER_EXTERNAL_URL));
function capacity(name: string, fallback: number) {
  const value = Number(process.env[name] ?? fallback);
  if (!Number.isInteger(value) || value < 1 || value > 100)
    throw Error(name + " must be an integer from 1 to 100.");
  return value;
}
const server = createServer(async (req, res) => {
  const path = (req.url || "/").split("?")[0];
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("X-Content-Type-Options", "nosniff");
  if (path === "/health" && ["HEAD", "GET"].includes(req.method || "")) {
    res
      .writeHead(200, {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
      })
      .end(JSON.stringify({ ok: true }));
    return;
  }
  const file = path === "/" ? "index.html" : path.slice(1);
  const type = assetType(file);
  if (!["HEAD", "GET"].includes(req.method || "") || !type) {
    res.writeHead(404).end();
    return;
  }
  try {
    const encoded =
      file.startsWith("assets/") && acceptsGzip(req.headers["accept-encoding"])
        ? await readFile(root + file + ".gz").catch(() => null)
        : null;
    const data = encoded ?? (await readFile(root + file));
    res.writeHead(200, {
      "Content-Type": type,
      "Content-Length": data.length,
      Vary: "Accept-Encoding",
      ...(encoded ? { "Content-Encoding": "gzip" } : {}),
      "Cache-Control": file.startsWith("assets/")
        ? "public, max-age=31536000, immutable"
        : "no-cache",
    });
    res.end(data);
  } catch {
    res.writeHead(404).end();
  }
});
const ws = rooms(server, undefined, {
  origins,
  maxRooms: capacity("MAX_ROOMS", 32),
  maxNeural: capacity("MAX_NEURAL_DRIVERS", 8),
  standalone: true,
});
for (const signal of ["SIGINT", "SIGTERM"]) {
  process.once(signal, () => {
    server.close();
    for (const client of ws.clients) client.close(1001, "Server restarting");
    setTimeout(() => {
      for (const client of ws.clients) client.terminate();
    }, 3000).unref();
  });
}
server.listen(port, host, () => {
  console.log("ApexLab listening on " + host + ":" + port);
  if (lan)
    for (const entries of Object.values(networkInterfaces()))
      for (const addr of entries || [])
        if (!addr.internal && addr.family === "IPv4")
          console.log("LAN  http://" + addr.address + ":" + port + "/");
});
