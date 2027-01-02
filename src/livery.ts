import * as T from "three";

export type Finish = {
  paint: T.Color;
  trim: T.Color;
  light: number;
  heat: number;
  exposure: T.Vector4;
  clearcoat: { value: number };
  rear: { value: T.Texture | null };
  rearProjection: { value: T.Matrix3 };
  reflectRear: { value: number };
};

// Store the orientation and half-frustum scale of the frame in the rear
// texture. Between mirror updates the viewing camera can turn independently.
export function captureRearProjection(out: T.Matrix3, rear: T.PerspectiveCamera) {
  const p = rear.projectionMatrix.elements;
  const m = out.setFromMatrix4(rear.matrixWorldInverse).elements;
  for (let i = 0; i < 9; i += 3) {
    m[i] *= p[0] * .5;
    m[i + 1] *= p[5] * .5;
    m[i + 2] *= -1;
  }
}

export function finishMaterial(
  maps: { paint: T.Texture; carbon: T.Texture; rubber: T.Texture },
  finish: Finish,
  range: T.Vector2,
  player: boolean,
) {
  const m = new T.MeshStandardMaterial({ map: maps.paint, side: T.DoubleSide });
  m.userData.carMaps = [maps.carbon, maps.rubber];
  // Only opponents crossfade. A discard in the player's fragment program
  // can prevent early depth rejection even when coverage is always 100%.
  m.customProgramCacheKey = () => (player ? "rb22-player" : "rb22-opponent");
  m.onBeforeCompile = (shader) => {
    if (!player) shader.defines = { ...shader.defines, OPPONENT_LOD: 1 };
    shader.uniforms.carbonMap = { value: maps.carbon };
    shader.uniforms.rubberMap = { value: maps.rubber };
    shader.uniforms.wheelExposure = { value: finish.exposure };
    shader.uniforms.coat = { value: finish.paint };
    shader.uniforms.stripe = { value: finish.trim };
    shader.uniforms.coverage = { value: range };
    shader.uniforms.carState = { value: finish };
    if (player) {
      shader.uniforms.finishCoat = finish.clearcoat;
      shader.uniforms.liveRear = finish.rear;
      shader.uniforms.rearProjection = finish.rearProjection;
      shader.uniforms.liveAmount = finish.reflectRear;
    }
    shader.vertexShader =
      `attribute vec2 surface;
       uniform vec4 wheelExposure;
       flat varying int section;
       flat varying float exposureArc;
       varying vec3 local;
      ` +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `
     #include <begin_vertex>
     section=int(surface.x+0.5); local=position;
     exposureArc=wheelExposure[int(surface.y+0.5)];`,
      );
    // Keep the rim and tyre silhouette, but soften fast-moving highlights
    // around the axle. Stationary hubs and brake hardware are unaffected.
    shader.vertexShader = shader.vertexShader.replace(
      "#include <beginnormal_vertex>",
      `#include <beginnormal_vertex>
       if(surface.x>=4. && surface.x<=6.){
         vec2 radial=normalize(position.xy);
         vec2 rimNormal=dot(objectNormal.xy,radial)*radial;
         objectNormal.xy=mix(objectNormal.xy,rimNormal,.85*wheelExposure[int(surface.y+.5)]);
       }`,
    );
    shader.fragmentShader =
      `
     #ifndef OPPONENT_LOD
     uniform float finishCoat, liveAmount;
     uniform sampler2D liveRear;
     uniform mat3 rearProjection;
     #endif
     uniform vec3 coat, stripe;
     flat varying float exposureArc;
     uniform vec2 coverage;
     struct CarState { float light; float heat; };
     uniform CarState carState;
     flat varying int section;
     varying vec3 local;
     uniform sampler2D carbonMap, rubberMap;
    ` + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <map_fragment>",
        `
     #ifdef OPPONENT_LOD
       float threshold=fract(52.982*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))));
       if(threshold<coverage.x||threshold>=coverage.y) discard;
     #endif
     float z=local.z;
     vec3 tint=vec3(.014,.016,.021);
     float gloss=.42,metal=.39;
     vec3 glow=vec3(0.);
     if(section==0){
       tint+=texture2D(carbonMap,vMapUv).rgb*.66;
     }else if(section==1){
       // Recolour Blender's lacquer while retaining its inlay and pinstripe.
       vec3 dye=texture2D(map,vMapUv).rgb;
       float painted=smoothstep(.025,.42,dye.r);
       float pearl=smoothstep(.22,.60,dye.g);
       float gold=smoothstep(.02,.10,dye.g)*(1.-pearl);
       vec3 base=mix(coat,vec3(.94,.36,.046),gold);
       tint=mix(tint,mix(base,vec3(.86,.87,.83),pearl),painted);
       gloss=.215;metal=.28;
     }else if(section==2){
       tint=coat;gloss=.23;
     }else if(section==3){
       tint=vec3(.012,.014,.018);gloss=.31;
     }else if(section==4||section==5){
       tint=vec3(.017,.018,.022)+.002*sin(z*510.);
       // Sampling the radial rings in axle space prevents aliasing at speed.
       if(section==4){
         vec2 radial=vec2(.5+length(local.xy)/.72,.5);
         tint+=texture2D(rubberMap,radial).rgb;
       }
       gloss=.71;metal=.02;
     }else if(section==6){
       tint=vec3(.055,.06,.07);metal=.85;gloss=.26+.38*exposureArc;
     }
     else if(section==7){tint=vec3(.2,.001,.001);glow=vec3(1.,.025,.001)*carState.light;}
     else if(section==8){glow=vec3(1.,.18,.01)*carState.heat;}
     else if(section==9){tint=stripe;gloss=.28;}
     else if(section==10){tint=vec3(.084,.09,.10);metal=.8;gloss=.32;}
     else if(section==11){tint=vec3(.031,.033,.04);}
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
    if (player)
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <opaque_fragment>",
        `
      // World-stable speckles in chassis space. Suppress subpixel detail
      // and keep the mirror feed to a narrow region of the specular lobe.
      float footprint=length(fwidth(local));
      if(finishCoat>.5 && (section==1 || section==2)){
        vec3 eye=normalize(vViewPosition);
        vec3 ray=reflect(-eye,normal);
        #if NUM_DIR_LIGHTS > 0
          vec3 lightDir=directionalLights[0].direction;
          vec3 coatLight=directionalLights[0].color/2.35;
        #else
          vec3 lightDir=mat3(viewMatrix)*normalize(vec3(130.,150.,-65.));
          vec3 coatLight=vec3(1.,.95,.88);
        #endif
        float coatF=.04+.96*pow(1.-clamp(dot(normal,eye),0.,1.),5.);
        vec3 cell=fract(floor(local*270.)*.1031);
        cell+=dot(cell,cell.yzx+33.33);
        float sparkle=smoothstep(.85,1.,fract((cell.x+cell.y)*cell.z))*(1.-smoothstep(.0006,.004,footprint));
        float spec=clamp(dot(ray,lightDir),0.,1.);
        outgoingLight+=coatLight*(coatF*pow(spec,180.)*3.+.09*sparkle*pow(spec,5.));
        if(liveAmount>.5){
          // Transpose the orthonormal view rotation to get the world ray.
          vec3 rearRay=rearProjection*(ray*mat3(viewMatrix));
          if(rearRay.z>.05){
            vec2 offset=rearRay.xy/rearRay.z;
            float edge=max(abs(offset.x),abs(offset.y));
            if(edge<.5){
              float fade=1.-smoothstep(.31,.5,edge);
              outgoingLight=mix(outgoingLight,texture2D(liveRear,.5+offset).rgb,fade*coatF*.48);
            }
          }
        }
      }
      #include <opaque_fragment>`,
      );
  };
  return m;
}
