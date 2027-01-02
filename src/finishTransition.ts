import { podiumAt, podiumFade } from "./events";
import { seeded } from "./graphics";

// The first smoke is emitted in 3D at the tyre contact patches. As the
// camera enters the plume, layer translucent rolls of vapour over the lens.
export function finishTransition(parent: HTMLElement, burnout: boolean) {
  const cover = document.createElement("canvas");
  cover.className = "podiumTransition";
  cover.setAttribute("aria-hidden", "true");
  parent.append(cover);
  const ctx = cover.getContext("2d")!;
  const random = seeded(618);
  const vapour = Array.from({length: 42}, (_, i) => ({
    delay: i / 52,
    drift: random() - 0.5,
    y: random(),
    radius: 0.28 + 0.48 * random(),
    shade: Math.round(random() * 49 + 184),
  }));
  return (seconds: number, portrait: boolean) => {
    const after = seconds - podiumAt;
    if (after > 0.45) {
      cover.remove();
      return false;
    }
    if (!burnout) {
      cover.style.opacity = String(podiumFade(seconds));
      return true;
    }
    const t = seconds - 3.12;
    if (t < 0) return true;
    if (cover.width !== (portrait ? 180 : 320)) {
      cover.width = portrait ? 180 : 320;
      cover.height = portrait ? 320 : 180;
      cover.style.background = "transparent";
    }
    const w = cover.width, h = cover.height;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = `rgba(203,209,216,${Math.min(1, Math.max(0,(after+.66)/.55))})`;
    ctx.fillRect(0, 0, w, h);
    for (const p of vapour) {
      const age = t - p.delay;
      if (age <= 0) continue;
      const x = w * (.5 + p.drift * age);
      const y = h * (.78 - (.14 + .52 * p.y) * age);
      const radius = w * p.radius * (age + .08);
      const roll = ctx.createRadialGradient(x,y,0,x,y,radius);
      const rgb = p.shade + "," + (p.shade+5) + "," + (p.shade+11);
      roll.addColorStop(0, `rgba(${rgb},${Math.min(.54,age)})`);
      roll.addColorStop(1, `rgba(${rgb},0)`);
      ctx.fillStyle = roll;
      ctx.fillRect(x-radius,y-radius,radius*2,radius*2);
    }
    cover.style.opacity = String(Math.min(1, Math.max(0, 1-after/.45)));
    return true;
  };
}
