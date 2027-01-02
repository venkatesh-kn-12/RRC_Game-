import * as T from "three";
import { config } from "./state";
import { garageBeat } from "./garageDirection";

// One download per orientation per visit. Keep the original compressed data
// for restarts and release each decoder and GPU texture as soon as we cut away.
const clips = new Map<boolean, Promise<Blob | undefined>>();
export function warmGrid(phone = innerHeight > innerWidth) {
  let task = clips.get(phone);
  if (!task) {
    task = fetch(phone ? "/grid-phone.mp4" : "/grid-wide.mp4", { priority: "low" })
      .then((res) => res.ok ? res.blob() : undefined)
      .catch(() => undefined);
    clips.set(phone, task);
  }
  return task;
}

// Decode a first frame alongside graphics preparation. An unsupported codec
// or slow connection selects the live cut once, before playback starts.
export function prepareGrid(phone = innerHeight > innerWidth) {
  const video = document.createElement("video");
  video.playsInline = true;
  video.muted = true;
  video.preload = "auto";
  let url = "", closed = false;
  const dispose = () => {
    if (closed) return;
    closed = true;
    video.pause();
    video.removeAttribute("src");
    video.load();
    if (url) URL.revokeObjectURL(url);
  };
  const ready = new Promise<boolean>((resolve) => {
    const finish = (ok: boolean) => {
      clearTimeout(timeout);
      video.onloadeddata = video.onerror = null;
      if (!ok) dispose();
      resolve(ok && !closed);
    };
    const timeout = window.setTimeout(() => finish(false), 3000);
    video.onloadeddata = () => finish(true);
    video.onerror = () => finish(false);
    void warmGrid(phone).then((blob) => {
      if (!blob || closed) return finish(false);
      url = URL.createObjectURL(blob);
      video.src = url;
    });
  });
  return { video, phone, ready, dispose, get closed() { return closed; } };
}

export function gridFilm(paint: T.Color, source: ReturnType<typeof prepareGrid>) {
  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const color = paint.clone().convertLinearToSRGB();
  const original = new T.Color(1, 0, 0);
  let seed = 0;
  for (const ch of config.driver) seed = (Math.imul(seed, 31) + ch.charCodeAt(0)) >>> 0;
  const helmet = color.clone().lerp(new T.Color([0x476dc9, 0xffd29d, 0x49cbba, 0xff5887][seed % 4]), 0.16);
  const grade = config.weather === "Night" ? [0.76, 0.83, 1] :
    config.weather === "Rain" ? [0.87, 0.94, 1] :
    config.weather === "Sunset" ? [1, 0.9, 0.78] : [1, 1, 1];
  const material = new T.ShaderMaterial({
    depthTest: false, depthWrite: false,
    uniforms: {
      film: { value: null as T.VideoTexture | null },
      gate: { value: new T.Vector2() },
      paint: { value: color },
      grade: { value: new T.Vector3(...grade) },
    },
    // Video arrives in display space. Preserve neutral reflections and
    // substitute the session palette only where the red paint dominates.
    vertexShader: `varying vec2 v;
      uniform vec2 gate;
      void main(){v=(uv-0.5)*gate+0.5; gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader: `uniform sampler2D film;
      uniform vec3 paint,grade;
      varying vec2 v;
      void main(){
        if(any(lessThan(v,vec2(0.))) || any(greaterThan(v,vec2(1.)))){
          gl_FragColor=vec4(.012,.016,.028,1.);
          return;
        }
        vec3 c=texture2D(film,v).rgb;
        float red=max(0.,c.r-max(c.g,c.b));
        gl_FragColor=vec4((c+red*(paint-vec3(1.,0.,0.)))*grade,1.);
      }`,
  });
  const plane = new T.PlaneGeometry(2, 2);
  scene.add(new T.Mesh(plane, material));
  let active = true, ready = true;
  return {
    draw(renderer: T.WebGLRenderer, aspect: number, elapsed: number) {
      if (!active || source.closed) return false;
      if (source.phone !== (aspect < 1)) {
        source.dispose();
        material.uniforms.film.value?.dispose();
        material.uniforms.film.value = null;
        ready = false;
        const next = prepareGrid(aspect < 1);
        source = next;
        void next.ready.then(ok => { if (source === next) ready = ok; });
      }
      const { video, dispose } = source;
      if (!ready || video.error || video.readyState < 2 || video.seeking) return false;
      if (!material.uniforms.film.value) {
        material.uniforms.film.value = new T.VideoTexture(video);
        video.play().catch(dispose);
      }
      if (Math.abs(video.currentTime - elapsed) > 0.32) {
        video.currentTime = elapsed;
        return false;
      }
      // Fit the whole frame, including front tyres on tall phones.
      const ratio = aspect * video.videoHeight / video.videoWidth;
      material.uniforms.gate.value.set(Math.max(1, ratio), Math.max(1, 1 / ratio));
      const shot = garageBeat(elapsed).shot.clip;
      material.uniforms.paint.value = shot === "crowd" ? original : shot === "visor" ? helmet : color;
      renderer.render(scene, camera);
      return true;
    },
    dispose() {
      if (!active) return;
      active = false;
      source.dispose();
      material.uniforms.film.value?.dispose();
      plane.dispose();
      material.dispose();
    },
  };
}
