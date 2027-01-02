import * as T from "three";
import { mod, type Circuit } from "../sim/tracks";

// Leave at least 12 samples between pairs, including at the lap seam.
// Rounding up can put a new pair inside the previous light's fade range.
export function lampIndices(samples: number) {
  const pairs = Math.max(1, Math.floor(samples / 12));
  return Array.from({ length: pairs }, (_, i) =>
    2 * Math.round(i * samples / (2 * pairs)),
  );
}

// Bake the diffuse pools into the existing strip colours. Preserve rubber
// streaks, the Blender bounce profile and the alternating kerb pigment.
export function lightStrip(
  geometry: T.BufferGeometry,
  t: Circuit,
  poles: number[],
  kerb: boolean,
) {
  const { uv, color } = geometry.attributes;
  const period = kerb ? t.length / 2.2 : Math.round(t.length / 2.2);
  const samples = t.path.length;
  const spacing = t.spacing;
  const half = t.data.width / 2;
  for (let v = 0; v < color.count; v++) {
    const i = Math.round(uv.getY(v) * samples / period) % samples;
    const nearest = Math.round(i * poles.length / samples);
    const offset = i - (poles[nearest] ?? samples);
    const d = offset * spacing;
    const x = uv.getX(v) * 2.2 - (kerb ? 0 : half);
    const pool = Math.exp(-d * d / 205);
    const edge = Math.min(1, Math.abs(x / half));
    const light = kerb
      ? 0.56 + pool * 0.46
      : 0.54 + pool * (0.86 + 0.36 * edge);
    color.setXYZ(v,
      color.getX(v) * light * (.76 + .19 * pool),
      color.getY(v) * light * (.9 + .08 * pool),
      color.getZ(v) * light * 1.08,
    );
  }
  return geometry;
}

// An atlas-free LED pattern on the existing fixtures. Mip out the cell
// borders using screen-space derivatives instead of aliasing at speed.
export function lampMaterial() {
  const lamp = new T.MeshBasicMaterial({color: 0xd7edff, fog: false});
  lamp.onBeforeCompile = (shader) => {
    shader.vertexShader = "varying vec2 panelUv;\n" + shader.vertexShader.replace(
      "#include <begin_vertex>", "#include <begin_vertex>\npanelUv=uv;",
    );
    shader.fragmentShader = "varying vec2 panelUv;\n" + shader.fragmentShader.replace(
      "#include <opaque_fragment>",
      `vec2 cells=panelUv*vec2(10.,3.);
       vec2 pitch=fwidth(cells);
       vec2 tile=abs(fract(cells)-.5);
       float farLight=smoothstep(.13,.72,max(pitch.x,pitch.y));
       float led=1.-smoothstep(.32,.47,max(tile.x,tile.y));
       float rim=min(min(panelUv.x,1.-panelUv.x),min(panelUv.y,1.-panelUv.y)*.4);
       outgoingLight*=mix(.052+1.7*led*smoothstep(.01,.03,rim),1.25,farLight);
       #include <opaque_fragment>`,
    );
  };
  return lamp;
}

export type Bank = { s: number; left: T.Vector3; right: T.Vector3 };

// Two fixed-world lights supply specular response on the moving cars.
// Each exits at zero intensity before its slot is assigned to a new pole.
export function selectBank(banks: Bank[], length: number, s: number) {
  const at = mod(s, length);
  let k = Math.min(banks.length - 1, Math.floor(at * banks.length / length));
  if (at < banks[k].s) k--;
  else if (k + 1 < banks.length && at >= banks[k + 1].s) k++;
  return k;
}

export function bankWeight(distance: number) {
  return 1 - T.MathUtils.smoothstep(Math.abs(distance), 23, 43);
}

