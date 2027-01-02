import * as T from "three";

// Film-only lighting rig. The same metre-scale stage is used in the live
// garage and the offline render. No track signage or HUD enters the frame.
export function filmStage(
  scene: T.Scene,
  tint: T.Color,
  outside = "#a6caff",
  nightRun = false,
) {
  const accent = tint.clone().lerp(new T.Color("#faf6ff"), 0.023);
  const sky = new T.Color(outside);
  const time = { value: 0 };
  const uniform = {
    accent: { value: accent },
    sky: { value: sky },
    clock: time,
    centre: { value: 0 },
    intensity: { value: 1 },
  };
  const stage = new T.Mesh(
    new T.SphereGeometry(75, 32, 16),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: uniform,
      defines: nightRun ? { NIGHT_RUN: 1 } : {},
      vertexShader: `
      varying vec3 world;
      void main(){world=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}
    `,
      fragmentShader: `
      uniform vec3 accent,sky;
      uniform float clock,centre,intensity;
      varying vec3 world;
      float pulse(float z,float scale){return exp(-abs(z)*scale);}
      void main(){
        vec3 d=normalize(world-cameraPosition);
        // A continuous wall of diffused light above the horizon.
        float sun=pow(max(0.,dot(d,normalize(vec3(-1.,.13,-.16)))),12.);
        float band=pulse(d.y-.075,5.);
        vec3 color=vec3(.002,.003,.008)+accent*(.025+.23*band);
        color+=sky*(.07*band+sun*1.7);
        float lamp=abs(fract(atan(d.x,d.z)*3.5+.5)-.5);
        color+=sky*pulse(d.y-.26,58.)*pulse(lamp,16.)*1.4;
        color+=accent*pulse(d.y-.048,350.)*.7;
        #ifdef NIGHT_RUN
        float depth = min(240.,min(5.4/max(abs(d.z),.0001),3.9/max(d.y,.0001)));
        vec3 r = cameraPosition + d*depth;
        float odometer=clock*30.;
        float rail=abs(fract((r.x+odometer)/8.)-.5);
        float mist=1.-exp(-depth*.028);
        float spread=pulse(r.y-.8,.8);
        color=vec3(.002,.001,.008)+accent*(spread*.25+mist*.48);
        color+=sky*.055*mist;
        color+=accent*(pulse(r.y-.58,18.)+.55*pulse(r.y-.75,42.));
        color+=accent*.34*pulse(rail,20.)*pulse(r.y-2.,.66);
        color+=(sky+vec3(.2))*pulse(rail,12.)*pulse(r.y-2.68,14.)*4.;
        color+=sky*.42*pulse(abs(r.z)-2.2,14.)*smoothstep(3.7,4.,r.y);
        color=mix(color,vec3(.58,.022,.055),mist*mist);
        #else
        bool exitShot = clock >= 3.12 && d.x < -.01;
        vec3 portal = cameraPosition + d * ((3.5-cameraPosition.x) / min(-.01,d.x));
        float farWall = (sign(d.x)*15.-cameraPosition.x)/d.x;
        float nearWall = (sign(d.z)*6.-cameraPosition.z)/d.z;
        float depth = min(min(farWall,nearWall),4.5/max(.001,d.y));
        vec3 r = cameraPosition + d*depth;
        float crossPos = nearWall < farWall ? r.x : r.z;
        float stripe = abs(fract(crossPos/1.8)-.5);
        float line = abs(fract(r.x/1.8)-.5);
        float crown = smoothstep(4.21,4.46,r.y);
        vec3 wall=vec3(.013,.015,.024)*(.46+stripe);
        wall += sky*(.02+.035*stripe)*pulse(r.y-3.,.82);
        wall += accent*(pulse(r.y-.81,2.5)*.095+pulse(r.y-.81,47.)*1.55);
        wall += sky*pulse(r.y-3.72,20.)*smoothstep(.06,.12,stripe)*2.2;
        wall += sky*crown*pulse(line,46.)*2.5;
        wall += sky*pulse(r.y-4.,3.)*.16;
        color=mix(wall,sky*(.6+sun),smoothstep(14.75,15.,r.x)*(1.-smoothstep(1.9,2.3,abs(r.z)))*(1.-smoothstep(2.4,2.6,r.y)));
        if(exitShot) {
          float span = abs(portal.z);
          float rim = max(span-2.68,portal.y-3.2);
          float shutter = fract(portal.y*6.);
          vec3 facade = sky*(.32+.19*smoothstep(.01,.26,shutter));
          if(span < 3.4) facade = sky*(.55+.22*smoothstep(2.87,3.38,span));
          if(rim < .14) facade = vec3(.025,.032,.048);
          if(rim > .14 && rim < .21) facade = accent*.92;
          if(portal.y > 3.52 || (span>2.98 && span<3.27)) facade = vec3(.045,.055,.085);
          if(portal.y < .45) facade *= .45;
          color = mix(color,facade,smoothstep(-.01,.01,rim));
        }
        #endif
        if(d.y<0.){
          vec2 p=cameraPosition.xz-cameraPosition.y*d.xz/d.y;
          vec2 c=p-vec2(centre,0.);
          float horiz=exp(d.y*12.);
          float edge=abs(abs(p.y)-1.84);
          float gloss=.5+.5*sin(p.y*4.+p.x*.7+clock);
          vec3 deck=vec3(.011,.014,.021)+sky*(.024+.17*sun)*(.3+gloss);
          deck+=accent*(.04+.32*pulse(p.y-1.4*sin(clock*.84),1.7));
          float line=1.-smoothstep(.018,.022+fwidth(p.y),edge);
          deck+=line*(sky*.49+vec3(.22));
          deck+=accent*pulse(edge,6.)*.18;
          #ifndef NIGHT_RUN
          if(exitShot) {
            float grit=fract(sin(dot(floor(p*120.),vec2(17.1,63.2)))*17643.);
            vec3 apron=sky*(.25+.05*grit+.13*smoothstep(3.5,6.,p.x));
            apron+=vec3(.63)*step(abs(p.x-5.),.075);
            apron+=accent*.55*step(abs(p.x-4.8),.08);
            apron+=vec3(.5)*step(abs(abs(p.y)-1.85),.055);
            apron*=1.-.75*step(abs(p.x-3.59),.06);
            deck=mix(deck,apron,smoothstep(3.49,3.52,p.x));
          }
          #endif
          #ifdef NIGHT_RUN
          float sx=p.x+odometer;
          float grain=sin(91.*p.y+sx*.5)*sin(p.y*32.+sin(sx*.79));
          float shine=.3+.7*pow(1.-abs(d.y),3.);
          deck=vec3(.006,.007,.016)+accent*(.065+.3*shine);
          deck+=sky*.12*shine*(.65+.35*grain);
          deck+=accent*(pulse(edge,2.)*.58+pulse(edge,24.)*1.4);
          deck+=sky*(.22+.07*grain)*pulse(abs(p.y)-2.8,2.)*pulse(abs(fract(sx/8.)-.5),5.);
          deck+=sky*line*.72;
          deck+=sky*.5*pulse(abs(p.y)-1.35,55.)*smoothstep(.31,.48,abs(fract(sx/8.)-.5));
          #endif
          float soft=exp(-.156*c.x*c.x-.94*c.y*c.y);
          vec2 wheel=abs(c)-vec2(1.62,.79);
          float ao=exp(-18.*dot(wheel,wheel));
          deck*=max(.008,1.-soft*1.65-ao*2.);
          color=mix(deck,color,horiz);
        }
        gl_FragColor=vec4(color*intensity,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
    }),
  );
  stage.renderOrder = 9;
  const edge = new T.DirectionalLight(sky, 2.4);
  edge.position.set(-4, 3, -3);
  const strip = new T.PointLight(0xfff4ef, 20, 10, 2);
  const red = new T.PointLight(accent, 17, 9, 2);
  const sun = new T.DirectionalLight(sky, 0);
  sun.position.set(3, 6, 2);
  if (!nightRun) scene.add(sun);
  scene.add(
    stage,
    edge,
    strip,
    red,
    new T.HemisphereLight(0xeff4ff, 0x382436, 0.52),
  );
  return (t: number, x = 0, power = 1) => {
    uniform.centre.value = x;
    sun.intensity = 3.2 * T.MathUtils.smoothstep(x, 1.6, 5.4);
    uniform.intensity.value = power;
    time.value = t;
    const a = nightRun ? (Math.PI * t) / 4 : t;
    strip.position.set(x + Math.sin(a * 2) * 2.45, 2.45, 1.52);
    red.position.set(x + Math.cos(a) * 2.8, 1.15, -1.95);
    strip.intensity = 13 * power;
    red.intensity = 18 * power;
    edge.intensity = 2.4 * power;
  };
}

// Camera offsets and target are expressed in the same axes as the RB22.
export function filmLens(
  camera: T.PerspectiveCamera,
  from: number[],
  to: number[],
  u: number,
  fov: number,
  x = 0,
  y = 0,
  z = 0,
) {
  const v = (i: number) => T.MathUtils.lerp(from[i], to[i], u);
  camera.position.set(x + v(0), y + v(1), z + v(2));
  camera.lookAt(x + v(3), y + v(4), z + v(5));
  const aspect = Math.max(0.36, camera.aspect);
  // Widen the vertical gate for portrait while keeping tight details legible.
  camera.fov = T.MathUtils.radToDeg(
    2 *
      Math.atan(
        Math.tan(T.MathUtils.degToRad(fov * 0.5)) * Math.max(1, 1.06 / aspect),
      ),
  );
  camera.updateProjectionMatrix();
}
