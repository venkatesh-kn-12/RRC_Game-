import type { Car, Contacts } from "./physics";
import type { Circuit } from "./tracks";

// Short-lived gravel fragments from a strike, independent of car damage.
// The race client owns this cosmetic pool. It never feeds back into physics.
export function fragments(contacts: Contacts, track: Circuit) {
  const pool = Array.from({ length: 24 }, () => ({
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    s: 0,
    life: 0,
  }));
  let previousHit = 0,
    acc = 0;
  return (car: Car, dt: number) => {
    if (car.hit > previousHit && car.hit > 0.7) {
      for (const [i, p] of pool.entries()) {
        const a = i * 2.4;
        p.s = car.s;
        p.x = car.x + Math.cos(a) * 0.65;
        p.y = 0.27;
        p.z = car.z + Math.sin(a) * 0.65;
        p.vx = Math.cos(a) * 4 + car.u * 0.25 * Math.cos(car.yaw);
        p.vz = Math.sin(a) * 4 + car.u * 0.25 * Math.sin(car.yaw);
        p.vy = 1 + (i % 7) * 0.46;
        p.life = 0.58 + (i % 6) * 0.09;
      }
    }
    previousHit = car.hit;
    const h = 1 / 120;
    acc += Math.min(0.1, dt);
    for (; acc >= h; acc -= h)
      for (const p of pool) {
        if (p.life <= 0) continue;
        p.life -= h;
        p.vy -= 9.81 * h;
        p.x += p.vx * h;
        p.y += p.vy * h;
        p.z += p.vz * h;
        const n = contacts.debris(track, p.s, p.x, p.y, p.z);
        if (!n) continue;
        const speed = Math.min(0, n.x * p.vx + n.y * p.vy + n.z * p.vz) * 1.37;
        p.vx -= speed * n.x;
        p.vy -= speed * n.y;
        p.vz -= speed * n.z;
        if (n.y) p.y = 0.022;
      }
    return pool;
  };
}
