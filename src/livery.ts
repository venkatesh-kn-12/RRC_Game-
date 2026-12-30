import * as T from "three";
import { teams } from "./state";

// One full-resolution mask shared by the whole grid. RGB selects paint, accent
// and lettering. A black area exposes the dark composite underneath.
export function liveryAtlas() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 2048;
  const c = canvas.getContext("2d")!;
  const base = "#f00",
    accent = "#0f0",
    ink = "#00f",
    carbon = "#000";
  function poly(color: string, ...p: number[]) {
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(p[0], p[1]);
    for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]);
    c.closePath();
    c.fill();
  }
  let direction = 1;
  function mark(
    text: string,
    x: number,
    y: number,
    size: number,
    width: number,
    color = ink,
  ) {
    c.save();
    c.translate(x, y);
    c.scale(direction, 1);
    c.transform(1, 0, -0.18, 1, 0, 0);
    c.fillStyle = color;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.font = "900 " + size + "px Arial, sans-serif";
    c.scale(width / c.measureText(text).width, 1);
    c.fillText(text, 0, 1);
    c.restore();
  }
  function emblem(x: number, y: number, s: number, color = ink) {
    c.save();
    c.translate(x, y);
    c.scale(s, s);
    poly(color, -50, 31, -5, -31, 22, -31, -22, 31);
    poly(color, -11, 31, 24, -18, 50, 31, 24, 31, 19, 16, 9, 31);
    c.restore();
  }
  c.fillStyle = base;
  c.fillRect(0, 0, 2048, 2048);
  for (const sign of [1, -1]) {
    direction = sign;
    c.save();
    if (sign < 0) c.translate(0, 1024);
    // Sculpted diagonal break under the sidepod wordmark.
    poly(carbon, 0, 490, 665, 393, 1060, 235, 1740, 183, 1740, 565, 0, 565);
    poly(accent, 0, 475, 665, 383, 1105, 191, 1330, 165, 681, 404, 0, 490);
    poly(ink, 110, 495, 671, 416, 1050, 277, 670, 420);
    poly(accent, 600, 52, 935, 52, 785, 111, 557, 111);
    for (let j = 0; j < 4; j++) {
      const u = 292 + j * 22;
      poly(ink, u, 268, u + 13, 268, u - 9, 294, u - 22, 294);
    }
    mark("K I N E V O L T", 442, 281, 28, 158);
    emblem(284, 352, 0.97);
    mark("AEROVIQ", 504, 353, 82, 336);
    mark("N E X A R O   / /   E N E R G Y", 485, 395, 15, 188);
    mark("VANTIQ", 876, 229, 42, 154);
    mark("R A C I N G", 865, 253, 16, 106);
    mark("KINETIQ", 876, 374, 31, 160);
    c.restore();
  }
  direction = 1;
  // The cockpit shoulders have their own top projection.
  mark("VANTIQ", 1900, 1140, 62, 225);
  mark("AEROVIQ", 1900, 1270, 59, 225);
  for (let i = 0; i < 24; i++) {
    mark(
      String(i + 27),
      128 + 256 * (i % 8),
      1676 + 140 * Math.floor(i / 8),
      160,
      206,
    );
  }
  // Nose. Viewed from in front of the car.
  c.save();
  c.translate(664, 798);
  c.rotate(-Math.PI / 2);
  for (const s of [-1, 1]) {
    c.save();
    c.scale(s, 1);
    poly(carbon, 189, -663, 213, -663, 213, 680, 59, 680, 102, 354);
    poly(accent, 177, -663, 190, -663, 112, 354, 48, 680, 85, 354);
    poly(ink, 156, -663, 160, -663, 73, 354);
    c.restore();
  }
  emblem(0, -536, 1.5);
  mark("A E R O V I Q", 0, -448, 27, 218);
  mark("VANTIQ", 0, -127, 55, 198);
  mark("K I N E V O L T", 0, -50, 22, 175);
  poly(ink, -67, 18, 67, 18, 65, 22, -68, 22);
  mark("ORVEX", 0, 84, 49, 145);
  emblem(0, 287, 1.05);
  mark("A P E X", 0, 361, 26, 116);
  c.restore();
  // Six separately addressable rear wing panels.
  teams.forEach(([name], i) => {
    const y = 586 + i * 72;
    c.fillStyle = carbon;
    c.fillRect(1352, y, 696, 70);
    c.fillStyle = accent;
    c.fillRect(1352, y + 60, 696, 6);
    emblem(1434, y + 32, 0.62);
    mark(name.toUpperCase(), 1722, y + 33, 55, 465);
    for (let j = 0; j < 3; j++) {
      const x = 1985 + j * 14;
      poly(accent, x, y + 15, x + 7, y + 15, x - 8, y + 48, x - 15, y + 48);
    }
  });
  // Radial dry compound lettering; no source tyre branding.
  c.save();
  c.translate(1895, 250);
  c.fillStyle = carbon;
  c.fillRect(-150, -150, 300, 300);
  for (const radius of [91, 96, 125]) {
    c.lineWidth = radius === 96 ? 3 : 1;
    c.strokeStyle = ink;
    c.beginPath();
    c.arc(0, 0, radius, 0, 2 * Math.PI);
    c.stroke();
  }
  for (let i = 0; i < 2; i++) {
    [..."STRAVEX"].forEach((ch, j) => {
      c.save();
      c.rotate((j - 3) * 0.208);
      mark(ch, 0, -111, 26, 18);
      c.restore();
    });
    for (let j = 0; j < 3; j++) {
      poly(
        ink,
        107,
        -9 + j * 8,
        120,
        -14 + j * 8,
        120,
        -10 + j * 8,
        107,
        -5 + j * 8,
      );
    }
    c.rotate(Math.PI);
  }
  c.restore();
  const atlas = new T.CanvasTexture(canvas);
  atlas.anisotropy = 8;
  atlas.flipY = false;
  return atlas;
}

