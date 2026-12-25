import { app } from "./main";
import { config, esc, download, builtins } from "./state";
import { tracks, Circuit, clamp } from "../sim/tracks";
import { grid, reset } from "../sim/physics";
import {
  parse,
  script,
  standard,
  terms,
  limits,
  move,
  demoAction,
  reward,
  type Params,
} from "../sim/learn";
import "./academy.css";
const lessons = [
  [
    "The agent",
    "An agent takes actions. The environment returns a new state and a reward. Change its target pace and watch the pedals.",
    "speed",
    "Which part decides how to drive?",
    "The agent",
    "The track",
    "The agent chooses controls. The road and the physics determine what happens next.",
  ],
  [
    "Observations",
    "Sensors turn the world into numbers. Fewer rays leave wider gaps in what the agent can see.",
    "rays",
    "What does one ray measure?",
    "An edge distance",
    "A lap time",
    "Each beam stops at a track edge or at the look-ahead limit.",
  ],
  [
    "Actions",
    "The car accepts steering, throttle and brake. Smooth steering can protect grip. A large penalty can discourage necessary turns.",
    "smooth",
    "Which value is an action?",
    "Brake pressure",
    "Track width",
    "A driver can change the brake command on the next step.",
  ],
  [
    "Rewards",
    "A reward scores a transition. Reduce progress to zero. A stationary car can now avoid costs without covering a metre.",
    "progress",
    "What rewards movement around the circuit?",
    "Forward progress",
    "Time standing still",
    "Progress is measured along the road, so a shortcut across the grass has a cost.",
  ],
  [
    "Episodes",
    "An episode is one trial between resets. Restart the car near a bend and shorten its view to see where a trial ends.",
    "horizon",
    "When is the last state of an episode?",
    "At termination or timeout",
    "Every time the gear changes",
    "Here an impact, a complete lap or the time limit resets the trial.",
  ],
  [
    "Policy",
    "The policy maps observations to controls. In Training, a neural actor uses two hidden layers to steer and choose a signed pedal. Its critic estimates future reward. Try adding steering noise. For the same bend you may get a different command.",
    "noise",
    "What does the policy output?",
    "An action or its distribution",
    "The track geometry",
    "A policy can be deterministic or sample an action.",
  ],
  [
    "Explore or exploit",
    "Exploration samples variations. Exploitation uses what works now. Try a large value, then return close to zero.",
    "explore",
    "What does more exploration do?",
    "Tries more varied actions",
    "Guarantees a win",
    "Uncertainty can uncover better actions, and can produce worse ones.",
  ],
  [
    "Value",
    "Value estimates the total discounted reward still ahead. Watch the estimate follow samples as the learning rate changes.",
    "rate",
    "What should a value estimate predict?",
    "Future discounted return",
    "Current gear",
    "A value estimate is a forecast. A single reward only scores the last transition.",
  ],
  [
    "PPO",
    "Proximal Policy Optimization limits the incentive to make very large changes. Compare a small update with an aggressive one. The preview demonstrates value updates. Training runs the clipped policy update.",
    "rate",
    "Why clip the policy objective?",
    "To limit the incentive for large changes",
    "To set a top speed",
    "Clipping modifies the training objective. It cannot guarantee a safe policy.",
  ],
  [
    "Reward traps",
    "Maximise speed with no edge or crash cost. Compare the score to actual laps completed. They can disagree.",
    "edge",
    "What exposes a poor reward?",
    "High scores with no finishes",
    "Every finish is clean",
    "Check results that the score leaves out, including departures and collisions.",
  ],
  [
    "Generalisation",
    "Try a preset on an oval. Keep it unchanged and select Monaco. Performance on an unseen track tests transfer.",
    "crash",
    "Which test best exposes overfitting?",
    "A held-out circuit",
    "Repeating the training start",
    "An unseen layout tests what the driver learned beyond one line.",
  ],
  [
    "Reality gap",
    "Road and sensor conditions change outside a simulator. Add noise, then compare steering and incidents under the same settings.",
    "noise",
    "What helps measure robustness?",
    "Testing a range of disturbances",
    "Only testing a perfect sensor",
    "Repeated trials under disturbances reveal fragile control.",
  ],
] as const;
export const $ = <T extends HTMLElement = HTMLElement>(s: string) =>
  app.querySelector<T>(s)!;
