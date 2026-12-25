import { app, go, btn, notice } from "./main";
import { config, download, save } from "./state";
import { layout, validate, Circuit, tracks } from "../sim/tracks";
export function editor() {
  app.insertAdjacentHTML(
    "beforeend",
    `<section class="page"><div class="row"><h2>Circuit Editor</h2>${btn("Circuits", "Back")}</div><div class="split"><div><svg class="editor" viewBox="0 0 1200 800"></svg><p>Click to place points. Drag to move them. Select a point twice to set the start. The route closes automatically.</p><p id="status"></p></div>
 <div class="panel"><label class="field">Name<input id="name" maxlength="26" value="My Circuit"></label>
 <label class="field">Width (m)<input type="number" min="10" max="24" id="width" value="16"></label>
 <label class="field">Kerb (m)<input type="number" step=".1" id="kerb" value="1"></label>
 <label class="field">Checkpoints (%)<input id="cp" value="33,67"></label>
 <label class="field">Surface<select id="surface"><option>tarmac</option><option>wet</option></select></label>
 <div class="actions"><button id="undo" class="secondary">Undo point</button><button id="blank" class="secondary">Clear</button>
 <button id="save" class="primary">Save &amp; select</button></div>
 <div class="actions"><button id="import" class="secondary">Import</button><button id="export" class="secondary">Export</button><button id="share" class="secondary">Copy link</button></div><input id="file" hidden type="file" accept=".json"></div></div></section>`,
  );
  const $ = (id: string) => document.getElementById(id) as HTMLInputElement;
  const canvas = app.querySelector<SVGSVGElement>(".editor")!;
  let d = layout("My Circuit", "Custom", []),
    drag = -1,
    selected = -1;
  function render() {
    d.name = $("name").value.trim();
    d.width = +$("width").value;
    d.kerb = +$("kerb").value;
    d.checkpoints = $("cp")
      .value.split(",")
      .map((x) => +x / 100);
    d.surface = $("surface").value as "wet" | "tarmac";
    let body = "";
    if (d.points.length >= 3) {
      const t = new Circuit(d);
      body =
        '<polygon points="' +
        t.path.map((p) => 600 + p.x + "," + (400 + p.z)).join(" ") +
        '" fill="none" stroke="#bec6d5" stroke-width="' +
        d.width +
        '"/>';
      for (const f of d.checkpoints.filter((v) => v > 0 && v < 1)) {
        const p = t.at(f * t.length);
        body +=
          '<circle cx="' +
          (600 + p.x) +
          '" cy="' +
          (400 + p.z) +
          '" r="10" fill="#ffd552"/>';
      }
    }
    canvas.innerHTML =
      body +
      d.points
        .map(
          ([x, z], i) =>
            `<circle data-i="${i}" cx="${x + 600}" cy="${z + 400}" r="12" fill="${i === d.start ? "#ff3027" : "#222"}" stroke="white" stroke-width="3"/>`,
        )
        .join("");
    try {
      const t = validate(d);
      $("status").textContent = "Valid layout · " + Math.round(t.length) + " m";
      $("status").className = "";
    } catch (e) {
      $("status").className = "error";
      $("status").textContent = (e as Error).message;
    }
  }
  canvas.onpointerdown = (e) => {
    const idx = (e.target as SVGElement).dataset.i;
    if (idx === undefined) {
      if (d.points.length === 48) return;
      drag = d.points.push([0, 0]) - 1;
    } else {
      drag = +idx;
      if (selected === drag) d.start = drag;
    }
    selected = drag;
    canvas.setPointerCapture(e.pointerId);
    move(e);
  };
  function move(e: PointerEvent) {
    if (drag < 0) return;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(
      canvas.getScreenCTM()!.inverse(),
    );
    d.points[drag] = [Math.round(p.x) - 600, Math.round(p.y) - 400];
    render();
  }
  canvas.onpointermove = move;
  canvas.onlostpointercapture = () => (drag = -1);
  app.querySelector<HTMLElement>(".panel")!.oninput = render;
  $("undo").onclick = () => {
    d.points.pop();
    if (d.start >= d.points.length) d.start = 0;
    render();
  };
  $("blank").onclick = () => {
    d.points = [];
    d.start = 0;
    render();
  };
  $("import").onclick = () => $("file").click();
  $("file").onchange = async () => {
    try {
      const f = $("file").files![0];
      if (!f || f.size > 8192) throw Error();
      d = validate(JSON.parse(await f.text())).data;
      $("name").value = d.name;
      $("width").value = "" + d.width;
      $("kerb").value = "" + d.kerb;
      $("surface").value = d.surface;
      $("cp").value = d.checkpoints.map((c) => c * 100).join(",");
      render();
    } catch {
      notice("Choose a valid circuit JSON file under 8 KB.");
    }
  };
  for (const action of ["save", "export", "share"])
    $(action).onclick = async () => {
      try {
        validate(d);
        const raw = JSON.stringify(d);
        if (action === "export") download("circuit.json", raw);
        else if (action === "share") {
          await navigator.clipboard.writeText(
            location.origin +
              location.pathname +
              "#circuit=" +
              encodeURIComponent(raw),
          );
          notice("Circuit link copied");
        } else {
          config.track = tracks.push(d) - 1;
          save();
          go("Race");
        }
      } catch (e) {
        notice((e as Error).message);
      }
    };
  render();
}