export type Finish = {
  paint: T.Color;
  trim: T.Color;
  team: number;
  number: number;
  light: number;
  heat: number;
};

export function finishMaterial(
  map: T.Texture,
  finish: Finish,
  range: T.Vector2,
) {
  const m = new T.MeshStandardMaterial({ map, side: T.DoubleSide });
  // Preserve standard environment lighting, depth and fog. The same program
  // shades all tiers, including during the screen-door blend.
  m.onBeforeCompile = (shader) => {
    shader.uniforms.coat = { value: finish.paint };
    shader.uniforms.stripe = { value: finish.trim };
    shader.uniforms.coverage = { value: range };
    shader.uniforms.carState = { value: finish };
    shader.vertexShader =
      "attribute float surface; flat varying int section; varying vec3 local;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `
     #include <begin_vertex>
     section=int(surface+0.5); local=position;`,
      );
    shader.fragmentShader =
      `
     uniform vec3 coat, stripe;
     uniform vec2 coverage;
     struct CarState { float team; float number; float light; float heat; };
     uniform CarState carState;
     flat varying int section;
     varying vec3 local;
     vec3 maskAt(sampler2D atlas,vec2 pixel){
       vec3 v=texture2D(atlas,pixel/2048.).rgb;
       return v.r*coat+v.g*stripe+v.b*mix(vec3(1.),vec3(.007),smoothstep(.43,.65,dot(coat,vec3(.24,.67,.09))))+vec3(.006);
     }
   ` + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <map_fragment>",
        `
     float threshold=fract(52.982*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))));
     if(threshold<coverage.x||threshold>=coverage.y) discard;
     float x=local.x, y=local.y, z=local.z;
     float weave=sin((x+y+z)*1550.)*sin((x-y-z)*1550.);
     float fibre=weave*(1.-smoothstep(.0008,.002, length(fwidth(local))));
     vec3 tint=vec3(.014,.016,.021)+.005*fibre;
     float gloss=.42,metal=.39;
     vec3 glow=vec3(0.);
     if(x < -2.16 && x > -2.40 && y>.845 && y<.98 && abs(z)<.536){
       vec2 uv=vec2(1700.+z*616.,586.+72.*carState.team+clamp((.972-y)*538.,1.,68.));
       vec3 v=texture2D(map,uv/2048.).rgb;
       tint=vec3(.006)+stripe*v.g+vec3(v.b);
       gloss=.25;
     }else if(section==1){
       gloss=.235; metal=.36;
       vec2 plate=vec2(128.+256.*mod(carState.number,8.),1676.+140.*floor(carState.number/8.));
       if(x>1.04 && abs(z)<.24){
         vec2 nose=vec2(4.+(x-1.04)*888.,798.+z*888.);
         vec2 offset=vec2(798.-nose.y,(nose.x-383.)*.8);
         tint=maskAt(map,abs(offset.x)<125.&&abs(offset.y)<68.?plate+offset:nose);
       }else if(x<.9){
         float u=(.9-x)*500.;
         float v=clamp(585.-y*500.,4.,559.);
         vec2 offset=vec2((711.-u)*sign(z),v-170.)*1.4;
         tint=maskAt(map,abs(offset.x)<126.&&abs(offset.y)<68.?plate+offset:vec2(u,v+(z>0.?1024.:0.)));
         if(y<.27)tint=vec3(.013);
       }else tint=coat;
       vec2 shoulder=vec2((.709-x)*sign(z),.306-abs(z))*1370.;
       if(y>.644 && abs(shoulder.x)<136. && abs(shoulder.y)<52.){
         tint=maskAt(map,vec2(1900.,z>0.?1140.:1270.)+shoulder);
       }
       if(x>1.88&&abs(z)>.28)tint=abs(z)>.57?coat:stripe;
     }else if(section==2){
       tint=coat;gloss=.23;
     }else if(section==3){
       tint=y<.827 ? coat : vec3(.007+.003*fibre);
       gloss=.29;
     }else if(section==4||section==5){
       vec2 p=local.xy;
       vec2 st=vec2(1895.,250.)+vec2(p.x*sign(z),-p.y)*396.;
       float label=texture2D(map,st/2048.).b;
       tint=vec3(.016,.017,.02)+.004*sin(z*510.);
       if(section==4)tint+=label*vec3(.96,.65,.08);
       gloss=.72;metal=.02;
     }else if(section==6){tint=vec3(.055,.06,.07);metal=.85;gloss=.26;}
     else if(section==7){tint=vec3(.2,.001,.001);glow=vec3(1.,.025,.001)*carState.light;}
     else if(section==8){glow=vec3(1.,.18,.01)*carState.heat;}
     else if(section==9){tint=stripe;gloss=.28;}
     else if(section==10){tint=vec3(.084,.09,.10);metal=.8;gloss=.32;}
     else if(section==11){tint=vec3(.031,.033,.04)+.01*fibre;}
     else if(section==12){tint=vec3(.009);metal=.1;gloss=.67;}
     else if(section==13){tint=vec3(.012,.032,.06);metal=.86;gloss=.12;}
     diffuseColor.rgb=tint;
     totalEmissiveRadiance+=glow;
   `,
      )
      .replace(
        "#include <roughnessmap_fragment>",
        "float roughnessFactor=gloss;",
      )
      .replace(
        "#include <metalnessmap_fragment>",
        "float metalnessFactor=metal;",
      );
  };
  return m;
}
