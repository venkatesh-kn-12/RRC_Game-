import { chromium } from "playwright";
import { writeFileSync } from "node:fs";
const browser = await chromium.launch({ channel: "chrome" });
const p = await browser.newPage({ viewport: { width: 1640, height: 1040 } });
try {
  await p.goto(process.env.APEX_URL || "http://localhost:5173");
  await p.click("[data-go=Academy]");
  await p.click('[data-ed="RC Studio"]');
  await p.click("#assembly");
  const output = await p.evaluate(async () => {
    const canvas = document.querySelector(
      "#viewer canvas",
    ) as HTMLCanvasElement;
    const rec = new MediaRecorder(canvas.captureStream(24), {
      mimeType: "video/webm;codecs=vp8",
      videoBitsPerSecond: 2300000,
    });
    const chunks: Blob[] = [];
    rec.ondataavailable = (e) => chunks.push(e.data);
    const data = new Promise<string>(
      (resolve) =>
        (rec.onstop = () => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result).split(",")[1]);
          reader.readAsDataURL(new Blob(chunks, { type: "video/webm" }));
        }),
    );
    rec.start();
    await new Promise((r) => setTimeout(r, 8100));
    rec.stop();
    return data;
  });
  const bytes = Buffer.from(output, "base64");
  if (bytes.length < 40000) throw Error("Missing frames");
  writeFileSync("hardware/assembly.webm", bytes);
  console.log(bytes.length, "bytes");
} finally {
  await browser.close();
}
