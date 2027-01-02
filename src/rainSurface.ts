import * as T from "three";

// The dome and the water sample the same overcast sky in linear light.
export const cloudCover = /* glsl */ `
float stormHash(vec2 p) {
  vec3 q = fract(p.xyx * vec3(.1031,.1030,.0973));
  q += dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
float stormNoise(vec2 p) {
  vec2 cell=floor(p), f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(stormHash(cell),stormHash(cell+vec2(1,0)),f.x),
             mix(stormHash(cell+vec2(0,1)),stormHash(cell+1.),f.x),f.y);
}
vec3 stormSky(vec3 d) {
  float altitude=max(d.y,0.);
  vec2 p=d.xz/(altitude+.16);
  float cloud=.68*stormNoise(p*1.7)+.32*stormNoise(p*5.1);
  vec3 base=mix(vec3(.389,.474,.55),vec3(.071,.104,.148),smoothstep(.0,.73,altitude));
  return base*(1.+(cloud-.5)*.92*smoothstep(.015,.19,altitude));
}
`;

const water = /* glsl */ `
varying vec3 wetPosition;
uniform float stormTime, rippleAmount;
uniform int rainMode;
uniform sampler2D capturedRoad, capturedDepth;
uniform mat4 rainProjection;
uniform vec2 depthClip;

// Give each impact a random centre, start time and pair of fading wave fronts.
vec2 impact(vec2 point) {
  vec2 cell=floor(point);
  float seed=stormHash(cell);
  vec2 delta=fract(point)-.5-.24*(vec2(seed,stormHash(cell+27.))-.5);
  float r=length(delta);
  float age=fract(stormTime*1.7+seed*17.);
  float wave=r-.35*age;
  float slope=sin(78.*wave)*exp(-abs(wave)*24.)*(1.-age);
  return delta/max(r,.001)*slope;
}
float edgeWeight(vec2 p) {
  vec2 e=min(p,1.-p);
  return smoothstep(0.,.06,min(e.x,e.y));
}
vec3 wetReflection(vec3 ray, vec3 pos, vec2 slope, vec3 sky) {
  if(rainMode==1) {
    vec4 h=rainProjection*vec4(pos,1.);
    if(h.w<=0.) return sky;
    vec2 p=h.xy/h.w*.5+.5+slope*.19;
    return mix(sky,texture2D(capturedRoad,p).rgb,edgeWeight(p));
  }
  if(rainMode==2) {
    // Compare distances in camera metres, not non-linear depth buffer units.
    float travel=.18;
    for(int i=0;i<14;i++) {
      vec4 h=rainProjection*vec4(pos+ray*travel,1.);
      if(h.w<=0.) break;
      vec2 p=h.xy/h.w*.5+.5;
      float edge=edgeWeight(p);
      if(edge==0.) break;
      float z=texture2D(capturedDepth,p).r*2.-1.;
      float gap=h.w-depthClip.y/(z+depthClip.x);
      if(gap>=0.) {
        float hit=1.-smoothstep(.18,.38+.34*travel,gap);
        return mix(sky,texture2D(capturedRoad,p).rgb,edge*hit);
      }
      travel=travel*1.38+.16;
    }
  }
  return sky;
}
`;

export function wetSurface(road: T.MeshStandardMaterial, ridge?: T.Texture) {
  const uniforms = {
    stormTime: { value: 0 },
    rippleAmount: { value: 0 },
    rainMode: { value: 0 },
    wetRidge: { value: ridge ?? null },
    capturedRoad: { value: null as T.Texture | null },
    capturedDepth: { value: null as T.Texture | null },
    rainProjection: { value: new T.Matrix4() },
    depthClip: { value: new T.Vector2() },
  };
  road.customProgramCacheKey = () => ridge ? "apex-rain-alpine" : "apex-rain-film";
  road.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = "varying vec3 wetPosition;\n" + shader.vertexShader.replace(
      "#include <project_vertex>",
      `#include <project_vertex>
      wetPosition=(modelMatrix*vec4(transformed,1.)).xyz;`,
    );
    const alpine = ridge ? "#define WET_RIDGE\nuniform sampler2D wetRidge;\n" : "";
    shader.fragmentShader = alpine + cloudCover + water + shader.fragmentShader
      .replace("#include <roughnessmap_fragment>", `
        #include <roughnessmap_fragment>
        vec2 ground=wetPosition.xz;
        float shoulder=smoothstep(.24,.49,abs(vMapUv.x-.5));
        float pools=.62*stormNoise(ground*.43)+.26*stormNoise(ground*1.23)+.12*stormNoise(ground*4.5);
        float waterDepth=smoothstep(.59,.69,pools+.105*shoulder);
        diffuseColor.rgb*=mix(vec3(.78,.82,.85),vec3(.33,.40,.47),waterDepth);
        roughnessFactor=mix(.52,.095,waterDepth);
      `)
      .replace("#include <normal_fragment_maps>", `
        #include <normal_fragment_maps>
        float rangeToEye=length(vViewPosition);
        vec2 disturbance=vec2(0.);
        if(waterDepth>.01 && rangeToEye<23. && rippleAmount>0.) {
          vec2 waves=impact(ground*2.15)+.63*impact(ground*2.7+4.32);
          disturbance=.13*waves*waterDepth*rippleAmount*(1.-smoothstep(10.,23.,rangeToEye));
          normal=normalize(normal+mat3(viewMatrix)*vec3(disturbance.x,0.,disturbance.y));
        }
      `)
      .replace("#include <opaque_fragment>", `
        vec3 eyeDir=normalize(vViewPosition);
        vec3 ray=inverseTransformDirection(reflect(-eyeDir,normal),viewMatrix);
        float grazing=pow(1.-clamp(dot(eyeDir,normal),0.,1.),4.);
        float fresnel=mix(.04,.61,grazing);
        vec3 reflection=stormSky(ray);
        #ifdef WET_RIDGE
          vec2 horizonUv=vec2(atan(ray.z,ray.x)/3.14159265+1.,.345+.92*ray.y);
          vec3 ridgeColor=texture2D(wetRidge,horizonUv).rgb*vec3(.52,.55,.58);
          reflection=mix(reflection,ridgeColor,.72*(1.-smoothstep(.48,.72,ray.y)));
        #endif
        if(waterDepth>.01 && rainMode!=0 && rangeToEye<65.) {
          reflection=mix(wetReflection(ray,wetPosition,disturbance,reflection),reflection,smoothstep(43.,65.,rangeToEye));
        }
        outgoingLight=mix(outgoingLight,reflection,fresnel*mix(.13,1.,waterDepth));
        #include <opaque_fragment>
      `);
  };
  return uniforms;
}

