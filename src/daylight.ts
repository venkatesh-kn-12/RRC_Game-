import { loadArt, type Report, type Graphics, type Level } from "./graphics";
import * as T from "three";
import { shadowGrid } from "./shadowGrid";
import { carCasterLayer } from "./carShadow";
import type { AutoScale } from "./pacing";
import type { Layout } from "../sim/tracks";
import strip from "../assets/spielberg-light.json";
import { skyProbe, eveningSun, sunsetDome, hasDaylight } from "./sunset";
import { nightDome } from "./night";

export function hasSurfacePack(weather: string) {
  return hasDaylight(weather) || weather === "Night";
}

// The asphalt, HDR and light profile are reusable. Only the distance
// boards depend on surveyed coordinates. Rain supplies its own surface.
export function circuitArtwork(layout: Layout | undefined, weather: string, forced = -1) {
  const spielberg = layout?.venue?.name === "Spielberg";
  return { spielberg, useSurface: !!layout && hasSurfacePack(weather) && forced !== 0 };
}

// Explicit capture-only variants make incremental timings repeatable. The
// shipping renderer never assumes a particular GPU based on its name.
export const features = [
  "base",
  "sky",
  "surface",
  "paint",
  "reflection",
  "haze",
  "shadows",
  "blur",
] as const;
export function clearPlan(quality: string, search: string) {
  const params = new URLSearchParams(search);
  const forced = params.has("measure")
    ? features.findIndex((v) => v === params.get("fx"))
    : -1;
  return {
    forced,
    transmission: !params.has("measure") || params.get("fx") !== "noLeaves",
    preview: forced >= 0,
    high: quality === "High" || quality === "Ultra",
  };
}
type Plan = ReturnType<typeof clearPlan>;
export async function daylight(
  renderer: T.WebGLRenderer,
  plan: Plan,
  tier: Level = "High",
  report?: Report,
  weather = "Clear",
) {
  const sunset = weather === "Sunset";
  const night = weather === "Night";
  const { createLoader } = await import("./carLoader");
  const { HDRLoader } = await import("three/examples/jsm/loaders/HDRLoader.js");
  const { loader, ktx } = createLoader(renderer);
  try {
    const [asset, hdr] = await Promise.all([
      loadArt(
        loader,
        tier === "Low"
          ? "spielberg-clear-low.glb"
          : tier === "Medium"
            ? "spielberg-clear-medium.glb"
            : "spielberg-clear.glb",
        report,
      ),
      loadArt(
        new HDRLoader(),
        tier === "Ultra" ? "spielberg-sun-ultra.hdr" : "spielberg-sun.hdr",
        report,
      ),
    ]);
    const road = (
      asset.scene.getObjectByName("Asphalt030") as T.Mesh<
        T.BufferGeometry,
        T.MeshStandardMaterial
      >
    ).material;
    const clouds = (
      asset.scene.getObjectByName("Clouds") as T.Mesh<
        T.BufferGeometry,
        T.MeshStandardMaterial
      >
    ).material.map!;
    for (const map of [road.map!, road.normalMap!, road.roughnessMap!]) {
      map.wrapS = map.wrapT = T.RepeatWrapping;
      map.anisotropy = Math.min(
        plan.high ? 4 : 2,
        renderer.capabilities.getMaxAnisotropy(),
      );
    }
    clouds.wrapS = T.RepeatWrapping;
    hdr.mapping = T.EquirectangularReflectionMapping;
    // WebGL validates shadow samplers even when the uniform branch is off.
    // Custom can keep the full surface while disabling both shadow passes.
    const fallback = plan.high ? new T.DepthTexture(1, 1) : null;
    if (fallback) {
      fallback.compareFunction = T.LessEqualCompare;
      fallback.needsUpdate = true;
    }
    const flags = {
      time: { value: 0 },
      haze: { value: 0 },
      relief: { value: 0 },
      shade: { value: 0 },
      blur: { value: 0 },
      near: { value: new T.Matrix4() },
      far: { value: new T.Matrix4() },
      nearTex: { value: fallback as T.Texture | null },
      farTex: { value: fallback as T.Texture | null },
    };
    const variants: T.Material[] = [];
    return {
      variants,
      sunset,
      night,
      resetMaps() {
        flags.nearTex.value = flags.farTex.value = fallback;
      },
      forest: { value: null as T.Texture | null },
      probe(generator: T.PMREMGenerator, target?: T.WebGLRenderTarget) {
        return sunset || night
          ? skyProbe(renderer, generator, hdr, night, target)
          : generator.fromEquirectangular(hdr, target);
      },
      plan,
      clouds,
      hdr,
      road,
      flags,
      dispose() {
        fallback?.dispose();
        for (const variant of variants) variant.dispose();
        for (const tex of new Set([
          clouds,
          hdr,
          road.map,
          road.normalMap,
          road.roughnessMap,
        ]))
          tex?.dispose();
        asset.scene.traverse((o) => {
          if (o instanceof T.Mesh) {
            o.geometry.dispose();
            o.material.dispose();
          }
        });
      },
    };
  } finally {
    ktx.dispose();
  }
}
export type Daylight = Awaited<ReturnType<typeof daylight>>;
export const kerbProfile = strip.kerb;

