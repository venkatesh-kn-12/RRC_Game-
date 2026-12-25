import * as T from "three";
import { type RC } from "../sim/rc";
export function viewer(el: HTMLElement, p: RC) {
  const renderer = new T.WebGLRenderer({ alpha: true, antialias: true });
  el.append(renderer.domElement);
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(31, 1, 1, 3000);
  const key = new T.DirectionalLight("#ffe9d4", 3.6);
  key.position.set(100, 180, 200);
  scene.add(key, new T.HemisphereLight(0xe2f3ff, 0x9999aa, 1.7));
  let a = 0.78,
    spread = 0,
    raf = 0,
    play = false;
  const items: T.Mesh[] = [];
  const part = (
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: string,
    k = 0,
    round = false,
  ) => {
    const mesh = new T.Mesh(
      round ? new T.CylinderGeometry(w, w, h, 32) : new T.BoxGeometry(w, h, d),
      new T.MeshStandardMaterial({ color, metalness: 0.32, roughness: 0.38 }),
    );
    if (round) mesh.rotation.x = Math.PI / 2;
    mesh.position.set(x, y, z);
    mesh.userData = { k, y };
    items.push(mesh);
    scene.add(mesh);
  };
  const s = p.width,
    l = p.wheelbase;
  part(0, 0, 0, l + 18, 4, s * 0.63, "#525565");
  for (const i of [-1, 1]) {
    part((l * i) / 2, 0, 0, 10, 10, s * 0.84, "#9caaba");
    for (const j of [-1, 1]) {
      part(
        (i * l) / 2,
        0,
        j * s * 0.43,
        Math.min(30, l * 0.23),
        s * 0.14,
        0,
        "#141415",
        0,
        true,
      );
      part(
        (i * l) / 2,
        0,
        j * s * 0.43,
        Math.min(18, l * 0.14),
        s * 0.145,
        0,
        "#747985",
        0,
        true,
      );
      part((i * l) / 2, 0, j * s * 0.43, 6, s * 0.15, 0, "#e43726", 0, true);
    }
  }
  part(-0.18 * l, 16, 0, l * 0.38, 27, s * 0.44, "#b8271c", 1);
  part(0.23 * l, 12, 0, l * 0.25, 20, s * 0.34, "#242e3a", 1);
  part(0, 40, 0, l * 0.4, 4, s * 0.49, "#187860", 2);
  for (let i = -2; i <= 2; i++)
    part(i * l * 0.06, 45, 0, 4, 7, s * 0.12, "#10151c", 2);
  part(0.43 * l, 30, 0, 13, 19, 48, "#373c49", 2);
  for (let i of [-1, 1]) part(0.43 * l + 7, 32, i * 13, 6, 9, 10, "#62c6ed", 2);
  const canvas = renderer.domElement;
  canvas.style.touchAction = "none";
  canvas.onpointerdown = (e) => canvas.setPointerCapture(e.pointerId);
  canvas.onpointermove = (e) => {
    if (canvas.hasPointerCapture(e.pointerId)) a += e.movementX * 0.014;
  };
  const animate = () => {
    const w = el.clientWidth,
      h = Math.round(w * 0.55);
    if (canvas.width !== w) {
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    }
    if (play) {
      a += 0.009;
      spread = 0.5 + 0.5 * Math.sin(performance.now() * 0.0015);
    }
    const r = Math.max(l * 2.35, s * 2.42);
    camera.position.set(Math.sin(a) * r, r * 0.62, Math.cos(a) * r);
    camera.lookAt(0, 22 + spread * 25, 0);
    for (const item of items)
      item.position.y = item.userData.y + item.userData.k * spread * 31;
    renderer.render(scene, camera);
    raf = requestAnimationFrame(animate);
  };
  animate();
  return {
    toggle() {
      play = !play;
    },
    destroy() {
      cancelAnimationFrame(raf);
      for (const item of items) {
        item.geometry.dispose();
        (item.material as T.Material).dispose();
      }
      renderer.dispose();
      canvas.remove();
    },
  };
}
