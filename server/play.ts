import { createServer } from "node:http";
import { networkInterfaces } from "node:os";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { rooms } from "./rooms";
const root = fileURLToPath(new URL("../dist/", import.meta.url));
const port = Number(process.env.PORT || 4173);
const types: Record<string, string> = {
  html: "text/html; charset=utf-8",
  webp: "image/webp",
  js: "text/javascript; charset=utf-8",
  css: "text/css; charset=utf-8",
  svg: "image/svg+xml",
};
const server = createServer(async (req, res) => {
  const path = (req.url || "/").split("?")[0];
  const file = path === "/" ? "index.html" : path.slice(1);
  const type = types[file.split(".").pop()!];
  if (
    !["HEAD", "GET"].includes(req.method || "") ||
    !/^(assets\/)?[A-Za-z0-9_-]+\.[a-z0-9]+$/.test(file) ||
    !type
  ) {
    res.writeHead(404).end();
    return;
  }
  try {
    const data = await readFile(root + file);
    res.writeHead(200, {
      "Content-Type": type,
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