// Use the same Blender scan on the central strip and the rolled kerbs.
// The height trace runs only inside twelve metres. Derivatives are taken
// before branching so adjacent pixels use a consistent mip level.
export function summerSurface(
  day: Daylight,
  kerb = false,
  rich = day.plan.high,
) {
  const m = day.road.clone();
  m.vertexColors = true;
  m.metalness = 0;
  m.metalnessMap = null;
  m.roughness = kerb ? 0.72 : 0.93;
  m.normalScale.setScalar(kerb ? 0.16 : 0.34);
  m.side = T.DoubleSide;
  if (!kerb) m.color.setRGB(1.32, 1.34, 1.38);
  if (!rich && !kerb) {
    // Keep the scanned albedo and indirect bake on integrated GPUs.
    const flat = new T.MeshBasicMaterial({
      vertexColors: true,
      map: m.map,
      side: T.DoubleSide,
      color: day.night
        ? new T.Color(1.42, 1.58, 1.87)
        : day.sunset
        ? new T.Color(2.1, 1.57, 1.49)
        : new T.Color(2.45, 2.52, 2.69),
    });
    flat.onBeforeCompile = (shader) => {
      shader.uniforms.blur = day.flags.blur;
      if (day.sunset) {
        shader.uniforms.solar = { value: eveningSun };
        shader.vertexShader =
          "varying vec3 fromEye;\n" +
          shader.vertexShader.replace(
            "#include <project_vertex>",
            "#include <project_vertex>\nfromEye=mvPosition.xyz;",
          );
        shader.fragmentShader =
          "uniform vec3 solar; varying vec3 fromEye;\n" +
          shader.fragmentShader.replace(
            "#include <opaque_fragment>",
            `vec3 sunView=mat3(viewMatrix)*solar;
            float alignment=max(dot(normalize(fromEye),sunView),0.);
            outgoingLight+=vec3(.35,.142,.037)*pow(alignment,26.)*(.5+texel.r*4.);
            #include <opaque_fragment>`,
          );
      }
      shader.fragmentShader =
        "uniform float blur;\n" +
        shader.fragmentShader.replace(
          "#include <map_fragment>",
          `
          vec4 texel=texture2D(map,vMapUv);
          if(blur>.001){
            vec2 shift=vec2(0.,blur*smoothstep(.06,.3,gl_FragCoord.w));
            texel=.5*texel+.25*(texture2D(map,vMapUv-shift)+texture2D(map,vMapUv+shift));
          }
          diffuseColor*=texel;
        `,
        );
    };
    return flat;
  }
  m.customProgramCacheKey = () => "summer" + kerb + rich + day.sunset;
  m.onBeforeCompile = (shader) => {
    const { blur, relief, shade, near, far, nearTex, farTex } = day.flags;
    Object.assign(shader.uniforms, {
      solar: { value: eveningSun },
      blur,
      relief,
      shade,
      nearSun: near,
      farSun: far,
      nearTex,
      farTex,
    });
    shader.vertexShader =
      "varying vec3 racePoint;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nracePoint=(modelMatrix*vec4(position,1.)).xyz;",
      );
    shader.fragmentShader =
      `
      varying vec3 racePoint;
      uniform vec3 solar;
      uniform float blur,relief,shade;
      uniform mat4 nearSun, farSun;
      uniform highp sampler2DShadow nearTex,farTex;
      float shadowAt(mat4 proj, highp sampler2DShadow depths, vec3 p){
        vec3 s=(proj*vec4(p,1.)).xyz*.5+.5;
        if(any(lessThan(s,vec3(.001)))||any(greaterThan(s,vec3(.999)))) return 1.;
        // Only elevated meshes cast onto the road. A small depth bias
        // keeps the floor and front wing in the shadow at normal sun angles.
        float sum=0.;
        for(int k=0;k<4;k++) {
          vec2 delta=(vec2(k%2,k/2)-.5)/vec2(textureSize(depths,0));
          sum+=texture(depths,vec3(s.xy+delta,s.z-.00006));
        }
        return .54+.115*sum;
      }
    ` + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <map_fragment>",
        `
      vec2 surfaceUv=vMapUv;
      vec2 dx=dFdx(surfaceUv),dy=dFdy(surfaceUv);
      float metres=length(vViewPosition);
      ${
        rich
          ? `
      if(relief>.5 && metres<12.){
        vec3 dp1=dFdx(racePoint),dp2=dFdy(racePoint);
        vec3 dir=normalize(cameraPosition-racePoint);
        float det=dx.x*dy.y-dx.y*dy.x;
        vec3 tangent=normalize((dp1*dy.y-dp2*dx.y)*sign(det));
        vec3 bitangent=normalize((dp2*dx.x-dp1*dy.x)*sign(det));
        vec2 stride=vec2(dot(dir,tangent),dot(dir,bitangent))*
          (${kerb ? ".006" : ".003"}/(6.*max(.15,abs(dir.y))))*(1.-smoothstep(7.,12.,metres));
        float depth=0.;
        for(int i=0;i<6;i++){
          if(depth>=1.-textureGrad(roughnessMap,surfaceUv,dx,dy).b)break;
          surfaceUv-=stride;depth+=1./6.;
        }
      }`
          : ""
      }
      vec3 sampleColor=textureGrad(map,surfaceUv,dx,dy).rgb;
      if(blur>.001 && metres<18.){
        vec2 offset=vec2(0.,blur*(1.-smoothstep(3.,18.,metres)));
        sampleColor=.5*sampleColor+.25*(textureGrad(map,surfaceUv-offset,dx,dy).rgb+textureGrad(map,surfaceUv+offset,dx,dy).rgb);
      }
      diffuseColor.rgb*=${kerb ? "clamp(.63+sampleColor*3.2,.37,1.12)" : "sampleColor"};
      ${kerb ? "diffuseColor.rgb*=.82+.18*smoothstep(.02,.095,abs(fract(surfaceUv.y*.55)-.5));" : ""}
    `,
      )
      .replace(
        "#include <normal_fragment_maps>",
        `#define vNormalMapUv surfaceUv
      #include <normal_fragment_maps>
      #undef vNormalMapUv`,
      )
      .replace(
        "#include <opaque_fragment>",
        `
        ${day.sunset ? `
        vec3 forward=normalize(racePoint-cameraPosition);
        float facing=max(dot(forward.xz,solar.xz),0.);
        float glint=pow(facing,32.)*smoothstep(1.,19.,metres);
        outgoingLight+=vec3(.072,.028,.009)*glint*(.35+sampleColor.r*4.);
        // Keep detail in dry aggregate as the sun approaches grazing incidence.
        outgoingLight/=1.+1.1*max(outgoingLight.r-.29,0.);` : ""}
        if(shade>.5 && metres<108.){
          float light=metres<20.?shadowAt(nearSun,nearTex,racePoint):shadowAt(farSun,farTex,racePoint);
          if(metres>15. && metres<20.)
            light=mix(light,shadowAt(farSun,farTex,racePoint),smoothstep(15.,20.,metres));
          outgoingLight*=mix(light,1.,smoothstep(85.,108.,metres));
        }
        #include <opaque_fragment>`,
      );
  };
  return m;
}
export function bakedTint(u: number, shade: number) {
  const sample = strip.bounce[Math.round(u * (strip.bounce.length - 1))];
  return sample.map((value) => shade * (0.92 + Math.min(0.21, value * 4)));
}

