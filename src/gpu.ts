import * as T from "three";
import { FullScreenQuad } from "three/examples/jsm/postprocessing/Pass.js";
import { eveningSun } from "./sunset";
import { shadowGrid } from "./shadowGrid";
import { carCasterLayer } from "./carShadow";
import type { TyreSmoke } from "./tyreSmoke";
import {
  chooseLevel,
  profile,
  levels,
  type Level,
  type Graphics,
} from "./graphics";
import type { Settings } from "./state";

export function isPhone() {
  return (
    matchMedia("(any-pointer:coarse)").matches &&
    Math.min(screen.width, screen.height) <= 960
  );
}
let learned: Level | undefined;
export async function selectGraphics(
  renderer: T.WebGLRenderer,
  cfg: Settings,
  box: HTMLElement | null,
) {
  const phone = isPhone();
  if (cfg.quality !== "Auto") return profile(cfg, "Low", phone);
  if (!learned) {
    const text = box?.querySelector("span");
    if (text) text.textContent = "Checking graphics speed…";
    // Isolated fill and shading probe before fetching any optional art. Use
    // one blocking pixel only at load time so deferred GPU work is counted.
    const mat = new T.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      uniforms: { phase: { value: 0 } },
      vertexShader: "void main(){gl_Position=vec4(position.xy,0.,1.);}",
      fragmentShader: `uniform float phase;
    void main(){
      vec3 n=normalize(vec3(gl_FragCoord.xy*.001-.5,1.));
      for(int j=0;j<12;j++){
        vec3 h=normalize(vec3(.35,.87,sin(phase+float(j)*.15)));
        n=normalize(reflect(n,h)+.17*vec3(sin(n.x),cos(n.y),sin(n.z)));
      }
      gl_FragColor=vec4(n*.5+.5,1.);
    }`,
    });
    const quad = new FullScreenQuad(mat);
    const target = new T.WebGLRenderTarget(1024, 576, { depthBuffer: false });
    const samples: number[] = [],
      pixel = new Uint8Array(4);
    try {
      for (let i = 0; i < 10; i++) {
        await new Promise((resolve) => setTimeout(resolve, 10));
        const start = performance.now();
        mat.uniforms.phase.value = i * 0.12;
        renderer.setRenderTarget(target);
        quad.render(renderer);
        renderer.readRenderTargetPixels(target, 512, 288, 1, 1, pixel);
        if (i > 1) samples.push(performance.now() - start);
      }
      const ms = samples.sort((a, b) => a - b)[4];
      learned = chooseLevel(
        ms * Math.max(0.65, (innerWidth * innerHeight) / 2073600),
        phone,
      );
    } finally {
      renderer.setRenderTarget(null);
      target.dispose();
      quad.dispose();
      mat.dispose();
    }
  }
  return profile(cfg, learned, phone);
}
// Change a preset only between events and only after sustained trouble.
export function rememberLoad(p: Graphics, windows: number, over: number) {
  if (p.auto && windows >= 8 && over / windows > 0.7)
    learned = levels[Math.max(0, levels.indexOf(p.tier) - 1)];
}

// Threshold before blurring. Keep the broad light spill at quarter
// resolution while the gauge labels and racing line stay sharp.
function nightBloom(renderer: T.WebGLRenderer, sceneMap: T.Texture) {
  const a = new T.WebGLRenderTarget(1, 1, { depthBuffer: false });
  const b = new T.WebGLRenderTarget(1, 1, { depthBuffer: false });
  const uniforms = {
    source: { value: sceneMap },
    stepUV: { value: new T.Vector2() },
    first: { value: false },
  };
  const blur = new T.ShaderMaterial({
    uniforms, depthTest: false, depthWrite: false,
    vertexShader: "varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}",
    fragmentShader: `
      varying vec2 v;
      uniform sampler2D source;
      uniform vec2 stepUV;
      uniform bool first;
      void main(){
        vec3 col=vec3(0.);
        for(int i=-4;i<=4;i++){
          float x=float(i);
          vec3 c=texture2D(source,v+x*stepUV).rgb;
          if(first){
            float peak=max(max(c.r,c.g),c.b);
            // A clipped white kerb or a red sign should not light the air.
            float luminance=dot(c,vec3(.2126,.7152,.0722));
            c*=smoothstep(.70,.98,luminance)+.24*smoothstep(.95,1.,peak);
          }
          col+=c*(5.-abs(x))*.04;
        }
        gl_FragColor=vec4(col,1.);
      }`,
  });
  const quad = new FullScreenQuad(blur);
  return {
    map: b.texture,
    draw(width: number, height: number) {
      const w = Math.max(1, Math.ceil(width/4));
      const h = Math.max(1, Math.ceil(height/4));
      a.setSize(w,h);
      b.setSize(w,h);
      uniforms.first.value = true;
      uniforms.source.value = sceneMap;
      uniforms.stepUV.value.set(1/w,0);
      renderer.setRenderTarget(a);
      quad.render(renderer);
      uniforms.first.value = false;
      uniforms.source.value = a.texture;
      uniforms.stepUV.value.set(0,1/h);
      renderer.setRenderTarget(b);
      quad.render(renderer);
    },
    dispose() {
      quad.dispose();
      blur.dispose();
      a.dispose();
      b.dispose();
    },
  };
}

