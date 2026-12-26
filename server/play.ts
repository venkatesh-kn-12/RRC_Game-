import { createServer } from "node:http";
import { networkInterfaces } from "node:os";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { rooms } from "./rooms";
import { assetType, acceptsGzip } from "./assets";
const root = fileURLToPath(new URL("../dist/", import.meta.url));
const port = Number(process.env.PORT || 4173);
const server = createServer(async (req, res) => {
  const path = (req.url || "/").split("?")[0];
  if (path === "/health" && req.method === "GET") {
    res
      .writeHead(200, { "Content-Type": "application/json" })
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
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": file.startsWith("assets/")
        ? "max-age=86400"
        : "no-cache",
    });
    res.end(data);
  } catch {
    res.writeHead(404).end();
  }
});
rooms(server);
const lan = process.argv.includes("--lan");
server.listen(port, lan ? "0.0.0.0" : "127.0.0.1", () => {
  console.log("ApexLab  http://127.0.0.1:" + port + "/");
  if (lan)
    for (const entries of Object.values(networkInterfaces()))
      for (const addr of entries || [])
        if (!addr.internal && addr.family === "IPv4")
          console.log("LAN  http://" + addr.address + ":" + port + "/");
});