export function skyLighting(
  day: Daylight,
  sky: T.Mesh<T.SphereGeometry, T.ShaderMaterial>,
) {
  const m = sky.material;
  m.uniforms.clouds = { value: day.clouds };
  m.uniforms.heat = day.flags.haze;
  m.uniforms.raceTime = day.flags.time;
  if (day.night) {
    m.fragmentShader = nightDome;
    return;
  }
  if (day.sunset) {
    day.forest.value = m.uniforms.panorama.value;
    m.uniforms.solar = { value: eveningSun };
    m.fragmentShader = sunsetDome;
    return;
  }
  m.fragmentShader =
    "uniform sampler2D clouds; uniform float heat,raceTime;\n" +
    m.fragmentShader
      .replace(
        "vec3 mountains=",
        `
      float air=heat*.00095*(1.-smoothstep(.025,.145,abs(d.y)));
      uv.y+=air*(sin(d.x*322.+d.z*306.+raceTime*4.)+sin(641.*d.z-183.*d.x+raceTime*6.));
      vec3 mountains=`,
      )
      .replace(
        "#include <colorspace_fragment>",
        `
      vec2 coords=vec2(atan(d.z,d.x)*.15915494+.48,.5-asin(clamp(d.y,-1.,1.))*.31830989);
      vec3 daylight=texture2D(clouds,coords).rgb;
      vec3 upper=mix(vec3(.74,.85,.99),daylight*vec3(1.21,1.52,1.96)+vec3(.015,.05,.093),smoothstep(.0,.54,d.y));
      gl_FragColor.rgb=mix(gl_FragColor.rgb,upper,smoothstep(.125,.208,d.y));
      #include <colorspace_fragment>`,
      );
}