export function floodlights(
  scene: T.Scene, banks: Bank[], length: number, high: boolean,
) {
  const positions = banks.flatMap(b => [...b.left.toArray(), ...b.right.toArray()]);
  const points = new T.BufferGeometry();
  points.setAttribute("position", new T.Float32BufferAttribute(positions,3));
  const viewport = new T.Vector4();
  const lamp = new T.ShaderMaterial({
    uniforms: { height: {value: 1} },
    transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    vertexShader: /* glsl */ `
    uniform float height;
    varying float power;
    void main(){
      vec4 eye=modelViewMatrix*vec4(position,1.);
      float z=max(-eye.z,1.);
      gl_Position=projectionMatrix*eye;
      // Keep the halo centred and just in front of its own housing.
      vec4 front=projectionMatrix*vec4(eye.xy,eye.z+min(1.4,z*.4),1.);
      gl_Position.z=front.z/front.w*gl_Position.w;
      gl_PointSize=clamp(6.5*height*projectionMatrix[1][1]/z,1.,256.);
      power=(1.-smoothstep(85.,315.,z))*smoothstep(1.,7.,z);
    }`,
    fragmentShader: /* glsl */ `
    varying float power;
    void main(){
      vec2 p=gl_PointCoord*2.-1.;
      float r2=dot(p,p);
      float core=.64*exp(-34.*r2)+.12*exp(-5.5*r2);
      float streak=.18*exp(-abs(p.y)*120.-abs(p.x)*3.);
      float strength=(core+streak)*power*(1.-smoothstep(.65,1.,r2));
      gl_FragColor=vec4(vec3(.52,.78,1.),strength);
      #include <colorspace_fragment>
    }`,
  });
  const lamps = new T.Points(points, lamp);
  lamps.renderOrder = 2;
  lamps.onBeforeRender = renderer => {
    lamp.uniforms.height.value = renderer.getCurrentViewport(viewport).w;
  };
  scene.add(lamps);
  // The diffuse strip and visible panels remain on every quality level.
  const pool = high ? [0,1].map(() => {
    const light = new T.PointLight(0xe2f2ff, 0, 33, 2);
    scene.add(light);
    return light;
  }) : [];
  return (s: number, atmosphere: boolean) => {
    lamps.visible = atmosphere;
    if (!pool.length) return;
    const k = selectBank(banks, length, s);
    for (let j = 0; j < pool.length; j++) {
      const i = (k+j) % banks.length;
      const bank = banks[i];
      const distance = mod(s-bank.s+length/2, length)-length/2;
      const light = pool[j];
      light.position.copy(i%2 ? bank.right : bank.left);
      light.intensity = 530 * bankWeight(distance);
    }
  };
}

export const nightSky = /* glsl */ `
vec3 nightSky(vec3 d, vec3 clouds){
  float h=max(d.y,0.);
  float cloud=smoothstep(.12,.69,clouds.r);
  vec3 air=mix(vec3(.063,.095,.19),vec3(.002,.004,.019),smoothstep(.01,.56,h));
  vec3 glow=vec3(.12,.052,.024)*exp(-10.*h);
  vec3 sky=air*(.62+.48*cloud)+glow*(.66+cloud*.48);
  vec3 moon=normalize(vec3(1.,.25,-.41));
  float r=length(d-moon);
  sky+=vec3(.37,.56,1.)*(.16/(1.+r*r*90.)+.52/(1.+r*r*3000.))*(1.-cloud*.6);
  return sky+vec3(.84,.94,1.)*(1.-smoothstep(.013,.015,r))*(1.-cloud*.5);
}`;

export const nightDome = /* glsl */ `
  uniform sampler2D panorama,clouds;
  varying vec3 v;
  ${nightSky}
  void main(){
    vec3 d=normalize(v);
    float a=atan(d.z,d.x)*.15915494;
    vec2 uv=vec2(a*2.+.89,.345+1.34*d.y);
    vec3 hills=texture2D(panorama,uv).rgb;
    vec3 density=texture2D(clouds,vec2(a+.48,.5-asin(clamp(d.y,-1.,1.))*.31830989)).rgb;
    float edge=max(smoothstep(.465,.55,uv.y)*smoothstep(.48,.79,hills.b),smoothstep(.585,.68,uv.y));
    vec3 ridge=vec3(.006,.011,.027)+hills*vec3(.136,.104,.16);
    gl_FragColor=vec4(mix(ridge,nightSky(d,density),edge),1.);
    #include <colorspace_fragment>
  }`;