export function postFX(renderer: T.WebGLRenderer, p: Graphics, sunset = false, night = false, wet = false, smoke?: TyreSmoke) {
  const grade = wet && p.high && !p.phone;
  if (!p.bloom && !p.rays && !grade && !smoke) return;
  let prepareSmoke = !!smoke;
  const depth = new T.DepthTexture(1, 1);
  const target = new T.WebGLRenderTarget(1, 1, {
    depthTexture: depth,
    samples: p.phone || (!p.high && !p.bloom && !p.rays) ? 0 : 2,
  });
  const spill = night && p.bloom ? nightBloom(renderer, target.texture) : undefined;
  const uniforms = {
    sceneMap: { value: target.texture },
    lightMap: { value: spill?.map ?? null },
    depthMap: { value: target.depthTexture },
    sun: { value: new T.Vector3() },
    clip: { value: new T.Vector2() },
    pixel: { value: new T.Vector2() },
    rays: { value: 0 },
    bloom: { value: 0 },
  };
  const mat = new T.ShaderMaterial({
    uniforms,
    defines: grade ? { RAIN: 1 } : sunset ? { SUNSET: 1 } : spill ? { NIGHT: 1 } : {},
    depthTest: false,
    depthWrite: false,
    vertexShader:
      "varying vec2 v; void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}",
    fragmentShader: `varying vec2 v;
 uniform sampler2D sceneMap,depthMap,lightMap;
 uniform vec2 pixel,clip;
 uniform vec3 sun;
 uniform float rays,bloom;
 void main(){
  vec3 col=texture2D(sceneMap,v).rgb;
  if(bloom>0.){
   #ifdef NIGHT
   col+=texture2D(lightMap,v).rgb*bloom*.27;
   #else
   vec3 glow=vec3(0.);
   for(int i=0;i<12;i++){
    float a=float(i)*2.39996;
    vec3 c=texture2D(sceneMap,v+vec2(cos(a),sin(a))*pixel*(1.+float(i)*.85)).rgb;
    glow+=max(c-.78,vec3(0.));
   }
   col+=glow*(bloom/12.);
   #endif
  }
  if(rays>0. && sun.z<1.){
   vec2 dir=sun.xy-v;
   #ifdef SUNSET
   float radius=length(dir*vec2(pixel.y/pixel.x,1.));
   // Convert depth back to view-space metres. Do not wash out the halo,
   // wheel or dashboard. Only sky gaps inside the light cone emit shafts.
   float z=texture2D(depthMap,v).r*2.-1.;
   float distanceToEye=clip.y/(z+clip.x);
   if(radius<.58 && distanceToEye>2.){
    float visibility=0.;
    for(int i=0;i<16;i++){
     float t=(float(i)+.5)/16.;
     vec2 q=v+dir*t;
     float freePath=step(.999999,texture2D(depthMap,q).r);
     visibility+=freePath*(.5+t);
    }
    float fade=(1.-smoothstep(.025,.58,radius))*smoothstep(2.,12.,distanceToEye);
    col+=vec3(1.,.48,.105)*(.016*visibility*fade*rays);
   }
   #else
   float sum=0.;
   for(int i=0;i<16;i++){
    vec2 q=v+dir*(float(i)*.045);
    float sky=smoothstep(.99982,.99998,texture2D(depthMap,q).r);
    sum+=sky*(1.-float(i)*.04);
   }
   col+=vec3(1.,.74,.41)*sum*.014*rays*(1.-smoothstep(.04,.73,length(dir)));
   #endif
  }
  #ifdef RAIN
   // Keep cockpit instruments and warning lights legible. Desaturate the
   // middle distance before the existing linear-to-display conversion.
   float depth=texture2D(depthMap,v).r*2.-1.;
   float metres=clip.y/(depth+clip.x);
   float luma=dot(col,vec3(.2126,.7152,.0722));
   float mist=smoothstep(1.8,32.,metres);
   vec3 steel=mix(col,vec3(luma),.21)*vec3(.89,.982,1.057);
   col=mix(col,steel+vec3(.003,.006,.009)*(1.-luma),mist);
  #endif
  gl_FragColor=vec4(col,1.);
  #include <colorspace_fragment>
 }`,
  });
  const quad = new FullScreenQuad(mat);
  const size = new T.Vector2();
  return {
    grade,
    present(scene: T.Scene, camera: T.Camera, shafts: boolean, glow: boolean, atmosphere: boolean, plume: boolean) {
      // Switching from the canvas to a depth target changes the output colour
      // space and requires new shaders for the visible car and track. Exercise
      // that path once on the starting grid, before the first slide.
      const active = shafts || glow || (grade && atmosphere) || plume;
      if (active || prepareSmoke) {
        this.draw(scene, camera, shafts, glow, plume || prepareSmoke);
        prepareSmoke = false;
      }
      if (!active) renderer.render(scene, camera);
    },
    draw(scene: T.Scene, camera: T.Camera, shafts: boolean, glow: boolean, plume = false) {
      renderer.getDrawingBufferSize(size);
      target.setSize(size.x, size.y);
      uniforms.pixel.value.set(1 / size.x, 1 / size.y);
      const projection = camera.projectionMatrix.elements;
      uniforms.clip.value.set(projection[10], projection[14]);
      const light = uniforms.sun.value;
      if (sunset) light.copy(eveningSun);
      else light.set(1, 0.27, -0.48);
      light
        .multiplyScalar(900)
        .add(camera.position)
        .project(camera);
      uniforms.sun.value.x = uniforms.sun.value.x * 0.5 + 0.5;
      uniforms.sun.value.y = uniforms.sun.value.y * 0.5 + 0.5;
      const edge = Math.min(light.x, light.y, 1 - light.x, 1 - light.y);
      uniforms.rays.value = shafts
        ? sunset ? T.MathUtils.smoothstep(edge, 0, 0.08) : 1
        : 0;
      uniforms.bloom.value = glow ? 0.85 : 0;
      const autoReset = renderer.info.autoReset;
      try {
        renderer.setRenderTarget(target);
        renderer.render(scene, camera);
        renderer.info.autoReset = false;
        if (glow) spill?.draw(size.x, size.y);
        renderer.setRenderTarget(null);
        quad.render(renderer);
        // Resolve the scene before sampling depth to avoid a WebGL feedback loop.
        if (plume) smoke?.draw(renderer, camera, depth, size, prepareSmoke);
      } finally {
        renderer.setRenderTarget(null);
        renderer.info.autoReset = autoReset;
      }
    },
    dispose() {
      // The same objects are reused after a WebGL context restoration.
      prepareSmoke = !!smoke;
      spill?.dispose();
      quad.dispose();
      mat.dispose();
      target.dispose();
    },
  };
}
export function trackShadows(
  renderer: T.WebGLRenderer,
  scene: T.Scene,
  p: Graphics,
) {
  if (!p.shadows) return;
  const light = scene.children.find((o) => o instanceof T.DirectionalLight);
  if (!light) return;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  light.castShadow = true;
  const width = p.ultra ? 2048 : 1024;
  light.shadow.mapSize.set(width, width);
  Object.assign(light.shadow.camera, {
    left: -48,
    right: 48,
    bottom: -48,
    top: 48,
    near: 0.1,
    far: 440,
  });
  light.shadow.camera.updateProjectionMatrix();
  light.shadow.normalBias = 0.034;
  const offset = light.position.clone();
  const snapToTexel = shadowGrid(offset);
  scene.add(light.target);
  scene.traverse((o) => {
    if (o instanceof T.Mesh) {
      o.castShadow = o.layers.isEnabled(7) || o.layers.isEnabled(carCasterLayer);
      o.receiveShadow =
        o.material instanceof T.MeshStandardMaterial ||
        o.material instanceof T.MeshLambertMaterial;
    }
  });
  return {
    move(eye: T.Vector3, enabled: boolean) {
      light.castShadow = enabled;
      const target = snapToTexel(light.target.position.copy(eye), 96, 96, width);
      light.position.copy(offset).add(target);
    },
    dispose() {
      light.shadow.dispose();
    },
  };
}