// Two stabilized orthographic cascades. Limit casters to static structures
// and car shells. Never draw the HUD, sky or distant forest into depth.
export function sunMaps(
  day: Daylight,
  scene: T.Scene,
  renderer: T.WebGLRenderer,
) {
  const maps = [
    { size: 22, res: 1024 },
    { size: 126, res: 512 },
  ].map(({ size, res }, i) => {
    const halfHeight = day.sunset ? size * .48 : size;
    const camera = new T.OrthographicCamera(-size, size, halfHeight, -halfHeight, 0.1, 340);
    camera.layers.set(7);
    if (!i) camera.layers.enable(carCasterLayer);
    const depthTexture = new T.DepthTexture(res, res);
    depthTexture.compareFunction = T.LessEqualCompare;
    depthTexture.minFilter = depthTexture.magFilter = T.LinearFilter;
    const target = new T.WebGLRenderTarget(res, res, { depthTexture });
    return { camera, target, size, halfHeight, res };
  });
  const material = new T.MeshDepthMaterial({ side: T.DoubleSide });
  material.colorWrite = false;
  const vector = day.sunset ? eveningSun : new T.Vector3(130, 150, -65).normalize();
  const snapToTexel = shadowGrid(vector);
  const centre = new T.Vector3(),
    direction = new T.Vector3();
  const flags = day.flags;
  flags.nearTex.value = maps[0].target.depthTexture;
  flags.farTex.value = maps[1].target.depthTexture;
  let frame = 0;
  const lastFar = new T.Vector3();
  return {
    draw(camera: T.Camera) {
      const old = scene.overrideMaterial;
      scene.overrideMaterial = material;
      camera.getWorldDirection(direction);
      for (const [i, { camera: eye, target, size, halfHeight, res }] of maps.entries()) {
        centre.copy(camera.position).addScaledVector(direction, i ? 55 : 4);
        // Retain the quarter-rate far pass unless a cut or reset moves
        // its focus by more than a quarter of the map's half-width.
        if (i) {
          if (frame % 4 && centre.distanceToSquared(lastFar) < (size / 4) ** 2) continue;
          lastFar.copy(centre);
        }
        snapToTexel(centre, 2 * size, 2 * halfHeight, res);
        eye.position.copy(centre).addScaledVector(vector, 166);
        eye.lookAt(centre);
        renderer.setRenderTarget(target);
        renderer.render(scene, eye);
        (i ? flags.far : flags.near).value.multiplyMatrices(
          eye.projectionMatrix,
          eye.matrixWorldInverse,
        );
      }
      renderer.setRenderTarget(null);
      scene.overrideMaterial = old;
      frame++;
    },
    dispose() {
      for (const { target } of maps) target.dispose();
      material.dispose();
    },
  };
}

// Geometry and texture tier are frozen for the session. Only secondary
// light effects may back off while automatic resolution is under pressure.
export function featurePlan(p: Graphics, plan: Plan, quality: AutoScale) {
  return (feature: (typeof features)[number]) => {
    if (plan.preview) return plan.forced >= features.indexOf(feature);
    switch (feature) {
      case "reflection":
        return p.reflections && quality.enabled("reflections");
      case "haze":
        return p.haze && quality.enabled("atmosphere");
      case "shadows":
        return p.shadows && quality.enabled("shadows");
      case "blur":
        return p.motionBlur && quality.enabled("atmosphere");
      case "paint":
      case "surface":
        return p.high;
      default:
        return true;
    }
  };
}