export function reflectionMode(search: string) {
  const mode = new URLSearchParams(search).get("rainReflection");
  return mode === "planar" || mode === "screen" ? mode : "sky";
}

// Reflect about the local banked surface. Oblique near clipping removes the
// ground that would otherwise occlude the camera from below the road.
export function mirrorCamera(
  eye: T.PerspectiveCamera,
  source: T.PerspectiveCamera,
  chassis: T.Group,
) {
  const n = new T.Vector3(0, 1, 0).applyQuaternion(chassis.quaternion);
  const plane = new T.Plane().setFromNormalAndCoplanarPoint(n, chassis.position);
  const height = plane.distanceToPoint(source.position);
  if (height < .03) return false;
  eye.position.copy(source.position).addScaledVector(n, -2 * height);
  eye.up.set(0, 1, 0).applyQuaternion(source.quaternion).reflect(n);
  const forward = new T.Vector3(0, 0, -1).applyQuaternion(source.quaternion);
  eye.lookAt(forward.reflect(n).add(eye.position));
  eye.updateMatrixWorld();
  plane.applyMatrix4(eye.matrixWorldInverse);
  const clip = new T.Vector4(...plane.normal.toArray(), plane.constant);
  const far = new T.Vector4(Math.sign(clip.x), Math.sign(clip.y), 1, 1)
    .applyMatrix4(source.projectionMatrixInverse);
  const dot = clip.dot(far);
  if (dot <= .00001) return false;
  clip.multiplyScalar(2 / dot);
  const p = eye.projectionMatrix.copy(source.projectionMatrix).elements;
  p[2] = clip.x;
  p[6] = clip.y;
  p[10] = clip.z + 1;
  p[14] = clip.w;
  eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert();
  return true;
}

export function reflectionPass(
  scene: T.Scene,
  road: T.MeshStandardMaterial,
  mode: ReturnType<typeof reflectionMode>,
  uniforms: ReturnType<typeof wetSurface>,
) {
  const eye = new T.PerspectiveCamera();
  let target: T.WebGLRenderTarget | undefined;
  return {
    draw(renderer: T.WebGLRenderer, source: T.PerspectiveCamera, car: T.Group) {
      uniforms.rainMode.value = 0;
      if (mode === "sky") return;
      eye.copy(source, false);
      if (mode === "planar" && !mirrorCamera(eye, source, car)) return;
      eye.updateMatrixWorld();
      const w = Math.round(512 * Math.min(1, source.aspect));
      const h = Math.round(512 / Math.max(1, source.aspect));
      target ??= new T.WebGLRenderTarget(w, h, {
        depthTexture: mode === "screen" ? new T.DepthTexture(w, h) : null,
      });
      target.setSize(w, h);
      const previous = renderer.getRenderTarget();
      const shadows = renderer.shadowMap.autoUpdate;
      const visible = road.visible;
      try {
        road.visible = false;
        renderer.shadowMap.autoUpdate = false;
        renderer.setRenderTarget(target);
        renderer.render(scene, eye);
      } finally {
        renderer.setRenderTarget(previous);
        renderer.shadowMap.autoUpdate = shadows;
        road.visible = visible;
      }
      const p = eye.projectionMatrix.elements;
      uniforms.depthClip.value.set(p[10], p[14]);
      uniforms.rainProjection.value.multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse);
      uniforms.capturedRoad.value = target.texture;
      uniforms.capturedDepth.value = target.depthTexture;
      uniforms.rainMode.value = mode === "planar" ? 1 : 2;
    },
    dispose() {
      target?.dispose();
    },
  };
}
