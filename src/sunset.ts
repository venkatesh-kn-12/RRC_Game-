import * as T from "three";
import { FullScreenQuad } from "three/examples/jsm/postprocessing/Pass.js";
import { nightSky } from "./night";

// World +X is down Spielberg's start straight. Keep the visible disc, the
// lighting probe, the key, the shaft origin and both shadow maps in sync.
export const eveningSun = new T.Vector3(1, 0.185, 0.36).normalize();

export function hasDaylight(weather: string) {
  return weather === "Clear" || weather === "Sunset";
}

// Work in linear light. Use the red channel of the photographed cloud
// layer as a density estimate, keeping blue sky in the gaps.
const atmosphere = /* glsl */ `
uniform vec3 solar;
vec3 sunsetSky(vec3 d, vec3 clouds){
  float h=max(d.y,0.);
  vec3 delta=d-solar;
  float r2=dot(delta,delta);
  float warm=1./(1.+r2*2.4);
  float horizon=exp(-4.7*h);
  vec3 zenith=vec3(.047,.109,.245);
  vec3 dusk=mix(vec3(.84,.39,.29),vec3(1.75,.63,.174),warm);
  vec3 air=mix(zenith,dusk,horizon);
  float density=smoothstep(.14,.71,clouds.r);
  vec3 cloudShadow=mix(vec3(.16,.105,.179),vec3(.48,.195,.118),horizon);
  vec3 cloudEdge=mix(vec3(.68,.33,.24),vec3(1.64,.61,.159),warm);
  vec3 vapour=mix(cloudShadow,cloudEdge,smoothstep(.28,.78,clouds.r));
  vec3 col=mix(air,vapour,density*.93);
  col+=vec3(.68,.26,.049)/(1.+r2*41.);
  col+=vec3(1.65,.88,.225)/(1.+r2*700.);
  col+=vec3(6.,4.,2.)*(1.-smoothstep(.000095,.000147,r2));
  return col;
}
`;

export const sunsetDome = /* glsl */ `
uniform sampler2D panorama,clouds;
uniform float heat,raceTime;
varying vec3 v;
${atmosphere}
void main(){
  vec3 d=normalize(v);
  float azimuth=atan(d.z,d.x)*.15915494;
  float air=heat*.00065*(1.-smoothstep(.025,.145,abs(d.y)));
  float wave=sin(d.x*322.+d.z*306.+raceTime*4.)+sin(641.*d.z-183.*d.x+raceTime*6.);
  vec2 uv=vec2(azimuth*2.+.89,.345+1.34*d.y+air*wave);
  vec3 ridge=texture2D(panorama,uv).rgb;
  vec2 coords=vec2(azimuth+.48,.5-asin(clamp(d.y,-1.,1.))*.31830989);
  vec3 heaven=sunsetSky(d,texture2D(clouds,coords).rgb);
  // The original mountain panorama includes daytime sky. Key its blue
  // channel only in the narrow skyline band, leaving the forest intact.
  float horizon=smoothstep(.465,.55,uv.y)*smoothstep(.48,.79,ridge.b);
  horizon=max(horizon,smoothstep(.585,.68,uv.y));
  float distanceHaze=smoothstep(.024,.42,ridge.b);
  float glare=1./(1.+12.*dot(d-solar,d-solar));
  vec3 slope=ridge*vec3(.75,.52,.52)+vec3(.016,.009,.018);
  slope=mix(slope,vec3(.39,.191,.17),distanceHaze*.56);
  slope+=glare*vec3(.24,.068,.008)*(.20+distanceHaze);
  gl_FragColor=vec4(mix(slope,heaven,horizon),1.);
  #include <colorspace_fragment>
}`;

// Re-light the selected HDR once at load or context restore. Avoid a
// second download and avoid shading an environment cube every frame.
export function skyProbe(
  renderer: T.WebGLRenderer,
  generator: T.PMREMGenerator,
  hdr: T.DataTexture,
  night: boolean,
  destination?: T.WebGLRenderTarget,
) {
  const { width, height } = hdr.image;
  const buffer = new T.WebGLRenderTarget(width, height, {
    type: T.HalfFloatType,
    depthBuffer: false,
  });
  const mat = new T.ShaderMaterial({
    uniforms: { sky: { value: hdr }, solar: { value: eveningSun } },
    vertexShader: "varying vec2 v; void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}",
    fragmentShader: /* glsl */ `
      varying vec2 v;
      uniform sampler2D sky;
      ${night ? nightSky : atmosphere}
      void main(){
        float a=(v.x-.5)*6.28318531;
        float b=(v.y-.5)*3.14159265;
        vec3 d=vec3(cos(a)*cos(b),sin(b),sin(a)*cos(b));
        vec3 probe=texture2D(sky,vec2(fract(v.x-.02),v.y)).rgb;
        vec3 colour=${night ? "nightSky" : "sunsetSky"}(d,probe/(.58+probe));
        vec3 ground=vec3(.076,.046,.041)+min(probe,vec3(1.))*.1;
        ${night ? "ground=ground.bgr*.42; colour*=2.25;" : ""}
        gl_FragColor=vec4(mix(ground,colour,smoothstep(-.09,.095,d.y)),1.);
      }`,
  });
  const quad = new FullScreenQuad(mat);
  const previous = renderer.getRenderTarget();
  try {
    renderer.setRenderTarget(buffer);
    quad.render(renderer);
    renderer.setRenderTarget(previous);
    buffer.texture.mapping = T.EquirectangularReflectionMapping;
    return generator.fromEquirectangular(buffer.texture, destination);
  } finally {
    renderer.setRenderTarget(previous);
    quad.dispose();
    mat.dispose();
    buffer.dispose();
  }
}

// Keep transmission on the existing alpha-tested instanced foliage.
// Vertex lighting avoids a second transparent pass over the forest.
export function backlight(
  shader: T.WebGLProgramParametersWithUniforms,
  forest?: { value: T.Texture | null },
) {
  shader.uniforms.solar = { value: eveningSun };
  if (forest) shader.uniforms.forest = forest;
  shader.vertexShader =
    "uniform vec3 solar; varying float throughLeaf; varying vec2 branch;\n" +
    shader.vertexShader.replace(
      "#include <project_vertex>",
      `#include <project_vertex>
      vec3 eyeRay = normalize(mvPosition.xyz);
      float seed=fract(instanceMatrix[3].x*.73+instanceMatrix[3].z*.37);
      branch=vec2(.065+.82*seed+uv.x*.046,.04+uv.y*.23);
      float alignment=max(0.,dot(eyeRay,mat3(viewMatrix)*solar));
      throughLeaf=(.23+.77*pow(alignment,6.))*smoothstep(.04,.93,uv.y);`,
    );
  shader.fragmentShader =
    "uniform sampler2D forest; varying vec2 branch; varying float throughLeaf;\n" +
    shader.fragmentShader.replace(
      "#include <opaque_fragment>",
      `
      ${forest ? `
      // Reuse the lower forest band from the mountain panorama as needle
      // colour. Shift the window per tree, locked to its instance transform.
      outgoingLight=mix(outgoingLight,texture2D(forest,branch).rgb,.77);` : ""}
      float thin=max(1.-diffuseColor.a,smoothstep(.04,.18,outgoingLight.g));
      float scatter=throughLeaf*(.075+.925*thin);
      outgoingLight=outgoingLight*vec3(.67,.42,.54)+vec3(.34,.142,.014)*scatter;
      #include <opaque_fragment>`,
    );
}