export function options(selected: number) {
  return tracks
    .slice(0, builtins)
    .map(
      (d, i) =>
        '<option value="' +
        i +
        '" ' +
        (i === selected ? "selected" : "") +
        ">" +
        esc(d.name) +
        "</option>",
    )
    .join("");
}
export function menu(tab: string) {
  return (
    '<div class="eduTabs">' +
    ["Lessons", "Training", "Models", "RC Studio"]
      .map(
        (name) =>
          '<button class="' +
          (tab === name ? "selected" : "") +
          '" data-ed="' +
          name +
          '">' +
          name +
          "</button>",
      )
      .join("") +
    "</div>"
  );
}
export function loadParams() {
  try {
    return parse(localStorage.apexProgram);
  } catch {
    return { ...standard };
  }
}
export async function academy() {
  const shell = document.createElement("section");
  shell.className = "edu";
  app.appendChild(shell);
  let dispose = () => {},
    version = 0;
  async function tab(name: string) {
    const v = ++version;
    dispose();
    shell.innerHTML = menu(name) + '<div id="workspace"></div>';
    shell.querySelectorAll<HTMLButtonElement>("[data-ed]").forEach((b) => {
      b.onclick = () => tab(b.dataset.ed!);
    });
    const target = shell.querySelector<HTMLElement>("#workspace")!;
    if (name === "Lessons") dispose = lesson(target);
    else {
      const render = await more(name);
      if (v === version && shell.isConnected) dispose = render(target);
    }
  }
  await tab("Lessons");
  return () => {
    version++;
    dispose();
  };
}
async function more(_name: string) {
  if (_name === "RC Studio") return (await import("./rc")).rc;
  if (_name === "Models") return (await import("./models")).models;
  return (await import("./training")).training;
}
function lesson(el: HTMLElement) {
  let ix = Number(localStorage.apexLesson) || 0,
    track = Math.min(config.track, builtins - 1),
    p = loadParams(),
    anim = 0;
  const done = new Set<number>(JSON.parse(localStorage.apexDone || "[]"));
  function render() {
    cancelAnimationFrame(anim);
    const [title, desc, key, q, right, wrong, why] = lessons[ix],
      k = key as keyof Params;
    const slider = (field: keyof Params) => {
      const [lo, hi, inc, label, hint] = limits[field];
      return (
        '<label class="knob"><span>' +
        label +
        "<output>" +
        p[field] +
        '</output></span><input type="range" data-param="' +
        field +
        '" min="' +
        lo +
        '" max="' +
        hi +
        '" step="' +
        inc +
        '" value="' +
        p[field] +
        '"><small>' +
        hint +
        "</small></label>"
      );
    };
    el.innerHTML =
      '<div class="eduHero"><div class="tag"><i class="slashes"></i>Driving school · ' +
      done.size +
      " / 12 complete</div><h2>" +
      title +
      "</h2><p>" +
      desc +
      '</p></div><div class="school"><aside><h3>Lessons</h3>' +
      lessons
        .map(
          ([n], i) =>
            '<button data-index="' +
            i +
            '" class="' +
            (ix === i ? "active" : "") +
            '"><small>' +
            String(i + 1).padStart(2, "0") +
            "</small>" +
            n +
            (done.has(i) ? " ✓" : "") +
            "</button>",
        )
        .join("") +
      '<button id="classroom">Classroom ↗</button></aside><div class="work"><div class="row"><select id="course">' +
      options(track) +
      '</select><button id="restart" class="secondary">Restart</button></div><canvas width="900" height="480" id="road"></canvas><div class="row data" id="stats"></div><canvas id="curve" width="900" height="90"></canvas><small>Reward per step · blue shows your best completed path in this preview</small><div id="quiz"><h3>' +
      q +
      "</h3>" +
      [right, wrong]
        .sort()
        .map(
          (s) =>
            '<button class="secondary" data-answer="' +
            (s === right) +
            '">' +
            s +
            "</button>",
        )
        .join("") +
      '<p id="answer"></p></div></div><div class="adjust"><h3>Tune the driver</h3><p>Live controller preview</p><select id="preset"><option value="">Choose a preset</option><option>Balanced</option><option>Speed first</option><option>Careful</option></select><div id="knobs">' +
      slider(k) +
      "<details><summary>All controls</summary>" +
      terms
        .filter((a) => a !== k)
        .map(slider)
        .join("") +
      '</details></div><details><summary>Code editor</summary><small>Enter one numeric assignment per line. The same settings power both views.</small><textarea id="program" spellcheck="false"></textarea><button class="secondary" id="apply">Apply code</button></details><p id="effect" role="status"></p><details><summary>Glossary</summary>' +
      lessons
        .map(([n, d]) => "<p><b>" + n + "</b> · " + d.split(".")[0] + ".</p>")
        .join("") +
      '</details><button class="primary" id="next">' +
      (ix === 11 ? "Start again" : "Next lesson") +
      " →</button></div></div>";
    const code = $<HTMLTextAreaElement>("#program");
    const sync = () => {
      code.value = script(p);
      localStorage.apexProgram = code.value;
    };
    sync();
    const choose = (i: number) => {
      localStorage.apexLesson = String(i);
      ix = i;
      render();
    };
    el.querySelectorAll<HTMLButtonElement>("[data-index]").forEach((b) => {
      b.onclick = () => choose(+b.dataset.index!);
    });
    $("#next").onclick = () => choose((ix + 1) % 12);
    el.querySelectorAll<HTMLButtonElement>("[data-answer]").forEach((b) => {
      b.onclick = () => {
        const ok = b.dataset.answer === "true";
        if (ok) {
          done.add(ix);
          localStorage.apexDone = JSON.stringify([...done]);
          $(".eduHero .tag").textContent =
            "Driving school · " + done.size + " / 12 complete";
        }
        $("#answer").textContent = (ok ? "Correct. " : "Try again. ") + why;
      };
    });
    $("#apply").onclick = () => {
      try {
        p = parse(code.value);
        render();
        $("#effect").textContent = "Code applied. The episode restarted.";
      } catch (e) {
        $("#effect").textContent = (e as Error).message;
      }
    };
    el.querySelectorAll<HTMLInputElement>("[data-param]").forEach((s) => {
      s.oninput = () => {
        const key = s.dataset.param as keyof Params;
        p[key] = +s.value;
        s.parentElement!.querySelector("output")!.textContent = s.value;
        sync();
        $("#effect").textContent = limits[key][3] + ". " + limits[key][4];
      };
    });
    $("#preset").onchange = (e) => {
      const n = (e.target as HTMLSelectElement).selectedIndex;
      p = {
        ...standard,
        ...(n === 2
          ? { speed: 3, crash: 0, edge: 0 }
          : n === 3
            ? { edge: 4, speed: 0, explore: 0.01 }
            : {}),
      };
      render();
    };
    $("#course").onchange = (e) => {
      track = +(e.target as HTMLSelectElement).value;
      render();
    };
    $("#restart").onclick = render;
    $("#classroom").onclick = () => classroom(ix, done, choose);
    const t = new Circuit(tracks[track]),
      c = grid(t),
      a = $<HTMLCanvasElement>("#road").getContext("2d")!,
      chart = $<HTMLCanvasElement>("#curve").getContext("2d")!;
    const start = () => {
      Object.assign(c, grid(t));
      if (ix !== 0) {
        c.s = Math.max(
          0,
          t.path.findIndex((pt) => Math.abs(pt.k) > 0.009) * t.spacing - 75,
        );
        reset(c, t);
        c.u = 28;
      }
    };
    start();
    let last = 0,
      steer = 0,
      value = 0,
      episode = 1,
      total = 0,
      best = Infinity,
      ghost: number[][] = [],
      trace: number[][] = [];
    const samples: number[] = [];
    function frame(now: number) {
      anim = requestAnimationFrame(frame);
      if (now - last < 31) return;
      last = now;
      const { beams, u } = demoAction(c, t, p),
        s = c.s;
      move(c, t, u);
      const r = reward(c, t, c.s - s, u, steer, p);
      steer = u.steer;
      value += p.rate * (r + 0.96 * value - value);
      total += r;
      samples.push(r);
      if (samples.length > 180) samples.shift();
      a.fillStyle = "#10171e";
      a.fillRect(0, 0, 900, 480);
      a.save();
      a.translate(450, 347);
      a.rotate(-Math.PI / 2 - c.yaw);
      a.scale(6, 6);
      a.translate(-c.x, -c.z);
      a.beginPath();
      for (let d = -85; d < 175; d += 2) {
        const pt = t.at(c.s + d);
        a.lineTo(pt.x, pt.z);
      }
      for (const [width, color] of [
        [t.data.width + 1, "#e4e8ea"],
        [t.data.width, "#323944"],
      ] as const) {
        a.lineWidth = width;
        a.strokeStyle = color;
        a.stroke();
      }
      a.setLineDash([3, 4]);
      a.lineWidth = 0.16;
      a.strokeStyle = "#8894a4";
      a.stroke();
      a.setLineDash([]);
      if (ghost.length) {
        a.beginPath();
        for (const [x, z] of ghost) a.lineTo(x, z);
        a.strokeStyle = "#59aafa";
        a.lineWidth = 0.42;
        a.stroke();
      }
      for (const b of beams) {
        a.beginPath();
        a.moveTo(c.x, c.z);
        a.lineTo(b.x, b.z);
        a.lineWidth = 0.2;
        a.strokeStyle = "#50e2bb";
        a.stroke();
        a.fillStyle = "#9effe8";
        a.fillRect(b.x - 0.33, b.z - 0.33, 0.66, 0.66);
      }
      a.translate(c.x, c.z);
      a.rotate(c.yaw);
      a.fillStyle = "#030409";
      for (const i of [-1, 1])
        for (const j of [-1, 1])
          a.fillRect(i * 1.6 - 0.5, j * 1.2 - 0.35, 1, 0.7);
      a.fillStyle = "#ff332a";
      a.fillRect(-2, -0.74, 3, 1.48);
      a.fillRect(0.9, -0.25, 1.8, 0.5);
      a.fillRect(-2.4, -1.28, 0.42, 2.56);
      a.fillRect(2.24, -1.28, 0.42, 2.56);
      a.restore();
      a.font = "600 22px Arial";
      a.fillStyle = r >= 0 ? "#62ebc1" : "#ff736d";
      a.fillText((r >= 0 ? "+" : "") + r.toFixed(2), 488, 331);
      a.fillStyle = "white";
      a.fillText(
        "EP " + episode + "    /    " + Math.round(c.u * 3.6) + " KM/H",
        24,
        39,
      );
      a.font = "18px Arial";
      a.fillText(
        "Sensor distances   " + beams.map((b) => b.d).join("  ") + " m",
        24,
        453,
      );
      $("#stats").textContent =
        "Steer " +
        u.steer.toFixed(2) +
        "    ·    Pedal " +
        (u.gas - u.brake).toFixed(2) +
        "    ·    Return " +
        total.toFixed(1) +
        "    ·    Value " +
        value.toFixed(2);
      chart.clearRect(0, 0, 900, 90);
      chart.beginPath();
      samples.forEach((r, i) => {
        chart.lineTo(i * 5, clamp(54 - 13 * r, 3, 88));
      });
      chart.strokeStyle = "#69e7bc";
      chart.lineWidth = 3;
      chart.stroke();
      trace.push([c.x, c.z]);
      if (c.lap || c.hit > 0 || c.tick > 120 * 225) {
        if (c.lap && c.tick < best && (episode > 1 || ix === 0)) {
          ghost = trace;
          best = c.tick;
        }
        trace = [];
        episode++;
        total = 0;
        Object.assign(c, grid(t));
        $("#effect").textContent =
          "Episode ended. Compare the next trial with a different setting.";
      }
    }
    anim = requestAnimationFrame(frame);
  }
  render();
  return () => cancelAnimationFrame(anim);
}
function classroom(ix: number, done: Set<number>, choose: (n: number) => void) {
  const out = document.createElement("dialog");
  out.className = "classDialog";
  document.body.appendChild(out);
  const code =
    "AL" +
    (ix + 1).toString().padStart(2, "0") +
    "-" +
    Math.floor(Math.random() * 9000 + 1000);
  out.innerHTML =
    '<h2>Classroom</h2><p>Teachers share the code below for this lesson. Learners enter it and return an anonymous progress file. Load files together to view class totals.</p><input maxlength="9" aria-label="Class code" value="' +
    (localStorage.apexClass || code) +
    '"><div class="actions"><button class="secondary">Join</button><button class="secondary">Export progress</button></div><p>Teacher dashboard</p><input type="file" multiple accept=".json"><p id="summary"></p><button class="primary">Close</button>';
  const [join, send, close] = out.querySelectorAll("button"),
    [id, files] = out.querySelectorAll("input");
  const msg = out.querySelector("p#summary")!;
  const valid = () => /^AL(0[1-9]|1[0-2])-\d{4}$/.test(id.value);
  join.onclick = () => {
    if (!valid()) {
      msg.textContent = "Check the lesson code.";
      return;
    }
    localStorage.apexClass = id.value;
    choose(+id.value.slice(2, 4) - 1);
    out.close();
  };
  send.onclick = () => {
    if (valid())
      download(
        "progress.json",
        JSON.stringify({ code: id.value, done: [...done] }),
      );
  };
  files.onchange = async () => {
    let n = 0,
      pass = 0;
    for (const f of Array.from(files.files || []).slice(0, 100))
      try {
        if (f.size > 4096) continue;
        const d = JSON.parse(await f.text());
        if (d.code === id.value && Array.isArray(d.done)) {
          n++;
          if (d.done.includes(+id.value.slice(2, 4) - 1)) pass++;
        }
      } catch {}
    msg.textContent =
      pass + " of " + n + " matching submissions completed this lesson.";
  };
  close.onclick = () => out.close();
  out.onclose = () => out.remove();
  out.showModal();
}
